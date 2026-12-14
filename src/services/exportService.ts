import { jsPDF } from 'jspdf';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import type { ProjectData } from '../types';

function formatBriefAsPlainText(project: ProjectData): string {
  const lines: string[] = [];
  lines.push(`BRIEFREADY - PROJECT CLARITY BRIEF`);
  lines.push(`${project.name} (v${project.version})`);
  lines.push(`Type: ${project.projectType} | Language: ${project.language} | Status: ${project.status}`);
  lines.push('');
  lines.push('1. PROJECT OVERVIEW');
  lines.push(project.overview || 'TBC');
  lines.push('');
  lines.push('2. PROJECT OBJECTIVES');
  project.objectives.forEach((o, i) => lines.push(`${i + 1}. ${o}`));
  lines.push('');
  lines.push('3. CONFIRMED REQUIREMENTS (EVIDENCE-LINKED)');
  project.confirmedRequirements.forEach((r, i) => {
    lines.push(`${i + 1}. ${r.title}: ${r.description}`);
    if (r.evidence) lines.push(`   Evidence: "${r.evidence}"`);
  });
  lines.push('');
  lines.push('4. UNCLEAR & MISSING ITEMS (TO BE CONFIRMED)');
  project.tbcItems.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
  lines.push('');
  lines.push('5. DELIVERABLES CHECKLIST');
  project.deliverables.forEach((d) => {
    lines.push(`[${d.completed ? 'x' : ' '}] ${d.title} (${d.status}) - ${d.description}`);
  });
  lines.push('');
  lines.push('6. CLIENT CLARIFICATION QUESTIONS');
  project.clarificationQuestions.forEach((q, i) => {
    lines.push(`${i + 1}. [${q.priority}] ${q.question}`);
    if (q.answered && q.answer) lines.push(`   Answer: ${q.answer}`);
  });
  lines.push('');
  lines.push('7. RISK ANALYSIS & MITIGATION');
  project.riskAnalysis.forEach((r, i) => {
    lines.push(`${i + 1}. [${r.severity} · ${r.category}] ${r.title}`);
    lines.push(`   Impact: ${r.impact}`);
    lines.push(`   Mitigation: ${r.mitigation}`);
  });
  lines.push('');
  lines.push('8. TIMELINE & RESPONSIBILITIES');
  lines.push(`Timeline: ${project.timelineEstimate}`);
  lines.push('Client Responsibilities:');
  project.responsibilities.clientResponsibilities.forEach((c) => lines.push(`- ${c}`));
  lines.push('Team Responsibilities:');
  project.responsibilities.teamResponsibilities.forEach((t) => lines.push(`- ${t}`));
  lines.push('Acceptance Criteria:');
  project.responsibilities.acceptanceCriteria.forEach((a) => lines.push(`- ${a}`));
  return lines.join('\n');
}

export function buildClientQuestionsMessage(project: ProjectData): string {
  const openQuestions = project.clarificationQuestions.filter((q) => !q.answered);
  const list = openQuestions.length > 0 ? openQuestions : project.clarificationQuestions;
  const lines = [
    `Hi,`,
    ``,
    `Thank you for sharing your request for "${project.name}". Before we begin development, we'd love to clarify a few details so our deliverables match your exact expectations:`,
    ``,
    ...list.map((q, i) => `${i + 1}. [${q.priority} Priority · ${q.category}] ${q.question}`),
    ``,
    `Once confirmed, we will lock in the project brief and timeline. Looking forward to your feedback!`,
  ];
  return lines.join('\n');
}

export function buildChecklistText(project: ProjectData): string {
  const lines = [
    `${project.name} — Requirements & Deliverables Checklist`,
    ``,
    ...project.deliverables.map(
      (d) => `- [${d.completed ? 'x' : ' '}] ${d.title} (${d.status}): ${d.description}`
    ),
  ];
  return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function getPlainBriefText(project: ProjectData): string {
  return formatBriefAsPlainText(project);
}

export function exportProjectToPdf(project: ProjectData): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 54;

  const ensureSpace = (needed = 24) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const writeHeading = (text: string) => {
    ensureSpace(34);
    y += 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(text, margin, y);
    y += 16;
  };

  const writeBody = (text: string, indent = 0, muted = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(muted ? 100 : 30, muted ? 116 : 41, muted ? 139 : 59);
    const wrapped = doc.splitTextToSize(text, maxWidth - indent) as string[];
    wrapped.forEach((line) => {
      ensureSpace(16);
      doc.text(line, margin + indent, y);
      y += 14;
    });
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(37, 99, 235);
  doc.text('BRIEFREADY · PROJECT CLARITY BRIEF', margin, y);
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(15, 23, 42);
  const titleLines = doc.splitTextToSize(project.name, maxWidth) as string[];
  titleLines.forEach((line) => {
    doc.text(line, margin, y);
    y += 24;
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Type: ${project.projectType}  |  Language: ${project.language}  |  Version: v${project.version}  |  Status: ${project.status}`,
    margin,
    y
  );
  y += 20;

  writeHeading('1. Project Overview');
  writeBody(project.overview || 'TBC');

  if (project.objectives.length > 0) {
    writeHeading('2. Project Objectives');
    project.objectives.forEach((obj) => writeBody(`• ${obj}`, 8));
  }

  writeHeading('3. Confirmed Requirements (Evidence-Linked)');
  if (project.confirmedRequirements.length === 0) {
    writeBody('No requirements confirmed yet.', 8, true);
  } else {
    project.confirmedRequirements.forEach((req, idx) => {
      writeBody(`${idx + 1}. ${req.title} — ${req.description}`, 8);
      if (req.evidence) {
        writeBody(`Evidence: "${req.evidence}"`, 18, true);
      }
    });
  }

  writeHeading('4. Unresolved & Missing Information (TBC)');
  if (project.tbcItems.length === 0) {
    writeBody('All tracked items clarified.', 8, true);
  } else {
    project.tbcItems.forEach((tbc) => writeBody(`• ${tbc}`, 8));
  }

  writeHeading('5. Deliverables Checklist');
  project.deliverables.forEach((d) => {
    writeBody(`[${d.completed ? 'x' : ' '}] ${d.title} (${d.status})`, 8);
    if (d.description) writeBody(d.description, 20, true);
  });

  writeHeading('6. Client Clarification Questions');
  project.clarificationQuestions.forEach((q, idx) => {
    writeBody(`${idx + 1}. [${q.priority}] ${q.question}`, 8);
    if (q.answered && q.answer) {
      writeBody(`Resolved Answer: ${q.answer}`, 20, true);
    }
  });

  if (project.riskAnalysis.length > 0) {
    writeHeading('7. Risk Analysis & Mitigations');
    project.riskAnalysis.forEach((r, idx) => {
      writeBody(`${idx + 1}. [${r.severity} · ${r.category}] ${r.title}`, 8);
      writeBody(`Impact: ${r.impact}`, 18, true);
      writeBody(`Mitigation: ${r.mitigation}`, 18, true);
    });
  }

  writeHeading('8. Timeline & Responsibilities');
  writeBody(`Timeline: ${project.timelineEstimate || 'To Be Confirmed'}`, 8);
  project.responsibilities.clientResponsibilities.forEach((c) => writeBody(`Client: ${c}`, 8));
  project.responsibilities.teamResponsibilities.forEach((t) => writeBody(`Team: ${t}`, 8));
  project.responsibilities.acceptanceCriteria.forEach((a) => writeBody(`Acceptance: ${a}`, 8));

  const safeFile = project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project-brief';
  doc.save(`${safeFile}-briefready.pdf`);
}

export async function exportProjectToDocx(project: ProjectData): Promise<void> {
  const children: Paragraph[] = [
    new Paragraph({
      children: [
        new TextRun({
          text: 'BRIEFREADY · PROJECT CLARITY BRIEF',
          bold: true,
          size: 20,
          color: '1D4ED8',
        }),
      ],
      spacing: { after: 120 },
    }),
    new Paragraph({
      text: project.name,
      heading: HeadingLevel.TITLE,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Type: ${project.projectType}  |  Language: ${project.language}  |  Version: v${project.version}  |  Status: ${project.status}`,
          color: '64748B',
          size: 20,
        }),
      ],
      spacing: { after: 280 },
    }),
    new Paragraph({ text: '1. Project Overview', heading: HeadingLevel.HEADING_1 }),
    new Paragraph({ text: project.overview || 'TBC', spacing: { after: 200 } }),
    new Paragraph({ text: '2. Project Objectives', heading: HeadingLevel.HEADING_1 }),
    ...project.objectives.map(
      (o) => new Paragraph({ text: o, bullet: { level: 0 }, spacing: { after: 80 } })
    ),
    new Paragraph({
      text: '3. Confirmed Requirements (Evidence-Linked)',
      heading: HeadingLevel.HEADING_1,
    }),
    ...project.confirmedRequirements.flatMap((r, i) => [
      new Paragraph({
        children: [
          new TextRun({ text: `${i + 1}. ${r.title}: `, bold: true }),
          new TextRun({ text: r.description }),
        ],
        spacing: { after: 60 },
      }),
      ...(r.evidence
        ? [
            new Paragraph({
              children: [
                new TextRun({
                  text: `Evidence: "${r.evidence}"`,
                  italics: true,
                  color: '475569',
                }),
              ],
              spacing: { after: 120 },
            }),
          ]
        : []),
    ]),
    new Paragraph({ text: '4. Unresolved Items (TBC)', heading: HeadingLevel.HEADING_1 }),
    ...project.tbcItems.map(
      (t) => new Paragraph({ text: t, bullet: { level: 0 }, spacing: { after: 80 } })
    ),
    new Paragraph({ text: '5. Deliverables Checklist', heading: HeadingLevel.HEADING_1 }),
    ...project.deliverables.map(
      (d) =>
        new Paragraph({
          children: [
            new TextRun({
              text: `[${d.completed ? 'x' : ' '}] ${d.title} (${d.status}) — `,
              bold: true,
            }),
            new TextRun({ text: d.description }),
          ],
          spacing: { after: 80 },
        })
    ),
    new Paragraph({ text: '6. Client Clarification Questions', heading: HeadingLevel.HEADING_1 }),
    ...project.clarificationQuestions.map(
      (q, i) =>
        new Paragraph({
          text: `${i + 1}. [${q.priority}] ${q.question}${
            q.answered && q.answer ? ` (Answer: ${q.answer})` : ''
          }`,
          spacing: { after: 100 },
        })
    ),
    new Paragraph({ text: '7. Risk Analysis & Mitigations', heading: HeadingLevel.HEADING_1 }),
    ...project.riskAnalysis.map(
      (r, i) =>
        new Paragraph({
          children: [
            new TextRun({
              text: `${i + 1}. [${r.severity} · ${r.category}] ${r.title}: `,
              bold: true,
            }),
            new TextRun({ text: `${r.impact} | Mitigation: ${r.mitigation}` }),
          ],
          spacing: { after: 100 },
        })
    ),
    new Paragraph({ text: '8. Timeline & Responsibilities', heading: HeadingLevel.HEADING_1 }),
    new Paragraph({
      text: `Timeline: ${project.timelineEstimate || 'To Be Confirmed'}`,
      spacing: { after: 120 },
    }),
    ...project.responsibilities.clientResponsibilities.map(
      (c) => new Paragraph({ text: `Client: ${c}`, bullet: { level: 0 } })
    ),
    ...project.responsibilities.teamResponsibilities.map(
      (t) => new Paragraph({ text: `Team: ${t}`, bullet: { level: 0 } })
    ),
    ...project.responsibilities.acceptanceCriteria.map(
      (a) => new Paragraph({ text: `Acceptance Criteria: ${a}`, bullet: { level: 0 } })
    ),
  ];

  const wordDoc = new Document({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(wordDoc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeFile =
    project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
    'project-brief';
  a.href = url;
  a.download = `${safeFile}-briefready.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
