import { CoreCompetency, CoreValue, PerformanceLevel } from './CbcAssessment';

export type AssessmentToolType =
  | 'FORMATIVE'
  | 'SUMMATIVE'
  | 'COMPETENCY_CHECKLIST'
  | 'LEARNER_OBSERVATION'
  | 'READING'
  | 'MATHEMATICS'
  | 'SOCIAL_EMOTIONAL';

export type AssessmentWorkflowStatus =
  | 'DRAFT'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'RETURNED_FOR_REVISION';

export interface AssessmentIndicator {
  id: string;
  title: string;
  description?: string;
  category?: string;
  outcomeRef?: string;
}

export interface LearnerToolEntry {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  profilePhotoUrl?: string;
  indicatorRatings: Record<string, PerformanceLevel>;
  overallLevel?: PerformanceLevel;
  generalObservations?: string;
  strengths?: string;
  areasRequiringSupport?: string;
  recommendedIntervention?: string;
  evidenceOfLearning?: string;
  teacherRemarks?: string;
  observationCategory?: string;
  readingActivity?: string;
  targetedCompetencies?: CoreCompetency[];
  valuesObserved?: CoreValue[];
  assessedAt?: string;
}

export interface AssessmentToolSession {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName?: string;
  toolType: AssessmentToolType;
  title: string;
  isCustom?: boolean;
  academicYearId: string;
  termId: string;
  classRoomId: string;
  className?: string;
  streamId?: string;
  streamName?: string;
  learningAreaId?: string;
  learningAreaName?: string;
  strandId?: string;
  strandTitle?: string;
  subStrandId?: string;
  subStrandTitle?: string;
  specificLearningOutcome?: string;
  assessmentDate: string;
  activityDescription?: string;
  instructions?: string;
  indicators: AssessmentIndicator[];
  entries: LearnerToolEntry[];
  status: AssessmentWorkflowStatus;
  parentVisible: boolean;
  submittedAt?: string;
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewComments?: string;
  createdAt: string;
  updatedAt: string;
}

export const ASSESSMENT_TOOL_TYPES: readonly AssessmentToolType[] = [
  'FORMATIVE',
  'SUMMATIVE',
  'COMPETENCY_CHECKLIST',
  'LEARNER_OBSERVATION',
  'READING',
  'MATHEMATICS',
  'SOCIAL_EMOTIONAL',
];

export const ASSESSMENT_WORKFLOW_STATUSES: readonly AssessmentWorkflowStatus[] = [
  'DRAFT',
  'IN_PROGRESS',
  'SUBMITTED',
  'PENDING_APPROVAL',
  'APPROVED',
  'RETURNED_FOR_REVISION',
];

/** Read-only reporting combines saved CBC results with submitted tool sessions without creating new sessions. */
export interface AssessmentReportRecord extends Omit<AssessmentToolSession, 'status'> {
  source: 'TOOL_SESSION' | 'CBC_FORMATIVE' | 'CBC_SUMMATIVE';
  sourceRecordId: string;
  status: AssessmentWorkflowStatus | 'RECORDED';
  scorePercentage?: number | null;
  scoreIssue?: string;
  duplicateIds?: string[];
}
