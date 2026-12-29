import { Entity } from '../shared/Entity';
import { PaymentMethod } from './Fee';
import type { TransportDirection } from './SystemEnhancementFinancialRules';

export enum TransportEnrollmentStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  CANCELLED = 'CANCELLED'
}

export enum TransportPaymentStatus {
  PAID = 'PAID',
  PARTIAL = 'PARTIAL',
  UNPAID = 'UNPAID'
}

export type TransportPaymentFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY';

export interface TransportPayment {
  id: string;
  transportEnrollmentId: string;
  studentId: string;
  schoolId: string;
  amount: number;
  receiptNumber: string;
  paymentMethod: PaymentMethod | string;
  transactionReference: string;
  paymentDate: string;
  recordedByUserId?: string;
  notes?: string;
  createdAt: Date;
  isReversed?: boolean;
  reversedAt?: Date | string;
  reversedByUserId?: string;
  reversalReason?: string;
  idempotencyKey?: string;
}

export interface TransportEnrollmentProps {
  schoolId: string;
  studentId: string;
  academicYearId?: string;
  termId?: string;
  planName: string; // e.g. "Standard Hot Transport", "Special Diet", "Vegetarian"
  transportDirection?: TransportDirection;
  fullAmount?: number;
  paymentFrequency?: TransportPaymentFrequency;
  dailyRate?: number;
  amount: number;
  amountPaid: number;
  balance: number;
  paymentStatus: TransportPaymentStatus;
  pickupPoint?: string; // e.g. "Vegetarian, Allergic to peanuts"
  status: TransportEnrollmentStatus;
  notes?: string;
  enrolledByUserId?: string;
  enrolledAt: Date;
  payments?: TransportPayment[];
}

export class TransportEnrollment extends Entity<TransportEnrollmentProps> {
  public static create(
    props: Omit<TransportEnrollmentProps, 'balance' | 'paymentStatus' | 'amountPaid'> & {
      amountPaid?: number;
      balance?: number;
      paymentStatus?: TransportPaymentStatus;
    },
    id: string,
    createdAt?: Date,
    updatedAt?: Date
  ): TransportEnrollment {
    const amount = props.amount || 0;
    const amountPaid = props.amountPaid || 0;
    const balance = props.balance !== undefined ? props.balance : Math.max(0, amount - amountPaid);

    let paymentStatus = props.paymentStatus;
    if (!paymentStatus) {
      if (amountPaid >= amount && amount > 0) {
        paymentStatus = TransportPaymentStatus.PAID;
      } else if (amountPaid > 0) {
        paymentStatus = TransportPaymentStatus.PARTIAL;
      } else {
        paymentStatus = TransportPaymentStatus.UNPAID;
      }
    }

    return new TransportEnrollment(
      {
        ...props,
        amountPaid,
        balance,
        paymentStatus,
        payments: props.payments || []
      },
      id,
      createdAt,
      updatedAt
    );
  }

  public get schoolId(): string {
    return this._props.schoolId;
  }

  public get studentId(): string {
    return this._props.studentId;
  }

  public get academicYearId(): string | undefined {
    return this._props.academicYearId;
  }

  public get termId(): string | undefined {
    return this._props.termId;
  }

  public get planName(): string {
    return this._props.planName;
  }

  public get paymentFrequency(): TransportPaymentFrequency {
    return this._props.paymentFrequency || 'TERMLY';
  }

  public get dailyRate(): number {
    return this._props.dailyRate || 0;
  }

  public get amount(): number {
    return this._props.amount;
  }

  public get fullAmount(): number { return this._props.fullAmount ?? this._props.amount; }

  public get transportDirection(): TransportDirection { return this._props.transportDirection || 'TWO_WAY'; }

  public get amountPaid(): number {
    return this._props.amountPaid;
  }

  public get balance(): number {
    return this._props.balance;
  }

  public get paymentStatus(): TransportPaymentStatus {
    return this._props.paymentStatus;
  }

  public get pickupPoint(): string | undefined {
    return this._props.pickupPoint;
  }

  public get status(): TransportEnrollmentStatus {
    return this._props.status;
  }

  public get notes(): string | undefined {
    return this._props.notes;
  }

  public get enrolledByUserId(): string | undefined {
    return this._props.enrolledByUserId;
  }

  public get enrolledAt(): Date {
    return this._props.enrolledAt;
  }

  public get payments(): TransportPayment[] {
    return this._props.payments || [];
  }

  public recordPayment(payment: TransportPayment): void {
    if (!this._props.payments) {
      this._props.payments = [];
    }
    this._props.payments.push(payment);
    const cleanPay = Math.round((Number(payment.amount) || 0) * 100) / 100;
    this._props.amountPaid = Math.round((this._props.amountPaid + cleanPay) * 100) / 100;
    const rawBalance = this._props.amount - this._props.amountPaid;
    this._props.balance = rawBalance <= 0.001 ? 0 : Math.round(rawBalance * 100) / 100;

    if (this._props.balance === 0 && this._props.amount > 0) {
      this._props.paymentStatus = TransportPaymentStatus.PAID;
    } else if (this._props.amountPaid > 0) {
      this._props.paymentStatus = TransportPaymentStatus.PARTIAL;
    } else {
      this._props.paymentStatus = TransportPaymentStatus.UNPAID;
    }

    this.touch();
  }

  public reversePayment(paymentId: string, reversedByUserId: string, reason: string): TransportPayment | null {
    if (!this._props.payments) {
      this._props.payments = [];
    }
    const payment = this._props.payments.find(p => p.id === paymentId);
    if (!payment) return null;
    if (payment.isReversed) return payment;

    payment.isReversed = true;
    payment.reversedAt = new Date();
    payment.reversedByUserId = reversedByUserId;
    payment.reversalReason = reason;

    // Deduct reversed payment from amountPaid
    const cleanPay = Math.round((Number(payment.amount) || 0) * 100) / 100;
    this._props.amountPaid = Math.max(0, Math.round((this._props.amountPaid - cleanPay) * 100) / 100);
    const rawBalance = this._props.amount - this._props.amountPaid;
    this._props.balance = rawBalance <= 0.001 ? 0 : Math.round(rawBalance * 100) / 100;

    if (this._props.balance === 0 && this._props.amount > 0) {
      this._props.paymentStatus = TransportPaymentStatus.PAID;
    } else if (this._props.amountPaid > 0) {
      this._props.paymentStatus = TransportPaymentStatus.PARTIAL;
    } else {
      this._props.paymentStatus = TransportPaymentStatus.UNPAID;
    }

    this.touch();
    return payment;
  }

  public updateDetails(updates: {
    planName?: string;
    transportDirection?: TransportDirection;
    fullAmount?: number;
    paymentFrequency?: TransportPaymentFrequency;
    dailyRate?: number;
    amount?: number;
    pickupPoint?: string;
    status?: TransportEnrollmentStatus;
    notes?: string;
  }): void {
    if (updates.planName !== undefined) {
      this._props.planName = updates.planName;
    }
    if (updates.transportDirection !== undefined) this._props.transportDirection = updates.transportDirection;
    if (updates.fullAmount !== undefined) this._props.fullAmount = updates.fullAmount;
    if (updates.paymentFrequency !== undefined) {
      this._props.paymentFrequency = updates.paymentFrequency;
    }
    if (updates.dailyRate !== undefined) {
      this._props.dailyRate = updates.dailyRate;
    }
    if (updates.pickupPoint !== undefined) {
      this._props.pickupPoint = updates.pickupPoint;
    }
    if (updates.status !== undefined) {
      this._props.status = updates.status;
    }
    if (updates.notes !== undefined) {
      this._props.notes = updates.notes;
    }
    if (updates.amount !== undefined) {
      this._props.amount = updates.amount;
      if (updates.fullAmount === undefined && this.transportDirection === 'TWO_WAY') this._props.fullAmount = updates.amount;
      this._props.balance = Math.max(0, this._props.amount - this._props.amountPaid);
      if (this._props.balance === 0 && this._props.amount > 0) {
        this._props.paymentStatus = TransportPaymentStatus.PAID;
      } else if (this._props.amountPaid > 0) {
        this._props.paymentStatus = TransportPaymentStatus.PARTIAL;
      } else {
        this._props.paymentStatus = TransportPaymentStatus.UNPAID;
      }
    }
    this.touch();
  }

  public toJSON() {
    return {
      id: this.id,
      schoolId: this.schoolId,
      studentId: this.studentId,
      academicYearId: this.academicYearId,
      termId: this.termId,
      planName: this.planName,
      transportDirection: this.transportDirection,
      fullAmount: this.fullAmount,
      paymentFrequency: this.paymentFrequency,
      dailyRate: this.dailyRate,
      amount: this.amount,
      amountPaid: this.amountPaid,
      balance: this.balance,
      paymentStatus: this.paymentStatus,
      pickupPoint: this.pickupPoint,
      status: this.status,
      notes: this.notes,
      enrolledByUserId: this.enrolledByUserId,
      enrolledAt: this.enrolledAt.toISOString(),
      payments: (this._props.payments || []).map(p => ({
        ...p,
        createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt
      })),
      createdAt: this.createdAt.toISOString(),
      updatedAt: this.updatedAt.toISOString()
    };
  }
}
