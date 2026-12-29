export interface TransportPayment {
  id: string;
  amount: number;
  receiptNumber: string;
  paymentMethod: string;
  transactionReference: string;
  paymentDate: string;
  notes?: string;
  isReversed?: boolean;
}

export interface TransportEnrollment {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  gradeLevel: string;
  planName: string;
  transportDirection?: 'ONE_WAY' | 'TWO_WAY';
  fullAmount?: number;
  pickupPoint?: string;
  amount: number;
  amountPaid: number;
  balance: number;
  status: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  notes?: string;
  payments?: TransportPayment[];
}

export interface TransportEnrollmentInput {
  studentId: string;
  amount: number;
  fullAmount?: number;
  transportDirection?: 'ONE_WAY' | 'TWO_WAY';
  planName: string;
  pickupPoint: string;
  notes?: string;
}

export interface TransportPaymentInput {
  amount: number;
  paymentMethod: string;
  transactionReference?: string;
  paymentDate: string;
  notes?: string;
  idempotencyKey: string;
}

export interface TransportExpense {
  id: string;
  title: string;
  category: string;
  amount: number;
  expenseDate: string;
  paymentMethod: string;
  paymentReference?: string;
  vendorPayee: string;
  receiptVoucherNumber?: string;
  notes?: string;
}
export type TransportExpenseInput = Omit<TransportExpense, 'id'>;
