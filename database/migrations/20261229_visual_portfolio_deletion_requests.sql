CREATE TABLE IF NOT EXISTS visual_portfolio_deletion_requests (
  id VARCHAR(100) PRIMARY KEY,
  school_id VARCHAR(100) NOT NULL,
  photo_id VARCHAR(100) NOT NULL,
  student_id VARCHAR(100) NOT NULL,
  photo_title VARCHAR(255) NOT NULL,
  requester_user_id VARCHAR(100) NOT NULL,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  review_comment TEXT,
  reviewed_by_user_id VARCHAR(100),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMPTZ,
  CONSTRAINT visual_portfolio_deletion_status_check CHECK (status IN ('PENDING','APPROVED','REJECTED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_visual_portfolio_one_pending_delete
  ON visual_portfolio_deletion_requests (school_id, photo_id)
  WHERE status = 'PENDING';
CREATE INDEX IF NOT EXISTS idx_visual_portfolio_deletion_review_queue
  ON visual_portfolio_deletion_requests (school_id, status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_visual_portfolio_deletion_requester
  ON visual_portfolio_deletion_requests (school_id, requester_user_id, requested_at DESC);
