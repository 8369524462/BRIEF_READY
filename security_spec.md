# BriefReady Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **User Isolation**: `/users/{userId}` contains private profile info (`email`) and may only be read or written by the authenticated owner (`request.auth.uid == userId`). No user listing is allowed.
2. **Project Membership & Master Gate**: `/projects/{projectId}` is strictly restricted to users whose `uid` is present in `memberUids` (bounded `<= 10`) or whose verified email is in `pendingInviteEmails`. All subcollections (`/members`, `/revisions`, `/comments`) enforce a Master Gate reading the parent `/projects/{projectId}` document.
3. **Immutable Ownership & Temporal Integrity**: `ownerId`, `id`, and `createdAt` are immutable after creation. Every `create` requires `createdAt == request.time && updatedAt == request.time`, and every `update` requires `updatedAt == request.time`.
4. **Terminal State Locking**: When `project.status == 'approved'`, collaborative requirement edits are locked; only the owner may explicitly reopen the brief (`'approved' -> 'in_review'`). Similarly, `/invites/{inviteId}` locks once status leaves `'pending'`.
5. **Action-Based Updates & Anti-Shadow-Field**: Every `update` block uses explicit `affectedKeys().hasOnly(...)` action branches preceded by a full `isValid[Entity](incoming())` schema validator.
6. **Verified Identity**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Project Create**: Creating a project with an extra `isAdmin: true` or `verified: true` key -> Rejected by `hasOnly(...)`.
2. **Owner Spoofing**: Creating a project with `ownerId: "victim-uid"` -> Rejected by `incoming().ownerId == request.auth.uid`.
3. **Unverified Email Write**: Attempting any write with `email_verified: false` -> Rejected by `isVerifiedUser()`.
4. **ID Poisoning (1.5KB Document ID)**: Writing to `/projects/${"a".repeat(1500)}` -> Rejected by `isValidId(projectId)`.
5. **Oversized Client Request (Denial of Wallet)**: Creating a project with `clientRequest.length = 25000` -> Rejected by `clientRequest.size() <= 20000`.
6. **Unauthorized List Scraping**: Listing `/projects` without scoping to `memberUids` -> Rejected by `allow list: if isSignedIn() && request.auth.uid in resource.data.memberUids`.
7. **PII Leak on Users Collection**: Reading `/users/other-uid` as an authenticated non-owner -> Rejected by `isOwner(userId)`.
8. **Direct Membership Escalation**: Adding oneself to `memberUids` without an active entry in `pendingInviteEmails` -> Rejected by `isInvitedToProject(existing())`.
9. **Locked Brief Tampering**: Editing requirements or deliverables when `existing().status == 'approved'` -> Rejected by `existing().status != 'approved'`.
10. **Role Escalation in Subcollection**: A `reviewer` updating `/projects/{id}/members/{uid}` to `role: 'owner'` -> Rejected by `isParentOwner(projectId)`.
11. **Timestamp Forgery**: Passing a backdated `createdAt` or `updatedAt` timestamp -> Rejected by `== request.time`.
12. **Orphaned Invite Creation**: Creating `/invites/{id}` referencing a non-existent or non-owned `projectId` -> Rejected by `exists(...)` and `ownerId == request.auth.uid` check.
