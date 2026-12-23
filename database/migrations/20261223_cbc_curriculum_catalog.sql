-- Additive CBC/CBE catalogue metadata. Existing learning_areas, strands and
-- sub_strands remain the source of truth for scheme-of-work consumers.

CREATE TABLE IF NOT EXISTS curriculum_levels (
  code VARCHAR(50) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  provision VARCHAR(40) NOT NULL,
  sort_order INTEGER NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS curriculum_versions (
  id VARCHAR(100) PRIMARY KEY,
  code VARCHAR(120) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  publisher VARCHAR(255) NOT NULL DEFAULT 'Kenya Institute of Curriculum Development',
  publication_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_VERIFICATION',
  source_url TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS curriculum_documents (
  id VARCHAR(100) PRIMARY KEY,
  curriculum_version_id VARCHAR(100) NOT NULL REFERENCES curriculum_versions(id) ON UPDATE CASCADE,
  grade_level VARCHAR(50) NOT NULL,
  learning_area_code VARCHAR(100),
  title VARCHAR(255) NOT NULL,
  source_url TEXT NOT NULL,
  source_file_name VARCHAR(255),
  source_checksum VARCHAR(128),
  publication_date DATE,
  verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  verification_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS curriculum_import_runs (
  id VARCHAR(100) PRIMARY KEY,
  curriculum_version_id VARCHAR(100) REFERENCES curriculum_versions(id) ON UPDATE CASCADE,
  source_name VARCHAR(255) NOT NULL,
  source_checksum VARCHAR(128),
  status VARCHAR(30) NOT NULL,
  records_seen INTEGER NOT NULL DEFAULT 0,
  records_imported INTEGER NOT NULL DEFAULT 0,
  records_updated INTEGER NOT NULL DEFAULT 0,
  records_skipped INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP WITH TIME ZONE
);

ALTER TABLE learning_areas ADD COLUMN IF NOT EXISTS curriculum_version_id VARCHAR(100);
ALTER TABLE learning_areas ADD COLUMN IF NOT EXISTS curriculum_document_id VARCHAR(100);
ALTER TABLE learning_areas ADD COLUMN IF NOT EXISTS curriculum_metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE strands ADD COLUMN IF NOT EXISTS curriculum_version_id VARCHAR(100);
ALTER TABLE strands ADD COLUMN IF NOT EXISTS curriculum_document_id VARCHAR(100);
ALTER TABLE strands ADD COLUMN IF NOT EXISTS curriculum_metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE sub_strands ADD COLUMN IF NOT EXISTS curriculum_version_id VARCHAR(100);
ALTER TABLE sub_strands ADD COLUMN IF NOT EXISTS curriculum_document_id VARCHAR(100);
ALTER TABLE sub_strands ADD COLUMN IF NOT EXISTS curriculum_metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_curriculum_documents_grade_area
  ON curriculum_documents(grade_level, learning_area_code);
CREATE INDEX IF NOT EXISTS idx_curriculum_import_runs_status
  ON curriculum_import_runs(status, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_areas_curriculum_version
  ON learning_areas(curriculum_version_id);
CREATE INDEX IF NOT EXISTS idx_strands_curriculum_version
  ON strands(curriculum_version_id);
CREATE INDEX IF NOT EXISTS idx_sub_strands_curriculum_version
  ON sub_strands(curriculum_version_id);

INSERT INTO curriculum_levels (code, name, provision, sort_order) VALUES
  ('PLAYGROUP', 'Playgroup', 'ECDE', 1),
  ('PP1', 'Pre-Primary 1', 'PRE_PRIMARY', 2),
  ('PP2', 'Pre-Primary 2', 'PRE_PRIMARY', 3),
  ('GRADE_1', 'Grade 1', 'LOWER_PRIMARY', 4),
  ('GRADE_2', 'Grade 2', 'LOWER_PRIMARY', 5),
  ('GRADE_3', 'Grade 3', 'LOWER_PRIMARY', 6),
  ('GRADE_4', 'Grade 4', 'UPPER_PRIMARY', 7),
  ('GRADE_5', 'Grade 5', 'UPPER_PRIMARY', 8),
  ('GRADE_6', 'Grade 6', 'UPPER_PRIMARY', 9),
  ('GRADE_7', 'Grade 7', 'JUNIOR_SCHOOL', 10),
  ('GRADE_8', 'Grade 8', 'JUNIOR_SCHOOL', 11),
  ('GRADE_9', 'Grade 9', 'JUNIOR_SCHOOL', 12)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, provision = EXCLUDED.provision, sort_order = EXCLUDED.sort_order;
