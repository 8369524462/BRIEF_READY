import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  Check,
  History,
  Loader2,
  MinusCircle,
  Pencil,
  PlusCircle,
} from 'lucide-react';
import { EXAMPLE_TEMPLATES } from '../data/templates';
import { postJson } from '../services/apiClient';
import type { ChangeComparisonResponse, ProjectData, ProjectRevision } from '../types';

interface ChangeTrackerPanelProps {
  project: ProjectData;
  revisions: ProjectRevision[];
  canEdit: boolean;
  isLocked: boolean;
  onSaveRevision: (
    updatedRequest: string,
    comparison: ChangeComparisonResponse,
    applyToBrief: boolean
  ) => Promise<void>;
  onApplyExistingRevision: (revision: ProjectRevision) => Promise<void>;
}

export const ChangeTrackerPanel: React.FC<ChangeTrackerPanelProps> = ({
  project,
  revisions,
  canEdit,
  isLocked,
  onSaveRevision,
  onApplyExistingRevision,
}) => {
  const [updatedRequest, setUpdatedRequest] = useState('');
  const [comparing, setComparing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewDiff, setPreviewDiff] = useState<ChangeComparisonResponse | null>(null);

  const matchingSample = EXAMPLE_TEMPLATES.find(
    (t) =>
      t.projectName.toLowerCase() === project.name.toLowerCase() ||
      t.projectType === project.projectType
  );

  const handleCompare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (updatedRequest.trim().length < 5) {
      setError('Please enter the updated client message (at least 5 characters).');
      return;
    }
    setError(null);
    setComparing(true);
    try {
      const data = await postJson<ChangeComparisonResponse>('/api/compare-changes', {
        projectName: project.name,
        projectType: project.projectType,
        language: project.language,
        previousRequest: project.clientRequest,
        updatedRequest: updatedRequest.trim(),
        existingConfirmed: project.confirmedRequirements,
      });
      setPreviewDiff(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compare requirements.');
    } finally {
      setComparing(false);
    }
  };

  const handleRecord = async (applyToBrief: boolean) => {
    if (!previewDiff) return;
    setApplying(true);
    setError(null);
    try {
      await onSaveRevision(updatedRequest.trim(), previewDiff, applyToBrief);
      setPreviewDiff(null);
      setUpdatedRequest('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save revision.');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#1C1917]">
              Smart Requirement Change Tracker
            </h3>
            <p className="text-xs text-[#78716C] mt-0.5">
              Compare the baseline client request (v{project.version}) with a new follow-up message
              to detect added, modified, or removed requirements and scope changes.
            </p>
          </div>
          {matchingSample && (
            <button
              type="button"
              onClick={() => setUpdatedRequest(matchingSample.sampleFollowUp)}
              className="px-3 py-1.5 text-xs font-medium text-[#A45A3D] bg-[#F5F1EB] hover:bg-[#EAE3D8] border border-[#E6E0D6] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Load Sample Client Update
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#78716C]">
              Current Baseline Request (v{project.version})
            </label>
            <div className="p-3.5 text-xs text-[#44403C] bg-[#FAF8F5] border border-[#E6E0D6] rounded-lg max-h-48 overflow-y-auto leading-relaxed whitespace-pre-wrap">
              {project.clientRequest}
            </div>
          </div>

          <form onSubmit={handleCompare} className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="updated-request-input"
                className="text-xs font-medium text-[#57534E]"
              >
                Updated Client Message
              </label>
              <span className="text-xs font-mono tabular-nums text-[#78716C]">
                {updatedRequest.length.toLocaleString()} / 20,000
              </span>
            </div>
            <textarea
              id="updated-request-input"
              rows={6}
              maxLength={20000}
              value={updatedRequest}
              onChange={(e) => setUpdatedRequest(e.target.value)}
              placeholder="Paste the client's follow-up email, scope revision, or new chat instructions..."
              className="w-full p-3 text-xs text-[#1C1917] bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D] resize-y"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={comparing}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {comparing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Comparing Scope...
                  </>
                ) : (
                  <>
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    Compare & Track Changes
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {previewDiff && (
          <div className="pt-4 border-t border-[#E6E0D6] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#78716C]">
                  Comparison Result · Scope Risk:{' '}
                  <span
                    className={`font-semibold ${
                      previewDiff.riskLevel === 'Critical' || previewDiff.riskLevel === 'High'
                        ? 'text-red-700'
                        : previewDiff.riskLevel === 'Medium'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    {previewDiff.riskLevel}
                  </span>
                </p>
                <p className="text-sm font-medium text-[#1C1917] mt-1">{previewDiff.summary}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={applying}
                  onClick={() => handleRecord(false)}
                  className="px-3 py-1.5 text-xs font-medium text-[#44403C] bg-[#F5F1EB] hover:bg-[#EAE3D8] rounded-lg transition-colors whitespace-nowrap"
                >
                  Log Revision Only
                </button>
                {canEdit && !isLocked && (
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() => handleRecord(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors whitespace-nowrap"
                  >
                    {applying ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    Apply Changes to Brief
                  </button>
                )}
              </div>
            </div>

            <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-[#1C1917]">
              <span className="font-semibold text-amber-900">Scope Impact: </span>
              {previewDiff.scopeImpact}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                  <PlusCircle className="w-3.5 h-3.5" />
                  Newly Added ({previewDiff.addedItems.length})
                </p>
                {previewDiff.addedItems.length === 0 ? (
                  <p className="text-xs text-[#78716C]">No newly added requirements detected.</p>
                ) : (
                  <div className="space-y-2">
                    {previewDiff.addedItems.map((item, idx) => (
                      <div key={idx} className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg text-xs space-y-1">
                        <p className="font-semibold text-[#1C1917]">
                          {item.title} · {item.impactLevel} Impact
                        </p>
                        <p className="text-[#44403C]">{item.description}</p>
                        <p className="font-mono text-[11px] text-[#78716C]">“{item.evidence}”</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-amber-800 flex items-center gap-1.5">
                  <Pencil className="w-3.5 h-3.5" />
                  Changed ({previewDiff.changedItems.length})
                </p>
                {previewDiff.changedItems.length === 0 ? (
                  <p className="text-xs text-[#78716C]">No modified requirements detected.</p>
                ) : (
                  <div className="space-y-2">
                    {previewDiff.changedItems.map((item, idx) => (
                      <div key={idx} className="p-3 bg-amber-50/60 border border-amber-200 rounded-lg text-xs space-y-1">
                        <p className="font-semibold text-[#1C1917]">{item.title}</p>
                        <p className="text-[#57534E]">
                          <span className="line-through">{item.previousState}</span> →{' '}
                          <span className="font-medium text-[#1C1917]">{item.newState}</span>
                        </p>
                        <p className="text-[#44403C]">{item.impactNote}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-red-800 flex items-center gap-1.5">
                  <MinusCircle className="w-3.5 h-3.5" />
                  Removed ({previewDiff.removedItems.length})
                </p>
                {previewDiff.removedItems.length === 0 ? (
                  <p className="text-xs text-[#78716C]">No removed requirements detected.</p>
                ) : (
                  <div className="space-y-2">
                    {previewDiff.removedItems.map((item, idx) => (
                      <div key={idx} className="p-3 bg-red-50/60 border border-red-200 rounded-lg text-xs space-y-1">
                        <p className="font-semibold text-[#1C1917]">{item.title}</p>
                        <p className="text-[#44403C]">{item.impactNote}</p>
                        <p className="font-mono text-[11px] text-[#78716C]">
                          Previously: “{item.previousEvidence}”
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Revision History */}
      <div className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#1C1917]">
          <History className="w-4 h-4 text-[#78716C]" />
          <h4 className="text-sm font-semibold">Requirement Change History ({revisions.length})</h4>
        </div>

        {revisions.length === 0 ? (
          <p className="text-xs text-[#78716C]">
            No requirement revisions logged yet. Compare a follow-up client message above to track
            scope evolution.
          </p>
        ) : (
          <div className="divide-y divide-[#EFEAE1]">
            {revisions.map((rev) => (
              <div key={rev.id} className="py-3.5 first:pt-1 last:pb-0 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs text-[#57534E]">
                    <span className="font-mono font-semibold text-[#1C1917] tabular-nums">
                      v{rev.version}
                    </span>
                    {' · '}
                    <span>By {rev.authorName}</span>
                    {' · '}
                    <span
                      className={`font-medium ${
                        rev.riskLevel === 'Critical' || rev.riskLevel === 'High'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {rev.riskLevel} Risk
                    </span>
                    {' · '}
                    <span className={rev.applied ? 'text-emerald-700 font-medium' : 'text-[#78716C]'}>
                      {rev.applied ? 'Applied to brief' : 'Logged only'}
                    </span>
                  </div>
                  {!rev.applied && canEdit && !isLocked && (
                    <button
                      type="button"
                      onClick={() => onApplyExistingRevision(rev)}
                      className="text-xs font-semibold text-[#A45A3D] hover:text-[#8E4C32] whitespace-nowrap"
                    >
                      Apply to Brief
                    </button>
                  )}
                </div>
                <p className="text-sm font-medium text-[#1C1917]">{rev.summary}</p>
                <p className="text-xs text-[#57534E] flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{rev.scopeImpact}</span>
                </p>
                <div className="flex flex-wrap gap-4 text-xs font-mono tabular-nums text-[#57534E]">
                  <span className="text-emerald-700">+{rev.addedItems.length} added</span>
                  <span className="text-amber-700">~{rev.changedItems.length} changed</span>
                  <span className="text-red-700">-{rev.removedItems.length} removed</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
