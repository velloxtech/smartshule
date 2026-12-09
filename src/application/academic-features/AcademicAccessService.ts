import {ILessonPlanRepository} from '../../core/ports/repositories/ISchemeOfWorkRepository';
import { createHash, randomUUID } from 'crypto';
import { AcademicDocument, AcademicRepository } from './AcademicRepository';
import { AcademicActor, TeacherAssignmentAccess } from '../shared/TeacherAssignmentAccess';
import { IStudentRepository } from '../../core/ports/repositories/IStudentRepository';
import { IAcademicRepository } from '../../core/ports/repositories/IAcademicRepository';
import { ICBCAssessmentRepository } from '../../core/ports/repositories/ICbcAssessmentRepository';
import { DomainError, ForbiddenError, NotFoundError, ValidationError } from '../../core/domain/shared/Errors';

export const ACADEMIC_CATEGORIES=['DAILY','FORMATIVE','SUMMATIVE','PORTFOLIO','PROGRESS_REPORTS','REPORT_DOWNLOADS'] as const;
export type AcademicCategory=typeof ACADEMIC_CATEGORIES[number];
export type AssessmentKind='formative'|'summative'|'report';
export const academicParents=(actor:AcademicActor)=>['PARENT','GUARDIAN'].includes(actor.role);
export const ACADEMIC_MANAGERS=['SUPER_ADMIN','ADMIN','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER'];
export const ACADEMIC_STAFF=[...ACADEMIC_MANAGERS,'TEACHER'];
export class AcademicAccessRestrictedError extends DomainError {
 constructor(){super('Academic Records Access Restricted. Please contact the school administration for assistance and clearance.','ACADEMIC_ACCESS_RESTRICTED',403);}
}
/** Publication is bound to the exact persisted content: editing cannot keep an old approval. */
export function assessmentFingerprint(record:Record<string,any>):string {
 const ordered=(value:any):any=>value instanceof Date?value.toISOString():Array.isArray(value)?value.map(ordered):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).filter(k=>!['createdAt','updatedAt'].includes(k)).sort().map(k=>[k,ordered(value[k])])):value;
 return createHash('sha256').update(JSON.stringify(ordered(record))).digest('hex');
}
export class AcademicAccessService {
 constructor(public repository:AcademicRepository, private students:IStudentRepository, private academic:IAcademicRepository, private assessments:ICBCAssessmentRepository, private assignments:TeacherAssignmentAccess, private linkedIds:(userId:string)=>Promise<string[]>,private lessons?:ILessonPlanRepository){ }
 async learner(actor:AcademicActor,id:string,learningAreaId?:string){
  const student=await this.students.findById(id);
  if(!student||student.schoolId!==actor.schoolId)throw new NotFoundError('Learner',id);
  if(academicParents(actor)){if(!(await this.linkedIds(actor.userId)).includes(id))throw new ForbiddenError('Access is limited to your linked learners.');}
  else{
   if(!ACADEMIC_STAFF.includes(actor.role))throw new ForbiddenError('Academic access denied.');
   if(actor.role==='TEACHER')await this.assignments.assert(actor,{classRoomId:student.classroomId,streamId:student.streamId,learningAreaId});
  }
  return student;
 }
 async status(actor:AcademicActor,studentId:string,internal=false){
  await this.learner(actor,studentId);
  const document=await this.repository.get(actor.schoolId!,'access:'+studentId);
  const now=new Date().toISOString();
  const rules=document?.data.rules||{};
  const categories=Object.fromEntries(ACADEMIC_CATEGORIES.map(category=>[category,Boolean(rules[category]?.locked&&(!rules[category].expiresAt||Date.parse(rules[category].expiresAt)>Date.parse(now)))]));
  const school=await this.academic.getSchool(actor.schoolId);
  const result={studentId,categories,restricted:Object.values(categories).some(Boolean),revision:document?.revision||0,contact:{name:school?.name,phone:school?.phone,email:school?.email}};
  return internal&&ACADEMIC_MANAGERS.includes(actor.role)?{...result,rules,history:await this.repository.history(actor.schoolId!,'access:'+studentId)}:result;
 }
 async assertParentAccess(actor:AcademicActor,studentId:string,categories:AcademicCategory[]){
  if(!academicParents(actor))return;
  const status=await this.status(actor,studentId);
  if(categories.some(category=>status.categories[category]))throw new AcademicAccessRestrictedError();
 }
 async changeAccess(actor:AcademicActor,studentId:string,input:{categories:AcademicCategory[];locked:boolean;reason:string;internalRemarks?:string;expiresAt?:string;revision:number}){
  if(!ACADEMIC_MANAGERS.includes(actor.role))throw new ForbiddenError('Only authorized school administrators may restrict or restore academic access.');
  await this.learner(actor,studentId);
  if(!input.reason.trim()||!input.categories.length||input.categories.some(c=>!ACADEMIC_CATEGORIES.includes(c)))throw new ValidationError('Select academic categories and provide a reason.');
  if(input.expiresAt&&(!Number.isFinite(Date.parse(input.expiresAt))||Date.parse(input.expiresAt)<=Date.now()))throw new ValidationError('Expiry must be a future date.');
  const id='access:'+studentId;const current=await this.repository.get(actor.schoolId!,id);const now=new Date().toISOString();
  const rules={...current?.data.rules};for(const category of input.categories)rules[category]={locked:input.locked,reason:input.reason,internalRemarks:input.internalRemarks,expiresAt:input.locked?input.expiresAt:undefined,actorId:actor.userId,at:now};
  await this.save(actor,{id,studentId,schoolId:actor.schoolId!,kind:'ACCESS',revision:input.revision+1,data:{rules}},input.revision,input.locked?'ACADEMIC_ACCESS_RESTRICTED':'ACADEMIC_ACCESS_RESTORED',{...input,at:now});
  return this.status(actor,studentId,true);
 }
 async save(actor:AcademicActor,document:AcademicDocument,expected:number,action:string,details:Record<string,unknown>={}){
  await this.repository.save(document,expected,{id:randomUUID(),documentId:document.id,schoolId:actor.schoolId!,actorId:actor.userId,at:new Date().toISOString(),action,details});
 }
 async record(kind:AssessmentKind,id:string):Promise<Record<string,any>>{
  const record=kind==='formative'?await this.assessments.findFormativeById(id):kind==='summative'?await this.assessments.findSummativeById(id):await this.assessments.findReportCardById(id);
  if(!record)throw new NotFoundError('Assessment',id);return record.toJSON();
 }
 async authorizeRecord(actor:AcademicActor,kind:AssessmentKind,record:Record<string,any>){
  const student=await this.learner(actor,record.studentId,record.learningAreaId);
  if(actor.role==='TEACHER'&&kind==='report'&&!await this.assignments.canClassTeacher(actor,{classRoomId:student.classroomId,streamId:student.streamId}))throw new ForbiddenError('Report history requires the assigned class teacher or school leadership.');
  return student;
 }
 async published(kind:AssessmentKind,record:Record<string,any>,documents:AcademicDocument[]){
  const metadata=documents.find(d=>d.id===`assessment:${kind}:${record.id}`);
  return metadata?.data.status==='PUBLISHED'&&metadata.data.fingerprint===assessmentFingerprint(record);
 }
 async parentRecords<T extends {toJSON():any}>(actor:AcademicActor,studentId:string,kind:AssessmentKind,records:T[],strict=false):Promise<T[]>{
  await this.learner(actor,studentId);
  const categories:AcademicCategory[]=kind==='formative'?['DAILY','FORMATIVE']:kind==='summative'?['SUMMATIVE']:['PROGRESS_REPORTS'];
  const state=await this.status(actor,studentId);
  if(categories.some(c=>state.categories[c])){if(strict)throw new AcademicAccessRestrictedError();return [];}
  const documents=await this.repository.list(actor.schoolId!,'ASSESSMENT',studentId);
  const result:T[]=[];for(const record of records)if(await this.published(kind,record.toJSON(),documents))result.push(record);return result;
 }
 async validateDetails(actor:AcademicActor,studentId:string,learningAreaId:string|undefined,details:Record<string,any>){
  const student=await this.learner(actor,studentId,learningAreaId);
  for(const id of details.evidenceIds||[]){const file=await this.repository.get(actor.schoolId!,'file:'+id);if(!file||file.kind!=='FILE'||file.studentId!==studentId||file.data.purpose!=='EVIDENCE')throw new ValidationError('Evidence must belong to this learner.');}
  if(details.sourceLessonPlanId){
   const plan=await this.lessons?.findById(details.sourceLessonPlanId);const source=plan?.toJSON();
   if(!source||source.classRoomId!==student.classroomId||(source.streamId&&source.streamId!==student.streamId)||source.learningAreaId!==learningAreaId)throw new ValidationError('The source lesson must match this learner’s class, stream and learning area.');
   await this.assignments.assert(actor,source,true);
  }
 }
 async publication(actor:AcademicActor,kind:AssessmentKind,id:string,input:{action:'SAVE_DETAILS'|'SUBMIT'|'PUBLISH'|'RETURN'|'UNPUBLISH';revision:number;reason?:string;details?:Record<string,any>}){
  if(!ACADEMIC_STAFF.includes(actor.role))throw new ForbiddenError('Assessment editing requires academic staff access.');
  const record=await this.record(kind,id);await this.authorizeRecord(actor,kind,record);
  if(input.details)await this.validateDetails(actor,record.studentId,record.learningAreaId,input.details);
  const key=`assessment:${kind}:${id}`;const current=await this.repository.get(actor.schoolId!,key);
  if(actor.role==='TEACHER'&&input.action==='PUBLISH')throw new ForbiddenError('Publication requires school leadership review.');
  if(actor.role==='TEACHER'){const student=await this.learner(actor,record.studentId,record.learningAreaId);const own=await this.assignments.assignments(actor);if(kind==='report'){if(!await this.assignments.canClassTeacher(actor,{classRoomId:student.classroomId,streamId:student.streamId}))throw new ForbiddenError('Only the class teacher may submit this report.');}else if(![actor.userId,own.teacher.id].includes(record.teacherId))throw new ForbiddenError('Only the assessing teacher may change this record.');}
  if(['RETURN','UNPUBLISH'].includes(input.action)&&!ACADEMIC_MANAGERS.includes(actor.role))throw new ForbiddenError('School leadership review is required.');
  if(input.action==='PUBLISH'&&(current?.data.status!=='SUBMITTED'||current.data.fingerprint!==assessmentFingerprint(record)))throw new ValidationError('Submit the current assessment before publication.');
  if(['RETURN','UNPUBLISH'].includes(input.action)&&!input.reason?.trim())throw new ValidationError('Provide a review reason.');
  const statuses={SAVE_DETAILS:'DRAFT',SUBMIT:'SUBMITTED',PUBLISH:'PUBLISHED',RETURN:'RETURNED',UNPUBLISH:'DRAFT'};
  const details={...record.learningDetails,...current?.data.details,...(input.details||{})};
  const document:AcademicDocument={id:key,studentId:record.studentId,schoolId:actor.schoolId!,kind:'ASSESSMENT',revision:input.revision+1,data:{kind,recordId:id,status:statuses[input.action],fingerprint:assessmentFingerprint(record),details,changedBy:actor.userId,changedAt:new Date().toISOString()}};
  await this.save(actor,document,input.revision,input.action,{reason:input.reason||'',recordId:id,kind,previousState:current?.data||null,nextState:document.data});return document;
 }
}
