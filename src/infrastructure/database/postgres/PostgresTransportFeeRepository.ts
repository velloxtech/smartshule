import { Pool } from 'pg';
import {
  TransportEnrollment,
  TransportPayment,
  TransportEnrollmentStatus,
  TransportPaymentStatus
} from '../../../core/domain/finance/TransportEnrollment';
import {
  TransportExpense,
  TransportExpenseCategory
} from '../../../core/domain/finance/TransportExpense';
import {
  ITransportFeeRepository,
  TransportEnrollmentFilterCriteria,
  TransportExpenseFilterCriteria,
  TransportExpenseSummary
} from '../../../core/ports/repositories/ITransportFeeRepository';

function mapRowToTransportEnrollment(row: any, payments: TransportPayment[] = []): TransportEnrollment {
  return TransportEnrollment.create(
    {
      schoolId: row.school_id,
      studentId: row.student_id,
      academicYearId: row.academic_year_id || undefined,
      termId: row.term_id || undefined,
      planName: row.plan_name,
      transportDirection: row.transport_direction || 'TWO_WAY',
      fullAmount: parseFloat(row.full_amount ?? row.amount ?? 0),
      paymentFrequency: row.payment_frequency || 'TERMLY',
      dailyRate: parseFloat(row.daily_rate || 0),
      amount: parseFloat(row.amount || 0),
      amountPaid: parseFloat(row.amount_paid || 0),
      balance: parseFloat(row.balance || 0),
      paymentStatus: row.payment_status as TransportPaymentStatus,
      pickupPoint: row.pickup_point || undefined,
      status: row.status as TransportEnrollmentStatus,
      notes: row.notes || undefined,
      enrolledByUserId: row.enrolled_by_user_id || undefined,
      enrolledAt: row.enrolled_at ? new Date(row.enrolled_at) : new Date(),
      payments
    },
    row.id,
    new Date(row.created_at),
    new Date(row.updated_at)
  );
}

function mapRowToTransportPayment(row: any): TransportPayment {
  return {
    id: row.id,
    transportEnrollmentId: row.transport_enrollment_id,
    studentId: row.student_id,
    schoolId: row.school_id,
    amount: parseFloat(row.amount || 0),
    receiptNumber: row.receipt_number,
    paymentMethod: row.payment_method,
    transactionReference: row.transaction_reference,
    paymentDate: row.payment_date,
    recordedByUserId: row.recorded_by_user_id || undefined,
    notes: row.notes || undefined,
    createdAt: new Date(row.created_at),
    isReversed: Boolean(row.is_reversed),
    reversedAt: row.reversed_at ? new Date(row.reversed_at) : undefined,
    reversedByUserId: row.reversed_by_user_id || undefined,
    reversalReason: row.reversal_reason || undefined,
    idempotencyKey: row.idempotency_key || undefined
  };
}

function mapRowToTransportExpense(row: any): TransportExpense {
  return TransportExpense.create(
    {
      schoolId: row.school_id,
      title: row.title,
      category: row.category as TransportExpenseCategory,
      amount: parseFloat(row.amount || 0),
      expenseDate: row.expense_date,
      paymentMethod: row.payment_method,
      paymentReference: row.payment_reference || undefined,
      vendorPayee: row.vendor_payee,
      receiptVoucherNumber: row.receipt_voucher_number || undefined,
      termId: row.term_id || undefined,
      academicYearId: row.academic_year_id || undefined,
      recordedByUserId: row.recorded_by_user_id || undefined,
      recordedByUserName: row.recorded_by_user_name || undefined,
      notes: row.notes || undefined,
      receiptUrl: row.receipt_url || undefined
    },
    row.id,
    new Date(row.created_at),
    new Date(row.updated_at)
  );
}

export class PostgresTransportFeeRepository implements ITransportFeeRepository {
  constructor(private readonly pool: Pool) {}

  async save(enrollment: TransportEnrollment): Promise<TransportEnrollment> {
    const query = `
      INSERT INTO transport_enrollments (
        id, school_id, student_id, academic_year_id, term_id, plan_name,
        payment_frequency, daily_rate, amount, full_amount, transport_direction, amount_paid, balance, payment_status,
        pickup_point, status, notes, enrolled_by_user_id, enrolled_at, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11, $12, $13, $14,
        $15, $16, $17, $18, $19, $20, $21
      ) RETURNING *;
    `;

    const values = [
      enrollment.id,
      enrollment.schoolId,
      enrollment.studentId,
      enrollment.academicYearId || null,
      enrollment.termId || null,
      enrollment.planName,
      enrollment.paymentFrequency || 'TERMLY',
      enrollment.dailyRate || 0,
      enrollment.amount,
      enrollment.fullAmount,
      enrollment.transportDirection,
      enrollment.amountPaid,
      enrollment.balance,
      enrollment.paymentStatus,
      enrollment.pickupPoint || null,
      enrollment.status,
      enrollment.notes || null,
      enrollment.enrolledByUserId || null,
      enrollment.enrolledAt,
      enrollment.createdAt,
      enrollment.updatedAt
    ];

    const res = await this.pool.query(query, values);
    return mapRowToTransportEnrollment(res.rows[0]);
  }

  async saveBulk(enrollments: TransportEnrollment[]): Promise<TransportEnrollment[]> {
    const results: TransportEnrollment[] = [];
    for (const enr of enrollments) {
      const saved = await this.save(enr);
      results.push(saved);
    }
    return results;
  }

  async findById(id: string): Promise<TransportEnrollment | null> {
    const res = await this.pool.query('SELECT * FROM transport_enrollments WHERE id = $1', [id]);
    if (res.rows.length === 0) return null;
    const payments = await this.findPayments(id);
    return mapRowToTransportEnrollment(res.rows[0], payments);
  }

  async findByStudentAndTerm(
    studentId: string,
    termId?: string,
    academicYearId?: string
  ): Promise<TransportEnrollment | null> {
    let query = 'SELECT * FROM transport_enrollments WHERE student_id = $1';
    const values: any[] = [studentId];
    let idx = 2;

    if (termId) {
      query += ` AND term_id = $${idx++}`;
      values.push(termId);
    }
    if (academicYearId) {
      query += ` AND academic_year_id = $${idx++}`;
      values.push(academicYearId);
    }

    query += ' ORDER BY created_at DESC LIMIT 1';
    const res = await this.pool.query(query, values);
    if (res.rows.length === 0) return null;
    const payments = await this.findPayments(res.rows[0].id);
    return mapRowToTransportEnrollment(res.rows[0], payments);
  }

  async findEnrollments(criteria: TransportEnrollmentFilterCriteria): Promise<TransportEnrollment[]> {
    let query = 'SELECT * FROM transport_enrollments WHERE 1=1';
    const values: any[] = [];
    let idx = 1;

    if (criteria.schoolId) {
      query += ` AND school_id = $${idx++}`;
      values.push(criteria.schoolId);
    }
    if (criteria.studentId) {
      query += ` AND student_id = $${idx++}`;
      values.push(criteria.studentId);
    }
    if (criteria.studentIds && criteria.studentIds.length > 0) {
      query += ` AND student_id = ANY($${idx++})`;
      values.push(criteria.studentIds);
    }
    if (criteria.academicYearId) {
      query += ` AND academic_year_id = $${idx++}`;
      values.push(criteria.academicYearId);
    }
    if (criteria.termId) {
      query += ` AND term_id = $${idx++}`;
      values.push(criteria.termId);
    }
    if (criteria.status) {
      query += ` AND status = $${idx++}`;
      values.push(criteria.status);
    }
    if (criteria.paymentStatus) {
      query += ` AND payment_status = $${idx++}`;
      values.push(criteria.paymentStatus);
    }
    if (criteria.planName) {
      query += ` AND plan_name ILIKE $${idx++}`;
      values.push(`%${criteria.planName}%`);
    }

    query += ' ORDER BY created_at DESC';
    const res = await this.pool.query(query, values);
    return res.rows.map(row => mapRowToTransportEnrollment(row));
  }

  async update(enrollment: TransportEnrollment): Promise<TransportEnrollment> {
    const query = `
      UPDATE transport_enrollments SET
        plan_name = $1,
        payment_frequency = $2,
        daily_rate = $3,
        amount = $4,
        full_amount = $5,
        transport_direction = $6,
        amount_paid = $7,
        balance = $8,
        payment_status = $9,
        pickup_point = $10,
        status = $11,
        notes = $12,
        updated_at = $13
      WHERE id = $14
      RETURNING *;
    `;

    const values = [
      enrollment.planName,
      enrollment.paymentFrequency || 'TERMLY',
      enrollment.dailyRate || 0,
      enrollment.amount,
      enrollment.fullAmount,
      enrollment.transportDirection,
      enrollment.amountPaid,
      enrollment.balance,
      enrollment.paymentStatus,
      enrollment.pickupPoint || null,
      enrollment.status,
      enrollment.notes || null,
      new Date(),
      enrollment.id
    ];

    const res = await this.pool.query(query, values);
    return mapRowToTransportEnrollment(res.rows[0]);
  }

  async delete(id: string): Promise<void> {
    await this.pool.query('DELETE FROM transport_payments WHERE transport_enrollment_id = $1', [id]);
    await this.pool.query('DELETE FROM transport_enrollments WHERE id = $1', [id]);
  }

  async deleteEnrollmentsByStudentId(studentId: string): Promise<void> {
    await this.pool.query('DELETE FROM transport_payments WHERE student_id = $1', [studentId]);
    await this.pool.query('DELETE FROM transport_enrollments WHERE student_id = $1', [studentId]);
  }

  async deletePaymentsByStudentId(studentId: string): Promise<void> {
    await this.pool.query('DELETE FROM transport_payments WHERE student_id = $1', [studentId]);
  }

  async savePayment(payment: TransportPayment): Promise<TransportPayment> {
    const query = `
      INSERT INTO transport_payments (
        id, transport_enrollment_id, student_id, school_id, amount,
        receipt_number, payment_method, transaction_reference, payment_date,
        recorded_by_user_id, notes, is_reversed, reversed_at, reversed_by_user_id,
        reversal_reason, idempotency_key, created_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12, $13, $14,
        $15, $16, $17
      ) RETURNING *;
    `;

    const values = [
      payment.id,
      payment.transportEnrollmentId,
      payment.studentId,
      payment.schoolId,
      payment.amount,
      payment.receiptNumber,
      payment.paymentMethod,
      payment.transactionReference,
      payment.paymentDate,
      payment.recordedByUserId || null,
      payment.notes || null,
      payment.isReversed ?? false,
      payment.reversedAt || null,
      payment.reversedByUserId || null,
      payment.reversalReason || null,
      payment.idempotencyKey || null,
      payment.createdAt
    ];

    const res = await this.pool.query(query, values);
    return mapRowToTransportPayment(res.rows[0]);
  }

  async updatePayment(payment: TransportPayment): Promise<TransportPayment> {
    const query = `
      UPDATE transport_payments SET
        is_reversed = $1,
        reversed_at = $2,
        reversed_by_user_id = $3,
        reversal_reason = $4,
        notes = $5
      WHERE id = $6
      RETURNING *;
    `;
    const values = [
      payment.isReversed ?? false,
      payment.reversedAt || null,
      payment.reversedByUserId || null,
      payment.reversalReason || null,
      payment.notes || null,
      payment.id
    ];
    const res = await this.pool.query(query, values);
    return mapRowToTransportPayment(res.rows[0]);
  }

  async findPaymentById(id: string): Promise<TransportPayment | null> {
    const res = await this.pool.query('SELECT * FROM transport_payments WHERE id = $1', [id]);
    if (res.rows.length === 0) return null;
    return mapRowToTransportPayment(res.rows[0]);
  }

  async findByIdempotencyKey(key: string): Promise<TransportPayment | null> {
    const res = await this.pool.query(
      'SELECT * FROM transport_payments WHERE idempotency_key = $1 AND is_reversed = FALSE',
      [key]
    );
    if (res.rows.length === 0) return null;
    return mapRowToTransportPayment(res.rows[0]);
  }

  async findByTransactionReference(schoolId: string, reference: string): Promise<TransportPayment | null> {
    if (!reference || reference.trim() === '') return null;
    const res = await this.pool.query(
      'SELECT * FROM transport_payments WHERE school_id = $1 AND transaction_reference = $2 AND is_reversed = FALSE',
      [schoolId, reference.trim()]
    );
    if (res.rows.length === 0) return null;
    return mapRowToTransportPayment(res.rows[0]);
  }

  async findPayments(
    enrollmentId?: string,
    studentId?: string,
    filters?: { startDate?: string; endDate?: string; includeReversed?: boolean }
  ): Promise<TransportPayment[]> {
    let query = 'SELECT * FROM transport_payments WHERE 1=1';
    const values: any[] = [];
    let idx = 1;

    if (enrollmentId) {
      query += ` AND transport_enrollment_id = $${idx++}`;
      values.push(enrollmentId);
    }
    if (studentId) {
      query += ` AND student_id = $${idx++}`;
      values.push(studentId);
    }
    if (filters?.startDate) {
      query += ` AND payment_date >= $${idx++}`;
      values.push(filters.startDate);
    }
    if (filters?.endDate) {
      query += ` AND payment_date <= $${idx++}`;
      values.push(filters.endDate);
    }
    if (!filters?.includeReversed) {
      query += ` AND (is_reversed IS FALSE OR is_reversed IS NULL)`;
    }

    query += ' ORDER BY payment_date DESC, created_at DESC';
    const res = await this.pool.query(query, values);
    return res.rows.map(row => mapRowToTransportPayment(row));
  }

  // --- Transport Expenses ---

  async saveExpense(expense: TransportExpense): Promise<TransportExpense> {
    const query = `
      INSERT INTO transport_expenses (
        id, school_id, title, category, amount, expense_date,
        payment_method, payment_reference, vendor_payee, receipt_voucher_number,
        term_id, academic_year_id, recorded_by_user_id, recorded_by_user_name,
        notes, receipt_url, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14,
        $15, $16, $17, $18
      ) RETURNING *;
    `;

    const values = [
      expense.id,
      expense.schoolId,
      expense.title,
      expense.category,
      expense.amount,
      expense.expenseDate,
      expense.paymentMethod,
      expense.paymentReference || null,
      expense.vendorPayee,
      expense.receiptVoucherNumber || null,
      expense.termId || null,
      expense.academicYearId || null,
      expense.recordedByUserId || null,
      expense.recordedByUserName || null,
      expense.notes || null,
      expense.receiptUrl || null,
      expense.createdAt,
      expense.updatedAt
    ];

    const res = await this.pool.query(query, values);
    return mapRowToTransportExpense(res.rows[0]);
  }

  async findExpenseById(id: string): Promise<TransportExpense | null> {
    const res = await this.pool.query('SELECT * FROM transport_expenses WHERE id = $1', [id]);
    if (res.rows.length === 0) return null;
    return mapRowToTransportExpense(res.rows[0]);
  }

  async findExpenses(criteria: TransportExpenseFilterCriteria): Promise<TransportExpense[]> {
    let query = 'SELECT * FROM transport_expenses WHERE 1=1';
    const values: any[] = [];
    let idx = 1;

    if (criteria.schoolId) {
      query += ` AND school_id = $${idx++}`;
      values.push(criteria.schoolId);
    }
    if (criteria.termId) {
      query += ` AND term_id = $${idx++}`;
      values.push(criteria.termId);
    }
    if (criteria.academicYearId) {
      query += ` AND academic_year_id = $${idx++}`;
      values.push(criteria.academicYearId);
    }
    if (criteria.category) {
      query += ` AND category = $${idx++}`;
      values.push(criteria.category);
    }
    if (criteria.startDate) {
      query += ` AND expense_date >= $${idx++}`;
      values.push(criteria.startDate);
    }
    if (criteria.endDate) {
      query += ` AND expense_date <= $${idx++}`;
      values.push(criteria.endDate);
    }
    if (criteria.search) {
      query += ` AND (title ILIKE $${idx} OR vendor_payee ILIKE $${idx} OR receipt_voucher_number ILIKE $${idx} OR notes ILIKE $${idx})`;
      values.push(`%${criteria.search}%`);
      idx++;
    }

    query += ' ORDER BY expense_date DESC, created_at DESC';
    const res = await this.pool.query(query, values);
    return res.rows.map(row => mapRowToTransportExpense(row));
  }

  async updateExpense(expense: TransportExpense): Promise<TransportExpense> {
    const query = `
      UPDATE transport_expenses SET
        title = $1,
        category = $2,
        amount = $3,
        expense_date = $4,
        payment_method = $5,
        payment_reference = $6,
        vendor_payee = $7,
        receipt_voucher_number = $8,
        term_id = $9,
        academic_year_id = $10,
        notes = $11,
        receipt_url = $12,
        updated_at = $13
      WHERE id = $14
      RETURNING *;
    `;

    const values = [
      expense.title,
      expense.category,
      expense.amount,
      expense.expenseDate,
      expense.paymentMethod,
      expense.paymentReference || null,
      expense.vendorPayee,
      expense.receiptVoucherNumber || null,
      expense.termId || null,
      expense.academicYearId || null,
      expense.notes || null,
      expense.receiptUrl || null,
      new Date(),
      expense.id
    ];

    const res = await this.pool.query(query, values);
    return mapRowToTransportExpense(res.rows[0]);
  }

  async deleteExpense(id: string): Promise<void> {
    await this.pool.query('DELETE FROM transport_expenses WHERE id = $1', [id]);
  }

  async getExpenseSummary(
    schoolId?: string,
    termId?: string,
    academicYearId?: string
  ): Promise<TransportExpenseSummary> {
    let query = 'SELECT category, SUM(amount) as total_amount, COUNT(*) as count FROM transport_expenses WHERE 1=1';
    const values: any[] = [];
    let idx = 1;

    if (schoolId) {
      query += ` AND school_id = $${idx++}`;
      values.push(schoolId);
    }
    if (termId) {
      query += ` AND term_id = $${idx++}`;
      values.push(termId);
    }
    if (academicYearId) {
      query += ` AND academic_year_id = $${idx++}`;
      values.push(academicYearId);
    }

    query += ' GROUP BY category';
    const res = await this.pool.query(query, values);

    let totalExpenses = 0;
    let expenseCount = 0;
    const categoryBreakdown: Record<string, number> = {};

    for (const row of res.rows) {
      const amount = parseFloat(row.total_amount || 0);
      const cnt = parseInt(row.count || 0, 10);
      totalExpenses += amount;
      expenseCount += cnt;
      categoryBreakdown[row.category] = amount;
    }

    return {
      totalExpenses,
      expenseCount,
      categoryBreakdown
    };
  }
}
