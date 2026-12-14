import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ProjectData, RiskItem, RiskSeverity } from '../types';

interface RiskAnalysisPanelProps {
  project: ProjectData;
  canEdit: boolean;
  isLocked: boolean;
  onToggleMitigated: (riskId: string) => void;
  onRunRiskAudit: () => Promise<void>;
  onAddMitigationToBrief: (risk: RiskItem) => void;
}

export const RiskAnalysisPanel: React.FC<RiskAnalysisPanelProps> = ({
  project,
  canEdit,
  isLocked,
  onToggleMitigated,
  onRunRiskAudit,
  onAddMitigationToBrief,
}) => {
  const [severityFilter, setSeverityFilter] = useState<'All' | RiskSeverity>('All');
  const [auditing, setAuditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredRisks = useMemo(() => {
    if (severityFilter === 'All') return project.riskAnalysis;
    return project.riskAnalysis.filter((r) => r.severity === severityFilter);
  }, [project.riskAnalysis, severityFilter]);

  const handleAudit = async () => {
    setAuditing(true);
    setError(null);
    try {
      await onRunRiskAudit();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run risk audit.');
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E6E0D6] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#1C1917]">Advanced Risk Analysis</h3>
          <p className="text-xs text-[#78716C] mt-0.5">
            AI-detected scope creep, timeline, technical, and communication risks with concrete
            mitigations before development begins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#EFEAE1] rounded-lg">
            {(['All', 'Critical', 'High', 'Medium', 'Low'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  severityFilter === sev
                    ? 'bg-white text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>

          {canEdit && !isLocked && (
            <button
              type="button"
              disabled={auditing}
              onClick={handleAudit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {auditing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Auditing Risks...
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  Re-run Risk Audit
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {filteredRisks.length === 0 ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-8 text-center space-y-2">
          <ShieldCheck className="w-7 h-7 text-emerald-600 mx-auto" />
          <p className="text-sm font-medium text-[#1C1917]">No risks in this severity filter</p>
          <p className="text-xs text-[#78716C]">
            Re-run the risk audit whenever you resolve requirements or update project scope.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRisks.map((risk) => (
            <div
              key={risk.id}
              className={`bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-3 ${
                risk.mitigated ? 'opacity-75' : ''
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        risk.severity === 'Critical' || risk.severity === 'High'
                          ? 'text-red-700'
                          : risk.severity === 'Medium'
                            ? 'text-amber-700'
                            : 'text-[#57534E]'
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {risk.severity} Risk
                    </span>
                    <span className="text-[#D6CFC4]">·</span>
                    <span className="text-[#57534E] font-medium">{risk.category}</span>
                    {risk.mitigated && (
                      <>
                        <span className="text-[#D6CFC4]">·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mitigated
                        </span>
                      </>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-[#1C1917]">{risk.title}</h4>
                </div>

                {canEdit && !isLocked && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onAddMitigationToBrief(risk)}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#A45A3D] hover:bg-[#F5F1EB] rounded-lg transition-colors whitespace-nowrap"
                    >
                      Add Mitigation to Checklist
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleMitigated(risk.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        risk.mitigated
                          ? 'border-[#E6E0D6] text-[#44403C] bg-[#FAF8F5] hover:bg-[#F1ECE4]'
                          : 'border-emerald-200 text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                      }`}
                    >
                      {risk.mitigated ? 'Reopen Risk' : 'Mark Mitigated'}
                    </button>
                  </div>
                )}
              </div>

              {risk.evidenceOrTrigger && (
                <p className="text-xs font-mono text-[#57534E] bg-[#FAF8F5] border border-[#E6E0D6] rounded-md px-3 py-2">
                  Trigger: “{risk.evidenceOrTrigger}”
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-semibold text-[#44403C] mb-0.5">Potential Impact</p>
                  <p className="text-[#57534E] leading-relaxed">{risk.impact}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#44403C] mb-0.5">Suggested Mitigation</p>
                  <p className="text-[#57534E] leading-relaxed">{risk.mitigation}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
