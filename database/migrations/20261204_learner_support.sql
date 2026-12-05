-- Additive only: existing learner and assessment records remain unchanged.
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
