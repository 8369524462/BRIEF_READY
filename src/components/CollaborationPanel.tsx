import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import type { MemberRole, ProjectComment, ProjectData, ProjectMember } from '../types';

interface CollaborationPanelProps {
  project: ProjectData;
  members: ProjectMember[];
  comments: ProjectComment[];
  currentUserId: string | null;
  isSavedInCloud: boolean;
  onSignIn: () => void;
  onSaveProjectFirst: () => Promise<void>;
  onInviteMember: (email: string, role: 'editor' | 'reviewer') => Promise<void>;
  onUpdateRole: (uid: string, role: MemberRole) => Promise<void>;
  onRemoveMember: (uid: string) => Promise<void>;
  onAddComment: (section: string, targetLabel: string, body: string) => Promise<void>;
  onToggleCommentResolved: (commentId: string, resolved: boolean) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
}

const COMMENT_SECTIONS = [
  'General',
  'Confirmed Requirements',
  'Unclear Details',
  'Missing Information',
  'Risk Analysis',
  'Project Brief',
];

export const CollaborationPanel: React.FC<CollaborationPanelProps> = ({
  project,
  members,
  comments,
  currentUserId,
  isSavedInCloud,
  onSignIn,
  onSaveProjectFirst,
  onInviteMember,
  onUpdateRole,
  onRemoveMember,
  onAddComment,
  onToggleCommentResolved,
  onDeleteComment,
}) => {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'reviewer'>('editor');
  const [inviting, setInviting] = useState(false);
  const [inviteStatus, setInviteStatus] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [section, setSection] = useState('General');
  const [targetLabel, setTargetLabel] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [posting, setPosting] = useState(false);

  const isOwner = Boolean(currentUserId && project.ownerId === currentUserId);

  if (!currentUserId) {
    return (
      <div className="bg-white border border-[#E6E0D6] rounded-xl p-8 text-center space-y-3">
        <Users className="w-8 h-8 text-[#A8A29E] mx-auto" />
        <h3 className="text-base font-semibold text-[#1C1917]">
          Sign in to enable Team Collaboration
        </h3>
        <p className="text-xs text-[#78716C] max-w-md mx-auto">
          Sign in with Google to save this brief to your team workspace, invite collaborators by
          email, assign editor or reviewer roles, and discuss requirement clarifications in real time.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  if (!isSavedInCloud) {
    return (
      <div className="bg-white border border-[#E6E0D6] rounded-xl p-8 text-center space-y-3">
        <Users className="w-8 h-8 text-[#A8A29E] mx-auto" />
        <h3 className="text-base font-semibold text-[#1C1917]">
          Save this project to collaborate with your team
        </h3>
        <p className="text-xs text-[#78716C] max-w-md mx-auto">
          Save your analysis to Firestore first so team members can join and comment in real time.
        </p>
        <button
          type="button"
          onClick={onSaveProjectFirst}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors"
        >
          Save Project to Workspace
        </button>
      </div>
    );
  }

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inviteEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setInviteError('Please enter a valid teammate email address.');
      return;
    }
    setInviteError(null);
    setInviteStatus(null);
    setInviting(true);
    try {
      await onInviteMember(clean, inviteRole);
      setInviteEmail('');
      setInviteStatus(
        `Invitation sent to ${clean}. When they sign in with that Google account, it will appear on their Overview dashboard.`
      );
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Unable to send invitation.');
    } finally {
      setInviting(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setPosting(true);
    try {
      await onAddComment(section, targetLabel.trim(), commentBody.trim());
      setCommentBody('');
      setTargetLabel('');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-[#1C1917]">Project Team</h3>
            <p className="text-xs text-[#78716C] mt-0.5">
              Collaborators can review, clarify gaps, and update the brief together in real time.
            </p>
          </div>

          <div className="divide-y divide-[#F1ECE4]">
            {members.map((m) => (
              <div key={m.uid} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#1C1917] truncate">
                    {m.displayName}
                    {m.uid === currentUserId ? ' (You)' : ''}
                  </p>
                  <p className="text-xs text-[#78716C] capitalize">{m.role}</p>
                </div>
                {isOwner && m.uid !== project.ownerId && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <select
                      aria-label={`Role for ${m.displayName}`}
                      value={m.role}
                      onChange={(e) => onUpdateRole(m.uid, e.target.value as MemberRole)}
                      className="text-xs border border-[#DDD5C9] rounded-md px-2 py-1 bg-white text-[#44403C]"
                    >
                      <option value="editor">Editor</option>
                      <option value="reviewer">Reviewer</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => onRemoveMember(m.uid)}
                      className="p-1.5 text-[#A8A29E] hover:text-red-600 rounded"
                      aria-label={`Remove ${m.displayName}`}
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {project.pendingInviteEmails.length > 0 && (
            <div className="pt-3 border-t border-[#E6E0D6] space-y-1.5">
              <p className="text-xs font-medium text-[#78716C]">Pending Invitations</p>
              {project.pendingInviteEmails.map((email) => (
                <p key={email} className="text-xs text-[#57534E] font-mono">
                  {email} · pending
                </p>
              ))}
            </div>
          )}

          {isOwner && (
            <form onSubmit={handleInviteSubmit} className="pt-3 border-t border-[#E6E0D6] space-y-3">
              <label htmlFor="invite-email-input" className="block text-xs font-medium text-[#57534E]">
                Invite Team Member by Email
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="invite-email-input"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@gmail.com"
                  className="flex-1 px-3 py-2 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
                />
                <select
                  aria-label="Invited collaborator role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'editor' | 'reviewer')}
                  className="px-2.5 py-2 text-xs border border-[#DDD5C9] rounded-lg bg-[#FDFCFA] text-[#44403C]"
                >
                  <option value="editor">Editor</option>
                  <option value="reviewer">Reviewer</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={inviting}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors disabled:opacity-60"
              >
                {inviting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserPlus className="w-3.5 h-3.5" />
                )}
                Send Team Invite
              </button>
              {inviteStatus && (
                <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                  {inviteStatus}
                </p>
              )}
              {inviteError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{inviteError}</span>
                </p>
              )}
            </form>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#1C1917] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#78716C]" />
              Team Clarification Notes ({comments.length})
            </h3>
          </div>

          <form onSubmit={handleCommentSubmit} className="space-y-2.5 pb-4 border-b border-[#E6E0D6]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                aria-label="Comment section"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                className="px-3 py-2 text-xs border border-[#DDD5C9] rounded-lg bg-[#FDFCFA] text-[#44403C]"
              >
                {COMMENT_SECTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={200}
                value={targetLabel}
                onChange={(e) => setTargetLabel(e.target.value)}
                placeholder="Optional item reference (e.g. Timeline)"
                className="px-3 py-2 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={2000}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder="Post a clarification note, review decision, or question for your team..."
                className="flex-1 px-3 py-2 text-xs bg-[#FDFCFA] border border-[#DDD5C9] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#A45A3D]"
              />
              <button
                type="submit"
                disabled={posting || !commentBody.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {posting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Post Note
              </button>
            </div>
          </form>

          {comments.length === 0 ? (
            <p className="text-xs text-[#78716C] py-4 text-center">
              No team comments yet. Add a note above to align on requirements or client questions.
            </p>
          ) : (
            <div className="divide-y divide-[#F1ECE4]">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className={`py-3 first:pt-0 last:pb-0 space-y-1.5 ${
                    c.resolved ? 'opacity-65' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-[#78716C]">
                      <span className="font-semibold text-[#1C1917]">{c.authorName}</span>
                      {' · '}
                      <span>{c.section}</span>
                      {c.targetLabel && (
                        <>
                          {' · '}
                          <span className="text-[#44403C] font-medium">{c.targetLabel}</span>
                        </>
                      )}
                      {c.resolved && (
                        <>
                          {' · '}
                          <span className="text-emerald-700 font-semibold">Resolved</span>
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleCommentResolved(c.id, !c.resolved)}
                        className="inline-flex items-center gap-1 text-xs text-[#57534E] hover:text-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {c.resolved ? 'Reopen' : 'Resolve'}
                      </button>
                      {(c.authorId === currentUserId || isOwner) && (
                        <button
                          type="button"
                          onClick={() => onDeleteComment(c.id)}
                          className="p-1 text-[#A8A29E] hover:text-red-600"
                          aria-label="Delete comment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-[#292524] leading-relaxed">{c.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
