import { Pool } from 'pg';
import { AcademicRepository, AcademicSchemeReplacement, AcademicDocument, AcademicDocumentKind, AcademicEvent } from '../../../application/academic-features/AcademicRepository';
import { SchemeOfWork } from '../../../core/domain/curriculum-plan/SchemeOfWork';
import { ConflictError } from '../../../core/domain/shared/Errors';
import { PostgresSchemeOfWorkRepository } from './PostgresRepositories';

export {ACADEMIC_FEATURES_SCHEMA} from './AcademicFeatureSchema';
export class PostgresAcademicFeaturesRepository implements AcademicRepository {
 constructor(private pool:Pool){}
 private map(r:any):AcademicDocument{return {id:r.id,schoolId:r.school_id,studentId:r.student_id||r.data.studentIdSnapshot||undefined,kind:r.kind,revision:r.revision,data:r.data};}
 async get(schoolId:string,id:string){const r=await this.pool.query('SELECT * FROM academic_feature_documents WHERE school_id=$1 AND id=$2',[schoolId,id]);return r.rows[0]?this.map(r.rows[0]):null;}
 async list(schoolId:string,kind:AcademicDocumentKind,studentId?:string){const r=await this.pool.query(`SELECT * FROM academic_feature_documents WHERE school_id=$1 AND kind=$2 AND ($3::text IS NULL OR student_id=$3 OR (student_id IS NULL AND data->>'studentIdSnapshot'=$3))`,[schoolId,kind,studentId||null]);return r.rows.map(r=>this.map(r));}
 async history(schoolId:string,id:string){const r=await this.pool.query('SELECT * FROM academic_feature_events WHERE school_id=$1 AND document_id=$2 ORDER BY at,id',[schoolId,id]);return r.rows.map(r=>({id:r.id,schoolId:r.school_id,documentId:r.document_id,actorId:r.actor_id,at:r.at.toISOString(),action:r.action,details:r.details}));}
 async deleteImport(schoolId:string,id:string){
  const client=await this.pool.connect();
  try{await client.query('BEGIN');const record=await client.query("SELECT kind FROM academic_feature_documents WHERE school_id=$1 AND id=$2 FOR UPDATE",[schoolId,id]);if(record.rows[0]?.kind!=='IMPORT')throw new ConflictError('Saved import was not found.');await client.query('DELETE FROM academic_feature_events WHERE school_id=$1 AND document_id=$2',[schoolId,id]);await client.query('DELETE FROM academic_feature_documents WHERE school_id=$1 AND id=$2',[schoolId,id]);await client.query('COMMIT');}
  catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 }
 async save(d:AcademicDocument,expected:number,event:AcademicEvent,schemes:SchemeOfWork[]=[],replacements:AcademicSchemeReplacement[]=[]){
  if(d.revision!==expected+1)throw new ConflictError('Invalid academic document revision.');
  const client=await this.pool.connect();
  try{
   await client.query('BEGIN');
   await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[d.schoolId+':'+d.id]);
   const current=await client.query('SELECT revision FROM academic_feature_documents WHERE school_id=$1 AND id=$2 FOR UPDATE',[d.schoolId,d.id]);
   if((current.rows[0]?.revision||0)!==expected)throw new ConflictError('This record changed. Reload before saving.');
   if(d.studentId){const student=await client.query('SELECT id FROM students WHERE id=$1 AND school_id=$2',[d.studentId,d.schoolId]);if(!student.rowCount)throw new ConflictError('Learner school mismatch.');}
   await client.query(`INSERT INTO academic_feature_documents(school_id,id,student_id,kind,revision,data) VALUES($1,$2,$3,$4,$5,$6)
    ON CONFLICT(school_id,id) DO UPDATE SET student_id=EXCLUDED.student_id,revision=EXCLUDED.revision,data=EXCLUDED.data,updated_at=now()`,[d.schoolId,d.id,d.studentId||null,d.kind,d.revision,JSON.stringify({...d.data,...(d.studentId?{studentIdSnapshot:d.studentId}:{})})]);
   const repository=new PostgresSchemeOfWorkRepository(client as unknown as Pool);
   for(const scheme of schemes){
    if(await repository.findById(scheme.id))throw new ConflictError('An imported draft already exists.');
    await repository.save(scheme);
   }
   for(const replacement of [...replacements].sort((a,b)=>a.scheme.id.localeCompare(b.scheme.id))){
    const locked=await client.query('SELECT status,teacher_id,planning_state FROM schemes_of_work WHERE id=$1 FOR UPDATE',[replacement.scheme.id]);
    const target=locked.rows[0];
    if(!target||target.status!=='DRAFT'||target.planning_state?.locked||target.teacher_id!==replacement.expectedTeacherId)throw new ConflictError('The target draft is no longer editable.');
    await repository.savePlanning(replacement.scheme,replacement.expectedRevision,replacement.expectedEntries);
   }
   await client.query('INSERT INTO academic_feature_events(id,school_id,document_id,actor_id,at,action,details) VALUES($1,$2,$3,$4,$5,$6,$7)',[event.id,event.schoolId,event.documentId,event.actorId,event.at,event.action,JSON.stringify(event.details)]);
   await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 }
}
