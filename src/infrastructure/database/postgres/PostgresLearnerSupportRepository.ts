import {Pool} from 'pg';
import {ILearnerSupportRepository} from '../../../core/ports/repositories/ILearnerSupportRepository';
import {SupportCase} from '../../../core/domain/learner-support/LearnerSupport';
export const LEARNER_SUPPORT_SCHEMA = `-- Additive only: existing learner and assessment records remain unchanged.
CREATE TABLE IF NOT EXISTS learner_support_cases (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id),
  -- Historical IDs survive the existing move from students to deleted_students.
  student_id TEXT NOT NULL,
  academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
  term_id TEXT NOT NULL REFERENCES academic_terms(id),
  learning_area_id TEXT NOT NULL REFERENCES learning_areas(id),
  revision INTEGER NOT NULL CHECK (revision > 0),
  body JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS learner_support_school_period_idx
  ON learner_support_cases(school_id, academic_year_id, term_id);
CREATE INDEX IF NOT EXISTS learner_support_student_idx
  ON learner_support_cases(school_id, student_id);

-- Backend table owners retain access; public database API roles receive no policy.
ALTER TABLE learner_support_cases ENABLE ROW LEVEL SECURITY;
`;
export class PostgresLearnerSupportRepository implements ILearnerSupportRepository {
  constructor(private pool:Pool){}
  async list(schoolId:string,period?:{academicYearId:string;termId:string},studentIds?:string[]){
    if(studentIds&&studentIds.length===0)return [];
    const result=await this.pool.query('SELECT body FROM learner_support_cases WHERE school_id=$1 AND ($2::text IS NULL OR academic_year_id=$2) AND ($3::text IS NULL OR term_id=$3) AND ($4::text[] IS NULL OR student_id=ANY($4::text[])) ORDER BY updated_at DESC',[schoolId,period?.academicYearId||null,period?.termId||null,studentIds||null]);
    return result.rows.map(row=>row.body as SupportCase);
  }
  async find(schoolId:string,id:string){const result=await this.pool.query('SELECT body FROM learner_support_cases WHERE school_id=$1 AND id=$2',[schoolId,id]);return result.rows[0]?.body||null;}
  async save(row:SupportCase,expected:number|null){
    if(row.revision!==(expected===null?1:expected+1))throw Error('Invalid support record revision.');
    if(expected===null){
      const result=await this.pool.query('INSERT INTO learner_support_cases (id,school_id,student_id,academic_year_id,term_id,learning_area_id,revision,body,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (id) DO NOTHING RETURNING id',[row.id,row.scope.schoolId,row.scope.studentId,row.scope.academicYearId,row.scope.termId,row.scope.learningAreaId,row.revision,JSON.stringify(row),row.updatedAt]);
      return result.rows.length===1;
    }
    const result=await this.pool.query('UPDATE learner_support_cases SET body=$1,revision=$2,updated_at=$3 WHERE school_id=$4 AND id=$5 AND revision=$6 RETURNING id',[JSON.stringify(row),row.revision,row.updatedAt,row.scope.schoolId,row.id,expected]);
    return result.rows.length===1;
  }
}
