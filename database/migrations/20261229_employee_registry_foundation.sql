-- HR registry foundation. Existing authentication and teaching profiles remain authoritative.
CREATE TABLE IF NOT EXISTS employee_profiles (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  user_id VARCHAR(100) NOT NULL,
  teacher_id VARCHAR(100),
  employee_number VARCHAR(100) NOT NULL,
  employee_category VARCHAR(40) NOT NULL DEFAULT 'NON_TEACHING',
  employment_type VARCHAR(40),
  employment_status VARCHAR(40) NOT NULL DEFAULT 'ACTIVE',
  job_title VARCHAR(150),
  department VARCHAR(150),
  start_date DATE,
  contract_start_date DATE,
  contract_end_date DATE,
  reporting_manager_user_id VARCHAR(100),
  profile_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  completion_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  created_by_user_id VARCHAR(100),
  updated_by_user_id VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT employee_profiles_category_check CHECK (employee_category IN ('TEACHING','NON_TEACHING','ADMINISTRATIVE','MANAGEMENT','SUPPORT','TEMPORARY','CONTRACT','INTERN','TRAINEE')),
  CONSTRAINT employee_profiles_completion_check CHECK (completion_status IN ('DRAFT','IN_PROGRESS','COMPLETE')),
  CONSTRAINT employee_profiles_user_school_unique UNIQUE (school_id, user_id),
  CONSTRAINT employee_profiles_number_school_unique UNIQUE (school_id, employee_number),
  CONSTRAINT employee_profiles_teacher_unique UNIQUE (teacher_id),
  CONSTRAINT employee_profiles_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT employee_profiles_teacher_fk FOREIGN KEY (teacher_id) REFERENCES teachers(id) ON DELETE RESTRICT,
  CONSTRAINT employee_profiles_manager_fk FOREIGN KEY (reporting_manager_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT employee_profiles_created_by_fk FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT employee_profiles_updated_by_fk FOREIGN KEY (updated_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_employee_profiles_school_status
  ON employee_profiles (school_id, employment_status);
CREATE INDEX IF NOT EXISTS idx_employee_profiles_school_category
  ON employee_profiles (school_id, employee_category);
CREATE INDEX IF NOT EXISTS idx_employee_profiles_contract_end
  ON employee_profiles (school_id, contract_end_date)
  WHERE contract_end_date IS NOT NULL;

CREATE TABLE IF NOT EXISTS employee_profile_events (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  employee_profile_id VARCHAR(100) NOT NULL REFERENCES employee_profiles(id) ON DELETE RESTRICT,
  actor_user_id VARCHAR(100) REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(40) NOT NULL,
  changed_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_employee_profile_events_scope
  ON employee_profile_events (school_id, employee_profile_id, created_at DESC);

-- Backfill teaching staff without changing their existing user or teacher records.
-- Existing employee numbers are preserved; the legacy fallback is deterministic per user.
INSERT INTO employee_profiles (
  id, school_id, user_id, teacher_id, employee_number, employee_category,
  employment_type, employment_status, job_title, department, start_date,
  profile_data, completion_status
)
SELECT
  'emp-' || t.id,
  u.school_id,
  u.id,
  t.id,
  COALESCE(NULLIF(BTRIM(t.employee_number), ''), 'LEGACY-' || u.id),
  'TEACHING',
  NULLIF(t.employment_type, ''),
  COALESCE(NULLIF(t.employment_status, ''), u.status, 'ACTIVE'),
  CASE WHEN u.role = 'HEAD_TEACHER' THEN 'Head Teacher'
       WHEN u.role = 'DEPUTY_HEAD_TEACHER' THEN 'Deputy Head Teacher'
       ELSE 'Teacher' END,
  NULLIF(t.department, ''),
  CASE
    WHEN t.employment_date ~ '^\d{4}-\d{2}-\d{2}$'
     AND to_char(to_date(t.employment_date, 'YYYY-MM-DD'), 'YYYY-MM-DD') = t.employment_date
    THEN t.employment_date::date
    ELSE NULL
  END,
  jsonb_build_object('source', 'teacher_profile'),
  'IN_PROGRESS'
FROM teachers t
JOIN users u ON u.id = t.user_id
WHERE u.school_id IS NOT NULL
ON CONFLICT (school_id, user_id) DO NOTHING;
