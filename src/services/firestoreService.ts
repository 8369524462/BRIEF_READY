import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  MemberRole,
  ProjectComment,
  ProjectData,
  ProjectInvite,
  ProjectMember,
  ProjectRevision,
  UserProfile,
} from '../types';

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function clampString(val: string | undefined | null, maxLen: number, fallback = ''): string {
  const s = (val ?? fallback).toString();
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function sanitizeProjectForWrite(project: ProjectData) {
  return {
    id: clampString(project.id, 128),
    ownerId: clampString(project.ownerId, 128),
    ownerName: clampString(project.ownerName, 120, 'Team Member') || 'Team Member',
    memberUids: (project.memberUids || []).slice(0, 10),
    pendingInviteEmails: (project.pendingInviteEmails || []).slice(0, 10),
    name: clampString(project.name, 140, 'Untitled Project') || 'Untitled Project',
    projectType: clampString(project.projectType, 60, 'Website') || 'Website',
    language: clampString(project.language, 40, 'English') || 'English',
    clientRequest: clampString(project.clientRequest, 20000, ' ') || ' ',
    status: project.status || 'in_review',
    overview: clampString(project.overview, 5000),
    objectives: (project.objectives || []).slice(0, 20).map((o) => clampString(o, 500)),
    confirmedRequirements: (project.confirmedRequirements || []).slice(0, 50),
    unclearRequirements: (project.unclearRequirements || []).slice(0, 50),
    missingDetails: (project.missingDetails || []).slice(0, 50),
    deliverables: (project.deliverables || []).slice(0, 50),
    clarificationQuestions: (project.clarificationQuestions || []).slice(0, 50),
    riskAnalysis: (project.riskAnalysis || []).slice(0, 30),
    tbcItems: (project.tbcItems || []).slice(0, 30).map((t) => clampString(t, 400)),
    timelineEstimate: clampString(project.timelineEstimate, 1000),
    responsibilities: {
      clientResponsibilities: (project.responsibilities?.clientResponsibilities || [])
        .slice(0, 30)
        .map((s) => clampString(s, 400)),
      teamResponsibilities: (project.responsibilities?.teamResponsibilities || [])
        .slice(0, 30)
        .map((s) => clampString(s, 400)),
      acceptanceCriteria: (project.responsibilities?.acceptanceCriteria || [])
        .slice(0, 30)
        .map((s) => clampString(s, 400)),
    },
    version: Math.max(1, Math.min(1000, Math.floor(project.version || 1))),
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profilePayload = {
      uid: user.uid,
      displayName: clampString(user.displayName || user.email?.split('@')[0], 120, 'User'),
      email: clampString(user.email, 200),
      photoURL: clampString(user.photoURL, 500),
      roleTitle: 'Product Lead',
      defaultLanguage: 'English',
      defaultProjectType: 'Website',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return profilePayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  updates: Partial<Pick<UserProfile, 'displayName' | 'roleTitle' | 'defaultLanguage' | 'defaultProjectType'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) {
      payload.displayName = clampString(updates.displayName, 120, 'User');
    }
    if (updates.roleTitle !== undefined) {
      payload.roleTitle = clampString(updates.roleTitle, 100);
    }
    if (updates.defaultLanguage !== undefined) {
      payload.defaultLanguage = clampString(updates.defaultLanguage, 40);
    }
    if (updates.defaultProjectType !== undefined) {
      payload.defaultProjectType = clampString(updates.defaultProjectType, 60);
    }
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserProjects(
  uid: string,
  onData: (projects: ProjectData[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = 'projects';
  const q = query(
    collection(db, path),
    where('memberUids', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as ProjectData);
      items.sort((a, b) => {
        const aSec = (a.updatedAt as { seconds?: number })?.seconds ?? 0;
        const bSec = (b.updatedAt as { seconds?: number })?.seconds ?? 0;
        return bSec - aSec;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export function subscribeProjectById(
  projectId: string,
  onData: (project: ProjectData | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `projects/${projectId}`;
  return onSnapshot(
    doc(db, 'projects', projectId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as ProjectData) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) onError(wrapped as Error);
      }
    }
  );
}

export async function createProjectWithOwner(project: ProjectData): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    const batch = writeBatch(db);
    const sanitized = sanitizeProjectForWrite({
      ...project,
      memberUids: [project.ownerId],
      pendingInviteEmails: [],
      version: 1,
    });
    const projectRef = doc(db, 'projects', project.id);
    batch.set(projectRef, {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const memberRef = doc(db, 'projects', project.id, 'members', project.ownerId);
    batch.set(memberRef, {
      uid: project.ownerId,
      displayName: sanitized.ownerName,
      role: 'owner',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveProjectEdits(project: ProjectData): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    const sanitized = sanitizeProjectForWrite(project);
    const ref = doc(db, 'projects', project.id);
    await updateDoc(ref, {
      name: sanitized.name,
      projectType: sanitized.projectType,
      language: sanitized.language,
      clientRequest: sanitized.clientRequest,
      status: sanitized.status,
      overview: sanitized.overview,
      objectives: sanitized.objectives,
      confirmedRequirements: sanitized.confirmedRequirements,
      unclearRequirements: sanitized.unclearRequirements,
      missingDetails: sanitized.missingDetails,
      deliverables: sanitized.deliverables,
      clarificationQuestions: sanitized.clarificationQuestions,
      riskAnalysis: sanitized.riskAnalysis,
      tbcItems: sanitized.tbcItems,
      timelineEstimate: sanitized.timelineEstimate,
      responsibilities: sanitized.responsibilities,
      version: sanitized.version,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reopenApprovedProject(projectId: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      status: 'in_review',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectById(projectId: string): Promise<void> {
  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeProjectMembers(
  projectId: string,
  onData: (members: ProjectMember[]) => void
): Unsubscribe {
  const path = `projects/${projectId}/members`;
  const q = query(collection(db, path), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as ProjectMember));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function updateMemberRole(
  projectId: string,
  memberUid: string,
  role: MemberRole
): Promise<void> {
  const path = `projects/${projectId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'members', memberUid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeProjectMember(
  project: ProjectData,
  memberUid: string
): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    const batch = writeBatch(db);
    const nextMembers = project.memberUids.filter((id) => id !== memberUid);
    batch.update(doc(db, 'projects', project.id), {
      memberUids: nextMembers,
      pendingInviteEmails: project.pendingInviteEmails,
      updatedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'projects', project.id, 'members', memberUid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function inviteTeammateToProject(
  project: ProjectData,
  inviteeEmailRaw: string,
  role: 'editor' | 'reviewer'
): Promise<string> {
  const inviteeEmail = inviteeEmailRaw.trim().toLowerCase();
  const user = auth.currentUser;
  if (!user) throw new Error('Must be signed in to invite collaborators.');
  const inviteId = generateSafeId('inv');
  const path = `invites/${inviteId}`;
  try {
    const batch = writeBatch(db);
    const nextPending = Array.from(
      new Set([...(project.pendingInviteEmails || []), inviteeEmail])
    ).slice(0, 10);
    batch.update(doc(db, 'projects', project.id), {
      memberUids: project.memberUids,
      pendingInviteEmails: nextPending,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'invites', inviteId), {
      id: inviteId,
      projectId: project.id,
      projectName: clampString(project.name, 140),
      invitedByUid: user.uid,
      invitedByName: clampString(user.displayName || user.email?.split('@')[0], 120, 'Owner'),
      inviteeEmail: clampString(inviteeEmail, 200),
      role,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return inviteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeIncomingInvites(
  email: string,
  onData: (invites: ProjectInvite[]) => void
): Unsubscribe {
  const cleanEmail = email.trim().toLowerCase();
  const path = 'invites';
  const q = query(
    collection(db, path),
    where('inviteeEmail', '==', cleanEmail),
    where('status', '==', 'pending'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as ProjectInvite));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function acceptProjectInvite(invite: ProjectInvite, user: User): Promise<void> {
  const path = `projects/${invite.projectId}`;
  try {
    const projSnap = await getDoc(doc(db, 'projects', invite.projectId));
    if (!projSnap.exists()) {
      throw new Error('The invited project no longer exists.');
    }
    const proj = projSnap.data() as ProjectData;
    const emailLower = (user.email || '').trim().toLowerCase();
    const nextMemberUids = Array.from(new Set([...(proj.memberUids || []), user.uid])).slice(0, 10);
    const nextPending = (proj.pendingInviteEmails || []).filter((e) => e !== emailLower);

    const batch = writeBatch(db);
    batch.update(doc(db, 'projects', invite.projectId), {
      memberUids: nextMemberUids,
      pendingInviteEmails: nextPending,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'projects', invite.projectId, 'members', user.uid), {
      uid: user.uid,
      displayName: clampString(user.displayName || user.email?.split('@')[0], 120, 'Collaborator'),
      role: invite.role,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'invites', invite.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function declineProjectInvite(inviteId: string): Promise<void> {
  const path = `invites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'invites', inviteId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeProjectRevisions(
  projectId: string,
  onData: (revisions: ProjectRevision[]) => void
): Unsubscribe {
  const path = `projects/${projectId}/revisions`;
  const q = query(collection(db, path), orderBy('version', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as ProjectRevision));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveProjectRevision(revision: ProjectRevision): Promise<void> {
  const path = `projects/${revision.projectId}/revisions/${revision.id}`;
  try {
    await setDoc(doc(db, 'projects', revision.projectId, 'revisions', revision.id), {
      id: clampString(revision.id, 128),
      projectId: clampString(revision.projectId, 128),
      version: Math.max(1, Math.min(1000, revision.version)),
      authorId: clampString(revision.authorId, 128),
      authorName: clampString(revision.authorName, 120, 'Member'),
      previousRequest: clampString(revision.previousRequest, 20000, ' '),
      updatedRequest: clampString(revision.updatedRequest, 20000, ' '),
      summary: clampString(revision.summary, 2000),
      addedItems: (revision.addedItems || []).slice(0, 40),
      changedItems: (revision.changedItems || []).slice(0, 40),
      removedItems: (revision.removedItems || []).slice(0, 40),
      scopeImpact: clampString(revision.scopeImpact, 2000),
      riskLevel: revision.riskLevel || 'Medium',
      applied: Boolean(revision.applied),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markRevisionApplied(projectId: string, revisionId: string): Promise<void> {
  const path = `projects/${projectId}/revisions/${revisionId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'revisions', revisionId), {
      applied: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeProjectComments(
  projectId: string,
  onData: (comments: ProjectComment[]) => void
): Unsubscribe {
  const path = `projects/${projectId}/comments`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as ProjectComment));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addProjectComment(comment: ProjectComment): Promise<void> {
  const path = `projects/${comment.projectId}/comments/${comment.id}`;
  try {
    await setDoc(doc(db, 'projects', comment.projectId, 'comments', comment.id), {
      id: clampString(comment.id, 128),
      projectId: clampString(comment.projectId, 128),
      authorId: clampString(comment.authorId, 128),
      authorName: clampString(comment.authorName, 120, 'Member'),
      section: clampString(comment.section, 60, 'general'),
      targetLabel: clampString(comment.targetLabel, 200),
      body: clampString(comment.body, 2000),
      resolved: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCommentResolved(
  projectId: string,
  commentId: string,
  resolved: boolean
): Promise<void> {
  const path = `projects/${projectId}/comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'projects', projectId, 'comments', commentId), {
      resolved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProjectComment(projectId: string, commentId: string): Promise<void> {
  const path = `projects/${projectId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
