import {
  ITransportFeeRepository,
  TransportEnrollmentFilterCriteria,
  TransportExpenseFilterCriteria,
  TransportExpenseSummary
} from '../../core/ports/repositories/ITransportFeeRepository';
import { IStudentRepository } from '../../core/ports/repositories/IStudentRepository';
import { IUserRepository } from '../../core/ports/repositories/IUserRepository';
import { IGuardianRepository } from '../../core/ports/repositories/ITeacherRepository';
import {
  TransportEnrollment,
  TransportPayment,
  TransportEnrollmentStatus,
  TransportPaymentStatus
} from '../../core/domain/finance/TransportEnrollment';
import {
  TransportExpense,
  TransportExpenseCategory
} from '../../core/domain/finance/TransportExpense';
import { UserRole } from '../../core/domain/user/User';
import { Guardian, GuardianRelationship } from '../../core/domain/user/Guardian';
import { PaymentMethod } from '../../core/domain/finance/Fee';
import { IdGenerator, NotFoundError, ForbiddenError, ValidationError, ConflictError } from '../../core/domain/shared/Errors';
import { GuardianIdentityResolver } from '../shared/GuardianIdentityResolver';
import { createHash } from 'crypto';
import { calculateTransportCharge, TransportDirection } from '../../core/domain/finance/SystemEnhancementFinancialRules';

export interface UserContext {
  userId: string;
  role: UserRole;
  schoolId?: string;
}

export interface EnrollStudentDTO {
  schoolId?: string;
  studentId: string;
  academicYearId?: string;
  termId?: string;
  planName?: string;
  paymentFrequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY';
  dailyRate?: number;
  amount: number;
  fullAmount?: number;
  transportDirection?: TransportDirection;
  pickupPoint?: string;
  notes?: string;
}

export interface BulkEnrollStudentsDTO {
  schoolId?: string;
  studentIds: string[];
  academicYearId?: string;
  termId?: string;
  planName?: string;
  paymentFrequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY';
  dailyRate?: number;
  amount: number;
  fullAmount?: number;
  transportDirection?: TransportDirection;
  pickupPoint?: string;
  notes?: string;
}

export interface UpdateTransportEnrollmentDTO {
  planName?: string;
  paymentFrequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY';
  dailyRate?: number;
  amount?: number;
  fullAmount?: number;
  transportDirection?: TransportDirection;
  pickupPoint?: string;
  status?: TransportEnrollmentStatus;
  notes?: string;
}

export interface RecordTransportPaymentDTO {
  amount: number;
  paymentMethod: PaymentMethod | string;
  transactionReference: string;
  paymentDate?: string;
  idempotencyKey?: string;
  notes?: string;
}

export interface RecordDailyTransportPaymentDTO {
  studentId: string;
  amount: number;
  paymentMethod?: PaymentMethod | string;
  paymentDate?: string;
  transactionReference?: string;
  idempotencyKey?: string;
  notes?: string;
}

export interface RecordMonthlyTransportPaymentDTO {
  studentId: string;
  amount: number;
  paymentMonth?: string;
  paymentMethod?: PaymentMethod | string;
  paymentDate?: string;
  transactionReference?: string;
  idempotencyKey?: string;
  notes?: string;
}

export interface ReverseTransportPaymentDTO {
  reason: string;
}

export interface TransportListFilters {
  schoolId?: string;
  academicYearId?: string;
  termId?: string;
  gradeLevel?: string;
  status?: string;
  paymentStatus?: string;
  search?: string;
}

export interface RecordTransportExpenseDTO {
  schoolId?: string;
  title: string;
  category: TransportExpenseCategory;
  amount: number;
  expenseDate?: string; // YYYY-MM-DD
  paymentMethod?: PaymentMethod | string;
  paymentReference?: string;
  vendorPayee: string;
  receiptVoucherNumber?: string;
  termId?: string;
  academicYearId?: string;
  notes?: string;
  receiptUrl?: string;
}

export interface UpdateTransportExpenseDTO {
  title?: string;
  category?: TransportExpenseCategory;
  amount?: number;
  expenseDate?: string;
  paymentMethod?: PaymentMethod | string;
  paymentReference?: string;
  vendorPayee?: string;
  receiptVoucherNumber?: string;
  termId?: string;
  academicYearId?: string;
  notes?: string;
  receiptUrl?: string;
}

export interface TransportExpenseFilters {
  schoolId?: string;
  termId?: string;
  academicYearId?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export class TransportFeeUseCases {
  constructor(
    private readonly transportFeeRepository: ITransportFeeRepository,
    private readonly studentRepository: IStudentRepository,
    private readonly userRepository: IUserRepository,
    private readonly guardianRepository: IGuardianRepository
  ) {}

  /**
   * Helper to verify if the requesting user is an Administrator or Head Teacher.
   * Requirement: Only Admins and the Head Teacher can create and manage the transport list.
   */
  public assertCanManageTransport(requestingUser?: UserContext): void {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required to manage transport fee records.');
    }

    const allowedRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.BURSAR
    ];

    if (!allowedRoles.includes(requestingUser.role)) {
      throw new ForbiddenError('Access Denied: Only School Administrators and Bursars can create or manage the transport fee list.');
    }
  }

  /**
   * Helper to retrieve student IDs linked to a parent / guardian user account.
   */
  public async getLinkedStudentIdsForParent(userId: string): Promise<string[]> {
    if (!this.guardianRepository || !this.studentRepository) return [];
    const res = await GuardianIdentityResolver.resolveLinkedStudentIdsForUser({
      permission: 'finance',
      userId,
      guardianRepository: this.guardianRepository,
      studentRepository: this.studentRepository,
      userRepository: this.userRepository
    });
    return res.studentIds;
  }

  /**
   * 1. Enroll a single student into the transport fee program.
   * Only administrators and bursars.
   */
  public async enrollStudent(dto: EnrollStudentDTO, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);

    if (!dto.studentId) {
      throw new ValidationError('Student ID is required for transport enrollment.');
    }
    if (dto.amount === undefined || dto.amount < 0) {
      throw new ValidationError('A valid non-negative transport fee amount is required.');
    }

    const student = await this.studentRepository.findById(dto.studentId);
    if (!student || (requestingUser?.schoolId && student.schoolId !== requestingUser.schoolId)) {
      throw new NotFoundError('Student', dto.studentId);
    }

    const schoolId = dto.schoolId || student.schoolId || requestingUser?.schoolId || 'school-001';

    // Check if student already enrolled for this term
    const existing = await this.transportFeeRepository.findByStudentAndTerm(
      dto.studentId,
      dto.termId,
      dto.academicYearId
    );

    if (existing && existing.status === TransportEnrollmentStatus.ACTIVE) {
      throw new ConflictError(
        `Learner ${student.firstName} ${student.lastName} is already actively enrolled on the transport program for this term.`
      );
    }

    const enrollmentId = IdGenerator.generate();
    const enrollment = TransportEnrollment.create(
      {
        schoolId,
        studentId: student.id,
        academicYearId: dto.academicYearId,
        termId: dto.termId,
        planName: dto.planName?.trim() || 'Standard Transport',
        paymentFrequency: dto.paymentFrequency || 'TERMLY',
        dailyRate: Number(dto.dailyRate || 0),
        amount: calculateTransportCharge(Number(dto.fullAmount ?? dto.amount), dto.transportDirection || 'TWO_WAY'),
        fullAmount: Number(dto.fullAmount ?? dto.amount),
        transportDirection: dto.transportDirection || 'TWO_WAY',
        pickupPoint: dto.pickupPoint?.trim(),
        status: TransportEnrollmentStatus.ACTIVE,
        notes: dto.notes?.trim(),
        enrolledByUserId: requestingUser?.userId,
        enrolledAt: new Date()
      },
      enrollmentId
    );

    await this.transportFeeRepository.save(enrollment);

    return {
      message: `Learner ${student.firstName} ${student.lastName} enrolled in transport program successfully.`,
      enrollment: enrollment.toJSON(),
      student: {
        id: student.id,
        name: `${student.firstName} ${student.lastName}`,
        admissionNumber: student.admissionNumber,
        gradeLevel: student.gradeLevel
      }
    };
  }

  /**
   * 2. Bulk enroll multiple students into the transport list.
   * Only administrators and bursars.
   */
  public async enrollStudentsBulk(dto: BulkEnrollStudentsDTO, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);

    if (!dto.studentIds || !Array.isArray(dto.studentIds) || dto.studentIds.length === 0) {
      throw new ValidationError('At least one student ID must be provided for bulk transport enrollment.');
    }

    const fullAmount = Number(dto.fullAmount ?? dto.amount) || 0;
    const direction = dto.transportDirection || 'TWO_WAY';
    const amount = calculateTransportCharge(fullAmount, direction);
    const enrolledResults: any[] = [];
    const skippedAlreadyEnrolled: string[] = [];

    for (const studentId of dto.studentIds) {
      const student = await this.studentRepository.findById(studentId);
      if (!student) continue;

      const existing = await this.transportFeeRepository.findByStudentAndTerm(
        studentId,
        dto.termId,
        dto.academicYearId
      );

      if (existing && existing.status === TransportEnrollmentStatus.ACTIVE) {
        skippedAlreadyEnrolled.push(`${student.firstName} ${student.lastName}`);
        continue;
      }

      const schoolId = dto.schoolId || student.schoolId || requestingUser?.schoolId || 'school-001';
      const enrollment = TransportEnrollment.create(
        {
          schoolId,
          studentId: student.id,
          academicYearId: dto.academicYearId,
          termId: dto.termId,
          planName: dto.planName?.trim() || 'Standard Transport',
          paymentFrequency: dto.paymentFrequency || 'TERMLY',
          dailyRate: Number(dto.dailyRate || 0),
          amount,
          fullAmount,
          transportDirection: direction,
          pickupPoint: dto.pickupPoint?.trim(),
          status: TransportEnrollmentStatus.ACTIVE,
          notes: dto.notes?.trim(),
          enrolledByUserId: requestingUser?.userId,
          enrolledAt: new Date()
        },
        IdGenerator.generate()
      );

      await this.transportFeeRepository.save(enrollment);
      enrolledResults.push({
        enrollmentId: enrollment.id,
        studentId: student.id,
        studentName: `${student.firstName} ${student.lastName}`,
        admissionNumber: student.admissionNumber
      });
    }

    return {
      message: `Enrolled ${enrolledResults.length} learner(s) onto the transport program.`,
      enrolledCount: enrolledResults.length,
      skippedCount: skippedAlreadyEnrolled.length,
      enrolled: enrolledResults,
      skipped: skippedAlreadyEnrolled
    };
  }

  /**
   * 3. Update an existing transport enrollment.
   * Only administrators and bursars.
   */
  public async updateEnrollment(
    id: string,
    dto: UpdateTransportEnrollmentDTO,
    requestingUser?: UserContext
  ) {
    this.assertCanManageTransport(requestingUser);

    const enrollment = await this.transportFeeRepository.findById(id);
    if (!enrollment || (requestingUser?.schoolId && enrollment.schoolId !== requestingUser.schoolId)) {
      throw new NotFoundError('TransportEnrollment', id);
    }

    enrollment.updateDetails({
      planName: dto.planName,
      paymentFrequency: dto.paymentFrequency,
      dailyRate: dto.dailyRate !== undefined ? Number(dto.dailyRate) : undefined,
      amount: dto.fullAmount !== undefined ? calculateTransportCharge(Number(dto.fullAmount), dto.transportDirection || enrollment.transportDirection) : dto.amount !== undefined ? Number(dto.amount) : undefined,
      fullAmount: dto.fullAmount !== undefined ? Number(dto.fullAmount) : undefined,
      transportDirection: dto.transportDirection,
      pickupPoint: dto.pickupPoint,
      status: dto.status,
      notes: dto.notes
    });

    await this.transportFeeRepository.update(enrollment);

    return {
      message: 'Transport enrollment updated successfully.',
      enrollment: enrollment.toJSON()
    };
  }

  /**
   * 4. Remove a student from the transport list (unenroll).
   * Only administrators and bursars.
   */
  public async deleteEnrollment(id: string, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);

    const enrollment = await this.transportFeeRepository.findById(id);
    if (!enrollment || (requestingUser?.schoolId && enrollment.schoolId !== requestingUser.schoolId)) {
      throw new NotFoundError('TransportEnrollment', id);
    }

    enrollment.updateDetails({ status: TransportEnrollmentStatus.CANCELLED });
    await this.transportFeeRepository.update(enrollment);

    return {
      message: 'Learner removed from transport program roster successfully.'
    };
  }

  /**
   * 5. Record a payment towards the transport fee.
   * Admins and Head Teacher (and Finance Bursar/Accountant if present).
   */
  public async recordPayment(
    enrollmentId: string,
    dto: RecordTransportPaymentDTO,
    requestingUser?: UserContext
  ) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required to record payments.');
    }

    const allowedRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.BURSAR
    ];

    if (!allowedRoles.includes(requestingUser.role)) {
      throw new ForbiddenError('Access Denied: Only Administrators and Finance Officers can record transport payments.');
    }

    const enrollment = await this.transportFeeRepository.findById(enrollmentId);
    if (!enrollment || (requestingUser?.schoolId && enrollment.schoolId !== requestingUser.schoolId)) {
      throw new NotFoundError('TransportEnrollment', enrollmentId);
    }

    if (enrollment.status !== TransportEnrollmentStatus.ACTIVE) {
      throw new ValidationError(
        `Cannot record payment: Transport enrollment status is ${enrollment.status}. Only active enrollments accept payments.`
      );
    }

    if (!dto.amount || dto.amount <= 0) {
      throw new ValidationError('A valid payment amount greater than zero is required.');
    }

    const paymentDate = dto.paymentDate || new Date().toISOString().split('T')[0];
    const schoolId = enrollment.schoolId;

    // Idempotency & duplicate check
    const idempotencyKey = dto.idempotencyKey ||
      createHash('sha256')
        .update(`${enrollment.studentId}-${paymentDate}-${Number(dto.amount).toFixed(2)}-${dto.paymentMethod}-${(dto.transactionReference || '').trim()}`)
        .digest('hex');

    const existingByIdempotency = await this.transportFeeRepository.findByIdempotencyKey(idempotencyKey);
    if (existingByIdempotency) {
      if (existingByIdempotency.schoolId !== schoolId || existingByIdempotency.transportEnrollmentId !== enrollment.id) {
        throw new ConflictError('This payment request has already been used for another transport enrollment.');
      }
      if (dto.idempotencyKey) {
        if (Number(existingByIdempotency.amount) !== Number(dto.amount) || existingByIdempotency.paymentMethod !== dto.paymentMethod || existingByIdempotency.paymentDate !== paymentDate) {
          throw new ConflictError('This payment request has already been saved with different details. Start a new payment entry.');
        }
        return {
          message: `Payment already processed with receipt ${existingByIdempotency.receiptNumber}.`,
          receiptNumber: existingByIdempotency.receiptNumber,
          payment: existingByIdempotency,
          enrollment: enrollment.toJSON(),
          isDuplicateReplay: true
        };
      }
      throw new ConflictError(
        `Duplicate payment rejected: A transport payment of KES ${Number(dto.amount).toLocaleString()} for this learner on ${paymentDate} has already been recorded.`
      );
    }

    if (dto.transactionReference && dto.transactionReference.trim() !== '') {
      const existingByRef = await this.transportFeeRepository.findByTransactionReference(schoolId, dto.transactionReference);
      if (existingByRef) {
        throw new ConflictError(
          `A transport payment with transaction reference '${dto.transactionReference}' has already been recorded.`
        );
      }
    }

    const receiptNumber = `TRNS-REC-${Date.now().toString().slice(-6)}`;
    const payment: TransportPayment = {
      id: IdGenerator.generate(),
      transportEnrollmentId: enrollment.id,
      studentId: enrollment.studentId,
      schoolId: enrollment.schoolId,
      amount: Number(dto.amount),
      receiptNumber,
      paymentMethod: dto.paymentMethod || PaymentMethod.CASH,
      transactionReference: dto.transactionReference || `TXN-${Date.now().toString().slice(-8)}`,
      paymentDate,
      recordedByUserId: requestingUser.userId,
      notes: dto.notes,
      idempotencyKey,
      isReversed: false,
      createdAt: new Date()
    };

    enrollment.recordPayment(payment);
    const savedPayment = await this.transportFeeRepository.savePayment(payment);
    await this.transportFeeRepository.update(enrollment);

    return {
      message: `Payment of KES ${payment.amount.toLocaleString()} recorded successfully for transport fee.`,
      receiptNumber: payment.receiptNumber,
      payment: savedPayment,
      enrollment: enrollment.toJSON()
    };
  }

  /**
   * 5b. Record a daily transport payment against an individual learner.
   * Supports automatic enrollment creation if not previously registered.
   * Enforces database-backed idempotency & duplicate protection.
   */
  public async recordDailyPayment(
    dto: RecordDailyTransportPaymentDTO,
    requestingUser?: UserContext
  ) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required to record transport payments.');
    }

    const allowedRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.BURSAR
    ];

    if (!allowedRoles.includes(requestingUser.role)) {
      throw new ForbiddenError('Access Denied: Only Administrators and Finance Officers can record transport payments.');
    }

    if (!dto.studentId) {
      throw new ValidationError('Student ID is required.');
    }

    const student = await this.studentRepository.findById(dto.studentId);
    if (!student || (requestingUser?.schoolId && student.schoolId !== requestingUser.schoolId)) {
      throw new NotFoundError('Student', dto.studentId);
    }

    if (!dto.amount || Number(dto.amount) <= 0) {
      throw new ValidationError('A valid payment amount greater than zero is required.');
    }

    const paymentDate = dto.paymentDate || new Date().toISOString().split('T')[0];
    const schoolId = student.schoolId || requestingUser.schoolId || 'school-001';

    // 1. Database-backed Idempotency Check
    const idempotencyKey = dto.idempotencyKey ||
      createHash('sha256')
        .update(`${dto.studentId}-${paymentDate}-${Number(dto.amount).toFixed(2)}-${dto.paymentMethod}-${(dto.transactionReference || '').trim()}`)
        .digest('hex');

    const existingByIdempotency = await this.transportFeeRepository.findByIdempotencyKey(idempotencyKey);
    if (existingByIdempotency) {
      if (dto.idempotencyKey) {
        const enr = await this.transportFeeRepository.findById(existingByIdempotency.transportEnrollmentId);
        return {
          message: `Payment already processed idempotently with receipt ${existingByIdempotency.receiptNumber}.`,
          receiptNumber: existingByIdempotency.receiptNumber,
          payment: existingByIdempotency,
          enrollment: enr ? enr.toJSON() : null,
          isDuplicateReplay: true
        };
      }
      throw new ConflictError(
        `Duplicate payment rejected: A payment of KES ${Number(dto.amount).toLocaleString()} for ${student.fullName} on ${paymentDate} has already been recorded.`
      );
    }

    // 2. Database-backed Transaction Reference Check
    if (dto.transactionReference && dto.transactionReference.trim() !== '') {
      const existingByRef = await this.transportFeeRepository.findByTransactionReference(schoolId, dto.transactionReference);
      if (existingByRef) {
        throw new ConflictError(
          `A transport payment with transaction reference '${dto.transactionReference}' already exists and has already been recorded.`
        );
      }
    }

    // 3. Resolve Transport Enrollment - MUST be already enrolled
    let enrollment = await this.transportFeeRepository.findByStudentAndTerm(dto.studentId, student.academicYearId);
    if (!enrollment || (requestingUser?.schoolId && enrollment.schoolId !== requestingUser.schoolId)) {
      const activeEnrollments = await this.transportFeeRepository.findEnrollments({ studentId: dto.studentId, status: 'ACTIVE' });
      if (activeEnrollments.length > 0) {
        enrollment = activeEnrollments[0];
      }
    }

    if (!enrollment || (requestingUser?.schoolId && enrollment.schoolId !== requestingUser.schoolId)) {
      throw new ValidationError(
        `Learner ${student.fullName} is not enrolled in the Transport Program. Daily contributions can only be recorded for enrolled learners.`
      );
    }

    if (enrollment.status !== TransportEnrollmentStatus.ACTIVE) {
      throw new ValidationError(
        `Learner ${student.fullName}'s transport enrollment is ${enrollment.status}. Daily contributions cannot be recorded for inactive or withdrawn enrollments.`
      );
    }

    // Validate payment frequency compatibility
    if (enrollment.paymentFrequency && enrollment.paymentFrequency !== 'DAILY') {
      throw new ValidationError(
        `Learner ${student.fullName} is enrolled under a ${enrollment.paymentFrequency} transport plan. Daily contributions are restricted to learners enrolled with DAILY payment frequency.`
      );
    }

    if (enrollment.amount < enrollment.amountPaid + Number(dto.amount)) {
      enrollment.updateDetails({
        amount: enrollment.amountPaid + Number(dto.amount)
      });
    }

    const receiptNumber = `TRNS-REC-${Date.now().toString().slice(-6)}`;
    const payment: TransportPayment = {
      id: IdGenerator.generate(),
      transportEnrollmentId: enrollment.id,
      studentId: student.id,
      schoolId,
      amount: Number(dto.amount),
      receiptNumber,
      paymentMethod: dto.paymentMethod || PaymentMethod.CASH,
      transactionReference: dto.transactionReference || `TXN-${Date.now().toString().slice(-8)}`,
      paymentDate,
      recordedByUserId: requestingUser.userId,
      notes: dto.notes,
      idempotencyKey,
      isReversed: false,
      createdAt: new Date()
    };

    enrollment.recordPayment(payment);
    const savedPayment = await this.transportFeeRepository.savePayment(payment);
    await this.transportFeeRepository.update(enrollment);

    return {
      message: `Daily transport payment of KES ${payment.amount.toLocaleString()} recorded successfully for ${student.fullName}.`,
      receiptNumber: payment.receiptNumber,
      payment: savedPayment,
      enrollment: enrollment.toJSON()
    };
  }

  /**
   * 5d. Record a monthly transport payment against an individual learner.
   * Restricts to actively enrolled learners with MONTHLY or TERMLY frequency.
   * Enforces database-backed idempotency & duplicate protection.
   */
  public async recordMonthlyPayment(
    dto: RecordMonthlyTransportPaymentDTO,
    requestingUser?: UserContext
  ) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required to record transport payments.');
    }

    const allowedRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.BURSAR
    ];

    if (!allowedRoles.includes(requestingUser.role)) {
      throw new ForbiddenError('Access Denied: Only Administrators and Finance Officers can record transport payments.');
    }

    if (!dto.studentId) {
      throw new ValidationError('Student ID is required.');
    }

    const student = await this.studentRepository.findById(dto.studentId);
    if (!student || (requestingUser?.schoolId && student.schoolId !== requestingUser.schoolId)) {
      throw new NotFoundError('Student', dto.studentId);
    }

    if (!dto.amount || Number(dto.amount) <= 0) {
      throw new ValidationError('A valid payment amount greater than zero is required.');
    }

    const paymentDate = dto.paymentDate || new Date().toISOString().split('T')[0];
    const schoolId = student.schoolId || requestingUser.schoolId || 'school-001';

    // 1. Database-backed Idempotency Check
    const idempotencyKey = dto.idempotencyKey ||
      createHash('sha256')
        .update(`monthly-${dto.studentId}-${paymentDate}-${Number(dto.amount).toFixed(2)}-${dto.paymentMethod}-${(dto.transactionReference || '').trim()}`)
        .digest('hex');

    const existingByIdempotency = await this.transportFeeRepository.findByIdempotencyKey(idempotencyKey);
    if (existingByIdempotency) {
      if (dto.idempotencyKey) {
        const enr = await this.transportFeeRepository.findById(existingByIdempotency.transportEnrollmentId);
        return {
          message: `Payment already processed idempotently with receipt ${existingByIdempotency.receiptNumber}.`,
          receiptNumber: existingByIdempotency.receiptNumber,
          payment: existingByIdempotency,
          enrollment: enr ? enr.toJSON() : null,
          isDuplicateReplay: true
        };
      }
      throw new ConflictError(
        `Duplicate payment rejected: A monthly payment of KES ${Number(dto.amount).toLocaleString()} for ${student.fullName} on ${paymentDate} has already been recorded.`
      );
    }

    // 2. Database-backed Transaction Reference Check
    if (dto.transactionReference && dto.transactionReference.trim() !== '') {
      const existingByRef = await this.transportFeeRepository.findByTransactionReference(schoolId, dto.transactionReference);
      if (existingByRef) {
        throw new ConflictError(
          `A transport payment with transaction reference '${dto.transactionReference}' already exists and has already been recorded.`
        );
      }
    }

    // 3. Resolve Transport Enrollment - MUST be already enrolled
    let enrollment = await this.transportFeeRepository.findByStudentAndTerm(dto.studentId, student.academicYearId);
    if (!enrollment || (requestingUser?.schoolId && enrollment.schoolId !== requestingUser.schoolId)) {
      const activeEnrollments = await this.transportFeeRepository.findEnrollments({ studentId: dto.studentId, status: 'ACTIVE' });
      if (activeEnrollments.length > 0) {
        enrollment = activeEnrollments[0];
      }
    }

    if (!enrollment || (requestingUser?.schoolId && enrollment.schoolId !== requestingUser.schoolId)) {
      throw new ValidationError(
        `Learner ${student.fullName} is not enrolled in the Transport Program. Monthly contributions can only be recorded for enrolled learners.`
      );
    }

    if (enrollment.status !== TransportEnrollmentStatus.ACTIVE) {
      throw new ValidationError(
        `Learner ${student.fullName}'s transport enrollment is ${enrollment.status}. Monthly contributions cannot be recorded for inactive or withdrawn enrollments.`
      );
    }

    // 4. Validate payment frequency compatibility
    if (enrollment.paymentFrequency === 'DAILY') {
      throw new ValidationError(
        `Learner ${student.fullName} is enrolled under a DAILY transport plan. Please use the Daily Collection workflow instead of monthly contribution.`
      );
    }

    const receiptNumber = `TRNS-REC-${Date.now().toString().slice(-6)}`;
    const payment: TransportPayment = {
      id: IdGenerator.generate(),
      transportEnrollmentId: enrollment.id,
      studentId: student.id,
      schoolId,
      amount: Number(dto.amount),
      receiptNumber,
      paymentMethod: dto.paymentMethod || PaymentMethod.CASH,
      transactionReference: dto.transactionReference || `TXN-${Date.now().toString().slice(-8)}`,
      paymentDate,
      recordedByUserId: requestingUser.userId,
      notes: dto.notes ? `${dto.paymentMonth ? `[Month: ${dto.paymentMonth}] ` : ''}${dto.notes}` : (dto.paymentMonth ? `Monthly contribution for ${dto.paymentMonth}` : undefined),
      idempotencyKey,
      createdAt: new Date(),
      isReversed: false
    };

    enrollment.recordPayment(payment);
    const savedPayment = await this.transportFeeRepository.savePayment(payment);
    await this.transportFeeRepository.update(enrollment);

    return {
      message: `Monthly transport payment of KES ${payment.amount.toLocaleString()} recorded successfully for ${student.fullName}.`,
      receiptNumber: payment.receiptNumber,
      payment: savedPayment,
      enrollment: enrollment.toJSON()
    };
  }

  /**
   * 5c. Reverse a transport payment.
   * Only Admins, Head Teacher, and Bursar.
   * Subtracts amount from enrollment, restores balance, updates paymentStatus, preserves audit trail.
   */
  public async reversePayment(
    paymentId: string,
    reason: string,
    requestingUser?: UserContext
  ) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required to reverse transport payments.');
    }

    const allowedRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.BURSAR
    ];

    if (!allowedRoles.includes(requestingUser.role)) {
      throw new ForbiddenError('Access Denied: Only Administrators and Finance Officers can reverse transport payments.');
    }

    if (!reason || reason.trim() === '') {
      throw new ValidationError('A reversal reason is required.');
    }

    const payment = await this.transportFeeRepository.findPaymentById(paymentId);
    if (!payment) {
      throw new NotFoundError('TransportPayment', paymentId);
    }

    if (payment.isReversed) {
      throw new ValidationError('This transport payment has already been reversed.');
    }

    const enrollment = await this.transportFeeRepository.findById(payment.transportEnrollmentId);
    if (!enrollment || (requestingUser?.schoolId && enrollment.schoolId !== requestingUser.schoolId)) {
      throw new NotFoundError('TransportEnrollment', payment.transportEnrollmentId);
    }

    enrollment.reversePayment(paymentId, requestingUser.userId, reason);
    payment.isReversed = true;
    payment.reversedAt = new Date();
    payment.reversedByUserId = requestingUser.userId;
    payment.reversalReason = reason;

    await this.transportFeeRepository.updatePayment(payment);
    await this.transportFeeRepository.update(enrollment);

    return {
      message: `Payment ${payment.receiptNumber} for KES ${payment.amount.toLocaleString()} was successfully reversed.`,
      receiptNumber: payment.receiptNumber,
      payment,
      enrollment: enrollment.toJSON()
    };
  }

  /**
   * 5d. Weekly Collection Report.
   * Computes actual collected amounts, paid vs unpaid learners, daily breakdowns, and method totals.
   */
  public async getWeeklyCollectionReport(
    params: { startDate: string; endDate: string; schoolId?: string },
    requestingUser?: UserContext
  ) {
    this.assertCanManageTransport(requestingUser);
    const { startDate, endDate } = params;

    const payments = await this.transportFeeRepository.findPayments(undefined, undefined, {
      startDate,
      endDate,
      includeReversed: false
    });

    const enrollments = await this.transportFeeRepository.findEnrollments({
      schoolId: params.schoolId,
      status: 'ACTIVE'
    });

    const totalWeeklyCollections = Math.round(payments.reduce((sum, p) => sum + Number(p.amount), 0) * 100) / 100;

    // Group by day
    const dailyBreakdown: Record<string, { date: string; dayName: string; totalAmount: number; transactionCount: number }> = {};
    const dStart = new Date(startDate);
    const dEnd = new Date(endDate);
    for (let d = new Date(dStart); d <= dEnd; d.setDate(d.getDate() + 1)) {
      const iso = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      dailyBreakdown[iso] = { date: iso, dayName, totalAmount: 0, transactionCount: 0 };
    }

    const methodBreakdown: Record<string, number> = {};
    const payingStudentIds = new Set<string>();

    const learnerPayments: any[] = [];
    for (const p of payments) {
      const pDate = p.paymentDate;
      if (dailyBreakdown[pDate]) {
        dailyBreakdown[pDate].totalAmount = Math.round((dailyBreakdown[pDate].totalAmount + Number(p.amount)) * 100) / 100;
        dailyBreakdown[pDate].transactionCount++;
      }
      const method = (p.paymentMethod || 'OTHER').toUpperCase();
      methodBreakdown[method] = Math.round(((methodBreakdown[method] || 0) + Number(p.amount)) * 100) / 100;
      payingStudentIds.add(p.studentId);

      const st = await this.studentRepository.findById(p.studentId);
      learnerPayments.push({
        id: p.id,
        receiptNumber: p.receiptNumber,
        studentId: p.studentId,
        studentName: st ? st.fullName : 'Unknown Learner',
        admissionNumber: st ? st.admissionNumber : '—',
        gradeLevel: st ? st.gradeLevel : '—',
        amount: p.amount,
        paymentDate: p.paymentDate,
        paymentMethod: p.paymentMethod,
        transactionReference: p.transactionReference,
        recordedByUserId: p.recordedByUserId
      });
    }

    const totalEnrolled = enrollments.length;
    const payingCount = payingStudentIds.size;
    const unpaidCount = Math.max(0, totalEnrolled - payingCount);
    const totalOutstanding = Math.round(enrollments.reduce((sum, e) => sum + Number(e.balance || 0), 0) * 100) / 100;

    return {
      startDate,
      endDate,
      totalEnrolled,
      payingCount,
      unpaidCount,
      totalWeeklyCollections,
      totalCollected: totalWeeklyCollections,
      totalOutstanding,
      dailyBreakdown: Object.values(dailyBreakdown),
      methodBreakdown,
      byPaymentMethod: methodBreakdown,
      learnerPayments
    };
  }

  /**
   * 5e. Monthly Collection Report.
   * Handles weeks crossing two months correctly without double counting transactions.
   */
  public async getMonthlyCollectionReport(
    params: { year: number; month: number; schoolId?: string },
    requestingUser?: UserContext
  ) {
    this.assertCanManageTransport(requestingUser);
    const { year, month } = params;
    const startStr = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endStr = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    const payments = await this.transportFeeRepository.findPayments(undefined, undefined, {
      startDate: startStr,
      endDate: endStr,
      includeReversed: false
    });

    const allMonthPayments = await this.transportFeeRepository.findPayments(undefined, undefined, {
      startDate: startStr,
      endDate: endStr,
      includeReversed: true
    });
    const reversedPayments = allMonthPayments.filter(p => p.isReversed);

    const enrollments = await this.transportFeeRepository.findEnrollments({
      schoolId: params.schoolId,
      status: 'ACTIVE'
    });

    const netCollections = Math.round(payments.reduce((sum, p) => sum + Number(p.amount), 0) * 100) / 100;
    const grossCollections = Math.round(allMonthPayments.reduce((sum, p) => sum + Number(p.amount), 0) * 100) / 100;
    const totalReversals = Math.round(reversedPayments.reduce((sum, p) => sum + Number(p.amount), 0) * 100) / 100;

    const dailyTotals: Record<string, number> = {};
    for (let day = 1; day <= lastDay; day++) {
      const dStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      dailyTotals[dStr] = 0;
    }

    const weeklyBreakdowns = [
      { weekLabel: 'Week 1 (1st - 7th)', startDay: 1, endDay: 7, total: 0 },
      { weekLabel: 'Week 2 (8th - 14th)', startDay: 8, endDay: 14, total: 0 },
      { weekLabel: 'Week 3 (15th - 21st)', startDay: 15, endDay: 21, total: 0 },
      { weekLabel: 'Week 4 (22nd - 28th)', startDay: 22, endDay: 28, total: 0 },
      { weekLabel: `Week 5 (29th - ${lastDay}th)`, startDay: 29, endDay: lastDay, total: 0 }
    ];

    const methodBreakdown: Record<string, number> = {};
    const payingStudentIds = new Set<string>();

    for (const p of payments) {
      const pDate = p.paymentDate;
      if (dailyTotals[pDate] !== undefined) {
        dailyTotals[pDate] = Math.round((dailyTotals[pDate] + Number(p.amount)) * 100) / 100;
      }
      const dayNum = parseInt(pDate.split('-')[2], 10);
      for (const w of weeklyBreakdowns) {
        if (dayNum >= w.startDay && dayNum <= w.endDay) {
          w.total = Math.round((w.total + Number(p.amount)) * 100) / 100;
          break;
        }
      }
      const method = (p.paymentMethod || 'OTHER').toUpperCase();
      methodBreakdown[method] = Math.round(((methodBreakdown[method] || 0) + Number(p.amount)) * 100) / 100;
      payingStudentIds.add(p.studentId);
    }

    const totalEnrolled = enrollments.length;
    const payingCount = payingStudentIds.size;
    const unpaidCount = Math.max(0, totalEnrolled - payingCount);

    return {
      year,
      month,
      startDate: startStr,
      endDate: endStr,
      totalMonthlyCollections: netCollections,
      totalCollected: grossCollections,
      totalReversed: totalReversals,
      netCollected: netCollections,
      totalEnrolled,
      payingCount,
      unpaidCount,
      weeklyBreakdowns: weeklyBreakdowns.filter(w => w.startDay <= lastDay),
      weeklyBreakdown: weeklyBreakdowns.filter(w => w.startDay <= lastDay),
      dailyTotals,
      methodBreakdown,
      reversals: reversedPayments.map(rp => ({
        id: rp.id,
        receiptNumber: rp.receiptNumber,
        amount: rp.amount,
        reversalReason: rp.reversalReason,
        reversedAt: rp.reversedAt,
        reversedByUserId: rp.reversedByUserId
      }))
    };
  }

  /**
   * 5f. Transport Dashboard Metrics.
   * Returns today's, this week's, and this month's collections, paying learners, and outstanding balance.
   */
  public async getTransportDashboardMetrics(schoolId?: string, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);
    const now = new Date();
    const today = now.toISOString().split('T')[0];

    const dayOfWeek = now.getDay();
    const diffToMonday = (dayOfWeek + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - diffToMonday);
    const weekStart = monday.toISOString().split('T')[0];

    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

    const allActivePayments = await this.transportFeeRepository.findPayments(undefined, undefined, {
      includeReversed: false
    });

    const todayPayments = allActivePayments.filter(p => p.paymentDate === today);
    const weekPayments = allActivePayments.filter(p => p.paymentDate >= weekStart && p.paymentDate <= today);
    const monthPayments = allActivePayments.filter(p => p.paymentDate >= monthStart && p.paymentDate <= today);

    const todayCollections = Math.round(todayPayments.reduce((s, p) => s + Number(p.amount), 0) * 100) / 100;
    const learnersPaidToday = new Set(todayPayments.map(p => p.studentId)).size;
    const weekCollections = Math.round(weekPayments.reduce((s, p) => s + Number(p.amount), 0) * 100) / 100;
    const monthCollections = Math.round(monthPayments.reduce((s, p) => s + Number(p.amount), 0) * 100) / 100;

    const enrollments = await this.transportFeeRepository.findEnrollments({ schoolId, status: 'ACTIVE' });
    const outstandingCharges = Math.round(enrollments.reduce((s, e) => s + Number(e.balance || 0), 0) * 100) / 100;

    const frequencyCounts = {
      DAILY: enrollments.filter(e => e.paymentFrequency === 'DAILY').length,
      WEEKLY: enrollments.filter(e => e.paymentFrequency === 'WEEKLY').length,
      MONTHLY: enrollments.filter(e => e.paymentFrequency === 'MONTHLY').length,
      TERMLY: enrollments.filter(e => !e.paymentFrequency || e.paymentFrequency === 'TERMLY').length
    };

    return {
      todayCollections,
      todayCollected: todayCollections,
      learnersPaidToday,
      todayLearnersPaid: learnersPaidToday,
      weekCollections,
      thisWeekCollected: weekCollections,
      monthCollections,
      thisMonthCollected: monthCollections,
      outstandingCharges,
      outstandingBalance: outstandingCharges,
      totalEnrolled: enrollments.length,
      frequencyCounts,
      frequencyBreakdown: frequencyCounts
    };
  }

  /**
   * 6. Get Transport Enrollment List.
   * CRITICAL REQUIREMENT:
   * - Admins and Head Teacher only can see the entire list.
   * - Parents can ONLY see from their side if their children are on the list (and only their children).
   * - Other roles are denied access.
   */
  public async getTransportList(filters: TransportListFilters = {}, requestingUser?: UserContext) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required to view transport fee records.');
    }

    const isAdminOrHeadTeacher = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.BURSAR
    ].includes(requestingUser.role);

    const isParent = [UserRole.PARENT, UserRole.GUARDIAN].includes(requestingUser.role);

    if (!isAdminOrHeadTeacher && !isParent) {
      throw new ForbiddenError('Access Denied: You do not have permission to view transport fee records.');
    }

    let repoCriteria: TransportEnrollmentFilterCriteria = {
      schoolId: requestingUser.schoolId || filters.schoolId,
      academicYearId: filters.academicYearId,
      termId: filters.termId,
      status: [UserRole.PARENT, UserRole.GUARDIAN].includes(requestingUser.role) ? TransportEnrollmentStatus.ACTIVE : filters.status,
      paymentStatus: filters.paymentStatus
    };

    if (isParent) {
      // Parents can ONLY see children who are on the list!
      const parentChildIds = await this.getLinkedStudentIdsForParent(requestingUser.userId);
      if (parentChildIds.length === 0) {
        return [];
      }
      repoCriteria.studentIds = parentChildIds;
    }

    const enrollments = await this.transportFeeRepository.findEnrollments(repoCriteria);

    if (enrollments.length === 0) {
      return [];
    }

    // Hydrate enrollment entries with student details
    const studentIds = Array.from(new Set(enrollments.map(e => e.studentId)));
    const students = await this.studentRepository.findByIds(studentIds);
    const studentMap = new Map(students.map(s => [s.id, s]));

    let results = enrollments.map(enr => {
      const student = studentMap.get(enr.studentId);
      return {
        ...enr.toJSON(),
        studentName: student ? `${student.firstName} ${student.lastName}` : 'Unknown Learner',
        admissionNumber: student?.admissionNumber || 'N/A',
        gradeLevel: student?.gradeLevel || 'N/A',
        streamId: student?.streamId || '',
        studentStatus: student?.status || 'ACTIVE'
      };
    });

    // Optional gradeLevel filter
    if (filters.gradeLevel) {
      results = results.filter(r => r.gradeLevel === filters.gradeLevel);
    }

    // Optional text search filter
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      results = results.filter(r =>
        r.studentName.toLowerCase().includes(q) ||
        r.admissionNumber.toLowerCase().includes(q) ||
        r.planName.toLowerCase().includes(q) ||
        (r.pickupPoint && r.pickupPoint.toLowerCase().includes(q))
      );
    }

    return results;
  }

  /**
   * 7. Get single transport enrollment by ID.
   */
  public async getEnrollmentById(id: string, requestingUser?: UserContext) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required.');
    }

    const enrollment = await this.transportFeeRepository.findById(id);
    if (!enrollment || (requestingUser?.schoolId && enrollment.schoolId !== requestingUser.schoolId)) {
      throw new NotFoundError('TransportEnrollment', id);
    }

    const isAdminOrHeadTeacher = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.BURSAR
    ].includes(requestingUser.role);

    const isParent = [UserRole.PARENT, UserRole.GUARDIAN].includes(requestingUser.role);

    if (isParent) {
      const parentChildIds = await this.getLinkedStudentIdsForParent(requestingUser.userId);
      if (!parentChildIds.includes(enrollment.studentId)) {
        throw new ForbiddenError('Access Denied: You can only view transport details for your registered learners.');
      }
    } else if (!isAdminOrHeadTeacher) {
      throw new ForbiddenError('Access Denied: You do not have permission to view this transport enrollment.');
    }

    const student = await this.studentRepository.findById(enrollment.studentId);
    const payments = await this.transportFeeRepository.findPayments(enrollment.id);

    return {
      ...enrollment.toJSON(),
      payments: payments.map(p => ({
        ...p,
        createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt
      })),
      studentName: student ? `${student.firstName} ${student.lastName}` : 'Unknown Learner',
      admissionNumber: student?.admissionNumber || 'N/A',
      gradeLevel: student?.gradeLevel || 'N/A',
      streamId: student?.streamId || ''
    };
  }

  /**
   * 8. Financial and attendance summary for the transport program.
   * Only administrators and bursars.
   */
  public async getTransportSummary(filters: { schoolId?: string; termId?: string; academicYearId?: string } = {}, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);

    const schoolId = requestingUser?.schoolId || filters.schoolId;
    const enrollments = await this.transportFeeRepository.findEnrollments({
      schoolId,
      termId: filters.termId,
      academicYearId: filters.academicYearId
    });

    const totalEnrolled = enrollments.length;
    let totalBilled = 0;
    let totalPaid = 0;
    let totalBalance = 0;
    let paidCount = 0;
    let partialCount = 0;
    let unpaidCount = 0;
    const dietaryBreakdown: Record<string, number> = {};

    for (const enr of enrollments) {
      totalBilled += enr.amount;
      totalPaid += enr.amountPaid;
      totalBalance += enr.balance;

      if (enr.paymentStatus === TransportPaymentStatus.PAID) paidCount++;
      else if (enr.paymentStatus === TransportPaymentStatus.PARTIAL) partialCount++;
      else unpaidCount++;

      const diet = enr.pickupPoint?.trim() || 'Standard Diet';
      dietaryBreakdown[diet] = (dietaryBreakdown[diet] || 0) + 1;
    }

    const expenseSummary = await this.transportFeeRepository.getExpenseSummary(
      schoolId,
      filters.termId,
      filters.academicYearId
    );

    return {
      totalEnrolled,
      totalBilled,
      totalPaid,
      totalBalance,
      paidCount,
      partialCount,
      unpaidCount,
      dietaryBreakdown,
      totalExpenses: expenseSummary.totalExpenses,
      netBalance: totalPaid - expenseSummary.totalExpenses,
      expenseCount: expenseSummary.expenseCount,
      categoryExpenses: expenseSummary.categoryBreakdown
    };
  }

  /**
   * 9. Specifically for Parent Portal:
   * Returns transport status only for parent's children who are on the transport list.
   */
  public async getParentChildrenTransportStatus(parentUserId: string) {
    const parentChildIds = await this.getLinkedStudentIdsForParent(parentUserId);
    if (parentChildIds.length === 0) {
      return { enrolledChildren: [] };
    }

    const enrollments = await this.transportFeeRepository.findEnrollments({
      studentIds: parentChildIds,
      status: TransportEnrollmentStatus.ACTIVE
    });

    if (enrollments.length === 0) {
      return { enrolledChildren: [] };
    }

    const students = await this.studentRepository.findByIds(enrollments.map(e => e.studentId));
    const studentMap = new Map(students.map(s => [s.id, s]));

    const enriched = enrollments.map(enr => {
      const student = studentMap.get(enr.studentId);
      return {
        ...enr.toJSON(),
        studentName: student ? `${student.firstName} ${student.lastName}` : 'Learner',
        admissionNumber: student?.admissionNumber || '',
        gradeLevel: student?.gradeLevel || '',
        streamId: student?.streamId || ''
      };
    });

    return {
      enrolledChildren: enriched
    };
  }

  /**
   * 10. Record Transport Expense (Money Out)
   * Only administrators and bursars can record expenses from transport collections.
   */
  public async recordExpense(dto: RecordTransportExpenseDTO, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);

    if (!dto.title || !dto.title.trim()) {
      throw new ValidationError('Expense title / item description is required.');
    }

    if (dto.amount === undefined || dto.amount === null || isNaN(dto.amount) || dto.amount <= 0) {
      throw new ValidationError('Expense amount must be a positive number.');
    }

    if (!dto.category) {
      throw new ValidationError('A valid transport expense category is required.');
    }

    if (!dto.vendorPayee || !dto.vendorPayee.trim()) {
      throw new ValidationError('Vendor, supplier, or payee name is required.');
    }

    const schoolId = requestingUser?.schoolId || dto.schoolId || 'school-001';
    const expenseDate = dto.expenseDate || new Date().toISOString().split('T')[0];
    const receiptVoucherNumber = dto.receiptVoucherNumber?.trim() || `VCH-TRNS-${Date.now().toString().slice(-6)}`;

    let recordedByUserName: string | undefined;
    if (requestingUser?.userId) {
      const u = await this.userRepository.findById(requestingUser.userId);
      if (u) {
        recordedByUserName = `${u.firstName} ${u.lastName}`.trim();
      }
    }

    const expense = TransportExpense.create(
      {
        schoolId,
        title: dto.title.trim(),
        category: dto.category,
        amount: dto.amount,
        expenseDate,
        paymentMethod: dto.paymentMethod || 'CASH',
        paymentReference: dto.paymentReference?.trim(),
        vendorPayee: dto.vendorPayee.trim(),
        receiptVoucherNumber,
        termId: dto.termId,
        academicYearId: dto.academicYearId,
        recordedByUserId: requestingUser?.userId,
        recordedByUserName,
        notes: dto.notes?.trim(),
        receiptUrl: dto.receiptUrl
      },
      IdGenerator.generate()
    );

    const saved = await this.transportFeeRepository.saveExpense(expense);
    return saved.toJSON();
  }

  /**
   * 11. List Transport Expenses with filters and search.
   * Only administrators and bursars.
   */
  public async listExpenses(filters: TransportExpenseFilters = {}, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);

    const schoolId = requestingUser?.schoolId || filters.schoolId;
    const expenses = await this.transportFeeRepository.findExpenses({
      ...filters,
      schoolId
    });

    return expenses.map(e => e.toJSON());
  }

  /**
   * 12. Get Transport Expense by ID.
   * Only administrators and bursars.
   */
  public async getExpenseById(id: string, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);

    const expense = await this.transportFeeRepository.findExpenseById(id);
    if (!expense) {
      throw new NotFoundError(`Transport expense with id "${id}" not found.`);
    }

    return expense.toJSON();
  }

  /**
   * 13. Update Transport Expense details.
   * Only administrators and bursars.
   */
  public async updateExpense(id: string, dto: UpdateTransportExpenseDTO, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);

    const expense = await this.transportFeeRepository.findExpenseById(id);
    if (!expense) {
      throw new NotFoundError(`Transport expense with id "${id}" not found.`);
    }

    if (dto.amount !== undefined && (isNaN(dto.amount) || dto.amount <= 0)) {
      throw new ValidationError('Expense amount must be a positive number.');
    }

    expense.updateDetails({
      title: dto.title?.trim(),
      category: dto.category,
      amount: dto.amount,
      expenseDate: dto.expenseDate,
      paymentMethod: dto.paymentMethod,
      paymentReference: dto.paymentReference?.trim(),
      vendorPayee: dto.vendorPayee?.trim(),
      receiptVoucherNumber: dto.receiptVoucherNumber?.trim(),
      termId: dto.termId,
      academicYearId: dto.academicYearId,
      notes: dto.notes?.trim(),
      receiptUrl: dto.receiptUrl
    });

    const updated = await this.transportFeeRepository.updateExpense(expense);
    return updated.toJSON();
  }

  /**
   * 14. Delete Transport Expense record.
   * Only administrators and bursars.
   */
  public async deleteExpense(id: string, requestingUser?: UserContext) {
    this.assertCanManageTransport(requestingUser);

    const expense = await this.transportFeeRepository.findExpenseById(id);
    if (!expense) {
      throw new NotFoundError(`Transport expense with id "${id}" not found.`);
    }

    await this.transportFeeRepository.deleteExpense(id);
    return {
      success: true,
      message: `Transport expense "${expense.title}" removed successfully.`
    };
  }

  /**
   * 15. Comprehensive Transport Financial Accounting:
   * Revenue vs Expenses, Category Breakdown, Remaining Funds, and Ledger Summary.
   * Only administrators and bursars.
   */
  public async getTransportFinancialSummary(
    filters: { schoolId?: string; termId?: string; academicYearId?: string } = {},
    requestingUser?: UserContext
  ) {
    this.assertCanManageTransport(requestingUser);

    const schoolId = requestingUser?.schoolId || filters.schoolId;

    const [enrollments, expenseSummary, allExpenses] = await Promise.all([
      this.transportFeeRepository.findEnrollments({
        schoolId,
        termId: filters.termId,
        academicYearId: filters.academicYearId
      }),
      this.transportFeeRepository.getExpenseSummary(schoolId, filters.termId, filters.academicYearId),
      this.transportFeeRepository.findExpenses({
        schoolId,
        termId: filters.termId,
        academicYearId: filters.academicYearId
      })
    ]);

    const totalEnrolled = enrollments.length;
    let totalBilled = 0;
    let totalCollected = 0;
    let totalOutstanding = 0;

    for (const enr of enrollments) {
      totalBilled += enr.amount;
      totalCollected += enr.amountPaid;
      totalOutstanding += enr.balance;
    }

    const totalExpenses = expenseSummary.totalExpenses;
    const netBalance = totalCollected - totalExpenses; // Remaining transport funds
    const utilizationRate = totalCollected > 0 ? Math.round((totalExpenses / totalCollected) * 100) : 0;

    // Build human-friendly category breakdown
    const categoryBreakdownWithPercentages = Object.entries(expenseSummary.categoryBreakdown).map(
      ([category, amount]) => ({
        category,
        amount,
        percentage: totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0
      })
    );

    return {
      totalEnrolled,
      totalBilled,
      totalCollected,
      totalOutstanding,
      totalExpenses,
      netBalance,
      utilizationRate,
      expenseCount: expenseSummary.expenseCount,
      categoryBreakdown: categoryBreakdownWithPercentages,
      recentExpenses: allExpenses.slice(0, 10).map(e => e.toJSON())
    };
  }
}
