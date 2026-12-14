import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  FilePlus2,
  FolderOpen,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import type { ProjectData, ProjectStatus } from '../types';

interface ProjectsListViewProps {
  projects: ProjectData[];
  currentUserId?: string;
  onOpenProject: (project: ProjectData) => void;
  onDeleteProject: (projectId: string) => void;
  onStartNew: () => void;
}

const STATUS_FILTERS: { id: 'all' | ProjectStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft' },
  { id: 'in_review', label: 'In Review' },
  { id: 'clarified', label: 'Clarified' },
  { id: 'approved', label: 'Approved' },
];

export const ProjectsListView: React.FC<ProjectsListViewProps> = ({
  projects,
  currentUserId,
  onOpenProject,
  onDeleteProject,
  onStartNew,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.projectType.toLowerCase().includes(q) ||
        p.ownerName.toLowerCase().includes(q)
      );
    });
  }, [projects, searchQuery, statusFilter]);

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#1C1917]">My Projects</h1>
          <p className="text-sm text-[#78716C] mt-1">
            Manage owned analyses and shared team project briefs.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          New Analysis
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects by name, type, or owner..."
            className="w-full pl-9 pr-3 py-2 text-sm text-[#1C1917] bg-white border border-[#E6E0D6] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFEAE1] rounded-lg overflow-x-auto">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === f.id
                  ? 'bg-white text-[#1C1917] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-10 text-center space-y-3">
          <FolderOpen className="w-8 h-8 text-[#A8A29E] mx-auto" />
          <p className="text-sm font-medium text-[#1C1917]">
            {projects.length === 0
              ? 'No saved projects yet'
              : 'No projects match your current filter'}
          </p>
          <p className="text-xs text-[#78716C]">
            {projects.length === 0
              ? 'Run a requirement analysis to create your first structured project brief.'
              : 'Try clearing your search or switching status filters.'}
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#E6E0D6] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E0D6] text-xs font-medium text-[#78716C] bg-[#FAF8F5]">
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Confirmed</th>
                <th className="py-3 px-4 text-right">Open Gaps</th>
                <th className="py-3 px-4 text-right">Risks</th>
                <th className="py-3 px-4 text-right">Team</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE1] text-sm">
              {filtered.map((proj) => {
                const openGaps =
                  proj.unclearRequirements.filter((u) => !u.resolved).length +
                  proj.missingDetails.filter((m) => !m.resolved).length;
                const openRisks = proj.riskAnalysis.filter((r) => !r.mitigated).length;
                const isOwner = currentUserId && proj.ownerId === currentUserId;
                return (
                  <tr key={proj.id} className="hover:bg-[#FAF8F5] transition-colors">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj)}
                        className="font-semibold text-[#1C1917] hover:text-[#A45A3D] text-left block truncate max-w-xs"
                      >
                        {proj.name}
                      </button>
                      <span className="text-xs text-[#78716C]">
                        v{proj.version} · {proj.language} · {isOwner ? 'Owner' : `Shared by ${proj.ownerName}`}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#57534E] whitespace-nowrap">
                      {proj.projectType}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          proj.status === 'approved'
                            ? 'text-emerald-700'
                            : proj.status === 'clarified'
                              ? 'text-[#A45A3D]'
                              : 'text-amber-700'
                        }`}
                      >
                        {proj.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-emerald-700">
                      {proj.confirmedRequirements.length}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-amber-700">
                      {openGaps}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-red-700">
                      {openRisks}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#57534E]">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Users className="w-3.5 h-3.5 text-[#A8A29E]" />
                        {proj.memberUids.length}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#A45A3D] hover:bg-[#F5F1EB] rounded-md transition-colors"
                        >
                          Open
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        {isOwner &&
                          (confirmDeleteId === proj.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteProject(proj.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs text-[#57534E] hover:text-[#1C1917]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(proj.id)}
                              className="p-1.5 text-[#A8A29E] hover:text-red-600 rounded-md transition-colors"
                              aria-label={`Delete ${proj.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
