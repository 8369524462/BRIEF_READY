import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Menu, RefreshCw } from 'lucide-react';
import { auth, logoutUser, signInWithGoogle } from './firebase';
import { postJson } from './services/apiClient';
import {
  acceptProjectInvite,
  addProjectComment,
  createProjectWithOwner,
  declineProjectInvite,
  deleteProjectById,
  deleteProjectComment,
  ensureUserProfile,
  generateSafeId,
  inviteTeammateToProject,
  markRevisionApplied,
  removeProjectMember,
  reopenApprovedProject,
  saveProjectEdits,
  saveProjectRevision,
  subscribeIncomingInvites,
  subscribeProjectById,
  subscribeProjectComments,
  subscribeProjectMembers,
  subscribeProjectRevisions,
  subscribeUserProjects,
  toggleCommentResolved,
  updateMemberRole,
  updateUserProfileSettings,
} from './services/firestoreService';
import type {
  AnalysisResponsePayload,
  ChangeComparisonResponse,
  ProjectComment,
  ProjectData,
  ProjectInvite,
  ProjectMember,
  ProjectRevision,
  UserProfile,
} from './types';
import type { ExampleTemplate } from './data/templates';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar, type NavSection } from './components/Sidebar';
import { OverviewDashboard } from './components/OverviewDashboard';
import { NewAnalysisView } from './components/NewAnalysisView';
import { ProjectsListView } from './components/ProjectsListView';
import { ProjectWorkspace } from './components/ProjectWorkspace';
import { SettingsProfileView } from './components/SettingsProfileView';

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>('new-analysis');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [invites, setInvites] = useState<ProjectInvite[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<ExampleTemplate | null>(null);

  const [activeProject, setActiveProject] = useState<ProjectData | null>(null);
  const [isSavedInCloud, setIsSavedInCloud] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [revisions, setRevisions] = useState<ProjectRevision[]>([]);
  const [comments, setComments] = useState<ProjectComment[]>([]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const prof = await ensureUserProfile(nextUser);
          setUserProfile(prof);
        } catch (err) {
          console.error('Failed to ensure user profile:', err);
        }
      } else {
        setUserProfile(null);
        setProjects([]);
        setInvites([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsubProjects = subscribeUserProjects(user.uid, (list) => {
      setProjects(list);
    });
    const unsubInvites = user.email
      ? subscribeIncomingInvites(user.email, (invList) => {
          setInvites(invList);
        })
      : () => {};
    return () => {
      unsubProjects();
      unsubInvites();
    };
  }, [authReady, user]);

  const activeProjectId = activeProject?.id;
  useEffect(() => {
    if (!authReady || !user || !isSavedInCloud || !activeProjectId) {
      setMembers([]);
      setRevisions([]);
      setComments([]);
      return;
    }

    const unsubDoc = subscribeProjectById(activeProjectId, (fresh) => {
      if (fresh) {
        setActiveProject((prev) => {
          if (prev && hasUnsavedChanges) return prev;
          return fresh;
        });
      }
    });
    const unsubMembers = subscribeProjectMembers(activeProjectId, setMembers);
    const unsubRevisions = subscribeProjectRevisions(activeProjectId, setRevisions);
    const unsubComments = subscribeProjectComments(activeProjectId, setComments);

    return () => {
      unsubDoc();
      unsubMembers();
      unsubRevisions();
      unsubComments();
    };
  }, [authReady, user, isSavedInCloud, activeProjectId, hasUnsavedChanges]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google Sign-In failed:', err);
    }
  };

  const handleSignOut = async () => {
    await logoutUser();
    setActiveProject(null);
    setIsSavedInCloud(false);
    setHasUnsavedChanges(false);
    setActiveNav('new-analysis');
  };

  const handleAnalyze = async (params: {
    projectName: string;
    projectType: string;
    language: string;
    clientRequest: string;
  }) => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    try {
      const analysis = await postJson<AnalysisResponsePayload>('/api/analyze', params);
      const newId = generateSafeId('proj');
      const newProject: ProjectData = {
        id: newId,
        ownerId: user?.uid || 'local_guest',
        ownerName: user?.displayName || user?.email?.split('@')[0] || 'Workspace User',
        memberUids: user ? [user.uid] : ['local_guest'],
        pendingInviteEmails: [],
        name: params.projectName,
        projectType: params.projectType,
        language: params.language,
        clientRequest: params.clientRequest,
        status: 'in_review',
        overview: analysis.overview,
        objectives: analysis.objectives,
        confirmedRequirements: analysis.confirmedRequirements,
        unclearRequirements: analysis.unclearRequirements,
        missingDetails: analysis.missingDetails,
        deliverables: analysis.deliverables,
        clarificationQuestions: analysis.clarificationQuestions,
        riskAnalysis: analysis.riskAnalysis,
        tbcItems: analysis.tbcItems,
        timelineEstimate: analysis.timelineEstimate,
        responsibilities: analysis.responsibilities,
        version: 1,
      };

      if (user) {
        await createProjectWithOwner(newProject);
        setIsSavedInCloud(true);
        setHasUnsavedChanges(false);
      } else {
        setIsSavedInCloud(false);
        setHasUnsavedChanges(true);
      }

      setActiveProject(newProject);
      setActiveNav('saved-briefs');
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to reach the BriefReady analysis service.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleOpenProject = (project: ProjectData) => {
    setActiveProject(project);
    setIsSavedInCloud(true);
    setHasUnsavedChanges(false);
    setActiveNav('saved-briefs');
  };

  const handleSaveProject = async () => {
    if (!activeProject || !user) return;
    setIsSaving(true);
    try {
      if (!isSavedInCloud) {
        const cloudReady: ProjectData = {
          ...activeProject,
          ownerId: user.uid,
          ownerName: user.displayName || user.email?.split('@')[0] || 'User',
          memberUids: [user.uid],
          pendingInviteEmails: [],
        };
        await createProjectWithOwner(cloudReady);
        setActiveProject(cloudReady);
        setIsSavedInCloud(true);
      } else {
        await saveProjectEdits(activeProject);
      }
      setHasUnsavedChanges(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveRevision = async (
    updatedRequest: string,
    comparison: ChangeComparisonResponse,
    applyToBrief: boolean
  ) => {
    if (!activeProject) return;
    const nextVersion = (activeProject.version || 1) + 1;

    const newConfirmed = [...activeProject.confirmedRequirements];
    if (applyToBrief) {
      comparison.addedItems.forEach((added, idx) => {
        newConfirmed.push({
          id: `conf_chg_${Date.now()}_${idx}`,
          title: added.title,
          description: added.description,
          evidence: added.evidence,
        });
      });
    }

    const updatedProj: ProjectData = applyToBrief
      ? {
          ...activeProject,
          clientRequest: updatedRequest,
          confirmedRequirements: newConfirmed,
          clarificationQuestions: [
            ...activeProject.clarificationQuestions,
            ...(comparison.recommendedQuestions || []),
          ],
          version: nextVersion,
        }
      : activeProject;

    if (user && isSavedInCloud) {
      const revisionDoc: ProjectRevision = {
        id: generateSafeId('rev'),
        projectId: activeProject.id,
        version: nextVersion,
        authorId: user.uid,
        authorName: user.displayName || user.email?.split('@')[0] || 'Member',
        previousRequest: activeProject.clientRequest,
        updatedRequest,
        summary: comparison.summary,
        addedItems: comparison.addedItems,
        changedItems: comparison.changedItems,
        removedItems: comparison.removedItems,
        scopeImpact: comparison.scopeImpact,
        riskLevel: comparison.riskLevel,
        applied: applyToBrief,
      };
      await saveProjectRevision(revisionDoc);
      if (applyToBrief) {
        await saveProjectEdits(updatedProj);
      }
    }

    if (applyToBrief) {
      setActiveProject(updatedProj);
      setHasUnsavedChanges(false);
    }
  };

  const handleApplyExistingRevision = async (revision: ProjectRevision) => {
    if (!activeProject || !user || !isSavedInCloud) return;
    const newConfirmed = [
      ...activeProject.confirmedRequirements,
      ...revision.addedItems.map((added, idx) => ({
        id: `conf_rev_${Date.now()}_${idx}`,
        title: added.title,
        description: added.description,
        evidence: added.evidence,
      })),
    ];
    const updatedProj: ProjectData = {
      ...activeProject,
      clientRequest: revision.updatedRequest,
      confirmedRequirements: newConfirmed,
      version: Math.max(activeProject.version + 1, revision.version),
    };
    await saveProjectEdits(updatedProj);
    await markRevisionApplied(activeProject.id, revision.id);
    setActiveProject(updatedProj);
    setHasUnsavedChanges(false);
  };

  const handleAcceptInvite = async (invite: ProjectInvite) => {
    if (!user) return;
    await acceptProjectInvite(invite, user);
  };

  const handleDeclineInvite = async (inviteId: string) => {
    await declineProjectInvite(inviteId);
  };

  const breadcrumbLabel = (() => {
    if (activeNav === 'overview') return 'Overview';
    if (activeNav === 'new-analysis') return 'New Analysis';
    if (activeNav === 'my-projects') return 'My Projects';
    if (activeNav === 'settings') return 'Settings';
    if (activeNav === 'profile') return 'Profile';
    if (activeNav === 'saved-briefs') {
      if (!activeProject) return 'Saved Briefs';
      return `${isSavedInCloud ? 'Saved Briefs' : 'Analysis Results'} / ${activeProject.name}`;
    }
    return 'BriefReady';
  })();

  return (
    <div className="h-screen flex bg-[#FAF8F5] text-[#1C1917] overflow-hidden">
      <Sidebar
        activeNav={activeNav}
        onSelectNav={(nav) => setActiveNav(nav)}
        user={user}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        pendingInviteCount={invites.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar matching PDF screenshots pages 7-9 */}
        <header className="h-14 px-5 bg-[#FAF8F5] border-b border-[#E6E0D6] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-[#57534E] hover:text-[#1C1917] rounded-md"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-medium text-[#78716C] truncate">{breadcrumbLabel}</span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeNav === 'saved-briefs' && activeProject && isSavedInCloud && !hasUnsavedChanges) {
                  setActiveProject({ ...activeProject });
                }
              }}
              className="p-2 text-[#78716C] hover:text-[#1C1917] bg-white border border-[#E6E0D6] rounded-lg transition-colors"
              aria-label="Refresh workspace"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            {activeNav === 'saved-briefs' && activeProject && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTemplate(null);
                  setActiveNav('new-analysis');
                }}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#A45A3D] hover:bg-[#8E4C32] rounded-lg transition-colors whitespace-nowrap"
              >
                New Analysis
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          {activeNav === 'overview' && (
            <OverviewDashboard
              user={user}
              projects={projects}
              invites={invites}
              onStartNew={(tpl) => {
                setSelectedTemplate(tpl || null);
                setActiveNav('new-analysis');
              }}
              onOpenProject={handleOpenProject}
              onAcceptInvite={handleAcceptInvite}
              onDeclineInvite={handleDeclineInvite}
              onSignIn={handleSignIn}
            />
          )}

          {activeNav === 'new-analysis' && (
            <NewAnalysisView
              initialTemplate={selectedTemplate}
              defaultLanguage={userProfile?.defaultLanguage || 'English'}
              defaultProjectType={userProfile?.defaultProjectType || 'Website'}
              isAnalyzing={isAnalyzing}
              error={analysisError}
              onAnalyze={handleAnalyze}
            />
          )}

          {activeNav === 'my-projects' && (
            <ProjectsListView
              projects={projects}
              currentUserId={user?.uid}
              onOpenProject={handleOpenProject}
              onDeleteProject={async (id) => {
                await deleteProjectById(id);
                if (activeProject?.id === id) {
                  setActiveProject(null);
                  setIsSavedInCloud(false);
                }
              }}
              onStartNew={() => {
                setSelectedTemplate(null);
                setActiveNav('new-analysis');
              }}
            />
          )}

          {activeNav === 'saved-briefs' &&
            (activeProject ? (
              <ProjectWorkspace
                project={activeProject}
                members={members}
                revisions={revisions}
                comments={comments}
                currentUserId={user?.uid || null}
                isSavedInCloud={isSavedInCloud}
                hasUnsavedChanges={hasUnsavedChanges}
                isSaving={isSaving}
                onChangeProject={(updated) => {
                  setActiveProject(updated);
                  setHasUnsavedChanges(true);
                }}
                onSaveProject={handleSaveProject}
                onReopenApproved={async () => {
                  if (!isSavedInCloud) return;
                  await reopenApprovedProject(activeProject.id);
                  setActiveProject({ ...activeProject, status: 'in_review' });
                }}
                onSignIn={handleSignIn}
                onInviteMember={async (email, role) => {
                  await inviteTeammateToProject(activeProject, email, role);
                }}
                onUpdateRole={async (uid, role) => {
                  await updateMemberRole(activeProject.id, uid, role);
                }}
                onRemoveMember={async (uid) => {
                  await removeProjectMember(activeProject, uid);
                }}
                onAddComment={async (section, targetLabel, body) => {
                  if (!user) return;
                  await addProjectComment({
                    id: generateSafeId('cmt'),
                    projectId: activeProject.id,
                    authorId: user.uid,
                    authorName: user.displayName || user.email?.split('@')[0] || 'Member',
                    section,
                    targetLabel,
                    body,
                    resolved: false,
                  });
                }}
                onToggleCommentResolved={async (commentId, resolved) => {
                  await toggleCommentResolved(activeProject.id, commentId, resolved);
                }}
                onDeleteComment={async (commentId) => {
                  await deleteProjectComment(activeProject.id, commentId);
                }}
                onSaveRevision={handleSaveRevision}
                onApplyExistingRevision={handleApplyExistingRevision}
              />
            ) : (
              <ProjectsListView
                projects={projects}
                currentUserId={user?.uid}
                onOpenProject={handleOpenProject}
                onDeleteProject={deleteProjectById}
                onStartNew={() => setActiveNav('new-analysis')}
              />
            ))}

          {(activeNav === 'settings' || activeNav === 'profile') && (
            <SettingsProfileView
              mode={activeNav}
              user={user}
              profile={userProfile}
              onSignIn={handleSignIn}
              onSaveProfile={async (updates) => {
                if (!user) return;
                await updateUserProfileSettings(user.uid, updates);
                setUserProfile((prev) => (prev ? { ...prev, ...updates } : prev));
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
