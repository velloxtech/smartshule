import { createHash,randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import path from 'path';
import { AcademicAccessService,academicParents,ACADEMIC_STAFF,ACADEMIC_MANAGERS, AcademicAccessRestrictedError } from './AcademicAccessService';
import { AcademicActor } from '../shared/TeacherAssignmentAccess';
import { ForbiddenError,NotFoundError,ValidationError } from '../../core/domain/shared/Errors';

export class AcademicFileService {
 constructor(private access:AcademicAccessService){}
 root(){
  if(process.env.NODE_ENV==='production'&&!process.env.ACADEMIC_PRIVATE_STORAGE_ROOT)throw new ValidationError('Persistent private academic storage has not been configured. Contact the school administrator.');
  return path.resolve(process.env.ACADEMIC_PRIVATE_STORAGE_ROOT||path.join(process.cwd(),'data/private-academic'));
 }
 async upload(actor:AcademicActor,input:{studentId?:string;purpose:'EVIDENCE'|'SCHEME_SOURCE';name:string;base64:string}){
  if(!ACADEMIC_STAFF.includes(actor.role))throw new ForbiddenError('Only authorized academic staff may upload academic files.');
  if(input.purpose==='EVIDENCE'){if(!input.studentId)throw new ValidationError('Select a learner.');await this.access.learner(actor,input.studentId);}
  if(!/^[A-Za-z0-9+/]*={0,2}$/.test(input.base64)||input.base64.length%4!==0)throw new ValidationError('Invalid base64 file.');
  const bytes=Buffer.from(input.base64,'base64');
  const max=input.purpose==='EVIDENCE'?10*1024*1024:15*1024*1024;
  if(!bytes.length||bytes.length>max)throw new ValidationError(`The file must be between 1 byte and ${max/1024/1024} MB.`);
  const ext=path.extname(input.name).toLowerCase();
  const types:Record<string,string>={'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.pdf':'application/pdf','.csv':'text/csv','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
  const allowed=input.purpose==='EVIDENCE'?['.jpg','.jpeg','.png','.webp','.pdf']:['.csv','.docx','.xlsx','.pdf'];
  if(!allowed.includes(ext))throw new ValidationError('Unsupported file format. Legacy .doc and scanned PDF OCR require a school-approved converter; convert to DOCX or XLSX first.');
  const magic=bytes.subarray(0,12);
  const valid=(['.jpg','.jpeg'].includes(ext)&&magic[0]===255&&magic[1]===216&&magic[2]===255)||(ext==='.png'&&magic.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))||(ext==='.webp'&&magic.subarray(0,4).toString()==='RIFF'&&magic.subarray(8,12).toString()==='WEBP')||(ext==='.pdf'&&magic.subarray(0,5).toString()==='%PDF-')||(['.docx','.xlsx'].includes(ext)&&magic.subarray(0,4).equals(Buffer.from([80,75,3,4])))||(ext==='.csv'&&!bytes.includes(0)&&!bytes.toString('utf8').includes('\ufffd'));
  if(!valid)throw new ValidationError('The file contents do not match its extension.');
  const id=randomUUID(),storageKey=randomUUID();
  await fs.mkdir(this.root(),{recursive:true,mode:0o700});
  const destination=path.join(this.root(),storageKey);
  await fs.writeFile(destination,bytes,{flag:'wx',mode:0o600});
  const data={purpose:input.purpose,name:path.basename(input.name).replace(/[\r\n\x00-\x1f]/g,'').slice(0,160),size:bytes.length,mime:types[ext],sha256:createHash('sha256').update(bytes).digest('hex'),storageKey,ownerId:actor.userId,parentVisible:false,createdAt:new Date().toISOString()};
  try{await this.access.save(actor,{id:'file:'+id,schoolId:actor.schoolId!,studentId:input.studentId,kind:'FILE',revision:1,data},0,'PRIVATE_FILE_UPLOADED',{name:data.name,size:data.size,purpose:data.purpose});}
  catch(error){await fs.unlink(destination).catch(()=>{});throw error;}
  return {id,name:data.name,size:data.size,mime:data.mime,parentVisible:false};
 }
 async metadata(actor:AcademicActor,id:string){const file=await this.access.repository.get(actor.schoolId!,'file:'+id);if(!file||file.kind!=='FILE')throw new NotFoundError('File',id);return file;}
 async bytes(actor:AcademicActor,id:string,sourceOnly=false){
  const file=await this.metadata(actor,id);
  if(file.data.purpose==='SCHEME_SOURCE'){
   if(academicParents(actor)||(!ACADEMIC_MANAGERS.includes(actor.role)&&file.data.ownerId!==actor.userId))throw new ForbiddenError('Scheme source access denied.');
  }else{
   if(sourceOnly)throw new ValidationError('Select a scheme source document.');
   await this.access.learner(actor,file.studentId!);
   if(academicParents(actor)){
    if(!file.data.parentVisible)throw new ForbiddenError('This evidence has not been approved for parent viewing.');
    const metadata=await this.access.repository.list(actor.schoolId!,'ASSESSMENT',file.studentId!);
    let authorized=false,restricted=false;
    for(const item of metadata.filter(d=>d.data.status==='PUBLISHED'&&d.data.details?.evidenceIds?.includes(id))){
     const record=await this.access.record(item.data.kind,item.data.recordId);
     if(await this.access.published(item.data.kind,record,[item])){try{await this.access.assertParentAccess(actor,file.studentId!,item.data.kind==='formative'?['DAILY','FORMATIVE']:item.data.kind==='summative'?['SUMMATIVE']:['PROGRESS_REPORTS','REPORT_DOWNLOADS']);authorized=true;break;}catch(error){if(!(error instanceof AcademicAccessRestrictedError))throw error;restricted=true;}}
    }
    if(!authorized){if(restricted)throw new AcademicAccessRestrictedError();throw new ForbiddenError('This evidence is not part of an accessible published assessment.');}
   }else if(actor.role==='TEACHER'){
    // Evidence access follows its assessment learning area, not merely any class assignment.
    const metadata=await this.access.repository.list(actor.schoolId!,'ASSESSMENT',file.studentId!);
    const related=metadata.filter(d=>d.data.details?.evidenceIds?.includes(id));
    if(file.data.ownerId!==actor.userId){let authorized=false;for(const item of related){const record:any=await this.access.record(item.data.kind,item.data.recordId);try{await this.access.authorizeRecord(actor,item.data.kind,record);authorized=true;break;}catch(e){if(!(e instanceof ForbiddenError))throw e;}}if(!authorized)throw new ForbiddenError('Assessment evidence access denied.');}
   }
  }
  if(!/^[0-9a-f-]{36}$/.test(file.data.storageKey))throw new ValidationError('Invalid stored file reference.');
  return {file,bytes:await fs.readFile(path.join(this.root(),file.data.storageKey))};
 }
 async approve(actor:AcademicActor,id:string,revision:number,parentVisible:boolean){
  if(!ACADEMIC_MANAGERS.includes(actor.role))throw new ForbiddenError('Evidence sharing requires school leadership approval.');
  const file=await this.metadata(actor,id);if(file.data.purpose!=='EVIDENCE')throw new ValidationError('Only learner evidence may be shared with parents.');await this.access.learner(actor,file.studentId!);
  await this.access.save(actor,{...file,revision:revision+1,data:{...file.data,parentVisible}},revision,'EVIDENCE_SHARING_REVIEWED',{parentVisible});return {id,parentVisible,revision:revision+1};
 }
}
