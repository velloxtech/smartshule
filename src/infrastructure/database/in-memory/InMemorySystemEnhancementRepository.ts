import { ISystemEnhancementRepository, ScholarshipAwardRecord, FeePayerRecord, TransportRouteRecord, MpesaSubmissionRecord, ComplianceDocumentRecord, EnhancementStatus, AdmissionApplicationRecord, AcademicRestrictionRecord } from '../../../core/ports/repositories/ISystemEnhancementRepository';
import { randomUUID } from 'crypto';

export class InMemorySystemEnhancementRepository implements ISystemEnhancementRepository {
  private scholarships:ScholarshipAwardRecord[]=[]; private payers:FeePayerRecord[]=[]; private routes:TransportRouteRecord[]=[]; private mpesa:MpesaSubmissionRecord[]=[]; private documents:ComplianceDocumentRecord[]=[]; private applications:AdmissionApplicationRecord[]=[]; private restrictions:AcademicRestrictionRecord[]=[];
  async createScholarship(input:any){const r={...input,id:randomUUID(),status:'PENDING',createdAt:new Date().toISOString()} as ScholarshipAwardRecord;this.scholarships.push(r);return r;}
  async listScholarships(schoolId:string,studentId?:string){return this.scholarships.filter(x=>x.schoolId===schoolId&&(!studentId||x.studentId===studentId));}
  async reviewScholarship(id:string,schoolId:string,status:'APPROVED'|'REJECTED',reviewerId:string,approvedAmount?:number){const r=this.scholarships.find(x=>x.id===id&&x.schoolId===schoolId);if(!r)throw new Error('Scholarship not found');r.status=status;r.approvedByUserId=reviewerId;r.approvedAmount=approvedAmount;return r;}
  async setFeePayer(input:any){this.payers.filter(x=>x.schoolId===input.schoolId&&x.studentId===input.studentId&&x.effectiveTo===undefined).forEach(x=>x.effectiveTo=new Date().toISOString());const r={...input,id:randomUUID(),isPrimary:true,effectiveFrom:new Date().toISOString(),createdAt:new Date().toISOString()} as FeePayerRecord;this.payers.push(r);return r;}
  async listFeePayers(schoolId:string,studentId:string){return this.payers.filter(x=>x.schoolId===schoolId&&x.studentId===studentId);}
  async createRoute(input:any){const r={...input,id:randomUUID(),pickupPoints:(input.pickupPoints||[]).map((p:any)=>({...p,id:randomUUID(),sequenceNumber:p.sequenceNumber||1})),assignedLearners:0} as TransportRouteRecord;this.routes.push(r);return r;}
  async listRoutes(schoolId:string){return this.routes.filter(x=>x.schoolId===schoolId);}
  async submitMpesa(input:any){const duplicate=this.mpesa.find(x=>x.transactionCode&&input.transactionCode&&x.transactionCode===input.transactionCode);const r={...input,id:randomUUID(),status:duplicate?'DUPLICATE':'PENDING',authoritativeSource:'NONE',createdAt:new Date().toISOString()} as MpesaSubmissionRecord;this.mpesa.push(r);return r;}
  async listMpesa(schoolId:string,status?:string){return this.mpesa.filter(x=>x.schoolId===schoolId&&(!status||x.status===status));}
  async reviewMpesa(id:string,schoolId:string,status:EnhancementStatus,reviewerId:string,remarks?:string){const r=this.mpesa.find(x=>x.id===id&&x.schoolId===schoolId);if(!r)throw new Error('Payment submission not found');r.status=status;r.reviewRemarks=remarks;r.authoritativeSource=status==='APPROVED'?'MANUAL':'NONE';return r;}
  async createComplianceDocument(input:ComplianceDocumentRecord){this.documents.push(input);return input;}
  async listComplianceDocuments(schoolId:string,subjectType?:string,subjectId?:string){return this.documents.filter(x=>x.schoolId===schoolId&&(!subjectType||x.subjectType===subjectType)&&(!subjectId||x.subjectId===subjectId));}
  async createAdmissionApplication(i:any){const r={...i,id:randomUUID(),status:'SUBMITTED',submittedAt:new Date().toISOString()} as AdmissionApplicationRecord;this.applications.push(r);return r;}
  async listAdmissionApplications(s:string,status?:string){return this.applications.filter(x=>x.schoolId===s&&(!status||x.status===status));}
  async reviewAdmissionApplication(id:string,s:string,status:'APPROVED'|'REJECTED',u:string,remarks?:string){const r=this.applications.find(x=>x.id===id&&x.schoolId===s);if(!r)throw new Error('Admission application not found');r.status=status;r.reviewedByUserId=u;r.reviewRemarks=remarks;return r;}
  async createRestriction(i:any){const r={...i,id:randomUUID(),status:'ACTIVE',appliedAt:new Date().toISOString()} as AcademicRestrictionRecord;this.restrictions.push(r);return r;}
  async listRestrictions(s:string,st?:string){return this.restrictions.filter(x=>x.schoolId===s&&(!st||x.studentId===st));}
  async liftRestriction(id:string,s:string,u:string,exception=false){const r=this.restrictions.find(x=>x.id===id&&x.schoolId===s);if(!r)throw new Error('Restriction not found');r.status=exception?'EXCEPTION':'LIFTED';r.liftedByUserId=u;r.liftedAt=new Date().toISOString();return r;}
}
