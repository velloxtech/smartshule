import {PciIntegration} from './LessonAssessment';
import { Entity } from '../shared/Entity';
import { CoreCompetency, CoreValue } from '../cbc/CbcAssessment';

export enum LessonPlanStatus {
  DRAFT = 'DRAFT',
  /** Legacy status retained for previously saved lesson records. */
  RECORDED = 'RECORDED',
  SUBMITTED = 'SUBMITTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED'
}

export interface LessonDevelopmentStep {
  stepNumber: number; // 1, 2, 3
  stepTitle: string; // "Introduction", "Step 1: Concept Exploration", "Step 2: Practical Group Activity", "Conclusion"
  durationMinutes: number;
  teacherActivities: string;
  learnerActivities: string;
  learningPoints?: string;
  resources?: string;
  assessmentCriterion?: string;
}

export interface LessonPlanProps {
  pciIntegrations?: PciIntegration[];
  differentiation?: string;
  otherLearningAreas?: string[];
  communityServiceActivities?: string;
  nonFormalActivity?: string;
  assessmentRubric?: {criterion:string; exceeds:string; meets:string; approaching:string; below:string}[];

  weekNumber?: number;
  lessonNumber?: number;
  lessonTime?: string;
  pcis?: string[];

  teacherId: string;
  schemeOfWorkEntryId?: string;
  learningAreaId: string;
  classRoomId: string;
  streamId?: string;
  lessonDate: string; // YYYY-MM-DD
  durationMinutes: number; // e.g. 40
  rollBoys?: number;
  rollGirls?: number;
  strand: string;
  subStrand: string;
  specificLearningOutcomes: string[];
  keyInquiryQuestions: string[];
  coreCompetenciesAddressed: CoreCompetency[];
  valuesAddressed: CoreValue[];
  learningExperiences?: string[];
  assessmentMethods?: string[];
  learningResources: string[];
  steps: LessonDevelopmentStep[];
  extendedActivity?: string;
  teacherSelfReflection?: string;
  status?: LessonPlanStatus;
  submittedAt?: Date;
  reviewedByUserId?: string;
  reviewedAt?: Date;
  reviewRemarks?: string;
}

export class LessonPlan extends Entity<LessonPlanProps> {
  public static create(props: LessonPlanProps, id: string, createdAt?: Date, updatedAt?: Date): LessonPlan {
    return new LessonPlan(props, id, createdAt, updatedAt);
  }

  public get teacherId(): string {
    return this._props.teacherId;
  }

  public get learningAreaId(): string {
    return this._props.learningAreaId;
  }

  public get classRoomId(): string {
    return this._props.classRoomId;
  }

  public get streamId(): string | undefined {
    return this._props.streamId;
  }

  public get lessonDate(): string {
    return this._props.lessonDate;
  }

  public get durationMinutes(): number {
    return this._props.durationMinutes;
  }

  public get strand(): string {
    return this._props.strand;
  }

  public get subStrand(): string {
    return this._props.subStrand;
  }

  public get specificLearningOutcomes(): string[] {
    return this._props.specificLearningOutcomes;
  }

  public get steps(): LessonDevelopmentStep[] {
    return this._props.steps;
  }

  public get teacherSelfReflection(): string | undefined {
    return this._props.teacherSelfReflection;
  }

  public get status(): LessonPlanStatus {
    return this._props.status || LessonPlanStatus.DRAFT;
  }

  public get submittedAt(): Date | undefined {
    return this._props.submittedAt;
  }

  public get reviewedByUserId(): string | undefined {
    return this._props.reviewedByUserId;
  }

  public get reviewedAt(): Date | undefined {
    return this._props.reviewedAt;
  }

  public get reviewRemarks(): string | undefined {
    return this._props.reviewRemarks;
  }

  public setReflection(reflection: string): void {
    this._props.teacherSelfReflection = reflection;
    this.touch();
  }

  public submit(): void {
    this._props.status = LessonPlanStatus.SUBMITTED;
    this._props.submittedAt = new Date();
    this.touch();
  }

  public approve(reviewerUserId: string, remarks?: string): void {
    this._props.status = LessonPlanStatus.APPROVED;
    this._props.reviewedByUserId = reviewerUserId;
    this._props.reviewedAt = new Date();
    this._props.reviewRemarks = remarks || 'Approved';
    this.touch();
  }

  public reject(reviewerUserId: string, remarks: string): void {
    this._props.status = LessonPlanStatus.REJECTED;
    this._props.reviewedByUserId = reviewerUserId;
    this._props.reviewedAt = new Date();
    this._props.reviewRemarks = remarks;
    this.touch();
  }

  public toJSON() {
    return {
      id: this.id,
      teacherId: this.teacherId,
      schemeOfWorkEntryId: this._props.schemeOfWorkEntryId,
      learningAreaId: this.learningAreaId,
      classRoomId: this.classRoomId,
      streamId: this.streamId,
      weekNumber: this._props.weekNumber,
      lessonNumber: this._props.lessonNumber,
      lessonTime: this._props.lessonTime,
      pcis: this._props.pcis,
      pciIntegrations: this._props.pciIntegrations,
      differentiation: this._props.differentiation,
      otherLearningAreas: this._props.otherLearningAreas,
      communityServiceActivities: this._props.communityServiceActivities,
      nonFormalActivity: this._props.nonFormalActivity,
      assessmentRubric: this._props.assessmentRubric,

      rollBoys: this._props.rollBoys,
      rollGirls: this._props.rollGirls,
      lessonDate: this.lessonDate,
      durationMinutes: this.durationMinutes,
      roll: {
        boys: this._props.rollBoys ?? 0,
        girls: this._props.rollGirls ?? 0,
        total: (this._props.rollBoys ?? 0) + (this._props.rollGirls ?? 0)
      },
      strand: this.strand,
      subStrand: this.subStrand,
      specificLearningOutcomes: this.specificLearningOutcomes,
      keyInquiryQuestions: this._props.keyInquiryQuestions,
      coreCompetenciesAddressed: this._props.coreCompetenciesAddressed,
      valuesAddressed: this._props.valuesAddressed,
      learningExperiences: this._props.learningExperiences,
      assessmentMethods: this._props.assessmentMethods,
      learningResources: this._props.learningResources,
      steps: this.steps,
      extendedActivity: this._props.extendedActivity,
      teacherSelfReflection: this.teacherSelfReflection,
      status: this.status,
      submittedAt: this._props.submittedAt,
      reviewedByUserId: this._props.reviewedByUserId,
      reviewedAt: this._props.reviewedAt,
      reviewRemarks: this._props.reviewRemarks,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}
