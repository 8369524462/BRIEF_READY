import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  HelpCircle,
  Lock,
  Loader2,
  Plus,
  Save,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  ChangeComparisonResponse,
  ConfirmedRequirement,
  DeliverableItem,
  MemberRole,
  PriorityLevel,
  ProjectComment,
  ProjectData,
  ProjectMember,
  ProjectRevision,
  RiskItem,
} from '../types';
import {
  buildChecklistText,
  buildClientQuestionsMessage,
  copyTextToClipboard,
  exportProjectToDocx,
  exportProjectToPdf,
  getPlainBriefText,
} from '../services/exportService';
import { postJson } from '../services/apiClient';
import { RiskAnalysisPanel } from './RiskAnalysisPanel';
import { ChangeTrackerPanel } from './ChangeTrackerPanel';
import { CollaborationPanel } from './CollaborationPanel';

export type WorkspaceTab =
  | 'overview'
  | 'confirmed'
  | 'unclear'
  | 'missing'
  | 'gaps'
  | 'deliverables'
  | 'questions'
  | 'risks'
  | 'changes'
  | 'team';

interface ProjectWorkspaceProps {
  project: ProjectData;
  members: ProjectMember[];
  revisions: ProjectRevision[];
  comments: ProjectComment[];
  currentUserId: string | null;
  isSavedInCloud: boolean;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  onChangeProject: (updated: ProjectData) => void;
  onSaveProject: () => Promise<void>;
  onReopenApproved: () => Promise<void>;
  onSignIn: () => void;
  onInviteMember: (email: string, role: 'editor' | 'reviewer') => Promise<void>;
  onUpdateRole: (uid: string, role: MemberRole) => Promise<void>;
  onRemoveMember: (uid: string) => Promise<void>;
  onAddComment: (section: string, targetLabel: string, body: string) => Promise<void>;
  onToggleCommentResolved: (commentId: string, resolved: boolean) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onSaveRevision: (
    updatedRequest: string,
    comparison: ChangeComparisonResponse,
    applyToBrief: boolean
  ) => Promise<void>;
  onApplyExistingRevision: (revision: ProjectRevision) => Promise<void>;
}

export const ProjectWorkspace: React.FC<ProjectWorkspaceProps> = ({
  project,
  members,
  revisions,
  comments,
  currentUserId,
  isSavedInCloud,
  hasUnsavedChanges,
  isSaving,
  onChangeProject,
  onSaveProject,
  onReopenApproved,
  onSignIn,
  onInviteMember,
  onUpdateRole,
  onRemoveMember,
  onAddComment,
  onToggleCommentResolved,
  onDeleteComment,
  onSaveRevision,
  onApplyExistingRevision,
}) => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [isEditingBrief, setIsEditingBrief] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All');
  const [toast, setToast] = useState<string | null>(null);

  const [resolvingGapId, setResolvingGapId] = useState<string | null>(null);
  const [resolutionText, setResolutionText] = useState('');

  const [newConfirmedTitle, setNewConfirmedTitle] = useState('');
  const [newDeliverableTitle, setNewDeliverableTitle] = useState('');
  const [newDeliverableStatus, setNewDeliverableStatus] = useState<
    'Confirmed' | 'Suggested · Confirm with client'
  >('Suggested · Confirm with client');
  const [editingDeliverableId, setEditingDeliverableId] = useState<string | null>(null);
  const [editingDeliverableText, setEditingDeliverableText] = useState('');
  const [newObjective, setNewObjective] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const currentMember = members.find((m) => m.uid === currentUserId);
  const isOwner = !currentUserId || !isSavedInCloud || project.ownerId === currentUserId;
  const canEdit =
    !currentUserId ||
    !isSavedInCloud ||
    isOwner ||
    currentMember?.role === 'owner' ||
    currentMember?.role === 'editor';
  const isLocked = project.status === 'approved';

  const openUnclearCount = project.unclearRequirements.filter((u) => !u.resolved).length;
  const openMissingCount = project.missingDetails.filter((m) => !m.resolved).length;
  const openRiskCount = project.riskAnalysis.filter((r) => !r.mitigated).length;

  const filteredUnclear = useMemo(() => {
    if (priorityFilter === 'All') return project.unclearRequirements;
    return project.unclearRequirements.filter((u) => u.priority === priorityFilter);
  }, [project.unclearRequirements, priorityFilter]);

  const filteredMissing = useMemo(() => {
    if (priorityFilter === 'All') return project.missingDetails;
    return project.missingDetails.filter((m) => m.priority === priorityFilter);
  }, [project.missingDetails, priorityFilter]);

  const handleResolveUnclear = (id: string) => {
    const answer = resolutionText.trim();
    if (!answer) return;
    const target = project.unclearRequirements.find((u) => u.id === id);
    if (!target) return;

    const updatedUnclear = project.unclearRequirements.map((u) =>
      u.id === id ? { ...u, resolved: true, resolutionNote: answer } : u
    );
    const promoted: ConfirmedRequirement = {
      id: `conf_res_${Date.now()}`,
      title: target.title,
      description: answer,
      evidence: `Clarified from "${target.phrase}": ${answer}`,
    };
    const updatedTbc = project.tbcItems.filter(
      (t) => !t.toLowerCase().includes(target.title.toLowerCase())
    );
    onChangeProject({
      ...project,
      unclearRequirements: updatedUnclear,
      confirmedRequirements: [...project.confirmedRequirements, promoted],
      tbcItems: updatedTbc,
      status: project.status === 'draft' ? 'in_review' : project.status,
    });
    setResolvingGapId(null);
    setResolutionText('');
    showToast('Clarification recorded and added to Confirmed Requirements.');
  };

  const handleResolveMissing = (id: string) => {
    const answer = resolutionText.trim();
    if (!answer) return;
    const target = project.missingDetails.find((m) => m.id === id);
    if (!target) return;

    const updatedMissing = project.missingDetails.map((m) =>
      m.id === id ? { ...m, resolved: true, resolutionNote: answer } : m
    );
    const promoted: ConfirmedRequirement = {
      id: `conf_miss_${Date.now()}`,
      title: `${target.category}: ${target.title}`,
      description: answer,
      evidence: `Client clarification: ${answer}`,
    };
    const updatedTbc = project.tbcItems.filter(
      (t) => !t.toLowerCase().includes(target.title.toLowerCase())
    );
    onChangeProject({
      ...project,
      missingDetails: updatedMissing,
      confirmedRequirements: [...project.confirmedRequirements, promoted],
      tbcItems: updatedTbc,
      status: project.status === 'draft' ? 'in_review' : project.status,
    });
    setResolvingGapId(null);
    setResolutionText('');
    showToast('Missing detail resolved and moved to Confirmed Requirements.');
  };

  const handleToggleDeliverable = (id: string) => {
    if (!canEdit || isLocked) return;
    onChangeProject({
      ...project,
      deliverables: project.deliverables.map((d) =>
        d.id === id ? { ...d, completed: !d.completed } : d
      ),
    });
  };

  const handleAddDeliverable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeliverableTitle.trim() || !canEdit || isLocked) return;
    const item: DeliverableItem = {
      id: `deliv_${Date.now()}`,
      title: newDeliverableTitle.trim(),
      description: 'Added during brief review.',
      status: newDeliverableStatus,
      completed: false,
    };
    onChangeProject({
      ...project,
      deliverables: [...project.deliverables, item],
    });
    setNewDeliverableTitle('');
  };

  const handleAddConfirmed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newConfirmedTitle.trim() || !canEdit || isLocked) return;
    const item: ConfirmedRequirement = {
      id: `conf_${Date.now()}`,
      title: newConfirmedTitle.trim(),
      description: newConfirmedTitle.trim(),
      evidence: 'Added manually in project brief review',
    };
    onChangeProject({
      ...project,
      confirmedRequirements: [...project.confirmedRequirements, item],
    });
    setNewConfirmedTitle('');
  };

  const handleRunRiskAudit = async () => {
    const data = await postJson<{ riskAnalysis?: RiskItem[] }>('/api/risk-audit', {
      projectName: project.name,
      projectType: project.projectType,
      language: project.language,
      clientRequest: project.clientRequest,
      overview: project.overview,
      confirmedRequirements: project.confirmedRequirements,
      unclearRequirements: project.unclearRequirements,
      missingDetails: project.missingDetails,
      timelineEstimate: project.timelineEstimate,
    });
    onChangeProject({
      ...project,
      riskAnalysis: data.riskAnalysis || [],
    });
    showToast('Risk analysis updated based on current brief state.');
  };

  const handleAddMitigationToChecklist = (risk: RiskItem) => {
    if (!canEdit || isLocked) return;
    const item: DeliverableItem = {
      id: `deliv_risk_${Date.now()}`,
      title: `Mitigation: ${risk.title}`,
      description: risk.mitigation,
      status: 'Suggested · Confirm with client',
      completed: false,
    };
    onChangeProject({
      ...project,
      deliverables: [...project.deliverables, item],
    });
    showToast('Mitigation added to Deliverables Checklist.');
  };

  const handleCopy = async (text: string, label: string) => {
    const ok = await copyTextToClipboard(text);
    showToast(ok ? `${label} copied to clipboard.` : 'Unable to access clipboard.');
  };

  const formattedDate = useMemo(() => {
    const sec = (project.updatedAt as { seconds?: number })?.seconds;
    const d = sec ? new Date(sec * 1000) : new Date();
    return d.toLocaleDateString();
  }, [project.updatedAt]);

  const tabs: { id: WorkspaceTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'confirmed', label: 'Confirmed', count: project.confirmedRequirements.length },
    { id: 'unclear', label: 'Unclear', count: openUnclearCount },
    { id: 'missing', label: 'Missing', count: openMissingCount },
    { id: 'deliverables', label: 'Deliverables', count: project.deliverables.length },
    { id: 'questions', label: 'Questions', count: project.clarificationQuestions.length },
    { id: 'risks', label: 'Risks', count: openRiskCount },
    { id: 'changes', label: 'Changes', count: revisions.length },
    { id: 'team', label: 'Team', count: members.length || project.memberUids.length || 1 },
  ];

  return (
    <div className="max-w-4xl mx-auto px-6 py-7 space-y-5">
      {/* Project Header matching PDF pages 7-8 */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="text-xs text-[#78716C] font-mono tabular-nums">
            {project.projectType} · {formattedDate} · v{project.version} · {project.language}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-[#1C1917]">{project.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!currentUserId ? (
            <button
              type="button"
              onClick={onSignIn}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors whitespace-nowrap"
            >
              Sign in to Save & Collaborate
            </button>
          ) : (
            canEdit &&
            !isLocked &&
            hasUnsavedChanges && (
              <button
                type="button"
                disabled={isSaving}
                onClick={onSaveProject}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1C1917] hover:bg-[#292524] rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {isSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save Changes
              </button>
            )
          )}

          {canEdit && !isLocked && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('overview');
                setIsEditingBrief((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors whitespace-nowrap"
            >
              {isEditingBrief ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
              {isEditingBrief ? 'Preview Brief' : 'Edit Brief'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              exportProjectToPdf(project);
              showToast('PDF project brief downloaded.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#44403C] bg-white border border-[#E6E0D6] hover:bg-[#F5F1EB] rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>

          <button
            type="button"
            onClick={async () => {
              await exportProjectToDocx(project);
              showToast('DOCX project brief downloaded.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#44403C] bg-white border border-[#E6E0D6] hover:bg-[#F5F1EB] rounded-lg transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" />
            DOCX
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="px-4 py-2.5 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2"
        >
          <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {isLocked && (
        <div className="px-4 py-3 text-xs bg-emerald-50 border border-emerald-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-emerald-900 font-medium flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-700 shrink-0" />
            This brief is marked Approved and locked from edits.
          </span>
          {isOwner && (
            <button
              type="button"
              onClick={onReopenApproved}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 hover:bg-emerald-100 rounded-md whitespace-nowrap"
            >
              <Unlock className="w-3.5 h-3.5" />
              Reopen for Edits
            </button>
          )}
        </div>
      )}

      {/* Collapsible Original Client Request */}
      <div className="bg-white border border-[#E6E0D6] rounded-xl">
        <button
          type="button"
          onClick={() => setRequestOpen((v) => !v)}
          className="w-full px-5 py-3 flex items-center justify-between text-xs font-medium text-[#57534E] hover:bg-[#FAF8F5] rounded-xl transition-colors"
        >
          <span>Original Client Request</span>
          {requestOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {requestOpen && (
          <div className="px-5 pb-4 pt-2 border-t border-[#F1ECE4] text-sm text-[#44403C] leading-relaxed whitespace-pre-wrap">
            {project.clientRequest}
          </div>
        )}
      </div>

      {/* Horizontal Tabs matching PDF pages 7-8 */}
      <div className="border-b border-[#E6E0D6] overflow-x-auto">
        <nav className="flex items-center gap-5 min-w-max" aria-label="Project sections">
          {tabs.map((tab) => {
            const active =
              activeTab === tab.id ||
              (activeTab === 'gaps' && (tab.id === 'unclear' || tab.id === 'missing'));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  active && activeTab !== 'gaps'
                    ? 'border-[#A45A3D] text-[#1C1917]'
                    : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className="font-mono tabular-nums text-[11px] text-[#78716C]">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* TAB 1: OVERVIEW & BRIEF EDITOR (Matching PDF page 9) */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E6E0D6] rounded-xl px-4 py-2.5">
            <button
              type="button"
              onClick={() => canEdit && !isLocked && setIsEditingBrief((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
            >
              {isEditingBrief ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{isEditingBrief ? 'Editing' : 'Preview'}</span>
            </button>
            <div className="flex flex-wrap items-center gap-2">
              {currentUserId && canEdit && !isLocked && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={onSaveProject}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-md transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
              )}
              <button
                type="button"
                onClick={() => handleCopy(getPlainBriefText(project), 'Project brief')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#44403C] bg-white border border-[#E6E0D6] hover:bg-[#F5F1EB] rounded-md transition-colors whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
              <button
                type="button"
                onClick={() => handleCopy(buildChecklistText(project), 'Checklist')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#44403C] bg-white border border-[#E6E0D6] hover:bg-[#F5F1EB] rounded-md transition-colors whitespace-nowrap"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Checklist
              </button>
              <button
                type="button"
                onClick={() => {
                  exportProjectToPdf(project);
                  showToast('PDF project brief downloaded.');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#44403C] bg-white border border-[#E6E0D6] hover:bg-[#F5F1EB] rounded-md transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export PDF
              </button>
              <button
                type="button"
                onClick={async () => {
                  await exportProjectToDocx(project);
                  showToast('DOCX project brief downloaded.');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#44403C] bg-white border border-[#E6E0D6] hover:bg-[#F5F1EB] rounded-md transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                Export DOCX
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E6E0D6] rounded-xl p-6 space-y-6">
            <div>
              <h2 className="text-2xl font-semibold text-[#1C1917]">{project.name}</h2>
              <p className="text-xs text-[#78716C] mt-1 font-mono tabular-nums">
                {project.projectType} · Updated {formattedDate} · Status: {project.status.replace('_', ' ')}
              </p>
            </div>

            <section className="space-y-2 pt-4 border-t border-[#EFEAE1]">
              <h3 className="text-sm font-semibold text-[#1C1917]">Project Overview</h3>
              {isEditingBrief && canEdit && !isLocked ? (
                <textarea
                  rows={4}
                  maxLength={5000}
                  value={project.overview}
                  onChange={(e) => onChangeProject({ ...project, overview: e.target.value })}
                  className="w-full p-3 text-sm text-[#292524] bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                />
              ) : (
                <p className="text-sm text-[#44403C] leading-relaxed">{project.overview}</p>
              )}
            </section>

            <section className="space-y-2 pt-4 border-t border-[#EFEAE1]">
              <h3 className="text-sm font-semibold text-[#1C1917]">Project Objectives</h3>
              <ul className="space-y-1.5 text-sm text-[#44403C]">
                {project.objectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start justify-between gap-2">
                    <span>• {obj}</span>
                    {isEditingBrief && canEdit && !isLocked && (
                      <button
                        type="button"
                        onClick={() =>
                          onChangeProject({
                            ...project,
                            objectives: project.objectives.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-[#A8A29E] hover:text-red-600 p-0.5"
                        aria-label="Delete objective"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {isEditingBrief && canEdit && !isLocked && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newObjective}
                    onChange={(e) => setNewObjective(e.target.value)}
                    placeholder="Add project objective..."
                    className="flex-1 px-3 py-1.5 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newObjective.trim()) return;
                      onChangeProject({
                        ...project,
                        objectives: [...project.objectives, newObjective.trim()],
                      });
                      setNewObjective('');
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#A45A3D] rounded-lg"
                  >
                    + Add
                  </button>
                </div>
              )}
            </section>

            <section className="space-y-2.5 pt-4 border-t border-[#EFEAE1]">
              <h3 className="text-sm font-semibold text-[#1C1917]">Requirements (Confirmed)</h3>
              {project.confirmedRequirements.length === 0 ? (
                <p className="text-xs text-[#78716C]">
                  No confirmed requirements yet. Resolve unclear or missing gaps to confirm items.
                </p>
              ) : (
                <div className="divide-y divide-[#F1ECE4]">
                  {project.confirmedRequirements.map((req) => (
                    <div key={req.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="space-y-0.5 text-xs">
                        <p className="font-medium text-[#1C1917]">
                          {req.title}{' '}
                          {req.evidence && (
                            <span className="font-normal text-[#78716C]">
                              (Evidence: “{req.evidence}”)
                            </span>
                          )}
                        </p>
                      </div>
                      {canEdit && !isLocked && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeProject({
                              ...project,
                              confirmedRequirements: project.confirmedRequirements.filter(
                                (r) => r.id !== req.id
                              ),
                            })
                          }
                          className="p-1 text-[#A8A29E] hover:text-red-600 shrink-0"
                          aria-label={`Remove ${req.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {canEdit && !isLocked && (
                <form onSubmit={handleAddConfirmed} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newConfirmedTitle}
                    onChange={(e) => setNewConfirmedTitle(e.target.value)}
                    placeholder="Add confirmed requirement..."
                    className="flex-1 px-3 py-1.5 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#44403C] bg-white border border-[#E6E0D6] hover:bg-[#F5F1EB] rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </form>
              )}
            </section>

            <section className="space-y-2 pt-4 border-t border-[#EFEAE1]">
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Unresolved Details (To Be Confirmed — TBC)
              </h3>
              {project.tbcItems.length === 0 ? (
                <p className="text-xs text-emerald-700 font-medium">
                  All tracked TBC items have been clarified.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-amber-900 bg-amber-50/70 border border-amber-200 rounded-lg p-4">
                  {project.tbcItems.map((tbc, idx) => (
                    <li key={idx}>• {tbc}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-3 pt-4 border-t border-[#EFEAE1]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Timeline, Responsibilities & Acceptance Criteria
                </h3>
                {isOwner && !isLocked && isSavedInCloud && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeProject({ ...project, status: 'approved' });
                      showToast('Status set to Approved. Click Save to lock brief.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve Brief
                  </button>
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-[#78716C] mb-1">Timeline</p>
                {isEditingBrief && canEdit && !isLocked ? (
                  <input
                    type="text"
                    maxLength={1000}
                    value={project.timelineEstimate}
                    onChange={(e) =>
                      onChangeProject({ ...project, timelineEstimate: e.target.value })
                    }
                    className="w-full px-3 py-1.5 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg"
                  />
                ) : (
                  <p className="text-xs text-[#44403C]">{project.timelineEstimate}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-[#1C1917]">Client Responsibilities</p>
                  {project.responsibilities.clientResponsibilities.map((c, i) => (
                    <p key={i} className="text-[#57534E]">
                      • {c}
                    </p>
                  ))}
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-[#1C1917]">Team Responsibilities</p>
                  {project.responsibilities.teamResponsibilities.map((t, i) => (
                    <p key={i} className="text-[#57534E]">
                      • {t}
                    </p>
                  ))}
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-[#1C1917]">Acceptance Criteria</p>
                  {project.responsibilities.acceptanceCriteria.map((a, i) => (
                    <p key={i} className="text-[#57534E]">
                      • {a}
                    </p>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: CONFIRMED REQUIREMENTS (Matching PDF page 7 bottom) */}
      {activeTab === 'confirmed' && (
        <div className="space-y-3">
          {project.confirmedRequirements.length === 0 ? (
            <div className="bg-white border border-[#E6E0D6] rounded-xl p-8 text-center text-xs text-[#78716C]">
              No confirmed requirements extracted yet. Check Unclear and Missing tabs to clarify
              client expectations.
            </div>
          ) : (
            project.confirmedRequirements.map((req) => (
              <div
                key={req.id}
                className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-2"
              >
                <p className="text-xs font-medium text-emerald-700">Confirmed</p>
                <h3 className="text-sm font-semibold text-[#1C1917]">{req.title}</h3>
                <p className="text-xs text-[#57534E] leading-relaxed">{req.description}</p>
                {req.evidence && (
                  <p className="text-xs font-mono text-[#57534E] bg-[#FAF8F5] border border-[#EFEAE1] rounded-md px-3 py-2">
                    Evidence: “{req.evidence}”
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: UNCLEAR REQUIREMENTS (Matching PDF page 8 top) */}
      {activeTab === 'unclear' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#EFEAE1] rounded-lg">
              {(['All', 'High', 'Medium', 'Low'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriorityFilter(p)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    priorityFilter === p
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('gaps')}
              className="text-xs font-medium text-[#78716C] hover:text-[#A45A3D] transition-colors"
            >
              Open full Gap Detection view
            </button>
          </div>

          {filteredUnclear.length === 0 ? (
            <div className="bg-white border border-[#E6E0D6] rounded-xl p-8 text-center text-xs text-[#78716C]">
              No unclear statements in this priority filter.
            </div>
          ) : (
            filteredUnclear.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p
                      className={`text-xs font-medium ${
                        item.resolved
                          ? 'text-emerald-700'
                          : item.priority === 'High'
                            ? 'text-red-700'
                            : item.priority === 'Medium'
                              ? 'text-amber-700'
                              : 'text-[#78716C]'
                      }`}
                    >
                      {item.resolved ? 'Resolved' : `Unclear · ${item.priority} priority`}
                    </p>
                    <h3 className="text-sm font-semibold text-[#1C1917]">{item.title}</h3>
                  </div>

                  {!item.resolved && canEdit && !isLocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setResolvingGapId(resolvingGapId === item.id ? null : item.id);
                        setResolutionText('');
                      }}
                      className="px-3 py-1 text-xs font-medium text-[#57534E] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F1ECE4] rounded-md whitespace-nowrap shrink-0"
                    >
                      Resolve
                    </button>
                  )}
                </div>

                {item.phrase && (
                  <p className="text-xs font-mono text-[#57534E] bg-[#FAF8F5] border border-[#EFEAE1] rounded-md px-3 py-2">
                    Phrase: “{item.phrase}”
                  </p>
                )}
                <p className="text-xs text-[#57534E] leading-relaxed">{item.reason}</p>
                <p className="text-xs font-medium text-[#A45A3D]">Ask: {item.question}</p>

                {item.resolved && item.resolutionNote && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                    Confirmed decision: {item.resolutionNote}
                  </p>
                )}

                {resolvingGapId === item.id && (
                  <div className="pt-2 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={resolutionText}
                      onChange={(e) => setResolutionText(e.target.value)}
                      placeholder="Enter client's clarified answer to promote to Confirmed..."
                      className="flex-1 px-3 py-2 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                    />
                    <button
                      type="button"
                      onClick={() => handleResolveUnclear(item.id)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg whitespace-nowrap"
                    >
                      Confirm & Promote
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: MISSING DETAILS */}
      {activeTab === 'missing' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#EFEAE1] rounded-lg">
              {(['All', 'High', 'Medium', 'Low'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriorityFilter(p)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                    priorityFilter === p
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('gaps')}
              className="text-xs font-medium text-[#78716C] hover:text-[#A45A3D] transition-colors"
            >
              Open full Gap Detection view
            </button>
          </div>

          {filteredMissing.length === 0 ? (
            <div className="bg-white border border-[#E6E0D6] rounded-xl p-8 text-center text-xs text-[#78716C]">
              No missing details in this priority filter.
            </div>
          ) : (
            filteredMissing.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs flex items-center gap-2">
                      <span
                        className={`font-medium inline-flex items-center gap-1 ${
                          item.resolved
                            ? 'text-emerald-700'
                            : item.priority === 'High'
                              ? 'text-red-700'
                              : item.priority === 'Medium'
                                ? 'text-amber-700'
                                : 'text-[#78716C]'
                        }`}
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        {item.resolved ? 'Resolved' : `Missing · ${item.priority} priority`}
                      </span>
                      <span className="text-[#D6CFC4]">·</span>
                      <span className="text-[#78716C]">{item.category}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#1C1917]">{item.title}</h3>
                  </div>

                  {!item.resolved && canEdit && !isLocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setResolvingGapId(resolvingGapId === item.id ? null : item.id);
                        setResolutionText('');
                      }}
                      className="px-3 py-1 text-xs font-medium text-[#57534E] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F1ECE4] rounded-md whitespace-nowrap shrink-0"
                    >
                      Resolve
                    </button>
                  )}
                </div>

                <p className="text-xs text-[#57534E] leading-relaxed">{item.description}</p>
                <p className="text-xs font-medium text-[#A45A3D]">Ask: {item.question}</p>

                {item.resolved && item.resolutionNote && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">
                    Confirmed decision: {item.resolutionNote}
                  </p>
                )}

                {resolvingGapId === item.id && (
                  <div className="pt-2 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={resolutionText}
                      onChange={(e) => setResolutionText(e.target.value)}
                      placeholder="Enter confirmed details from client..."
                      className="flex-1 px-3 py-2 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                    />
                    <button
                      type="button"
                      onClick={() => handleResolveMissing(item.id)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg whitespace-nowrap"
                    >
                      Confirm & Promote
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* FULL GAP DETECTION VIEW */}
      {activeTab === 'gaps' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between bg-white border border-[#E6E0D6] rounded-xl px-5 py-3.5">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1917]">
                Full Gap Detection Report ({openUnclearCount + openMissingCount} open)
              </h3>
              <p className="text-xs text-[#78716C]">
                Combined view of all vague statements and absent specifications requiring client
                clarification.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('unclear')}
              className="text-xs font-medium text-[#A45A3D] hover:text-[#8E4C32] whitespace-nowrap"
            >
              Back to Unclear tab
            </button>
          </div>

          <div className="space-y-3">
            {[
              ...project.unclearRequirements.map((u) => ({ kind: 'Unclear' as const, item: u })),
              ...project.missingDetails.map((m) => ({ kind: 'Missing' as const, item: m })),
            ].map(({ kind, item }) => (
              <div
                key={item.id}
                className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-medium ${
                      item.resolved
                        ? 'text-emerald-700'
                        : item.priority === 'High'
                          ? 'text-red-700'
                          : 'text-amber-700'
                    }`}
                  >
                    {item.resolved ? 'Resolved' : `${kind} · ${item.priority} priority`}
                  </span>
                  {!item.resolved && canEdit && !isLocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setResolvingGapId(resolvingGapId === item.id ? null : item.id);
                        setResolutionText('');
                      }}
                      className="px-3 py-1 text-xs font-medium text-[#57534E] bg-[#FAF8F5] border border-[#E6E0D6] hover:bg-[#F1ECE4] rounded-md"
                    >
                      Resolve
                    </button>
                  )}
                </div>
                <h4 className="text-sm font-semibold text-[#1C1917]">{item.title}</h4>
                <p className="text-xs text-[#57534E]">
                  {'reason' in item ? item.reason : item.description}
                </p>
                <p className="text-xs font-medium text-[#A45A3D]">Ask: {item.question}</p>
                {resolvingGapId === item.id && (
                  <div className="pt-2 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={resolutionText}
                      onChange={(e) => setResolutionText(e.target.value)}
                      placeholder="Enter client clarification..."
                      className="flex-1 px-3 py-2 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        kind === 'Unclear'
                          ? handleResolveUnclear(item.id)
                          : handleResolveMissing(item.id)
                      }
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#A45A3D] rounded-lg"
                    >
                      Confirm & Promote
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: DELIVERABLES CHECKLIST (Matching PDF page 8 bottom) */}
      {activeTab === 'deliverables' && (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-4">
          <div className="divide-y divide-[#EFEAE1]">
            {project.deliverables.map((deliv) => (
              <div
                key={deliv.id}
                className="py-3.5 first:pt-1 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={deliv.completed}
                    disabled={!canEdit || isLocked}
                    onChange={() => handleToggleDeliverable(deliv.id)}
                    aria-label={`Mark ${deliv.title} completed`}
                    className="mt-1 h-4 w-4 rounded border-[#D6CFC4] text-[#A45A3D] focus:ring-[#A45A3D]"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    {editingDeliverableId === deliv.id ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editingDeliverableText}
                          onChange={(e) => setEditingDeliverableText(e.target.value)}
                          className="flex-1 px-2.5 py-1 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-md"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onChangeProject({
                              ...project,
                              deliverables: project.deliverables.map((d) =>
                                d.id === deliv.id
                                  ? { ...d, title: editingDeliverableText.trim() || d.title }
                                  : d
                              ),
                            });
                            setEditingDeliverableId(null);
                          }}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-[#A45A3D] rounded-md"
                        >
                          Done
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span
                          className={`text-sm font-medium ${
                            deliv.completed ? 'line-through text-[#A8A29E]' : 'text-[#1C1917]'
                          }`}
                        >
                          {deliv.title}
                        </span>
                        <span
                          className={`text-xs ${
                            deliv.status === 'Confirmed'
                              ? 'text-emerald-700 font-medium'
                              : 'text-amber-700'
                          }`}
                        >
                          {deliv.status}
                        </span>
                      </div>
                    )}
                    <p className="text-xs text-[#78716C]">{deliv.description}</p>
                  </div>
                </div>

                {canEdit && !isLocked && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDeliverableId(deliv.id);
                        setEditingDeliverableText(deliv.title);
                      }}
                      className="p-1.5 text-[#A8A29E] hover:text-[#1C1917]"
                      aria-label={`Edit ${deliv.title}`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeProject({
                          ...project,
                          deliverables: project.deliverables.filter((d) => d.id !== deliv.id),
                        })
                      }
                      className="p-1.5 text-[#A8A29E] hover:text-red-600"
                      aria-label={`Delete ${deliv.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {canEdit && !isLocked && (
            <form
              onSubmit={handleAddDeliverable}
              className="pt-3 border-t border-[#EFEAE1] flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={newDeliverableTitle}
                onChange={(e) => setNewDeliverableTitle(e.target.value)}
                placeholder="Add deliverable..."
                className="flex-1 px-3 py-2 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
              />
              <select
                aria-label="Deliverable status"
                value={newDeliverableStatus}
                onChange={(e) =>
                  setNewDeliverableStatus(
                    e.target.value as 'Confirmed' | 'Suggested · Confirm with client'
                  )
                }
                className="px-3 py-2 text-xs border border-[#DDD5C9] rounded-lg bg-[#FDFCFA] text-[#44403C]"
              >
                <option value="Suggested · Confirm with client">Suggested</option>
                <option value="Confirmed">Confirmed</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 6: CLARIFICATION QUESTIONS */}
      {activeTab === 'questions' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E6E0D6] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#1C1917]">
                Priority-Ordered Client Questions
              </h3>
              <p className="text-xs text-[#78716C] mt-0.5">
                Send these questions to your client and record their answers before starting work.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy(buildClientQuestionsMessage(project), 'Client clarification email')
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Questions for Client
            </button>
          </div>

          <div className="space-y-3">
            {project.clarificationQuestions.map((q, idx) => (
              <div
                key={q.id}
                className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#78716C] tabular-nums">
                      Q{idx + 1}
                    </span>
                    <span className="text-[#D6CFC4]">·</span>
                    <span
                      className={`font-semibold ${
                        q.priority === 'High'
                          ? 'text-red-700'
                          : q.priority === 'Medium'
                            ? 'text-amber-700'
                            : 'text-[#78716C]'
                      }`}
                    >
                      {q.priority} priority
                    </span>
                    <span className="text-[#D6CFC4]">·</span>
                    <span className="text-[#78716C]">{q.category}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(q.question, 'Question')}
                    className="text-xs text-[#78716C] hover:text-[#1C1917] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </div>

                <p className="text-sm font-medium text-[#1C1917]">{q.question}</p>

                {canEdit && !isLocked && (
                  <div className="pt-1 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={q.answer}
                      onChange={(e) =>
                        onChangeProject({
                          ...project,
                          clarificationQuestions: project.clarificationQuestions.map((item) =>
                            item.id === q.id
                              ? {
                                  ...item,
                                  answer: e.target.value,
                                  answered: Boolean(e.target.value.trim()),
                                }
                              : item
                          ),
                        })
                      }
                      placeholder="Record client's answer here..."
                      className="flex-1 px-3 py-1.5 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: ADVANCED RISK ANALYSIS */}
      {activeTab === 'risks' && (
        <RiskAnalysisPanel
          project={project}
          canEdit={canEdit}
          isLocked={isLocked}
          onToggleMitigated={(riskId) =>
            onChangeProject({
              ...project,
              riskAnalysis: project.riskAnalysis.map((r) =>
                r.id === riskId ? { ...r, mitigated: !r.mitigated } : r
              ),
            })
          }
          onRunRiskAudit={handleRunRiskAudit}
          onAddMitigationToBrief={handleAddMitigationToChecklist}
        />
      )}

      {/* TAB 8: SMART REQUIREMENT CHANGE TRACKER */}
      {activeTab === 'changes' && (
        <ChangeTrackerPanel
          project={project}
          revisions={revisions}
          canEdit={canEdit}
          isLocked={isLocked}
          onSaveRevision={onSaveRevision}
          onApplyExistingRevision={onApplyExistingRevision}
        />
      )}

      {/* TAB 9: TEAM COLLABORATION */}
      {activeTab === 'team' && (
        <CollaborationPanel
          project={project}
          members={members}
          comments={comments}
          currentUserId={currentUserId}
          isSavedInCloud={isSavedInCloud}
          onSignIn={onSignIn}
          onSaveProjectFirst={onSaveProject}
          onInviteMember={onInviteMember}
          onUpdateRole={onUpdateRole}
          onRemoveMember={onRemoveMember}
          onAddComment={onAddComment}
          onToggleCommentResolved={onToggleCommentResolved}
          onDeleteComment={onDeleteComment}
        />
      )}
    </div>
  );
};
