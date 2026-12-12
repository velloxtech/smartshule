import { TransportEnrollment, TransportPayment, TransportEnrollmentStatus, TransportPaymentStatus } from '../../domain/finance/TransportEnrollment';
import { TransportExpense, TransportExpenseCategory } from '../../domain/finance/TransportExpense';

export interface TransportEnrollmentFilterCriteria {
  schoolId?: string;
  studentId?: string;
  studentIds?: string[];
  academicYearId?: string;
  termId?: string;
  status?: TransportEnrollmentStatus | string;
  paymentStatus?: TransportPaymentStatus | string;
  planName?: string;
}

export interface TransportExpenseFilterCriteria {
  schoolId?: string;
  termId?: string;
  academicYearId?: string;
  category?: TransportExpenseCategory | string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export interface TransportExpenseSummary {
  totalExpenses: number;
  expenseCount: number;
  categoryBreakdown: Record<string, number>;
}

export interface ITransportFeeRepository {
  // Enrollments
  save(enrollment: TransportEnrollment): Promise<TransportEnrollment>;
  saveBulk(enrollments: TransportEnrollment[]): Promise<TransportEnrollment[]>;
  findById(id: string): Promise<TransportEnrollment | null>;
  findByStudentAndTerm(studentId: string, termId?: string, academicYearId?: string): Promise<TransportEnrollment | null>;
  findEnrollments(criteria: TransportEnrollmentFilterCriteria): Promise<TransportEnrollment[]>;
  update(enrollment: TransportEnrollment): Promise<TransportEnrollment>;
  delete(id: string): Promise<void>;
  deleteEnrollmentsByStudentId(studentId: string): Promise<void>;

  // Payments
  savePayment(payment: TransportPayment): Promise<TransportPayment>;
  updatePayment(payment: TransportPayment): Promise<TransportPayment>;
  findPaymentById(id: string): Promise<TransportPayment | null>;
  findByIdempotencyKey(key: string): Promise<TransportPayment | null>;
  findByTransactionReference(schoolId: string, reference: string): Promise<TransportPayment | null>;
  findPayments(enrollmentId?: string, studentId?: string, filters?: { startDate?: string; endDate?: string; includeReversed?: boolean }): Promise<TransportPayment[]>;
  deletePaymentsByStudentId(studentId: string): Promise<void>;

  // Expenses (Money Out / Outflows)
  saveExpense(expense: TransportExpense): Promise<TransportExpense>;
  findExpenseById(id: string): Promise<TransportExpense | null>;
  findExpenses(criteria: TransportExpenseFilterCriteria): Promise<TransportExpense[]>;
  updateExpense(expense: TransportExpense): Promise<TransportExpense>;
  deleteExpense(id: string): Promise<void>;
  getExpenseSummary(schoolId?: string, termId?: string, academicYearId?: string): Promise<TransportExpenseSummary>;
}
