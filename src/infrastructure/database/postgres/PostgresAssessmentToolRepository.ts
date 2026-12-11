import { Pool } from 'pg';
import { AssessmentToolSession } from '../../../core/domain/cbc/AssessmentTool';
import { AssessmentToolFilter, IAssessmentToolRepository } from '../../../core/ports/repositories/IAssessmentToolRepository';

export const ASSESSMENT_TOOLS_SCHEMA = `-- Additive only: preserves all existing formative_assessments, summative_assessments, and CBC_report_cards records.
CREATE TABLE IF NOT EXISTS assessment_tool_records (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id),
  teacher_id TEXT NOT NULL,
  tool_type TEXT NOT NULL,
  academic_year_id TEXT NOT NULL REFERENCES academic_years(id),
  term_id TEXT NOT NULL REFERENCES academic_terms(id),
  class_room_id TEXT NOT NULL REFERENCES classrooms(id),
  stream_id TEXT,
  learning_area_id TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  parent_visible BOOLEAN NOT NULL DEFAULT FALSE,
  assessment_date TEXT NOT NULL,
  body JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS assessment_tool_school_period_idx
  ON assessment_tool_records(school_id, academic_year_id, term_id);

CREATE INDEX IF NOT EXISTS assessment_tool_class_idx
  ON assessment_tool_records(school_id, class_room_id, stream_id);

CREATE INDEX IF NOT EXISTS assessment_tool_teacher_idx
  ON assessment_tool_records(school_id, teacher_id, status);

ALTER TABLE assessment_tool_records ENABLE ROW LEVEL SECURITY;
`;

export class PostgresAssessmentToolRepository implements IAssessmentToolRepository {
  constructor(private readonly pool: Pool) {}

  public async list(schoolId: string, filters: AssessmentToolFilter = {}): Promise<AssessmentToolSession[]> {
    let query = 'SELECT body FROM assessment_tool_records WHERE school_id = $1';
    const params: any[] = [schoolId];

    if (filters.teacherId) {
      params.push(filters.teacherId);
      query += ` AND teacher_id = $${params.length}`;
    }
    if (filters.academicYearId) {
      params.push(filters.academicYearId);
      query += ` AND academic_year_id = $${params.length}`;
    }
    if (filters.termId) {
      params.push(filters.termId);
      query += ` AND term_id = $${params.length}`;
    }
    if (filters.classRoomId) {
      params.push(filters.classRoomId);
      query += ` AND class_room_id = $${params.length}`;
    }
    if (filters.streamId) {
      params.push(filters.streamId);
      query += ` AND stream_id = $${params.length}`;
    }
    if (filters.learningAreaId) {
      params.push(filters.learningAreaId);
      query += ` AND learning_area_id = $${params.length}`;
    }
    if (filters.toolType) {
      params.push(filters.toolType);
      query += ` AND tool_type = $${params.length}`;
    }
    if (filters.status) {
      params.push(filters.status);
      query += ` AND status = $${params.length}`;
    }

    query += ' ORDER BY assessment_date DESC, updated_at DESC';
    const result = await this.pool.query(query, params);
    let rows = result.rows.map((row) => row.body as AssessmentToolSession);

    if (filters.studentId) {
      rows = rows.filter((session) => session.entries?.some((entry) => entry.studentId === filters.studentId));
    }

    return rows;
  }

  public async findById(schoolId: string, id: string): Promise<AssessmentToolSession | null> {
    const result = await this.pool.query(
      'SELECT body FROM assessment_tool_records WHERE school_id = $1 AND id = $2',
      [schoolId, id]
    );
    return (result.rows[0]?.body as AssessmentToolSession) || null;
  }

  public async save(session: AssessmentToolSession): Promise<void> {
    const query = `
      INSERT INTO assessment_tool_records (
        id, school_id, teacher_id, tool_type, academic_year_id, term_id,
        class_room_id, stream_id, learning_area_id, status, parent_visible,
        assessment_date, body, created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      ON CONFLICT (id) DO UPDATE SET
        teacher_id = EXCLUDED.teacher_id,
        tool_type = EXCLUDED.tool_type,
        academic_year_id = EXCLUDED.academic_year_id,
        term_id = EXCLUDED.term_id,
        class_room_id = EXCLUDED.class_room_id,
        stream_id = EXCLUDED.stream_id,
        learning_area_id = EXCLUDED.learning_area_id,
        status = EXCLUDED.status,
        parent_visible = EXCLUDED.parent_visible,
        assessment_date = EXCLUDED.assessment_date,
        body = EXCLUDED.body,
        updated_at = EXCLUDED.updated_at
    `;
    await this.pool.query(query, [
      session.id,
      session.schoolId,
      session.teacherId,
      session.toolType,
      session.academicYearId,
      session.termId,
      session.classRoomId,
      session.streamId || null,
      session.learningAreaId || null,
      session.status,
      Boolean(session.parentVisible),
      session.assessmentDate,
      JSON.stringify(session),
      session.createdAt,
      session.updatedAt,
    ]);
  }

  public async delete(schoolId: string, id: string): Promise<void> {
    await this.pool.query('DELETE FROM assessment_tool_records WHERE school_id = $1 AND id = $2', [schoolId, id]);
  }
}
