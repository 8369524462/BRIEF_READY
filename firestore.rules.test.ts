/**
 * Phase 0 Payload-First Security Test Specification Runner
 * Verifies BriefReady data invariants and Dirty Dozen rejection rules.
 */

export interface SecurityPayloadCase {
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  violatedInvariant: string;
  payloadSummary: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityPayloadCase[] = [
  {
    name: '01. Shadow Field Injection on Project',
    collection: '/projects/proj_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'keys().hasOnly(...) rejects unknown field isSuperAdmin',
    payloadSummary: { id: 'proj_1', ownerId: 'user_a', isSuperAdmin: true },
  },
  {
    name: '02. Owner Spoofing on Project Create',
    collection: '/projects/proj_2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'incoming().ownerId == request.auth.uid',
    payloadSummary: { id: 'proj_2', ownerId: 'victim_uid' },
  },
  {
    name: '03. Unverified Email Write Attempt',
    collection: '/projects/proj_3',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'request.auth.token.email_verified == true',
    payloadSummary: { auth: { uid: 'user_a', email_verified: false } },
  },
  {
    name: '04. ID Poisoning Attack (Oversized ID)',
    collection: `/projects/${'x'.repeat(300)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'isValidId(projectId) enforces <= 128 chars and regex',
    payloadSummary: { idLength: 300 },
  },
  {
    name: '05. Denial of Wallet Oversized Client Request',
    collection: '/projects/proj_5',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'clientRequest.size() <= 20000',
    payloadSummary: { clientRequestLength: 25000 },
  },
  {
    name: '06. Blanket List Query Scraping on Projects',
    collection: '/projects',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'allow list requires request.auth.uid in resource.data.memberUids',
    payloadSummary: { query: 'unscoped collection(projects)' },
  },
  {
    name: '07. Cross-User PII Read on /users',
    collection: '/users/victim_uid',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'isOwner(userId) strictly isolates PII',
    payloadSummary: { callerUid: 'attacker_uid', targetUid: 'victim_uid' },
  },
  {
    name: '08. Uninvited Self-Join to Project',
    collection: '/projects/proj_8',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'isInvitedToProject(existing()) checks verified email in pendingInviteEmails',
    payloadSummary: { memberUids: ['owner_uid', 'attacker_uid'] },
  },
  {
    name: '09. Tampering With Approved Terminal Brief',
    collection: '/projects/proj_9',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'existing().status != approved locks brief content',
    payloadSummary: { existingStatus: 'approved', overview: 'Tampered scope' },
  },
  {
    name: '10. Collaborator Role Escalation in Subcollection',
    collection: '/projects/proj_10/members/collab_uid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'isParentOwner(projectId) required for role changes',
    payloadSummary: { callerRole: 'reviewer', newRole: 'owner' },
  },
  {
    name: '11. Client Timestamp Forgery',
    collection: '/projects/proj_11/comments/c_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'createdAt == request.time && updatedAt == request.time',
    payloadSummary: { createdAt: '1999-01-01T00:00:00Z' },
  },
  {
    name: '12. Orphaned Invite for Unowned Project',
    collection: '/invites/inv_12',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    violatedInvariant: 'get(project).data.ownerId == request.auth.uid',
    payloadSummary: { projectId: 'other_users_project', inviteeEmail: 'friend@example.com' },
  },
];

export function validateDirtyDozenSpec(): boolean {
  return DIRTY_DOZEN_CASES.length === 12 && DIRTY_DOZEN_CASES.every((c) => c.expected === 'PERMISSION_DENIED');
}
