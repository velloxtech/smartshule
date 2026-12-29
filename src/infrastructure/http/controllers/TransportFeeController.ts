import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { TransportFeeUseCases } from '../../../application/finance/TransportFeeUseCases';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';
import { TransportEnrollmentStatus, TransportPaymentStatus } from '../../../core/domain/finance/TransportEnrollment';
import { TransportExpenseCategory } from '../../../core/domain/finance/TransportExpense';
import { SystemLogUseCases } from '../../../application/system-logs/SystemLogUseCases';

export const EnrollStudentSchema = z.object({
  schoolId: z.string().optional(),
  studentId: z.string().min(1, 'Student ID is required'),
  academicYearId: z.string().optional(),
  termId: z.string().optional(),
  planName: z.string().optional(),
  amount: z.number().min(0, 'Amount must be non-negative'),
  fullAmount: z.number().min(0).optional(),
  transportDirection: z.enum(['ONE_WAY', 'TWO_WAY']).optional(),
  pickupPoint: z.string().optional(),
  notes: z.string().optional()
});

export const BulkEnrollSchema = z.object({
  schoolId: z.string().optional(),
  studentIds: z.array(z.string()).min(1, 'At least one student ID is required'),
  academicYearId: z.string().optional(),
  termId: z.string().optional(),
  planName: z.string().optional(),
  amount: z.number().min(0, 'Amount must be non-negative'),
  fullAmount: z.number().min(0).optional(),
  transportDirection: z.enum(['ONE_WAY', 'TWO_WAY']).optional(),
  pickupPoint: z.string().optional(),
  notes: z.string().optional()
});

export const UpdateTransportEnrollmentSchema = z.object({
  planName: z.string().optional(),
  amount: z.number().min(0).optional(),
  fullAmount: z.number().min(0).optional(),
  transportDirection: z.enum(['ONE_WAY', 'TWO_WAY']).optional(),
  pickupPoint: z.string().optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'CANCELLED']).optional(),
  notes: z.string().optional()
});

export const RecordTransportPaymentSchema = z.object({
  amount: z.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.string().optional(),
  transactionReference: z.string().optional(),
  paymentDate: z.string().optional(),
  idempotencyKey: z.string().optional(),
  notes: z.string().optional()
});

export const RecordDailyTransportPaymentSchema = z.object({
  studentId: z.string().min(1, 'Student ID is required'),
  amount: z.number().positive('Payment amount must be greater than zero'),
  paymentMethod: z.string().optional(),
  transactionReference: z.string().optional(),
  paymentDate: z.string().optional(),
  idempotencyKey: z.string().optional(),
  notes: z.string().optional()
});

export const RecordMonthlyTransportPaymentSchema = z.object({
  studentId: z.string().min(1, 'Student ID is required'),
  amount: z.number().positive('Payment amount must be greater than zero'),
  paymentMonth: z.string().optional(),
  paymentMethod: z.string().optional(),
  transactionReference: z.string().optional(),
  paymentDate: z.string().optional(),
  idempotencyKey: z.string().optional(),
  notes: z.string().optional()
});

export const ReverseTransportPaymentSchema = z.object({
  reason: z.string().min(1, 'Reversal reason is required')
});

export const RecordTransportExpenseSchema = z.object({
  schoolId: z.string().optional(),
  title: z.string().min(1, 'Expense title is required'),
  category: z.nativeEnum(TransportExpenseCategory),
  amount: z.number().positive('Expense amount must be greater than zero'),
  expenseDate: z.string().optional(),
  paymentMethod: z.string().optional(),
  paymentReference: z.string().optional(),
  vendorPayee: z.string().min(1, 'Vendor / payee name is required'),
  receiptVoucherNumber: z.string().optional(),
  termId: z.string().optional(),
  academicYearId: z.string().optional(),
  notes: z.string().optional(),
  receiptUrl: z.string().optional()
});

export const UpdateTransportExpenseSchema = z.object({
  title: z.string().min(1).optional(),
  category: z.nativeEnum(TransportExpenseCategory).optional(),
  amount: z.number().positive().optional(),
  expenseDate: z.string().optional(),
  paymentMethod: z.string().optional(),
  paymentReference: z.string().optional(),
  vendorPayee: z.string().min(1).optional(),
  receiptVoucherNumber: z.string().optional(),
  termId: z.string().optional(),
  academicYearId: z.string().optional(),
  notes: z.string().optional(),
  receiptUrl: z.string().optional()
});

export class TransportFeeController {
  constructor(
    private readonly transportFeeUseCases: TransportFeeUseCases,
    private readonly systemLogUseCases?: SystemLogUseCases
  ) {}

  public enrollStudent = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const validated = EnrollStudentSchema.parse(req.body);
      const result = await this.transportFeeUseCases.enrollStudent(
        {
          ...validated,
          schoolId: validated.schoolId || req.user?.schoolId
        },
        req.user
      );

      this.systemLogUseCases?.log({
        level: 'INFO',
        category: 'FINANCE',
        action: 'TRANSPORT_ENROLLMENT_CREATED',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Learner enrolled in transport program (Amount: KES ${validated.amount})`,
        schoolId: req.user?.schoolId || 'school-001',
        metadata: { studentId: validated.studentId, amount: validated.amount }
      }).catch(() => {});

      return res.status(201).json({
        success: true,
        message: result.message,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public bulkEnroll = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const validated = BulkEnrollSchema.parse(req.body);
      const result = await this.transportFeeUseCases.enrollStudentsBulk(
        {
          ...validated,
          schoolId: validated.schoolId || req.user?.schoolId
        },
        req.user
      );

      this.systemLogUseCases?.log({
        level: 'INFO',
        category: 'FINANCE',
        action: 'TRANSPORT_BULK_ENROLLMENT',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Bulk enrolled ${result.enrolledCount} learners onto transport roster`,
        schoolId: req.user?.schoolId || 'school-001',
        metadata: { count: result.enrolledCount }
      }).catch(() => {});

      return res.status(201).json({
        success: true,
        message: result.message,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public getTransportList = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const filters = {
        schoolId: (req.query.schoolId as string) || req.user?.schoolId,
        academicYearId: req.query.academicYearId as string,
        termId: req.query.termId as string,
        gradeLevel: req.query.gradeLevel as string,
        status: req.query.status as string,
        paymentStatus: req.query.paymentStatus as string,
        search: req.query.search as string
      };

      const data = await this.transportFeeUseCases.getTransportList(filters, req.user);
      return res.status(200).json({
        success: true,
        data,
        count: data.length
      });
    } catch (err) {
      next(err);
    }
  };

  public getEnrollmentById = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string;
      const data = await this.transportFeeUseCases.getEnrollmentById(id, req.user);
      return res.status(200).json({
        success: true,
        data
      });
    } catch (err) {
      next(err);
    }
  };

  public updateEnrollment = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string;
      const validated = UpdateTransportEnrollmentSchema.parse(req.body);
      const result = await this.transportFeeUseCases.updateEnrollment(
        id,
        {
          ...validated,
          status: validated.status as TransportEnrollmentStatus
        },
        req.user
      );

      return res.status(200).json({
        success: true,
        message: result.message,
        data: result.enrollment
      });
    } catch (err) {
      next(err);
    }
  };

  public deleteEnrollment = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string;
      const result = await this.transportFeeUseCases.deleteEnrollment(id, req.user);

      this.systemLogUseCases?.log({
        level: 'WARN',
        category: 'FINANCE',
        action: 'TRANSPORT_ENROLLMENT_DELETED',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Learner removed from transport program roster (ID: ${id})`,
        schoolId: req.user?.schoolId || 'school-001'
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        message: result.message
      });
    } catch (err) {
      next(err);
    }
  };

  public recordPayment = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const enrollmentId = req.params.id as string;
      const validated = RecordTransportPaymentSchema.parse(req.body);
      const result = await this.transportFeeUseCases.recordPayment(
        enrollmentId,
        {
          amount: validated.amount,
          paymentMethod: validated.paymentMethod || 'CASH',
          transactionReference: validated.transactionReference || `TXN-${Date.now()}`,
          paymentDate: validated.paymentDate,
          idempotencyKey: validated.idempotencyKey,
          notes: validated.notes
        },
        req.user
      );

      this.systemLogUseCases?.log({
        level: 'INFO',
        category: 'FINANCE',
        action: 'TRANSPORT_PAYMENT_RECORDED',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Payment of KES ${validated.amount} recorded for transport fee (Receipt: ${result.receiptNumber})`,
        schoolId: req.user?.schoolId || 'school-001',
        metadata: { enrollmentId, amount: validated.amount, receipt: result.receiptNumber }
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        message: result.message,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public recordDailyPayment = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const validated = RecordDailyTransportPaymentSchema.parse(req.body);
      const result = await this.transportFeeUseCases.recordDailyPayment(
        {
          studentId: validated.studentId,
          amount: validated.amount,
          paymentMethod: validated.paymentMethod || 'CASH',
          transactionReference: validated.transactionReference,
          paymentDate: validated.paymentDate,
          idempotencyKey: validated.idempotencyKey,
          notes: validated.notes
        },
        req.user
      );

      this.systemLogUseCases?.log({
        level: 'INFO',
        category: 'FINANCE',
        action: 'TRANSPORT_DAILY_PAYMENT_RECORDED',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Daily payment of KES ${validated.amount} recorded for student ${validated.studentId} (Receipt: ${result.receiptNumber})`,
        schoolId: req.user?.schoolId || 'school-001',
        metadata: { studentId: validated.studentId, amount: validated.amount, receipt: result.receiptNumber }
      }).catch(() => {});

      const statusCode = result.isDuplicateReplay ? 200 : 201;
      return res.status(statusCode).json({
        success: true,
        message: result.message,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public recordMonthlyPayment = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const validated = RecordMonthlyTransportPaymentSchema.parse(req.body);
      const result = await this.transportFeeUseCases.recordMonthlyPayment(
        {
          studentId: validated.studentId,
          amount: validated.amount,
          paymentMonth: validated.paymentMonth,
          paymentMethod: validated.paymentMethod || 'MPESA',
          transactionReference: validated.transactionReference,
          paymentDate: validated.paymentDate,
          idempotencyKey: validated.idempotencyKey,
          notes: validated.notes
        },
        req.user
      );

      this.systemLogUseCases?.log({
        level: 'INFO',
        category: 'FINANCE',
        action: 'TRANSPORT_MONTHLY_PAYMENT_RECORDED',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Monthly payment of KES ${validated.amount} recorded for student ${validated.studentId} (Receipt: ${result.receiptNumber})`,
        schoolId: req.user?.schoolId || 'school-001',
        metadata: { studentId: validated.studentId, amount: validated.amount, receipt: result.receiptNumber }
      }).catch(() => {});

      const statusCode = result.isDuplicateReplay ? 200 : 201;
      return res.status(statusCode).json({
        success: true,
        message: result.message,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public reversePayment = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const paymentId = req.params.id as string;
      const validated = ReverseTransportPaymentSchema.parse(req.body);
      const result = await this.transportFeeUseCases.reversePayment(paymentId, validated.reason, req.user);

      this.systemLogUseCases?.log({
        level: 'WARN',
        category: 'FINANCE',
        action: 'TRANSPORT_PAYMENT_REVERSED',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Reversed transport payment ${paymentId} (${result.receiptNumber}) - Reason: ${validated.reason}`,
        schoolId: req.user?.schoolId || 'school-001',
        metadata: { paymentId, reason: validated.reason, receipt: result.receiptNumber }
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        message: result.message,
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public getWeeklyCollectionReport = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { startDate, endDate, schoolId } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ success: false, message: 'startDate and endDate query parameters are required (YYYY-MM-DD).' });
      }

      const data = await this.transportFeeUseCases.getWeeklyCollectionReport(
        {
          startDate: startDate as string,
          endDate: endDate as string,
          schoolId: (schoolId as string) || req.user?.schoolId
        },
        req.user
      );

      return res.status(200).json({
        success: true,
        data
      });
    } catch (err) {
      next(err);
    }
  };

  public getMonthlyCollectionReport = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const year = req.query.year ? parseInt(req.query.year as string, 10) : new Date().getFullYear();
      const month = req.query.month ? parseInt(req.query.month as string, 10) : new Date().getMonth() + 1;
      const schoolId = (req.query.schoolId as string) || req.user?.schoolId;

      const data = await this.transportFeeUseCases.getMonthlyCollectionReport(
        {
          year,
          month,
          schoolId
        },
        req.user
      );

      return res.status(200).json({
        success: true,
        data
      });
    } catch (err) {
      next(err);
    }
  };

  public getTransportDashboardMetrics = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const schoolId = (req.query.schoolId as string) || req.user?.schoolId;
      const data = await this.transportFeeUseCases.getTransportDashboardMetrics(schoolId, req.user);
      return res.status(200).json({
        success: true,
        data
      });
    } catch (err) {
      next(err);
    }
  };

  public getTransportSummary = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const filters = {
        schoolId: (req.query.schoolId as string) || req.user?.schoolId,
        termId: req.query.termId as string,
        academicYearId: req.query.academicYearId as string
      };

      const data = await this.transportFeeUseCases.getTransportSummary(filters, req.user);
      return res.status(200).json({
        success: true,
        data
      });
    } catch (err) {
      next(err);
    }
  };

  public getMyChildrenTransportStatus = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.user?.userId;
      if (!userId) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
      }

      const data = await this.transportFeeUseCases.getParentChildrenTransportStatus(userId);
      return res.status(200).json({
        success: true,
        data
      });
    } catch (err) {
      next(err);
    }
  };

  public recordExpense = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const validated = RecordTransportExpenseSchema.parse(req.body);
      const result = await this.transportFeeUseCases.recordExpense(
        {
          ...validated,
          schoolId: validated.schoolId || req.user?.schoolId
        },
        req.user
      );

      this.systemLogUseCases?.log({
        level: 'INFO',
        category: 'FINANCE',
        action: 'TRANSPORT_EXPENSE_RECORDED',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Transport expense recorded: ${validated.title} (KES ${validated.amount} to ${validated.vendorPayee})`,
        schoolId: req.user?.schoolId || 'school-001',
        metadata: { id: result.id, title: validated.title, amount: validated.amount, category: validated.category }
      }).catch(() => {});

      return res.status(201).json({
        success: true,
        message: 'Transport expense recorded successfully',
        data: result
      });
    } catch (err) {
      next(err);
    }
  };

  public listExpenses = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const filters = {
        schoolId: (req.query.schoolId as string) || req.user?.schoolId,
        termId: req.query.termId as string,
        academicYearId: req.query.academicYearId as string,
        category: req.query.category as string,
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
        search: req.query.search as string
      };

      const data = await this.transportFeeUseCases.listExpenses(filters, req.user);
      return res.status(200).json({
        success: true,
        data
      });
    } catch (err) {
      next(err);
    }
  };

  public getExpenseById = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string;
      const data = await this.transportFeeUseCases.getExpenseById(id, req.user);
      return res.status(200).json({
        success: true,
        data
      });
    } catch (err) {
      next(err);
    }
  };

  public updateExpense = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string;
      const validated = UpdateTransportExpenseSchema.parse(req.body);
      const data = await this.transportFeeUseCases.updateExpense(id, validated, req.user);

      this.systemLogUseCases?.log({
        level: 'INFO',
        category: 'FINANCE',
        action: 'TRANSPORT_EXPENSE_UPDATED',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Transport expense "${data.title}" updated`,
        schoolId: req.user?.schoolId || 'school-001',
        metadata: { id, title: data.title, amount: data.amount }
      }).catch(() => {});

      return res.status(200).json({
        success: true,
        message: 'Transport expense updated successfully',
        data
      });
    } catch (err) {
      next(err);
    }
  };

  public deleteExpense = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const id = req.params.id as string;
      const result = await this.transportFeeUseCases.deleteExpense(id, req.user);

      this.systemLogUseCases?.log({
        level: 'WARN',
        category: 'FINANCE',
        action: 'TRANSPORT_EXPENSE_DELETED',
        actorUserId: req.user?.userId,
        actorEmail: req.user?.email,
        actorRole: req.user?.role,
        details: `Transport expense removed: ${id}`,
        schoolId: req.user?.schoolId || 'school-001',
        metadata: { id }
      }).catch(() => {});

      return res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getFinancialSummary = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const filters = {
        schoolId: (req.query.schoolId as string) || req.user?.schoolId,
        termId: req.query.termId as string,
        academicYearId: req.query.academicYearId as string
      };

      const data = await this.transportFeeUseCases.getTransportFinancialSummary(filters, req.user);
      return res.status(200).json({
        success: true,
        data
      });
    } catch (err) {
      next(err);
    }
  };
}
