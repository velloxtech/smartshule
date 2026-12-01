import {LeaveType} from './StaffLeavePolicy';
import { Entity } from '../shared/Entity';

export interface PayrollProps {
  schoolId: string;
  teacherId: string;
  teacherName: string;
  month: string; // e.g. "2026-10"
  basicSalary: number;
  houseAllowance: number;
  commuterAllowance: number;
  responsibilityAllowance: number;
  grossSalary: number;
  nssf: number;
  shif: number; // 2.75%
  housingLevy: number; // 1.5%
  paye: number;
  otherDeductions: number;
  totalDeductions: number;
  netSalary: number;
  status: 'DRAFT' | 'APPROVED' | 'PARTIALLY_PAID' | 'PAID' | 'REVERSED';
  amountPaid?: number;
  balance?: number;
  paymentMethod?: 'BANK_TRANSFER' | 'MPESA' | 'CHEQUE' | 'CASH';
  paymentReference?: string;
  fundingAccount?: string; // 'BANK' | 'MPESA' | 'CASH' or specific account descriptor
  paidAt?: Date;
  expenseId?: string; // Linked Expense ID in financial records
  voucherNumber?: string; // Payment voucher number (e.g. PV-SAL-2026-...)
  approvedByUserId?: string;
  approvedAt?: Date;
  paidByUserId?: string;
  reversedByUserId?: string;
  reversedAt?: Date;
  reversalReason?: string;
  notes?: string;
  acknowledgedAt?: Date;
  acknowledgedByUserId?: string;
  acknowledgementStatement?: string;
  acknowledgementMethod?: 'PORTAL_AUTH' | 'DIGITAL_SIGNATURE' | 'SMS_OTP';
  acknowledgementSignature?: string;
  acknowledgementIp?: string;
  acknowledgementStatus?: 'UNACKNOWLEDGED' | 'AWAITING_ACKNOWLEDGEMENT' | 'ACKNOWLEDGED' | 'UNDER_REVIEW' | 'DISPUTED';
  disputedAt?: Date;
  disputeReason?: string;
  disputedByUserId?: string;
}

export class PayrollRecord extends Entity<PayrollProps> {
  public static calculateStatutory(basic: number, house = 0, commuter = 0, responsibility = 0, otherDeductions = 0) {
    const grossSalary = Math.round(basic + house + commuter + responsibility);

    // 1. NSSF: 6% of pensionable pay (Tier 1 + Tier 2, capped at KES 2,160)
    const nssf = Math.min(2160, Math.round(grossSalary * 0.06));

    // 2. SHIF: 2.75% of Gross Salary
    const shif = Math.round(grossSalary * 0.0275);

    // 3. Affordable Housing Levy: 1.5% of Gross Salary
    const housingLevy = Math.round(grossSalary * 0.015);

    // 4. Taxable Pay = Gross - NSSF
    const taxablePay = Math.max(0, grossSalary - nssf);

    // 5. PAYE calculation (Kenyan tax bands)
    let tax = 0;
    if (taxablePay <= 24000) {
      tax = taxablePay * 0.10;
    } else if (taxablePay <= 32333) {
      tax = (24000 * 0.10) + ((taxablePay - 24000) * 0.25);
    } else if (taxablePay <= 500000) {
      tax = (24000 * 0.10) + (8333 * 0.25) + ((taxablePay - 32333) * 0.30);
    } else {
      tax = (24000 * 0.10) + (8333 * 0.25) + (467667 * 0.30) + ((taxablePay - 500000) * 0.325);
    }

    // Monthly Personal Relief: KES 2,400
    const personalRelief = 2400;
    const paye = Math.max(0, Math.round(tax - personalRelief));

    const totalDeductions = Math.round(nssf + shif + housingLevy + paye + otherDeductions);
    const netSalary = Math.max(0, grossSalary - totalDeductions);

    return {
      grossSalary,
      nssf,
      shif,
      housingLevy,
      paye,
      totalDeductions,
      netSalary
    };
  }

  public static create(props: PayrollProps, id: string, createdAt?: Date, updatedAt?: Date): PayrollRecord {
    const defaultAmountPaid = props.amountPaid ?? (props.status === 'PAID' ? props.netSalary : 0);
    const defaultBalance = props.balance ?? Math.max(0, props.netSalary - defaultAmountPaid);
    return new PayrollRecord(
      {
        ...props,
        amountPaid: defaultAmountPaid,
        balance: defaultBalance
      },
      id,
      createdAt,
      updatedAt
    );
  }

  public get schoolId(): string { return this._props.schoolId; }
  public get teacherId(): string { return this._props.teacherId; }
  public get teacherName(): string { return this._props.teacherName; }
  public get month(): string { return this._props.month; }
  public get basicSalary(): number { return this._props.basicSalary; }
  public get houseAllowance(): number { return this._props.houseAllowance; }
  public get commuterAllowance(): number { return this._props.commuterAllowance; }
  public get responsibilityAllowance(): number { return this._props.responsibilityAllowance; }
  public get otherDeductions(): number { return this._props.otherDeductions; }
  public get nssf(): number { return this._props.nssf; }
  public get shif(): number { return this._props.shif; }
  public get housingLevy(): number { return this._props.housingLevy; }
  public get paye(): number { return this._props.paye; }
  public get totalDeductions(): number { return this._props.totalDeductions; }
  public get grossSalary(): number { return this._props.grossSalary; }
  public get netSalary(): number { return this._props.netSalary; }
  public get status(): 'DRAFT' | 'APPROVED' | 'PARTIALLY_PAID' | 'PAID' | 'REVERSED' { return this._props.status; }
  public get amountPaid(): number { return this._props.amountPaid ?? 0; }
  public get balance(): number { return this._props.balance ?? Math.max(0, this.netSalary - this.amountPaid); }
  public get paymentMethod(): 'BANK_TRANSFER' | 'MPESA' | 'CHEQUE' | 'CASH' | undefined { return this._props.paymentMethod; }
  public get paymentReference(): string | undefined { return this._props.paymentReference; }
  public get fundingAccount(): string | undefined { return this._props.fundingAccount; }
  public get paidAt(): Date | undefined { return this._props.paidAt; }
  public get expenseId(): string | undefined { return this._props.expenseId; }
  public get voucherNumber(): string | undefined { return this._props.voucherNumber; }
  public get approvedByUserId(): string | undefined { return this._props.approvedByUserId; }
  public get approvedAt(): Date | undefined { return this._props.approvedAt; }
  public get paidByUserId(): string | undefined { return this._props.paidByUserId; }
  public get reversedByUserId(): string | undefined { return this._props.reversedByUserId; }
  public get reversedAt(): Date | undefined { return this._props.reversedAt; }
  public get reversalReason(): string | undefined { return this._props.reversalReason; }
  public get acknowledgedAt(): Date | undefined { return this._props.acknowledgedAt; }
  public get acknowledgedByUserId(): string | undefined { return this._props.acknowledgedByUserId; }
  public get acknowledgementStatement(): string | undefined { return this._props.acknowledgementStatement; }
  public get acknowledgementMethod(): string | undefined { return this._props.acknowledgementMethod; }
  public get acknowledgementSignature(): string | undefined { return this._props.acknowledgementSignature; }
  public get acknowledgementIp(): string | undefined { return this._props.acknowledgementIp; }
  public get disputedAt(): Date | undefined { return this._props.disputedAt; }
  public get disputeReason(): string | undefined { return this._props.disputeReason; }
  public get disputedByUserId(): string | undefined { return this._props.disputedByUserId; }
  public get acknowledgementStatus(): 'UNACKNOWLEDGED' | 'AWAITING_ACKNOWLEDGEMENT' | 'ACKNOWLEDGED' | 'UNDER_REVIEW' {
    // Old reversed records may still contain a historical signature; it is not a receipt for current funds.
    if (!['PAID','PARTIALLY_PAID'].includes(this.status) || this.amountPaid <= 0) return 'UNACKNOWLEDGED';
    if (this._props.acknowledgementStatus) {
      if ((this._props.acknowledgementStatus as string) === 'DISPUTED') return 'UNDER_REVIEW';
      return this._props.acknowledgementStatus as any;
    }
    if (this._props.disputedAt) return 'UNDER_REVIEW';
    if (this._props.acknowledgedAt) return 'ACKNOWLEDGED';
    if (this._props.status === 'PAID' || this._props.status === 'PARTIALLY_PAID') return 'AWAITING_ACKNOWLEDGEMENT';
    return 'UNACKNOWLEDGED';
  }

  public acknowledgeSalary(
    userId: string,
    statement: string,
    method: 'PORTAL_AUTH' | 'DIGITAL_SIGNATURE' | 'SMS_OTP' = 'PORTAL_AUTH',
    signature?: string,
    ipAddress?: string
  ): void {
    if (this._props.status !== 'PAID' && this._props.status !== 'PARTIALLY_PAID') {
      throw new Error('Cannot acknowledge an unpaid or draft salary record. Only paid records may be acknowledged.');
    }
    if (this.acknowledgementStatus === 'ACKNOWLEDGED') {
      throw new Error(`This salary payment record for ${this.month} has already been acknowledged.`);
    }

    this._props.acknowledgedAt = new Date();
    this._props.acknowledgedByUserId = userId;
    this._props.acknowledgementStatement = statement;
    this._props.acknowledgementMethod = method;
    this._props.acknowledgementSignature = signature;
    this._props.acknowledgementIp = ipAddress;
    this._props.acknowledgementStatus = 'ACKNOWLEDGED';
    this.touch();
  }

  public disputeSalary(userId: string, reason: string): void {
    if (this._props.status !== 'PAID' && this._props.status !== 'PARTIALLY_PAID') {
      throw new Error('Cannot dispute an unpaid or draft salary record. Only paid records may be disputed.');
    }
    if (this.acknowledgementStatus === 'ACKNOWLEDGED') {
      throw new Error(`This salary payment record for ${this.month} has already been acknowledged as received.`);
    }

    this._props.disputedAt = new Date();
    this._props.disputedByUserId = userId;
    this._props.disputeReason = reason;
    this._props.acknowledgementStatus = 'UNDER_REVIEW';
    this.touch();
  }

  public resolveSalaryDispute(): void {
    if (this.acknowledgementStatus !== 'UNDER_REVIEW') throw new Error('Only a disputed salary payment can be reviewed.');
    // Keep the original dispute as evidence; the employee must still confirm receipt.
    this._props.acknowledgementStatus = 'AWAITING_ACKNOWLEDGEMENT';
    this.touch();
  }

  public approve(approvedByUserId?: string): void {
    this._props.status = 'APPROVED';
    if (approvedByUserId) {
      this._props.approvedByUserId = approvedByUserId;
    }
    this._props.approvedAt = new Date();
    this.touch();
  }

  private resetSalaryReceipt(): void {
    this._props.acknowledgedAt = undefined;
    this._props.acknowledgedByUserId = undefined;
    this._props.acknowledgementStatement = undefined;
    this._props.acknowledgementMethod = undefined;
    this._props.acknowledgementSignature = undefined;
    this._props.acknowledgementIp = undefined;
    this._props.disputedAt = undefined;
    this._props.disputeReason = undefined;
    this._props.disputedByUserId = undefined;
    this._props.acknowledgementStatus = this.amountPaid > 0 ? 'AWAITING_ACKNOWLEDGEMENT' : 'UNACKNOWLEDGED';
  }

  public recordPayment(
    amount: number,
    method: 'BANK_TRANSFER' | 'MPESA' | 'CHEQUE' | 'CASH',
    reference: string,
    expenseId?: string,
    voucherNumber?: string,
    paidByUserId?: string,
    fundingAccount?: string,
    paymentDate?: string
  ): void {
    const cleanAmount = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
      throw new Error('Salary payment amount must be greater than zero.');
    }
    const currentPaid = this._props.amountPaid || 0;
    const newPaid = Math.round((currentPaid + cleanAmount) * 100) / 100;
    const newBalance = Math.max(0, Math.round((this.netSalary - newPaid) * 100) / 100);

    this._props.amountPaid = newPaid;
    this._props.balance = newBalance;
    this._props.paymentMethod = method;
    this._props.paymentReference = reference;
    if (expenseId) this._props.expenseId = expenseId;
    if (voucherNumber) this._props.voucherNumber = voucherNumber;
    if (paidByUserId) this._props.paidByUserId = paidByUserId;
    this._props.fundingAccount = fundingAccount || (method === 'MPESA' ? 'MPESA' : method === 'CASH' ? 'CASH' : 'BANK');
    this._props.paidAt = paymentDate ? new Date(paymentDate) : new Date();

    if (newBalance <= 0.001) {
      this._props.status = 'PAID';
      this._props.balance = 0;
    } else {
      this._props.status = 'PARTIALLY_PAID';
    }
    // A receipt for an earlier instalment cannot confirm a later disbursement.
    this.resetSalaryReceipt();
    this.touch();
  }

  public markAsPaid(method: 'BANK_TRANSFER' | 'MPESA' | 'CHEQUE' | 'CASH', ref?: string): void {
    const remaining = this.balance > 0 ? this.balance : this.netSalary;
    this.recordPayment(remaining, method, ref || `TX-SAL-${Date.now()}`);
  }

  public reversePayment(reversalReason: string, reversedByUserId?: string): void {
    this._props.amountPaid = 0;
    this._props.balance = this.netSalary;
    this._props.status = 'APPROVED';
    this._props.reversedByUserId = reversedByUserId;
    this._props.reversedAt = new Date();
    this._props.reversalReason = reversalReason;
    this.resetSalaryReceipt();
    this._props.paidAt = undefined;
    this._props.paymentReference = undefined;
    this.touch();
  }

  public toJSON() {
    return {
      id: this.id,
      ...this._props,
      amountPaid: this.amountPaid,
      acknowledgementStatus: this.acknowledgementStatus,
      balance: this.balance,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

export interface StaffLeaveProps {
  schoolId: string;
  teacherId: string;
  teacherName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
  approvedBy?: string;
  approvalRemarks?: string;
  substituteTeacherId?: string;
  substituteTeacherName?: string;
  applicantUserId?:string;
  handoverNotes?:string;
  countWeekends?:boolean;
  isPaid?:boolean;
  reviewedByUserId?:string;
  decidedAt?:string;
  withdrawnAt?:string;
}

export class StaffLeave extends Entity<StaffLeaveProps> {
  public static create(props: StaffLeaveProps, id: string, createdAt?: Date, updatedAt?: Date): StaffLeave {
    return new StaffLeave(props, id, createdAt, updatedAt);
  }

  public get schoolId(): string { return this._props.schoolId; }
  public get teacherId(): string { return this._props.teacherId; }
  public get status(): StaffLeaveProps['status'] { return this._props.status; }

  public withdraw():void {this._props.status='WITHDRAWN';this._props.withdrawnAt=new Date().toISOString();this.touch();}
  public recordDecision(userId?:string):void {this._props.reviewedByUserId=userId;this._props.decidedAt=new Date().toISOString();}
  public approve(approverName: string, remarks?: string): void {
    this._props.status = 'APPROVED';
    this._props.approvedBy = approverName;
    this._props.approvalRemarks = remarks;
    this.touch();
  }

  public reject(rejectorName: string, remarks: string): void {
    this._props.status = 'REJECTED';
    this._props.approvedBy = rejectorName;
    this._props.approvalRemarks = remarks;
    this.touch();
  }

  public toJSON() {
    return {
      id: this.id,
      ...this._props,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}
