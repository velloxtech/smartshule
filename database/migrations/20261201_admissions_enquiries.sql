CREATE TABLE IF NOT EXISTS admissions_enquiries (
  id TEXT PRIMARY KEY, school_id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT,
  message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','IN_PROGRESS','AWAITING_PARENT','RESOLVED','CLOSED')),
  notes JSONB NOT NULL DEFAULT '[]'::jsonb, notification_status TEXT NOT NULL DEFAULT 'PENDING', version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admissions_enquiries_school_status ON admissions_enquiries(school_id,status,created_at DESC);
