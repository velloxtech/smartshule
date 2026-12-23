import { promises as fs } from 'fs';
import crypto from 'crypto';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';

export interface CurriculumDatasetRecord {
  gradeLevel: string;
  learningAreaCode: string;
  learningAreaName: string;
  learningAreaOptional?: boolean;
  strandCode: string;
  strandTitle: string;
  subStrandCode: string;
  subStrandTitle: string;
  specificLearningOutcomes: string[];
  suggestedLearningExperiences?: string[];
  keyInquiryQuestions?: string[];
  coreCompetencies?: string[];
  pcis?: string[];
  values?: string[];
  assessmentMethods?: string[];
  learningResources?: string[];
  lessonAllocation?: string | number;
  sourceDocumentId: string;
}

export interface CurriculumDataset {
  schemaVersion: string;
  publisher: string;
  status?: string;
  curriculumVersion?: { id?: string; code: string; title: string; publicationDate?: string; sourceUrl?: string };
  records: CurriculumDatasetRecord[];
}

const REQUIRED_LEVELS = new Set(['PLAYGROUP','PP1','PP2','GRADE_1','GRADE_2','GRADE_3','GRADE_4','GRADE_5','GRADE_6','GRADE_7','GRADE_8','GRADE_9']);
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const list = (value: unknown): string[] => Array.isArray(value) ? value.map(text).filter(Boolean) : [];

export function validateCurriculumDataset(dataset: CurriculumDataset): string[] {
  const errors: string[] = [];
  if (!dataset || dataset.schemaVersion !== '1.0') errors.push('schemaVersion must be 1.0');
  if (!dataset || !Array.isArray(dataset.records)) errors.push('records must be an array');
  if (dataset?.status && dataset.status !== 'VERIFIED') errors.push('dataset status must be VERIFIED before importing official curriculum records');
  if (Array.isArray(dataset?.records) && dataset.records.length === 0) errors.push('records must contain verified curriculum rows; an empty/pending catalogue cannot be imported');
  const keys = new Set<string>();
  for (const [index, record] of (dataset.records || []).entries()) {
    const required = ['gradeLevel','learningAreaCode','learningAreaName','strandCode','strandTitle','subStrandCode','subStrandTitle','sourceDocumentId'];
    for (const field of required) if (!text((record as any)[field])) errors.push(`records[${index}].${field} is required`);
    if (!REQUIRED_LEVELS.has(text(record.gradeLevel))) errors.push(`records[${index}].gradeLevel is not supported: ${record.gradeLevel}`);
    if (!Array.isArray(record.specificLearningOutcomes) || !record.specificLearningOutcomes.length) errors.push(`records[${index}].specificLearningOutcomes must contain verified text`);
    const key = [record.gradeLevel, record.learningAreaCode, record.strandCode, record.subStrandCode].map(text).join('|').toUpperCase();
    if (keys.has(key)) errors.push(`duplicate natural key: ${key}`); else keys.add(key);
  }
  return errors;
}

export async function importCurriculumDataset(pool: Pool, datasetPath: string, schoolId: string): Promise<{ runId: string; imported: number; updated: number; skipped: number }> {
  const raw = await fs.readFile(datasetPath, 'utf8');
  const dataset = JSON.parse(raw) as CurriculumDataset;
  const errors = validateCurriculumDataset(dataset);
  const runId = `curriculum-import:${randomUUID()}`;
  const checksum = crypto.createHash('sha256').update(raw).digest('hex');
  await pool.query('INSERT INTO curriculum_import_runs (id, source_name, source_checksum, status, records_seen, error_count, errors) VALUES ($1,$2,$3,$4,$5,$6,$7)', [runId, datasetPath, checksum, errors.length ? 'REJECTED' : 'RUNNING', dataset.records?.length || 0, errors.length, JSON.stringify(errors)]);
  if (errors.length) throw new Error(`Curriculum dataset rejected:\n${errors.join('\n')}`);

  const version = dataset.curriculumVersion || { code: 'KICD-CBC-PENDING', title: 'KICD CBC/CBE — pending verification', sourceUrl: dataset.publisher };
  const versionId = version.id || `curriculum-version:${version.code}`;
  await pool.query(`INSERT INTO curriculum_versions (id, code, title, publication_date, source_url, status)
    VALUES ($1,$2,$3,$4,$5,'PENDING_VERIFICATION') ON CONFLICT (code) DO UPDATE SET title=EXCLUDED.title, publication_date=EXCLUDED.publication_date, source_url=EXCLUDED.source_url, updated_at=CURRENT_TIMESTAMP`,
    [versionId, version.code, version.title, version.publicationDate || null, version.sourceUrl || null]);

  let imported = 0, updated = 0, skipped = 0;
  try {
    await pool.query('BEGIN');
    for (const record of dataset.records) {
      const documentId = record.sourceDocumentId;
      const doc = await pool.query('SELECT id FROM curriculum_documents WHERE id=$1', [documentId]);
      if (!doc.rowCount) {
        await pool.query(`INSERT INTO curriculum_documents (id,curriculum_version_id,grade_level,learning_area_code,title,source_url,verification_status)
          VALUES ($1,$2,$3,$4,$5,$6,'PENDING')`, [documentId, versionId, record.gradeLevel, record.learningAreaCode, `${record.gradeLevel} ${record.learningAreaName}`, version.sourceUrl || 'https://kicd.ac.ke/']);
      }
      const area = await pool.query('SELECT id FROM learning_areas WHERE school_id=$1 AND grade_level=$2 AND code=$3 LIMIT 1', [schoolId, record.gradeLevel, record.learningAreaCode]);
      const areaId = area.rows[0]?.id || `curriculum-area:${schoolId}:${record.gradeLevel}:${record.learningAreaCode}`;
      if (area.rows[0]) updated++; else imported++;
      await pool.query(`INSERT INTO learning_areas (id,name,code,grade_level,education_level,is_elective,school_id,curriculum_version_id,curriculum_document_id,curriculum_metadata,created_at,updated_at)
        VALUES ($1,$2,$3,$4,'CBC',$5,$6,$7,$8,$9,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,is_elective=EXCLUDED.is_elective,curriculum_version_id=EXCLUDED.curriculum_version_id,curriculum_document_id=EXCLUDED.curriculum_document_id,curriculum_metadata=EXCLUDED.curriculum_metadata,updated_at=CURRENT_TIMESTAMP`,
        [areaId, record.learningAreaName, record.learningAreaCode, record.gradeLevel, Boolean(record.learningAreaOptional), schoolId, versionId, documentId, JSON.stringify({ official: true })]);
      const existingStrand = await pool.query('SELECT id FROM strands WHERE learning_area_id=$1 AND grade_level=$2 AND code=$3 LIMIT 1', [areaId, record.gradeLevel, record.strandCode]);
      const strandId = existingStrand.rows[0]?.id || `curriculum-strand:${schoolId}:${record.gradeLevel}:${record.learningAreaCode}:${record.strandCode}`;
      await pool.query(`INSERT INTO strands (id,learning_area_id,grade_level,code,title,description,curriculum_version_id,curriculum_document_id,curriculum_metadata,created_at,updated_at)
        VALUES ($1,$2,$3,$4,$5,NULL,$6,$7,$8,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title,curriculum_version_id=EXCLUDED.curriculum_version_id,curriculum_document_id=EXCLUDED.curriculum_document_id,curriculum_metadata=EXCLUDED.curriculum_metadata,updated_at=CURRENT_TIMESTAMP`,
        [strandId, areaId, record.gradeLevel, record.strandCode, record.strandTitle, versionId, documentId, JSON.stringify({ official: true })]);
      const existingSubStrand = await pool.query('SELECT id FROM sub_strands WHERE strand_id=$1 AND code=$2 LIMIT 1', [strandId, record.subStrandCode]);
      const subId = existingSubStrand.rows[0]?.id || `curriculum-substrand:${schoolId}:${record.gradeLevel}:${record.learningAreaCode}:${record.strandCode}:${record.subStrandCode}`;
      await pool.query(`INSERT INTO sub_strands (id,strand_id,code,title,specific_learning_outcomes,suggested_experiences,curriculum_version_id,curriculum_document_id,curriculum_metadata,created_at,updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
        ON CONFLICT (id) DO UPDATE SET title=EXCLUDED.title,specific_learning_outcomes=EXCLUDED.specific_learning_outcomes,suggested_experiences=EXCLUDED.suggested_experiences,curriculum_version_id=EXCLUDED.curriculum_version_id,curriculum_document_id=EXCLUDED.curriculum_document_id,curriculum_metadata=EXCLUDED.curriculum_metadata,updated_at=CURRENT_TIMESTAMP`,
        [subId, strandId, record.subStrandCode, record.subStrandTitle, JSON.stringify(list(record.specificLearningOutcomes)), JSON.stringify(list(record.suggestedLearningExperiences)), versionId, documentId, JSON.stringify({ keyInquiryQuestions:list(record.keyInquiryQuestions), coreCompetencies:list(record.coreCompetencies), pcis:list(record.pcis), values:list(record.values), assessmentMethods:list(record.assessmentMethods), learningResources:list(record.learningResources), lessonAllocation:record.lessonAllocation ?? null, official: true })]);
    }
    await pool.query('COMMIT');
    await pool.query('UPDATE curriculum_import_runs SET status=$1,records_imported=$2,records_updated=$3,records_skipped=$4,completed_at=CURRENT_TIMESTAMP WHERE id=$5', ['COMPLETED', imported, updated, skipped, runId]);
    return { runId, imported, updated, skipped };
  } catch (error) {
    await pool.query('ROLLBACK').catch(() => undefined);
    await pool.query('UPDATE curriculum_import_runs SET status=$1,error_count=error_count+1,errors=errors||$2::jsonb,completed_at=CURRENT_TIMESTAMP WHERE id=$3', ['FAILED', JSON.stringify([String(error)]), runId]);
    throw error;
  }
}
