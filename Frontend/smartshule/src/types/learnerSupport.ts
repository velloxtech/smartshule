export type {SupportCase,SupportScope,SupportEntry,SupportEvidence,SupportFlag,HomeActivity,SupportStatus} from '../../../../src/core/domain/learner-support/LearnerSupport';
import type {SupportCase,SupportFlag,HomeActivity} from '../../../../src/core/domain/learner-support/LearnerSupport';
export interface ParentSupportCase {
  id:string;studentId:string;studentName:string;className:string;learningAreaName:string;topicName:string;
  status:SupportCase['status'];revision:number;reviewDate?:string;
  homeActivities:Array<Omit<HomeActivity,'sharedBy'>>;
  parentFeedback:Array<Omit<SupportCase['parentFeedback'][number],'parentId'>>;
}
export interface SupportOption {id:string;name:string;className:string;areas:Array<{id:string;name:string}>}
export type SupportPrintDocument=Pick<SupportCase,'id'|'scope'|'studentName'|'admissionNumber'|'className'|'learningAreaName'|'topicName'|'entries'>&{documentSerial:string};
export type SupportCaseSummary=Omit<SupportCase,'entries'|'initialEvidence'|'homeActivities'|'parentFeedback'|'adminReviews'>&{archived?:boolean;sessionCount:number;sharedActivityCount:number;parentFeedbackCount:number;reviewCount:number};
export interface LearnerSupportOverview {
  period?:{academicYearId:string;termId:string};flags:SupportFlag[];cases:Array<SupportCaseSummary|ParentSupportCase>;
  options:SupportOption[];stats:{flagged?:number;active?:number;due?:number;resolved?:number;shared?:number};
}
