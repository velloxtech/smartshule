export type EnhancementStatus = 'PENDING' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'VERIFIED' | 'DUPLICATE' | 'SUSPICIOUS' | 'REQUIRES_MANUAL_REVIEW';

export interface ScholarshipAwardRecord { id:string; schoolId:string; studentId:string; name:string; sponsorName:string; academicYearId:string; termId?:string; awardType:'AMOUNT'|'PERCENTAGE'; awardValue:number; approvedAmount?:number; startDate:string; endDate?:string; status:EnhancementStatus; createdByUserId:string; approvedByUserId?:string; createdAt:string; }
export interface FeePayerRecord { id:string; schoolId:string; studentId:string; guardianUserId:string; verifiedPhone?:string; isPrimary:boolean; effectiveFrom:string; effectiveTo?:string; changedByUserId:string; changeReason?:string; createdAt:string; }
export interface TransportRouteRecord { id:string; schoolId:string; name:string; zone?:string; fullFee:number; oneWayPercentage:number; capacity:number; vehicleId?:string; driverUserId?:string; active:boolean; pickupPoints:Array<{id:string;name:string;sequenceNumber:number}>; assignedLearners:number; }
export interface MpesaSubmissionRecord { id:string; schoolId:string; studentId?:string; submittedByUserId:string; rawMessage:string; transactionCode?:string; amount?:number; transactionAt?:string; senderPhone?:string; recipientReference?:string; status:EnhancementStatus; authoritativeSource:'NONE'|'DARAJA'|'KCB_BUNI'|'MANUAL'; reviewRemarks?:string; createdAt:string; }
export interface ComplianceDocumentRecord { id:string; schoolId:string; subjectType:string; subjectId:string; category:string; originalFileName:string; storageKey:string; mimeType:string; fileSize:number; versionNumber:number; submissionDate:string; expiryDate?:string; status:'PENDING'|'APPROVED'|'REJECTED'; requirementId?:string; }
export interface AdmissionApplicationRecord { id:string; schoolId:string; applicationReference:string; status:'SUBMITTED'|'UNDER_REVIEW'|'APPROVED'|'REJECTED'|'CONVERTED'; applicantUserId?:string; learnerPayload:any; guardianPayload:any; servicePayload:any; academicYearId?:string; submittedAt:string; reviewedByUserId?:string; reviewRemarks?:string; }
export interface AcademicRestrictionRecord { id:string; schoolId:string; studentId:string; serviceKey:string; status:'ACTIVE'|'LIFTED'|'EXCEPTION'; reason:string; source:string; exceptionUntil?:string; appliedByUserId:string; appliedAt:string; liftedByUserId?:string; liftedAt?:string; }

export interface ISystemEnhancementRepository {
  createScholarship(input: Omit<ScholarshipAwardRecord,'createdAt'|'status'|'approvedAmount'>): Promise<ScholarshipAwardRecord>;
  listScholarships(schoolId:string, studentId?:string): Promise<ScholarshipAwardRecord[]>;
  reviewScholarship(id:string, schoolId:string, status:'APPROVED'|'REJECTED', reviewerId:string, approvedAmount?:number): Promise<ScholarshipAwardRecord>;
  setFeePayer(input: Omit<FeePayerRecord,'createdAt'|'effectiveFrom'|'effectiveTo'|'isPrimary'>): Promise<FeePayerRecord>;
  listFeePayers(schoolId:string, studentId:string): Promise<FeePayerRecord[]>;
  createRoute(input: Omit<TransportRouteRecord,'pickupPoints'|'assignedLearners'> & {pickupPoints?:Array<{name:string;sequenceNumber?:number}>}): Promise<TransportRouteRecord>;
  listRoutes(schoolId:string): Promise<TransportRouteRecord[]>;
  submitMpesa(input: Omit<MpesaSubmissionRecord,'createdAt'|'status'|'authoritativeSource'>): Promise<MpesaSubmissionRecord>;
  listMpesa(schoolId:string, status?:string): Promise<MpesaSubmissionRecord[]>;
  reviewMpesa(id:string, schoolId:string, status:EnhancementStatus, reviewerId:string, remarks?:string): Promise<MpesaSubmissionRecord>;
  createComplianceDocument(input: ComplianceDocumentRecord): Promise<ComplianceDocumentRecord>;
  listComplianceDocuments(schoolId:string, subjectType?:string, subjectId?:string): Promise<ComplianceDocumentRecord[]>;
  createAdmissionApplication(input: Omit<AdmissionApplicationRecord,'id'|'status'|'submittedAt'>): Promise<AdmissionApplicationRecord>;
  listAdmissionApplications(schoolId:string, status?:string): Promise<AdmissionApplicationRecord[]>;
  reviewAdmissionApplication(id:string, schoolId:string, status:'APPROVED'|'REJECTED', reviewerId:string, remarks?:string): Promise<AdmissionApplicationRecord>;
  createRestriction(input: Omit<AcademicRestrictionRecord,'id'|'status'|'appliedAt'>): Promise<AcademicRestrictionRecord>;
  listRestrictions(schoolId:string, studentId?:string): Promise<AcademicRestrictionRecord[]>;
  liftRestriction(id:string, schoolId:string, actorId:string, exception?:boolean): Promise<AcademicRestrictionRecord>;
}
