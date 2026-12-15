import { SchemeOfWork } from '../../core/domain/curriculum-plan/SchemeOfWork';
import { ISchemeOfWorkRepository } from '../../core/ports/repositories/ISchemeOfWorkRepository';
import { ConflictError } from '../../core/domain/shared/Errors';

export type AcademicDocumentKind = 'ACCESS' | 'ASSESSMENT' | 'FILE' | 'IMPORT' | 'RESOURCE';
export interface AcademicDocument { id:string; schoolId:string; studentId?:string; kind:AcademicDocumentKind; revision:number; data:Record<string, any> }
export interface AcademicEvent { id:string; documentId:string; schoolId:string; actorId:string; at:string; action:string; details:Record<string,unknown> }
export interface AcademicSchemeReplacement {scheme:SchemeOfWork;expectedEntries:SchemeOfWork['entries'];expectedRevision:number;expectedTeacherId:string}
export interface AcademicRepository {
 get(schoolId:string,id:string):Promise<AcademicDocument|null>;
 list(schoolId:string,kind:AcademicDocumentKind,studentId?:string):Promise<AcademicDocument[]>;
 history(schoolId:string,id:string):Promise<AcademicEvent[]>;
 deleteImport(schoolId:string,id:string):Promise<void>;
 /** CAS, audit append and any generated schemes commit as one transaction. */
 save(document:AcademicDocument,expectedRevision:number,event:AcademicEvent,schemes?:SchemeOfWork[],replacements?:AcademicSchemeReplacement[]):Promise<void>;
}
export class MemoryAcademicRepository implements AcademicRepository {
 private documents=new Map<string,AcademicDocument>(); private events:AcademicEvent[]=[];
 constructor(private schemes:ISchemeOfWorkRepository){}
 private key(schoolId:string,id:string){return schoolId+':'+id;}
 async get(schoolId:string,id:string){return structuredClone(this.documents.get(this.key(schoolId,id))||null);}
 async list(schoolId:string,kind:AcademicDocumentKind,studentId?:string){return structuredClone([...this.documents.values()].filter(d=>d.schoolId===schoolId&&d.kind===kind&&(!studentId||d.studentId===studentId)));}
 async history(schoolId:string,id:string){return structuredClone(this.events.filter(e=>e.schoolId===schoolId&&e.documentId===id));}
 async deleteImport(schoolId:string,id:string){const key=this.key(schoolId,id);const document=this.documents.get(key);if(!document||document.kind!=='IMPORT')throw new ConflictError('Saved import was not found.');this.documents.delete(key);this.events=this.events.filter(event=>event.schoolId!==schoolId||event.documentId!==id);}
 async save(d:AcademicDocument,expected:number,event:AcademicEvent,schemes:SchemeOfWork[]=[],replacements:AcademicSchemeReplacement[]=[]){
  const key=this.key(d.schoolId,d.id);
  if((this.documents.get(key)?.revision||0)!==expected||d.revision!==expected+1)throw new ConflictError('This record changed. Reload before saving.');
  // Reserve the revision before awaiting writes: concurrent imports cannot both commit.
  const previous=this.documents.get(key); this.documents.set(key,structuredClone(d));
  const saved:SchemeOfWork[]=[];const originals:SchemeOfWork[]=[];
  try{for(const scheme of schemes){if(await this.schemes.findById(scheme.id))throw new ConflictError('An imported draft already exists.');await this.schemes.save(scheme);saved.push(scheme);}for(const replacement of replacements){const current=await this.schemes.findById(replacement.scheme.id);if(!current||current.status!=='DRAFT'||current.planningState?.locked||current.teacherId!==replacement.expectedTeacherId||(current.planningState?.revision||0)!==replacement.expectedRevision||JSON.stringify(current.entries)!==JSON.stringify(replacement.expectedEntries))throw new ConflictError('The target draft changed; reload before replacing it.');originals.push(SchemeOfWork.create(structuredClone(current.toJSON()),current.id,current.createdAt,current.updatedAt));await this.schemes.update(replacement.scheme);}this.events.push(structuredClone(event));}
  catch(error){for(const original of originals)await this.schemes.update(original);for(const scheme of saved)await this.schemes.delete(scheme.id);if(previous)this.documents.set(key,previous);else this.documents.delete(key);throw error;}
 }
}

/** Alternate adapters must never silently keep security policies in process memory. */
export class UnavailableAcademicRepository implements AcademicRepository {
 async get(schoolId:string,id:string):Promise<AcademicDocument|null>{
  if(!id.startsWith('access:'))return null;
  return {id,schoolId,studentId:id.slice(7),kind:'ACCESS',revision:0,data:{rules:Object.fromEntries(['DAILY','FORMATIVE','SUMMATIVE','PORTFOLIO','PROGRESS_REPORTS','REPORT_DOWNLOADS'].map(category=>[category,{locked:true}]))}};
 }
 async list():Promise<AcademicDocument[]>{return [];}
 async history():Promise<AcademicEvent[]>{return [];}
 async deleteImport():Promise<void>{throw new ConflictError('Academic feature persistence requires the PostgreSQL adapter.');}
 async save():Promise<void>{throw new ConflictError('Academic feature persistence requires the PostgreSQL adapter. Configure and verify persistent storage before enabling these workflows.');}
}
