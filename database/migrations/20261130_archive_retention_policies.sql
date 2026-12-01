CREATE TABLE IF NOT EXISTS archive_retention_policies (
  school_id VARCHAR(255) PRIMARY KEY,
  retention_days INTEGER NOT NULL DEFAULT 2557 CHECK (retention_days BETWEEN 1 AND 36500),
  auto_delete_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by_user_id VARCHAR(255)
);
ALTER TABLE deleted_students ADD COLUMN IF NOT EXISTS retention_days INTEGER;
