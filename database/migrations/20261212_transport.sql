      CREATE TABLE IF NOT EXISTS transport_enrollments (
        id VARCHAR(100) PRIMARY KEY,
        school_id VARCHAR(100) NOT NULL,
        student_id VARCHAR(100) NOT NULL,
        academic_year_id VARCHAR(100),
        term_id VARCHAR(100),
        plan_name VARCHAR(150) NOT NULL DEFAULT 'Standard Transport',
        amount NUMERIC(12,2) NOT NULL DEFAULT 0,
        amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0,
        balance NUMERIC(12,2) NOT NULL DEFAULT 0,
        payment_status VARCHAR(50) NOT NULL DEFAULT 'UNPAID',
        pickup_point TEXT,
        status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
        notes TEXT,
        enrolled_by_user_id VARCHAR(100),
        enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS transport_payments (
        id VARCHAR(100) PRIMARY KEY,
        transport_enrollment_id VARCHAR(100) NOT NULL,
        student_id VARCHAR(100) NOT NULL,
        school_id VARCHAR(100) NOT NULL,
        amount NUMERIC(12,2) NOT NULL,
        receipt_number VARCHAR(100) UNIQUE NOT NULL,
        payment_method VARCHAR(50) NOT NULL,
        transaction_reference VARCHAR(100) NOT NULL,
        payment_date VARCHAR(50) NOT NULL,
        recorded_by_user_id VARCHAR(100),
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_transport_enrollments_school ON transport_enrollments(school_id);
      CREATE INDEX IF NOT EXISTS idx_transport_enrollments_student ON transport_enrollments(student_id);
      CREATE INDEX IF NOT EXISTS idx_transport_enrollments_term ON transport_enrollments(term_id);
      CREATE INDEX IF NOT EXISTS idx_transport_payments_enrollment ON transport_payments(transport_enrollment_id);

      CREATE TABLE IF NOT EXISTS transport_expenses (
        id VARCHAR(100) PRIMARY KEY,
        school_id VARCHAR(100) NOT NULL,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(100) NOT NULL,
        amount NUMERIC(12,2) NOT NULL,
        expense_date VARCHAR(50) NOT NULL,
        payment_method VARCHAR(50) NOT NULL,
        payment_reference VARCHAR(100),
        vendor_payee VARCHAR(255) NOT NULL,
        receipt_voucher_number VARCHAR(100),
        term_id VARCHAR(100),
        academic_year_id VARCHAR(100),
        recorded_by_user_id VARCHAR(100),
        recorded_by_user_name VARCHAR(255),
        notes TEXT,
        receipt_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_transport_expenses_school ON transport_expenses(school_id);
      CREATE INDEX IF NOT EXISTS idx_transport_expenses_category ON transport_expenses(category);
      CREATE INDEX IF NOT EXISTS idx_transport_expenses_date ON transport_expenses(expense_date);
      CREATE INDEX IF NOT EXISTS idx_transport_expenses_term ON transport_expenses(term_id);

      ALTER TABLE transport_enrollments ADD COLUMN IF NOT EXISTS payment_frequency VARCHAR(20) DEFAULT 'TERMLY';
      ALTER TABLE transport_enrollments ADD COLUMN IF NOT EXISTS daily_rate NUMERIC DEFAULT 0;
      ALTER TABLE transport_payments ADD COLUMN IF NOT EXISTS is_reversed BOOLEAN DEFAULT FALSE;
      ALTER TABLE transport_payments ADD COLUMN IF NOT EXISTS reversed_at TIMESTAMP WITHOUT TIME ZONE;
      ALTER TABLE transport_payments ADD COLUMN IF NOT EXISTS reversed_by_user_id VARCHAR(255);
      ALTER TABLE transport_payments ADD COLUMN IF NOT EXISTS reversal_reason TEXT;
      ALTER TABLE transport_payments ADD COLUMN IF NOT EXISTS reversal_audit_metadata JSONB;
      ALTER TABLE transport_payments ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(255);;
