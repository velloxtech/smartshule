import {
  ITransportFeeRepository,
  TransportEnrollmentFilterCriteria,
  TransportExpenseFilterCriteria,
  TransportExpenseSummary
} from '../../../core/ports/repositories/ITransportFeeRepository';
import {
  TransportEnrollment,
  TransportPayment,
  TransportEnrollmentStatus
} from '../../../core/domain/finance/TransportEnrollment';
import {
  TransportExpense,
  TransportExpenseCategory
} from '../../../core/domain/finance/TransportExpense';

export class InMemoryTransportFeeRepository implements ITransportFeeRepository {
  private enrollments: Map<string, TransportEnrollment> = new Map();
  private payments: Map<string, TransportPayment> = new Map();
  private expenses: Map<string, TransportExpense> = new Map();

  async save(enrollment: TransportEnrollment): Promise<TransportEnrollment> {
    this.enrollments.set(enrollment.id, enrollment);
    return enrollment;
  }

  async saveBulk(enrollments: TransportEnrollment[]): Promise<TransportEnrollment[]> {
    for (const enr of enrollments) {
      this.enrollments.set(enr.id, enr);
    }
    return enrollments;
  }

  async findById(id: string): Promise<TransportEnrollment | null> {
    return this.enrollments.get(id) || null;
  }

  async findByStudentAndTerm(
    studentId: string,
    termId?: string,
    academicYearId?: string
  ): Promise<TransportEnrollment | null> {
    for (const enr of this.enrollments.values()) {
      if (enr.studentId === studentId) {
        if (termId && enr.termId && enr.termId !== termId) continue;
        if (academicYearId && enr.academicYearId && enr.academicYearId !== academicYearId) continue;
        return enr;
      }
    }
    return null;
  }

  async findEnrollments(criteria: TransportEnrollmentFilterCriteria): Promise<TransportEnrollment[]> {
    return Array.from(this.enrollments.values()).filter(enr => {
      if (criteria.schoolId && enr.schoolId !== criteria.schoolId) return false;
      if (criteria.studentId && enr.studentId !== criteria.studentId) return false;
      if (criteria.studentIds && !criteria.studentIds.includes(enr.studentId)) return false;
      if (criteria.academicYearId && enr.academicYearId !== criteria.academicYearId) return false;
      if (criteria.termId && enr.termId !== criteria.termId) return false;
      if (criteria.status && enr.status !== criteria.status) return false;
      if (criteria.paymentStatus && enr.paymentStatus !== criteria.paymentStatus) return false;
      if (criteria.planName && enr.planName.toLowerCase() !== criteria.planName.toLowerCase()) return false;
      return true;
    });
  }

  async update(enrollment: TransportEnrollment): Promise<TransportEnrollment> {
    this.enrollments.set(enrollment.id, enrollment);
    return enrollment;
  }

  async delete(id: string): Promise<void> {
    this.enrollments.delete(id);
    for (const [pId, pay] of this.payments.entries()) {
      if (pay.transportEnrollmentId === id) {
        this.payments.delete(pId);
      }
    }
  }

  async deleteEnrollmentsByStudentId(studentId: string): Promise<void> {
    for (const [id, enr] of this.enrollments.entries()) {
      if (enr.studentId === studentId) {
        this.enrollments.delete(id);
      }
    }
    await this.deletePaymentsByStudentId(studentId);
  }

  async deletePaymentsByStudentId(studentId: string): Promise<void> {
    for (const [id, pay] of this.payments.entries()) {
      if (pay.studentId === studentId) {
        this.payments.delete(id);
      }
    }
  }

  async savePayment(payment: TransportPayment): Promise<TransportPayment> {
    this.payments.set(payment.id, payment);
    return payment;
  }

  async updatePayment(payment: TransportPayment): Promise<TransportPayment> {
    this.payments.set(payment.id, payment);
    return payment;
  }

  async findPaymentById(id: string): Promise<TransportPayment | null> {
    return this.payments.get(id) || null;
  }

  async findByIdempotencyKey(key: string): Promise<TransportPayment | null> {
    for (const p of this.payments.values()) {
      if (p.idempotencyKey === key && !p.isReversed) {
        return p;
      }
    }
    return null;
  }

  async findByTransactionReference(schoolId: string, reference: string): Promise<TransportPayment | null> {
    if (!reference || reference.trim() === '') return null;
    const ref = reference.trim();
    for (const p of this.payments.values()) {
      if (p.schoolId === schoolId && p.transactionReference === ref && !p.isReversed) {
        return p;
      }
    }
    return null;
  }

  async findPayments(
    enrollmentId?: string,
    studentId?: string,
    filters?: { startDate?: string; endDate?: string; includeReversed?: boolean }
  ): Promise<TransportPayment[]> {
    return Array.from(this.payments.values()).filter(p => {
      if (enrollmentId && p.transportEnrollmentId !== enrollmentId) return false;
      if (studentId && p.studentId !== studentId) return false;
      if (filters?.startDate && p.paymentDate < filters.startDate) return false;
      if (filters?.endDate && p.paymentDate > filters.endDate) return false;
      if (!filters?.includeReversed && p.isReversed) return false;
      return true;
    }).sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));
  }

  // --- Expenses (Money Out) ---

  async saveExpense(expense: TransportExpense): Promise<TransportExpense> {
    this.expenses.set(expense.id, expense);
    return expense;
  }

  async findExpenseById(id: string): Promise<TransportExpense | null> {
    return this.expenses.get(id) || null;
  }

  async findExpenses(criteria: TransportExpenseFilterCriteria): Promise<TransportExpense[]> {
    return Array.from(this.expenses.values())
      .filter(exp => {
        if (criteria.schoolId && exp.schoolId !== criteria.schoolId) return false;
        if (criteria.termId && exp.termId !== criteria.termId) return false;
        if (criteria.academicYearId && exp.academicYearId !== criteria.academicYearId) return false;
        if (criteria.category && exp.category !== criteria.category) return false;
        if (criteria.startDate && exp.expenseDate < criteria.startDate) return false;
        if (criteria.endDate && exp.expenseDate > criteria.endDate) return false;
        if (criteria.search) {
          const q = criteria.search.toLowerCase();
          const match =
            exp.title.toLowerCase().includes(q) ||
            exp.vendorPayee.toLowerCase().includes(q) ||
            (exp.receiptVoucherNumber && exp.receiptVoucherNumber.toLowerCase().includes(q)) ||
            (exp.notes && exp.notes.toLowerCase().includes(q));
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  }

  async updateExpense(expense: TransportExpense): Promise<TransportExpense> {
    this.expenses.set(expense.id, expense);
    return expense;
  }

  async deleteExpense(id: string): Promise<void> {
    this.expenses.delete(id);
  }

  async getExpenseSummary(
    schoolId?: string,
    termId?: string,
    academicYearId?: string
  ): Promise<TransportExpenseSummary> {
    const expenses = await this.findExpenses({ schoolId, termId, academicYearId });
    let totalExpenses = 0;
    const categoryBreakdown: Record<string, number> = {};

    for (const exp of expenses) {
      totalExpenses += exp.amount;
      categoryBreakdown[exp.category] = (categoryBreakdown[exp.category] || 0) + exp.amount;
    }

    return {
      totalExpenses,
      expenseCount: expenses.length,
      categoryBreakdown
    };
  }
}
