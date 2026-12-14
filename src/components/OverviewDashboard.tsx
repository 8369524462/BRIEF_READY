import React from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  FilePlus2,
  FolderOpen,
  HelpCircle,
  MailCheck,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ProjectData, ProjectInvite } from '../types';
import { EXAMPLE_TEMPLATES, type ExampleTemplate } from '../data/templates';

interface OverviewDashboardProps {
  user: User | null;
  projects: ProjectData[];
  invites: ProjectInvite[];
  onStartNew: (template?: ExampleTemplate) => void;
  onOpenProject: (project: ProjectData) => void;
  onAcceptInvite: (invite: ProjectInvite) => void;
  onDeclineInvite: (inviteId: string) => void;
  onSignIn: () => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  user,
  projects,
  invites,
  onStartNew,
  onOpenProject,
  onAcceptInvite,
  onDeclineInvite,
  onSignIn,
}) => {
  const totalOpenGaps = projects.reduce(
    (sum, p) =>
      sum +
      p.unclearRequirements.filter((u) => !u.resolved).length +
      p.missingDetails.filter((m) => !m.resolved).length,
    0
  );
  const totalHighRisks = projects.reduce(
    (sum, p) =>
      sum +
      p.riskAnalysis.filter(
        (r) => !r.mitigated && (r.severity === 'Critical' || r.severity === 'High')
      ).length,
    0
  );
  const approvedCount = projects.filter((p) => p.status === 'approved').length;

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E6E0D6] pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#1C1917]">
            From unclear requirements to clear project briefs
          </h1>
          <p className="text-sm text-[#78716C] max-w-2xl">
            Extract evidence-linked requirements, surface missing details before development starts,
            track scope updates, and collaborate with your team.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {!user && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-medium text-[#44403C] bg-white border border-[#E6E0D6] rounded-lg hover:bg-[#F5F1EB] transition-colors whitespace-nowrap"
            >
              Sign In to Sync
            </button>
          )}
          <button
            type="button"
            onClick={() => onStartNew()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New Analysis
          </button>
        </div>
      </div>

      {/* Key Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-4">
          <p className="text-xs font-medium text-[#78716C]">Tracked Projects</p>
          <p className="mt-1.5 text-2xl font-semibold text-[#1C1917] tabular-nums font-mono">
            {projects.length}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Owned and shared briefs</p>
        </div>
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-4">
          <p className="text-xs font-medium text-[#78716C]">Open Clarification Gaps</p>
          <p className="mt-1.5 text-2xl font-semibold text-amber-700 tabular-nums font-mono">
            {totalOpenGaps}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Unclear and missing items</p>
        </div>
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-4">
          <p className="text-xs font-medium text-[#78716C]">High / Critical Risks</p>
          <p className="mt-1.5 text-2xl font-semibold text-red-700 tabular-nums font-mono">
            {totalHighRisks}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Unmitigated project risks</p>
        </div>
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-4">
          <p className="text-xs font-medium text-[#78716C]">Approved Briefs</p>
          <p className="mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums font-mono">
            {approvedCount}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Locked for development</p>
        </div>
      </div>

      {/* Pending Team Collaboration Invites */}
      {invites.length > 0 && (
        <section className="bg-white border border-[#D8B8AA] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#A45A3D]">
            <MailCheck className="w-4 h-4 shrink-0" />
            <h2 className="text-sm font-semibold">
              Pending Team Collaboration Invitations ({invites.length})
            </h2>
          </div>
          <div className="divide-y divide-[#F1ECE4]">
            {invites.map((inv) => (
              <div
                key={inv.id}
                className="py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-[#1C1917]">{inv.projectName}</p>
                  <p className="text-xs text-[#78716C]">
                    Invited by {inv.invitedByName} · Role: {inv.role}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAcceptInvite(inv)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Accept Invite
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeclineInvite(inv.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F5F1EB] hover:bg-[#EAE3D8] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Projects */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#1C1917]">Recent Projects</h2>
          {projects.length > 0 && (
            <span className="text-xs text-[#78716C] tabular-nums">
              Showing {Math.min(projects.length, 5)} of {projects.length}
            </span>
          )}
        </div>

        {projects.length === 0 ? (
          <div className="bg-white border border-[#E6E0D6] rounded-xl p-8 text-center space-y-3">
            <FolderOpen className="w-8 h-8 text-[#A8A29E] mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#1C1917]">No analyzed projects yet</p>
              <p className="text-xs text-[#78716C] max-w-md mx-auto">
                Paste a client message or start from one of the project templates below to inspect
                confirmed requirements, missing details, and project risks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartNew()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors"
            >
              Analyse Your First Request
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#E6E0D6] rounded-xl divide-y divide-[#E6E0D6]">
            {projects.slice(0, 5).map((proj) => {
              const openUnclear = proj.unclearRequirements.filter((u) => !u.resolved).length;
              const openMissing = proj.missingDetails.filter((m) => !m.resolved).length;
              const openRisks = proj.riskAnalysis.filter((r) => !r.mitigated).length;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onOpenProject(proj)}
                  className="w-full text-left px-5 py-4 hover:bg-[#FAF8F5] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#1C1917] truncate">
                        {proj.name}
                      </span>
                      <span className="text-xs font-mono text-[#78716C] tabular-nums">
                        v{proj.version}
                      </span>
                    </div>
                    <p className="text-xs text-[#78716C]">
                      {proj.projectType} · {proj.language} · Owner: {proj.ownerName} ·{' '}
                      {proj.memberUids.length} member{proj.memberUids.length === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-xs shrink-0 tabular-nums">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {proj.confirmedRequirements.length} confirmed
                    </span>
                    <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                      <HelpCircle className="w-3.5 h-3.5" />
                      {openUnclear + openMissing} gaps
                    </span>
                    <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {openRisks} risks
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#A8A29E]" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Project Starter Templates */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-[#1C1917]">Starter Templates</h2>
          <p className="text-xs text-[#78716C]">
            Test BriefReady immediately with realistic client requests across common project types.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {EXAMPLE_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-white border border-[#E6E0D6] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#A45A3D]">{tpl.projectType}</p>
                <h3 className="text-sm font-semibold text-[#1C1917]">{tpl.projectName}</h3>
                <p className="text-xs text-[#57534E] line-clamp-2 leading-relaxed">
                  “{tpl.clientRequest}”
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#F1ECE4]">
                <span className="text-xs text-[#78716C] inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  Contains intentional gaps
                </span>
                <button
                  type="button"
                  onClick={() => onStartNew(tpl)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A45A3D] hover:text-[#8E4C32] whitespace-nowrap"
                >
                  Load Template
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
