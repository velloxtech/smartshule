CREATE TABLE IF NOT EXISTS hr_compliance_records (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  employee_profile_id VARCHAR(100) REFERENCES employee_profiles(id) ON DELETE RESTRICT,
  agency VARCHAR(30) NOT NULL,
  record_type VARCHAR(30) NOT NULL,
  obligation_name VARCHAR(180) NOT NULL,
  period VARCHAR(20),
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  due_date DATE,
  submitted_at DATE,
  paid_at DATE,
  expires_at DATE,
  filing_reference VARCHAR(180),
  payment_reference VARCHAR(180),
  responsible_user_id VARCHAR(100) REFERENCES users(id) ON DELETE SET NULL,
  evidence_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by_user_id VARCHAR(100) REFERENCES users(id) ON DELETE SET NULL,
  updated_by_user_id VARCHAR(100) REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT hr_compliance_agency_check CHECK (agency IN ('KRA','NSSF','SHA','AHL','TSC','NITA','DOSHS','ODPC','IMMIGRATION')),
  CONSTRAINT hr_compliance_type_check CHECK (record_type IN ('REGISTRATION','RETURN','PAYMENT','VERIFICATION','INSPECTION','RENEWAL','TRAINING','INCIDENT')),
  CONSTRAINT hr_compliance_status_check CHECK (status IN ('PENDING','REQUIRES_VERIFICATION','SUBMITTED','PAID','COMPLIANT','ACTION_REQUIRED','OVERDUE','NOT_APPLICABLE'))
);
CREATE INDEX IF NOT EXISTS idx_hr_compliance_school_status_due ON hr_compliance_records(school_id,status,due_date);
CREATE INDEX IF NOT EXISTS idx_hr_compliance_employee ON hr_compliance_records(school_id,employee_profile_id,agency);
CREATE TABLE IF NOT EXISTS hr_compliance_events (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  compliance_record_id VARCHAR(100) NOT NULL REFERENCES hr_compliance_records(id) ON DELETE RESTRICT,
  actor_user_id VARCHAR(100) REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(30) NOT NULL,
  changed_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_hr_compliance_events ON hr_compliance_events(school_id,compliance_record_id,created_at DESC);
