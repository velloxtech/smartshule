-- IABMS system enhancement foundation. Additive only; existing ledgers remain the source of truth.

CREATE TABLE IF NOT EXISTS compliance_document_requirements (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  subject_type VARCHAR(50) NOT NULL,
  class_room_id VARCHAR(100),
  admission_category VARCHAR(100),
  required BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_user_id VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS compliance_documents (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  requirement_id VARCHAR(100),
  subject_type VARCHAR(50) NOT NULL,
  subject_id VARCHAR(100) NOT NULL,
  category VARCHAR(100) NOT NULL,
  original_file_name VARCHAR(255) NOT NULL,
  storage_key TEXT NOT NULL,
  mime_type VARCHAR(150) NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  version_number INTEGER NOT NULL DEFAULT 1,
  replaces_document_id VARCHAR(100),
  submission_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  review_remarks TEXT,
  reviewed_by_user_id VARCHAR(100),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  uploaded_by_user_id VARCHAR(100) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS compliance_document_access_audit (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  document_id VARCHAR(100) NOT NULL,
  actor_user_id VARCHAR(100) NOT NULL,
  action VARCHAR(40) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scholarship_awards (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  student_id VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  sponsor_name VARCHAR(255) NOT NULL,
  academic_year_id VARCHAR(100) NOT NULL,
  term_id VARCHAR(100),
  award_type VARCHAR(20) NOT NULL,
  award_value NUMERIC(15,2) NOT NULL,
  approved_amount NUMERIC(15,2),
  start_date DATE NOT NULL,
  end_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  supporting_document_id VARCHAR(100),
  approved_by_user_id VARCHAR(100),
  approved_at TIMESTAMP WITH TIME ZONE,
  created_by_user_id VARCHAR(100) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT scholarship_award_type_check CHECK (award_type IN ('AMOUNT','PERCENTAGE')),
  CONSTRAINT scholarship_award_value_check CHECK (award_value >= 0),
  CONSTRAINT scholarship_award_status_check CHECK (status IN ('PENDING','APPROVED','REJECTED','EXPIRED','CANCELLED'))
);

CREATE TABLE IF NOT EXISTS learner_fee_payers (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  student_id VARCHAR(100) NOT NULL,
  guardian_user_id VARCHAR(100) NOT NULL,
  verified_phone VARCHAR(50),
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  effective_to TIMESTAMP WITH TIME ZONE,
  changed_by_user_id VARCHAR(100) NOT NULL,
  change_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_active_learner_fee_payer
  ON learner_fee_payers(student_id) WHERE is_primary = TRUE AND effective_to IS NULL;

CREATE TABLE IF NOT EXISTS transport_routes (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  zone VARCHAR(150),
  full_fee NUMERIC(15,2) NOT NULL DEFAULT 0,
  one_way_percentage NUMERIC(5,2) NOT NULL DEFAULT 60,
  capacity INTEGER NOT NULL DEFAULT 0,
  vehicle_id VARCHAR(100),
  driver_user_id VARCHAR(100),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_user_id VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT transport_route_fee_check CHECK (full_fee >= 0),
  CONSTRAINT transport_route_percentage_check CHECK (one_way_percentage > 0 AND one_way_percentage <= 100),
  CONSTRAINT transport_route_capacity_check CHECK (capacity >= 0)
);

CREATE TABLE IF NOT EXISTS transport_route_pickup_points (
  id VARCHAR(100) PRIMARY KEY,
  route_id VARCHAR(100) NOT NULL,
  name VARCHAR(255) NOT NULL,
  sequence_number INTEGER NOT NULL DEFAULT 1,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

ALTER TABLE transport_enrollments ADD COLUMN IF NOT EXISTS route_id VARCHAR(100);
ALTER TABLE transport_enrollments ADD COLUMN IF NOT EXISTS transport_direction VARCHAR(20) NOT NULL DEFAULT 'TWO_WAY';
ALTER TABLE transport_enrollments ADD COLUMN IF NOT EXISTS pickup_point_id VARCHAR(100);

CREATE TABLE IF NOT EXISTS mpesa_payment_submissions (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  student_id VARCHAR(100),
  submitted_by_user_id VARCHAR(100) NOT NULL,
  raw_message TEXT NOT NULL,
  transaction_code VARCHAR(50),
  amount NUMERIC(15,2),
  transaction_at TIMESTAMP WITH TIME ZONE,
  sender_phone VARCHAR(50),
  recipient_reference VARCHAR(150),
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING_REVIEW',
  authoritative_source VARCHAR(30) NOT NULL DEFAULT 'NONE',
  review_remarks TEXT,
  reviewed_by_user_id VARCHAR(100),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT mpesa_submission_status_check CHECK (status IN ('PENDING_REVIEW','VERIFIED','REJECTED','DUPLICATE','SUSPICIOUS','REQUIRES_MANUAL_REVIEW')),
  CONSTRAINT mpesa_submission_source_check CHECK (authoritative_source IN ('NONE','DARAJA','KCB_BUNI','MANUAL'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_mpesa_submission_transaction_code
  ON mpesa_payment_submissions(transaction_code) WHERE transaction_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS mpesa_submission_audit (
  id VARCHAR(100) PRIMARY KEY,
  submission_id VARCHAR(100) NOT NULL,
  school_id VARCHAR(100) NOT NULL,
  actor_user_id VARCHAR(100) NOT NULL,
  from_status VARCHAR(30),
  to_status VARCHAR(30) NOT NULL,
  reason TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admission_applications (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  application_reference VARCHAR(50) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
  applicant_user_id VARCHAR(100),
  learner_payload JSONB NOT NULL,
  guardian_payload JSONB NOT NULL,
  service_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  academic_year_id VARCHAR(100),
  submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_by_user_id VARCHAR(100),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  review_remarks TEXT,
  converted_student_id VARCHAR(100),
  CONSTRAINT admission_application_status_check CHECK (status IN ('DRAFT','SUBMITTED','UNDER_REVIEW','APPROVED','REJECTED','CONVERTED','WITHDRAWN'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_admission_application_reference
  ON admission_applications(school_id, application_reference);

CREATE TABLE IF NOT EXISTS admission_appointments (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  application_id VARCHAR(100) NOT NULL,
  appointment_start TIMESTAMP WITH TIME ZONE NOT NULL,
  appointment_end TIMESTAMP WITH TIME ZONE NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'BOOKED',
  created_by_user_id VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT admission_appointment_status_check CHECK (status IN ('BOOKED','RESCHEDULED','CANCELLED','COMPLETED','NO_SHOW'))
);

CREATE TABLE IF NOT EXISTS academic_access_restrictions (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  student_id VARCHAR(100) NOT NULL,
  service_key VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  reason TEXT NOT NULL,
  source VARCHAR(30) NOT NULL DEFAULT 'ARREARS_POLICY',
  exception_until TIMESTAMP WITH TIME ZONE,
  applied_by_user_id VARCHAR(100) NOT NULL,
  lifted_by_user_id VARCHAR(100),
  applied_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  lifted_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT academic_restriction_status_check CHECK (status IN ('ACTIVE','LIFTED','EXCEPTION'))
);

CREATE TABLE IF NOT EXISTS notification_delivery_records (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  event_key VARCHAR(100) NOT NULL,
  recipient_user_id VARCHAR(100),
  channel VARCHAR(20) NOT NULL,
  destination VARCHAR(255) NOT NULL,
  template_key VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_compliance_documents_subject ON compliance_documents(school_id, subject_type, subject_id);
CREATE INDEX IF NOT EXISTS idx_compliance_documents_expiry ON compliance_documents(school_id, expiry_date);
CREATE INDEX IF NOT EXISTS idx_scholarship_awards_student ON scholarship_awards(school_id, student_id, status);
CREATE INDEX IF NOT EXISTS idx_transport_routes_school ON transport_routes(school_id, active);
CREATE INDEX IF NOT EXISTS idx_mpesa_submissions_school_status ON mpesa_payment_submissions(school_id, status);
CREATE INDEX IF NOT EXISTS idx_admission_applications_school_status ON admission_applications(school_id, status);
CREATE INDEX IF NOT EXISTS idx_academic_restrictions_student ON academic_access_restrictions(school_id, student_id, status);
CREATE INDEX IF NOT EXISTS idx_notification_delivery_event ON notification_delivery_records(school_id, event_key, created_at);
