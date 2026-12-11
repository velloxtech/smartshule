-- Additive only: preserves all existing formative_assessments, summative_assessments, and CBC_report_cards records.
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

-- Backend table owners retain access; public database API roles receive no policy.
ALTER TABLE assessment_tool_records ENABLE ROW LEVEL SECURITY;
