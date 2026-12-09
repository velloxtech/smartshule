-- Additive metadata only; no assessment/curriculum/finance rows changed. Review before production.
BEGIN;

ALTER TABLE formative_assessments ADD COLUMN IF NOT EXISTS learning_details JSONB;
CREATE INDEX IF NOT EXISTS formative_learner_history_idx ON formative_assessments(student_id,academic_year_id,term_id,assessment_date);
CREATE INDEX IF NOT EXISTS summative_learner_history_idx ON summative_assessments(student_id,academic_year_id,term_id);
CREATE TABLE IF NOT EXISTS academic_feature_documents (
 school_id TEXT NOT NULL REFERENCES schools(id),
 id TEXT NOT NULL,
 student_id TEXT REFERENCES students(id) ON DELETE SET NULL,
 kind TEXT NOT NULL CHECK (kind IN ('ACCESS','ASSESSMENT','FILE','IMPORT','RESOURCE')),
 revision INTEGER NOT NULL CHECK (revision > 0),
 data JSONB NOT NULL DEFAULT '{}',
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY (school_id,id)
);
CREATE INDEX IF NOT EXISTS academic_feature_documents_learner_idx ON academic_feature_documents(school_id,student_id,kind);
CREATE INDEX IF NOT EXISTS academic_feature_documents_restored_learner_idx ON academic_feature_documents(school_id,(data->>'studentIdSnapshot'),kind) WHERE student_id IS NULL;
CREATE TABLE IF NOT EXISTS academic_feature_events (
 id TEXT PRIMARY KEY,
 school_id TEXT NOT NULL,
 document_id TEXT NOT NULL,
 actor_id TEXT NOT NULL,
 action TEXT NOT NULL,
 at TIMESTAMPTZ NOT NULL DEFAULT now(),
 details JSONB NOT NULL DEFAULT '{}',
 FOREIGN KEY (school_id,document_id) REFERENCES academic_feature_documents(school_id,id)
);
CREATE INDEX IF NOT EXISTS academic_feature_events_history_idx ON academic_feature_events(school_id,document_id,at);

COMMIT;
