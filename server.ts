import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  params: {
    contents: string;
    systemInstruction: string;
    responseSchema: Schema;
  }
) {
  const callModel = (model: string, useLowThinking: boolean, timeoutMs: number) =>
    Promise.race([
      ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          ...(useLowThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`503 MODEL_TIMEOUT (${model})`)), timeoutMs)
      ),
    ]);

  const attempts: Array<{ model: string; useLowThinking: boolean; timeoutMs: number; delayMs: number }> = [
    { model: PRIMARY_MODEL, useLowThinking: false, timeoutMs: 15000, delayMs: 0 },
    { model: PRIMARY_MODEL, useLowThinking: false, timeoutMs: 16000, delayMs: 700 },
    { model: FALLBACK_MODEL, useLowThinking: true, timeoutMs: 16000, delayMs: 900 },
    { model: PRIMARY_MODEL, useLowThinking: false, timeoutMs: 18000, delayMs: 1600 },
  ];

  let lastError: unknown;
  for (const step of attempts) {
    if (step.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, step.delayMs));
    }
    try {
      return await callModel(step.model, step.useLowThinking, step.timeoutMs);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const status = (err as { status?: number; statusCode?: number })?.status ?? 0;
      const isTransient =
        status === 503 ||
        status === 500 ||
        status === 429 ||
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('high demand') ||
        msg.includes('DEADLINE_EXCEEDED') ||
        msg.includes('MODEL_TIMEOUT');

      if (!isTransient) {
        throw err;
      }
      console.warn(`Gemini attempt failed on ${step.model} (${msg}), trying next fallback...`);
    }
  }

  throw lastError;
}

function extractReadableError(raw: string): string {
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
    if (parsed?.message) return String(parsed.message);
  } catch {
    // Not JSON
  }
  return raw;
}

function sendGeminiError(res: Response, error: unknown) {
  const err = error as Error & { statusCode?: number; status?: number };
  const rawMessage = err?.message || 'Unexpected server error during Gemini analysis.';
  const message = extractReadableError(rawMessage);
  const status = err?.statusCode || err?.status || 500;

  if (
    message.includes('API_KEY_INVALID') ||
    message.includes('PERMISSION_DENIED') ||
    status === 403
  ) {
    return res.status(403).json({
      error: 'Gemini API authentication failed. Please check your GEMINI_API_KEY in Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return res.status(429).json({
      error: 'Gemini API rate limit or quota reached. Please wait a moment and try again.',
    });
  }
  return res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
}

function sanitizeArray<T>(val: unknown, maxLen: number): T[] {
  return Array.isArray(val) ? val.slice(0, maxLen) : [];
}

function makeId(prefix: string, idx: number): string {
  return `${prefix}_${Date.now()}_${idx}`;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    ),
  });
});

app.post('/api/analyze', async (req: Request, res: Response) => {
  try {
    const { projectName, projectType, clientRequest, language = 'English' } = req.body ?? {};

    if (typeof projectName !== 'string' || !projectName.trim()) {
      return res.status(400).json({ error: 'Project Name is required.' });
    }
    if (typeof clientRequest !== 'string' || clientRequest.trim().length < 5) {
      return res.status(400).json({ error: 'Client Request must be at least 5 characters.' });
    }
    if (clientRequest.length > 20000) {
      return res.status(400).json({ error: 'Client Request exceeds the 20,000 character limit.' });
    }

    const ai = getGeminiClient();
    const cleanType =
      typeof projectType === 'string' && projectType.trim() ? projectType.trim() : 'Website';
    const cleanLang =
      typeof language === 'string' && language.trim() ? language.trim() : 'English';

    const systemInstruction = `You are BriefReady, a senior software requirements engineer and project clarity analyst.
Your core principle: NEVER treat assumptions as confirmed requirements. Keep missing or vague details explicitly visible so freelancers and development teams clarify them before coding begins.

Rules:
1. Analyze the client request for the project "${projectName.trim()}" (${cleanType}).
2. Produce all prose, descriptions, questions, and summaries in ${cleanLang}. Keep verbatim quotes in "evidence" and "phrase" in the exact original words from the client request.
3. Confirmed Requirements: Only include details explicitly stated in the client request. Each item MUST quote the exact verbatim phrase in "evidence".
4. Unclear Requirements: Identify subjective, vague, or open-ended wording (e.g., "modern", "quickly", "more interactive", "user-friendly", "scalable") and explain WHY it is ambiguous, assign Priority (High/Medium/Low), and write a specific client question.
5. Missing Details: Check all 6 core requirement dimensions: Deliverables (pages/screens/modules), Features/Functionality, Content & Resources (copy/images/brand assets), Timeline/Deadline, Responsibilities & Ownership, and Acceptance Criteria / Budget / Tech Stack. Flag everything absent as Missing with Priority (High/Medium/Low) and a clear question.
6. Deliverables: List confirmed deliverables from the request plus helpful suggested deliverables clearly marked "Suggested · Confirm with client".
7. Clarification Questions: Provide prioritized, client-friendly questions ordered High -> Medium -> Low.
8. Risk Analysis: Identify realistic Scope Creep, Timeline, Technical, and Communication risks based on the request, with severity and concrete pre-development mitigation steps.
9. TBC Items: Summarize every unresolved assumption or absent specification explicitly as a concise "TBC: ..." string.
10. Keep arrays concise and high-signal (max 10 items per list).`;

    const response = await generateStructuredJson(ai, {
      contents: `Project Name: ${projectName.trim()}\nProject Type: ${cleanType}\nTarget Output Language: ${cleanLang}\n\nClient Request:\n"""\n${clientRequest.trim()}\n"""`,
      systemInstruction,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overview: { type: Type.STRING },
          objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
          confirmedRequirements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                evidence: { type: Type.STRING },
              },
              required: ['title', 'description', 'evidence'],
            },
          },
          unclearRequirements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                phrase: { type: Type.STRING },
                reason: { type: Type.STRING },
                priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                question: { type: Type.STRING },
              },
              required: ['title', 'phrase', 'reason', 'priority', 'question'],
            },
          },
          missingDetails: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                category: { type: Type.STRING },
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                question: { type: Type.STRING },
              },
              required: ['category', 'title', 'description', 'priority', 'question'],
            },
          },
          deliverables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                status: {
                  type: Type.STRING,
                  enum: ['Confirmed', 'Suggested · Confirm with client'],
                },
              },
              required: ['title', 'description', 'status'],
            },
          },
          clarificationQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                category: { type: Type.STRING },
                question: { type: Type.STRING },
                targetGapTitle: { type: Type.STRING },
              },
              required: ['priority', 'category', 'question', 'targetGapTitle'],
            },
          },
          riskAnalysis: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['Scope Creep', 'Timeline', 'Technical', 'Communication'],
                },
                severity: {
                  type: Type.STRING,
                  enum: ['Critical', 'High', 'Medium', 'Low'],
                },
                evidenceOrTrigger: { type: Type.STRING },
                impact: { type: Type.STRING },
                mitigation: { type: Type.STRING },
              },
              required: ['title', 'category', 'severity', 'evidenceOrTrigger', 'impact', 'mitigation'],
            },
          },
          tbcItems: { type: Type.ARRAY, items: { type: Type.STRING } },
          timelineEstimate: { type: Type.STRING },
          responsibilities: {
            type: Type.OBJECT,
            properties: {
              clientResponsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
              teamResponsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
              acceptanceCriteria: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['clientResponsibilities', 'teamResponsibilities', 'acceptanceCriteria'],
          },
        },
        required: [
          'overview',
          'objectives',
          'confirmedRequirements',
          'unclearRequirements',
          'missingDetails',
          'deliverables',
          'clarificationQuestions',
          'riskAnalysis',
          'tbcItems',
          'timelineEstimate',
          'responsibilities',
        ],
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({ error: 'Empty response received from Gemini AI.' });
    }

    const parsed = JSON.parse(rawText);

    const payload = {
      overview: String(parsed.overview || '').slice(0, 5000),
      objectives: sanitizeArray<string>(parsed.objectives, 20).map((s) => String(s).slice(0, 500)),
      confirmedRequirements: sanitizeArray<Record<string, unknown>>(parsed.confirmedRequirements, 50).map(
        (item, idx) => ({
          id: makeId('conf', idx),
          title: String(item.title || 'Requirement').slice(0, 200),
          description: String(item.description || '').slice(0, 1000),
          evidence: String(item.evidence || '').slice(0, 600),
        })
      ),
      unclearRequirements: sanitizeArray<Record<string, unknown>>(parsed.unclearRequirements, 50).map(
        (item, idx) => ({
          id: makeId('uncl', idx),
          title: String(item.title || 'Unclear detail').slice(0, 200),
          phrase: String(item.phrase || '').slice(0, 400),
          reason: String(item.reason || '').slice(0, 1000),
          priority: (['High', 'Medium', 'Low'].includes(String(item.priority))
            ? item.priority
            : 'Medium') as 'High' | 'Medium' | 'Low',
          question: String(item.question || '').slice(0, 600),
          resolved: false,
          resolutionNote: '',
        })
      ),
      missingDetails: sanitizeArray<Record<string, unknown>>(parsed.missingDetails, 50).map(
        (item, idx) => ({
          id: makeId('miss', idx),
          category: String(item.category || 'General').slice(0, 80),
          title: String(item.title || 'Missing detail').slice(0, 200),
          description: String(item.description || '').slice(0, 1000),
          priority: (['High', 'Medium', 'Low'].includes(String(item.priority))
            ? item.priority
            : 'High') as 'High' | 'Medium' | 'Low',
          question: String(item.question || '').slice(0, 600),
          resolved: false,
          resolutionNote: '',
        })
      ),
      deliverables: sanitizeArray<Record<string, unknown>>(parsed.deliverables, 50).map(
        (item, idx) => ({
          id: makeId('deliv', idx),
          title: String(item.title || 'Deliverable').slice(0, 200),
          description: String(item.description || '').slice(0, 800),
          status:
            item.status === 'Confirmed'
              ? ('Confirmed' as const)
              : ('Suggested · Confirm with client' as const),
          completed: false,
        })
      ),
      clarificationQuestions: sanitizeArray<Record<string, unknown>>(
        parsed.clarificationQuestions,
        50
      ).map((item, idx) => ({
        id: makeId('q', idx),
        priority: (['High', 'Medium', 'Low'].includes(String(item.priority))
          ? item.priority
          : 'Medium') as 'High' | 'Medium' | 'Low',
        category: String(item.category || 'Scope').slice(0, 80),
        question: String(item.question || '').slice(0, 600),
        targetGapTitle: String(item.targetGapTitle || '').slice(0, 200),
        answered: false,
        answer: '',
      })),
      riskAnalysis: sanitizeArray<Record<string, unknown>>(parsed.riskAnalysis, 30).map(
        (item, idx) => ({
          id: makeId('risk', idx),
          title: String(item.title || 'Project Risk').slice(0, 200),
          category: (['Scope Creep', 'Timeline', 'Technical', 'Communication'].includes(
            String(item.category)
          )
            ? item.category
            : 'Scope Creep') as 'Scope Creep' | 'Timeline' | 'Technical' | 'Communication',
          severity: (['Critical', 'High', 'Medium', 'Low'].includes(String(item.severity))
            ? item.severity
            : 'Medium') as 'Critical' | 'High' | 'Medium' | 'Low',
          evidenceOrTrigger: String(item.evidenceOrTrigger || '').slice(0, 500),
          impact: String(item.impact || '').slice(0, 800),
          mitigation: String(item.mitigation || '').slice(0, 800),
          mitigated: false,
        })
      ),
      tbcItems: sanitizeArray<string>(parsed.tbcItems, 30).map((s) => String(s).slice(0, 400)),
      timelineEstimate: String(parsed.timelineEstimate || 'To Be Confirmed with client').slice(0, 1000),
      responsibilities: {
        clientResponsibilities: sanitizeArray<string>(
          parsed.responsibilities?.clientResponsibilities,
          30
        ).map((s) => String(s).slice(0, 400)),
        teamResponsibilities: sanitizeArray<string>(
          parsed.responsibilities?.teamResponsibilities,
          30
        ).map((s) => String(s).slice(0, 400)),
        acceptanceCriteria: sanitizeArray<string>(
          parsed.responsibilities?.acceptanceCriteria,
          30
        ).map((s) => String(s).slice(0, 400)),
      },
    };

    return res.json(payload);
  } catch (error) {
    return sendGeminiError(res, error);
  }
});

app.post('/api/compare-changes', async (req: Request, res: Response) => {
  try {
    const {
      projectName,
      projectType,
      language = 'English',
      previousRequest,
      updatedRequest,
      existingConfirmed = [],
    } = req.body ?? {};

    if (typeof previousRequest !== 'string' || typeof updatedRequest !== 'string') {
      return res.status(400).json({ error: 'Both original and updated requests are required.' });
    }
    if (updatedRequest.trim().length < 5) {
      return res.status(400).json({ error: 'Updated client request must be at least 5 characters.' });
    }
    if (updatedRequest.length > 20000) {
      return res.status(400).json({ error: 'Updated request exceeds 20,000 characters.' });
    }

    const ai = getGeminiClient();
    const cleanLang =
      typeof language === 'string' && language.trim() ? language.trim() : 'English';

    const systemInstruction = `You are BriefReady's Smart Requirement Change Tracker.
Compare the ORIGINAL client request and the UPDATED client request for "${projectName || 'Project'}" (${projectType || 'Software'}).
Identify:
1. Newly Added requirements (quote verbatim evidence from the updated request).
2. Changed / Modified requirements (state what changed from previousState to newState, with verbatim evidence).
3. Removed / Dropped requirements (items present in the original request that were explicitly cancelled or dropped).
4. Scope Creep & Impact Assessment: clearly explain how these changes affect effort, timeline, budget, or complexity, and assign an overall riskLevel (Low, Medium, High, Critical).
5. Recommended clarification questions triggered by the updated requirements.
Write all summaries and notes in ${cleanLang}.`;

    const response = await generateStructuredJson(ai, {
      contents: `Original Client Request:\n"""\n${previousRequest.trim()}\n"""\n\nPreviously Confirmed Requirements:\n${JSON.stringify(existingConfirmed).slice(0, 4000)}\n\nUpdated Client Request:\n"""\n${updatedRequest.trim()}\n"""`,
      systemInstruction,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          addedItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                evidence: { type: Type.STRING },
                impactLevel: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
              },
              required: ['title', 'description', 'evidence', 'impactLevel'],
            },
          },
          changedItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                previousState: { type: Type.STRING },
                newState: { type: Type.STRING },
                evidence: { type: Type.STRING },
                impactNote: { type: Type.STRING },
              },
              required: ['title', 'previousState', 'newState', 'evidence', 'impactNote'],
            },
          },
          removedItems: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                previousEvidence: { type: Type.STRING },
                impactNote: { type: Type.STRING },
              },
              required: ['title', 'previousEvidence', 'impactNote'],
            },
          },
          scopeImpact: { type: Type.STRING },
          riskLevel: { type: Type.STRING, enum: ['Low', 'Medium', 'High', 'Critical'] },
          recommendedQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                priority: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
                category: { type: Type.STRING },
                question: { type: Type.STRING },
                targetGapTitle: { type: Type.STRING },
              },
              required: ['priority', 'category', 'question', 'targetGapTitle'],
            },
          },
        },
        required: [
          'summary',
          'addedItems',
          'changedItems',
          'removedItems',
          'scopeImpact',
          'riskLevel',
          'recommendedQuestions',
        ],
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({ error: 'Empty response received from Gemini AI.' });
    }
    const parsed = JSON.parse(rawText);

    return res.json({
      summary: String(parsed.summary || '').slice(0, 2000),
      addedItems: sanitizeArray<Record<string, unknown>>(parsed.addedItems, 40).map((item) => ({
        title: String(item.title || '').slice(0, 200),
        description: String(item.description || '').slice(0, 800),
        evidence: String(item.evidence || '').slice(0, 500),
        impactLevel: (['High', 'Medium', 'Low'].includes(String(item.impactLevel))
          ? item.impactLevel
          : 'Medium') as 'High' | 'Medium' | 'Low',
      })),
      changedItems: sanitizeArray<Record<string, unknown>>(parsed.changedItems, 40).map((item) => ({
        title: String(item.title || '').slice(0, 200),
        previousState: String(item.previousState || '').slice(0, 500),
        newState: String(item.newState || '').slice(0, 500),
        evidence: String(item.evidence || '').slice(0, 500),
        impactNote: String(item.impactNote || '').slice(0, 600),
      })),
      removedItems: sanitizeArray<Record<string, unknown>>(parsed.removedItems, 40).map((item) => ({
        title: String(item.title || '').slice(0, 200),
        previousEvidence: String(item.previousEvidence || '').slice(0, 500),
        impactNote: String(item.impactNote || '').slice(0, 600),
      })),
      scopeImpact: String(parsed.scopeImpact || '').slice(0, 2000),
      riskLevel: (['Low', 'Medium', 'High', 'Critical'].includes(String(parsed.riskLevel))
        ? parsed.riskLevel
        : 'Medium') as 'Low' | 'Medium' | 'High' | 'Critical',
      recommendedQuestions: sanitizeArray<Record<string, unknown>>(
        parsed.recommendedQuestions,
        20
      ).map((q, idx) => ({
        id: makeId('chgq', idx),
        priority: (['High', 'Medium', 'Low'].includes(String(q.priority))
          ? q.priority
          : 'High') as 'High' | 'Medium' | 'Low',
        category: String(q.category || 'Scope Change').slice(0, 80),
        question: String(q.question || '').slice(0, 600),
        targetGapTitle: String(q.targetGapTitle || 'Updated Scope').slice(0, 200),
        answered: false,
        answer: '',
      })),
    });
  } catch (error) {
    return sendGeminiError(res, error);
  }
});

app.post('/api/risk-audit', async (req: Request, res: Response) => {
  try {
    const {
      projectName,
      projectType,
      language = 'English',
      clientRequest,
      overview,
      confirmedRequirements = [],
      unclearRequirements = [],
      missingDetails = [],
      timelineEstimate = '',
    } = req.body ?? {};

    if (typeof clientRequest !== 'string' || !clientRequest.trim()) {
      return res.status(400).json({ error: 'Project context is required for risk audit.' });
    }

    const ai = getGeminiClient();
    const cleanLang =
      typeof language === 'string' && language.trim() ? language.trim() : 'English';

    const systemInstruction = `You are BriefReady's Advanced Risk Analysis Engine.
Audit the current project state (including resolved vs unresolved gaps) for "${projectName || 'Project'}" (${projectType || 'Software'}).
Identify hidden project risks across Scope Creep, Timeline, Technical, and Communication dimensions, and suggest actionable pre-development mitigations in ${cleanLang}.`;

    const response = await generateStructuredJson(ai, {
      contents: JSON.stringify({
        projectName,
        projectType,
        clientRequest: clientRequest.slice(0, 8000),
        overview,
        confirmedRequirements,
        unresolvedUnclear: Array.isArray(unclearRequirements)
          ? unclearRequirements.filter((u: { resolved?: boolean }) => !u.resolved)
          : [],
        unresolvedMissing: Array.isArray(missingDetails)
          ? missingDetails.filter((m: { resolved?: boolean }) => !m.resolved)
          : [],
        timelineEstimate,
      }),
      systemInstruction,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          riskAnalysis: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  enum: ['Scope Creep', 'Timeline', 'Technical', 'Communication'],
                },
                severity: {
                  type: Type.STRING,
                  enum: ['Critical', 'High', 'Medium', 'Low'],
                },
                evidenceOrTrigger: { type: Type.STRING },
                impact: { type: Type.STRING },
                mitigation: { type: Type.STRING },
              },
              required: [
                'title',
                'category',
                'severity',
                'evidenceOrTrigger',
                'impact',
                'mitigation',
              ],
            },
          },
        },
        required: ['riskAnalysis'],
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return res.status(502).json({ error: 'Empty response received from Gemini AI.' });
    }
    const parsed = JSON.parse(rawText);

    return res.json({
      riskAnalysis: sanitizeArray<Record<string, unknown>>(parsed.riskAnalysis, 30).map(
        (item, idx) => ({
          id: makeId('risk', idx),
          title: String(item.title || 'Project Risk').slice(0, 200),
          category: (['Scope Creep', 'Timeline', 'Technical', 'Communication'].includes(
            String(item.category)
          )
            ? item.category
            : 'Scope Creep') as 'Scope Creep' | 'Timeline' | 'Technical' | 'Communication',
          severity: (['Critical', 'High', 'Medium', 'Low'].includes(String(item.severity))
            ? item.severity
            : 'Medium') as 'Critical' | 'High' | 'Medium' | 'Low',
          evidenceOrTrigger: String(item.evidenceOrTrigger || '').slice(0, 500),
          impact: String(item.impact || '').slice(0, 800),
          mitigation: String(item.mitigation || '').slice(0, 800),
          mitigated: false,
        })
      ),
    });
  } catch (error) {
    return sendGeminiError(res, error);
  }
});

// Prevent any unknown /api/* route from falling through to HTML SPA fallback
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build artifacts not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BriefReady server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
