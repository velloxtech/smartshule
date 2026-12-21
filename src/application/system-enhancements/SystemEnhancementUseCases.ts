import { ISystemEnhancementRepository, EnhancementStatus } from '../../core/ports/repositories/ISystemEnhancementRepository';
import { calculateScholarship, calculateTransportCharge } from '../../core/domain/finance/SystemEnhancementFinancialRules';
import { parseMpesaMessage } from '../finance/MpesaMessageParser';

export class SystemEnhancementUseCases {
  constructor(private repo:ISystemEnhancementRepository){}
  createScholarship(input:any){return this.repo.createScholarship(input);}
  listScholarships(schoolId:string,studentId?:string){return this.repo.listScholarships(schoolId,studentId);}
  async reviewScholarship(id:string,schoolId:string,status:'APPROVED'|'REJECTED',reviewerId:string){const rows=await this.repo.listScholarships(schoolId);const r=rows.find(x=>x.id===id);if(!r)throw new Error('Scholarship not found');const approvedAmount=status==='APPROVED'?calculateScholarship({awardType:r.awardType,awardValue:r.awardValue,approved:true}).scholarshipAmount:0;return this.repo.reviewScholarship(id,schoolId,status,reviewerId,approvedAmount);}
  setFeePayer(input:any){return this.repo.setFeePayer(input);}
  listFeePayers(schoolId:string,studentId:string){return this.repo.listFeePayers(schoolId,studentId);}
  async createRoute(input:any){return this.repo.createRoute({...input,oneWayPercentage:input.oneWayPercentage??60});}
  listRoutes(schoolId:string){return this.repo.listRoutes(schoolId);}
  async submitMpesa(input:any){const parsed=parseMpesaMessage(input.rawMessage);return this.repo.submitMpesa({...input,transactionCode:input.transactionCode||parsed.transactionReference,amount:input.amount||parsed.amount,transactionAt:input.transactionAt||parsed.paymentDate,senderPhone:input.senderPhone||parsed.phoneNumber});}
  listMpesa(schoolId:string,status?:string){return this.repo.listMpesa(schoolId,status);}
  reviewMpesa(id:string,schoolId:string,status:EnhancementStatus,reviewerId:string,remarks?:string){return this.repo.reviewMpesa(id,schoolId,status,reviewerId,remarks);}
  createComplianceDocument(input:any){return this.repo.createComplianceDocument(input);}
  listComplianceDocuments(schoolId:string,type?:string,id?:string){return this.repo.listComplianceDocuments(schoolId,type,id);}
  createAdmissionApplication(input:any){return this.repo.createAdmissionApplication(input);}
  listAdmissionApplications(schoolId:string,status?:string){return this.repo.listAdmissionApplications(schoolId,status);}
  reviewAdmissionApplication(id:string,schoolId:string,status:'APPROVED'|'REJECTED',reviewerId:string,remarks?:string){return this.repo.reviewAdmissionApplication(id,schoolId,status,reviewerId,remarks);}
  createRestriction(input:any){return this.repo.createRestriction(input);}
  listRestrictions(schoolId:string,studentId?:string){return this.repo.listRestrictions(schoolId,studentId);}
  liftRestriction(id:string,schoolId:string,actorId:string,exception?:boolean){return this.repo.liftRestriction(id,schoolId,actorId,exception);}
  async dashboard(schoolId:string){const [scholarships,mpesa,routes]=await Promise.all([this.listScholarships(schoolId),this.listMpesa(schoolId),this.listRoutes(schoolId)]);return {scholarshipBeneficiaries:new Set(scholarships.filter(x=>x.status==='APPROVED').map(x=>x.studentId)).size,pendingPaymentVerification:mpesa.filter(x=>x.status==='PENDING').length+mpesa.filter(x=>x.status==='PENDING_REVIEW').length,suspiciousMpesa:mpesa.filter(x=>['SUSPICIOUS','DUPLICATE','REQUIRES_MANUAL_REVIEW'].includes(x.status)).length,transportEnrollment:routes.reduce((n,r)=>n+r.assignedLearners,0),routes};}
}
