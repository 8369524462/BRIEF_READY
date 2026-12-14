export type PriorityLevel = 'High' | 'Medium' | 'Low';
export type RiskSeverity = 'Critical' | 'High' | 'Medium' | 'Low';
export type RiskCategory = 'Scope Creep' | 'Timeline' | 'Technical' | 'Communication';
export type ProjectStatus = 'draft' | 'in_review' | 'clarified' | 'approved';
export type MemberRole = 'owner' | 'editor' | 'reviewer';

export interface ConfirmedRequirement {
  id: string;
  title: string;
  description: string;
  evidence: string;
}

export interface UnclearRequirement {
  id: string;
  title: string;
  phrase: string;
  reason: string;
  priority: PriorityLevel;
  question: string;
  resolved: boolean;
  resolutionNote: string;
}

export interface MissingDetail {
  id: string;
  category: string;
  title: string;
  description: string;
  priority: PriorityLevel;
  question: string;
  resolved: boolean;
  resolutionNote: string;
}

export interface DeliverableItem {
  id: string;
  title: string;
  description: string;
  status: 'Confirmed' | 'Suggested · Confirm with client';
  completed: boolean;
}

export interface ClarificationQuestion {
  id: string;
  priority: PriorityLevel;
  category: string;
  question: string;
  targetGapTitle: string;
  answered: boolean;
  answer: string;
}

export interface RiskItem {
  id: string;
  title: string;
  category: RiskCategory;
  severity: RiskSeverity;
  evidenceOrTrigger: string;
  impact: string;
  mitigation: string;
  mitigated: boolean;
}

export interface ProjectResponsibilities {
  clientResponsibilities: string[];
  teamResponsibilities: string[];
  acceptanceCriteria: string[];
}

export interface ProjectData {
  id: string;
  ownerId: string;
  ownerName: string;
  memberUids: string[];
  pendingInviteEmails: string[];
  name: string;
  projectType: string;
  language: string;
  clientRequest: string;
  status: ProjectStatus;
  overview: string;
  objectives: string[];
  confirmedRequirements: ConfirmedRequirement[];
  unclearRequirements: UnclearRequirement[];
  missingDetails: MissingDetail[];
  deliverables: DeliverableItem[];
  clarificationQuestions: ClarificationQuestion[];
  riskAnalysis: RiskItem[];
  tbcItems: string[];
  timelineEstimate: string;
  responsibilities: ProjectResponsibilities;
  version: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectMember {
  uid: string;
  displayName: string;
  role: MemberRole;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface AddedChangeItem {
  title: string;
  description: string;
  evidence: string;
  impactLevel: PriorityLevel;
}

export interface ChangedRequirementItem {
  title: string;
  previousState: string;
  newState: string;
  evidence: string;
  impactNote: string;
}

export interface RemovedRequirementItem {
  title: string;
  previousEvidence: string;
  impactNote: string;
}

export interface ProjectRevision {
  id: string;
  projectId: string;
  version: number;
  authorId: string;
  authorName: string;
  previousRequest: string;
  updatedRequest: string;
  summary: string;
  addedItems: AddedChangeItem[];
  changedItems: ChangedRequirementItem[];
  removedItems: RemovedRequirementItem[];
  scopeImpact: string;
  riskLevel: RiskSeverity;
  applied: boolean;
  createdAt?: unknown;
}

export interface ProjectComment {
  id: string;
  projectId: string;
  authorId: string;
  authorName: string;
  section: string;
  targetLabel: string;
  body: string;
  resolved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectInvite {
  id: string;
  projectId: string;
  projectName: string;
  invitedByUid: string;
  invitedByName: string;
  inviteeEmail: string;
  role: 'editor' | 'reviewer';
  status: 'pending' | 'accepted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  roleTitle?: string;
  defaultLanguage?: string;
  defaultProjectType?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AnalysisResponsePayload {
  overview: string;
  objectives: string[];
  confirmedRequirements: ConfirmedRequirement[];
  unclearRequirements: UnclearRequirement[];
  missingDetails: MissingDetail[];
  deliverables: DeliverableItem[];
  clarificationQuestions: ClarificationQuestion[];
  riskAnalysis: RiskItem[];
  tbcItems: string[];
  timelineEstimate: string;
  responsibilities: ProjectResponsibilities;
}

export interface ChangeComparisonResponse {
  summary: string;
  addedItems: AddedChangeItem[];
  changedItems: ChangedRequirementItem[];
  removedItems: RemovedRequirementItem[];
  scopeImpact: string;
  riskLevel: RiskSeverity;
  recommendedQuestions: ClarificationQuestion[];
}
