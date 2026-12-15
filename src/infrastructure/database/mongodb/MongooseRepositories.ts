import { ArchiveRetentionPolicy } from '../../../core/domain/user/ArchiveRetentionPolicy';
import mongoose, { Schema } from 'mongoose';
import { PhoneUtils } from '../../utils/PhoneUtils';
import { IUserRepository } from '../../../core/ports/repositories/IUserRepository';
import { IStudentRepository, StudentFilterCriteria } from '../../../core/ports/repositories/IStudentRepository';
import { ITeacherRepository, IGuardianRepository } from '../../../core/ports/repositories/ITeacherRepository';
import { IAcademicRepository } from '../../../core/ports/repositories/IAcademicRepository';
import {
  ICBCAssessmentRepository,
  FormativeFilterCriteria,
  SummativeFilterCriteria
} from '../../../core/ports/repositories/ICbcAssessmentRepository';
import {
  ISchemeOfWorkRepository,
  ILessonPlanRepository,
  SchemeFilterCriteria,
  LessonPlanFilterCriteria
} from '../../../core/ports/repositories/ISchemeOfWorkRepository';
import {
  ITimetableRepository,
  IAttendanceRepository,
  AttendanceFilterCriteria
} from '../../../core/ports/repositories/ITimetableRepository';
import {
  IFeeRepository,
  InvoiceFilterCriteria,
  PaymentFilterCriteria,
  ExpenseFilterCriteria,
  OtherIncomeFilterCriteria,
  ReversalRequestFilterCriteria
} from '../../../core/ports/repositories/IFeeRepository';
import {
  IDeletedStudentRepository,
  DeletedStudentFilterCriteria
} from '../../../core/ports/repositories/IDeletedStudentRepository';
import {
  IStudentSponsorshipRepository,
  SponsorshipFilterCriteria,
  SponsorshipStats
} from '../../../core/ports/repositories/IStudentSponsorshipRepository';
import {
  StudentSponsorship,
  SponsorshipType,
  SponsorshipStatus
} from '../../../core/domain/sponsorship/StudentSponsorship';

import { User, UserRole, UserStatus } from '../../../core/domain/user/User';
import { Student, StudentGender, CBCGradeLevel, StudentStatus } from '../../../core/domain/user/Student';
import { DeletedStudent } from '../../../core/domain/user/DeletedStudent';
import { Teacher } from '../../../core/domain/user/Teacher';
import { Guardian, GuardianRelationship } from '../../../core/domain/user/Guardian';
import { School } from '../../../core/domain/academic/School';
import { AcademicYear, AcademicTerm } from '../../../core/domain/academic/AcademicYear';
import { ClassRoom, Stream, LearningArea, EducationLevel } from '../../../core/domain/academic/ClassRoom';
import { GlobalSubject } from '../../../core/domain/academic/GlobalSubject';
import { ClassTeacherAssignment, SubjectTeacherAssignment } from '../../../core/domain/academic/TeacherAssignment';
import {
  Strand,
  SubStrand,
  FormativeAssessment,
  SummativeAssessment,
  CBCReportCard,
  PerformanceLevel,
  AssessmentMethod
} from '../../../core/domain/cbc/CbcAssessment';
import { SchemeOfWork, SchemeStatus } from '../../../core/domain/curriculum-plan/SchemeOfWork';
import { LessonPlan } from '../../../core/domain/curriculum-plan/LessonPlan';
import { Timetable, DayOfWeek } from '../../../core/domain/timetable/Timetable';
import { AttendanceRegister, AttendanceType } from '../../../core/domain/attendance/Attendance';
import {
  FeeStructure,
  StudentInvoice,
  Payment,
  PaymentMethod,
  PaymentStatus,
  InvoiceStatus,
  Expense,
  OtherIncome,
  ExpenseCategory,
  ExpenseStatus,
  IncomeSource,
  StudentFeeCredit,
  FeeCreditApplication
} from '../../../core/domain/finance/Fee';
import { TransactionReversalRequest } from '../../../core/domain/finance/TransactionReversalRequest';
import { FeeBannerConfig } from '../../../core/domain/finance/FeeBannerConfig';

// --- Mongoose Schemas ---
const UserSchema = new Schema({
  _id: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  role: { type: String, required: true },
  additionalRoles: { type: [String], default: [] },
  phone: String,
  status: { type: String, default: 'ACTIVE' },
  schoolId: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const StudentSchema = new Schema({
  _id: { type: String, required: true },
  admissionNumber: { type: String, required: true, unique: true },
  upiNumber: { type: String, sparse: true },
  firstName: { type: String, required: true },
  middleName: String,
  lastName: { type: String, required: true },
  dateOfBirth: { type: String, required: true },
  gender: { type: String, required: true },
  gradeLevel: { type: String, required: true },
  streamId: { type: String, required: true },
  schoolId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  guardianIds: [String],
  parentDetails: {
    type: new Schema({
      father: { fullName: String, nationalId: String, phone: String },
      mother: { fullName: String, nationalId: String, phone: String },
      primaryContact: String,
      additionalEmergencyContact: { type: new Schema({ fullName: String, relationship: String, phone: String }, { _id: false }), default: undefined }
    }, { _id: false }),
    default: undefined
  },
  medicalConditions: String,
  specialNeeds: String,
  status: { type: String, default: 'ACTIVE' },
  profilePhotoUrl: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const TeacherSchema = new Schema({
  _id: { type: String, required: true },
  userId: { type: String, required: true, unique: true },
  tscNumber: String,
  employeeNumber: { type: String, required: true, unique: true },
  specialization: [String],
  assignedClassStreamIds: [String],
  qualification: String,
  profilePhotoUrl: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const GuardianSchema = new Schema({
  _id: { type: String, required: true },
  userId: { type: String, required: true, unique: true },
  nationalId: String,
  occupation: String,
  relationship: { type: String, required: true },
  emergencyContact: { type: String, required: true },
  studentIds: [String],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const SchoolSchema = new Schema({
  _id: { type: String, required: true },
  name: { type: String, required: true },
  code: { type: String, required: true, unique: true },
  centerCode: String,
  motto: String,
  email: { type: String, required: true },
  phone: { type: String, required: true },
  address: { type: String, required: true },
  logoUrl: String,
  currency: { type: String, default: 'KES' },
  schoolType: { type: String, default: 'DAY' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const AcademicYearSchema = new Schema({
  _id: { type: String, required: true },
  name: { type: String, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  isCurrent: { type: Boolean, default: false },
  schoolId: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const AcademicTermSchema = new Schema({
  _id: { type: String, required: true },
  academicYearId: { type: String, required: true },
  termNumber: { type: Number, required: true },
  name: { type: String, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  isCurrent: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const ClassRoomSchema = new Schema({
  _id: { type: String, required: true },
  name: { type: String, required: true },
  gradeLevel: { type: String, required: true },
  educationLevel: { type: String, required: true },
  schoolId: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const StreamSchema = new Schema({
  _id: { type: String, required: true },
  classRoomId: { type: String, required: true },
  name: { type: String, required: true },
  capacity: { type: Number, required: true },
  classTeacherId: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const ClassTeacherAssignmentSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  classRoomId: { type: String, required: true },
  streamId: String,
  teacherId: { type: String, required: true },
  assignedByUserId: String,
  effectiveFrom: String,
  effectiveTo: String,
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const SubjectTeacherAssignmentSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  classRoomId: String,
  streamId: String,
  learningAreaId: { type: String, required: true },
  teacherId: { type: String, required: true },
  role: { type: String, default: 'SUBJECT_LEAD' },
  assignedByUserId: String,
  effectiveFrom: String,
  effectiveTo: String,
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const LearningAreaSchema = new Schema({
  _id: { type: String, required: true },
  name: { type: String, required: true },
  code: { type: String, required: true },
  gradeLevel: { type: String, required: true },
  educationLevel: { type: String, required: true },
  isElective: { type: Boolean, default: false },
  schoolId: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const StrandSchema = new Schema({
  _id: { type: String, required: true },
  learningAreaId: { type: String, required: true },
  gradeLevel: { type: String, required: true },
  code: { type: String, required: true },
  title: { type: String, required: true },
  description: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const SubStrandSchema = new Schema({
  _id: { type: String, required: true },
  strandId: { type: String, required: true },
  code: { type: String, required: true },
  title: { type: String, required: true },
  specificLearningOutcomes: [String],
  suggestedExperiences: [String],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const FormativeAssessmentSchema = new Schema({
  _id: { type: String, required: true },
  studentId: { type: String, required: true },
  teacherId: { type: String, required: true },
  learningAreaId: { type: String, required: true },
  subStrandId: { type: String, required: true },
  termId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  assessmentDate: { type: String, required: true },
  assessmentMethod: { type: String, required: true },
  performanceLevel: { type: String, required: true },
  specificOutcomeTested: { type: String, required: true },
  teacherRemarks: String,
  evidenceNotes: String,
  learningDetails: mongoose.Schema.Types.Mixed,
  targetedCompetencies: [String],
  valuesObserved: [String],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const SummativeAssessmentSchema = new Schema({
  _id: { type: String, required: true },
  studentId: { type: String, required: true },
  teacherId: { type: String, required: true },
  learningAreaId: { type: String, required: true },
  termId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  strandScores: Schema.Types.Mixed,
  overallPerformanceLevel: { type: String, required: true },
  teacherRemarks: { type: String, required: true },
  evaluationDate: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const CBCReportCardSchema = new Schema({
  _id: { type: String, required: true },
  studentId: { type: String, required: true },
  termId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  gradeLevel: { type: String, required: true },
  streamId: { type: String, required: true },
  learningAreaAssessments: Schema.Types.Mixed,
  coreCompetencyAssessments: Schema.Types.Mixed,
  valueAssessments: Schema.Types.Mixed,
  attendanceDaysPresent: { type: Number, required: true },
  attendanceDaysTotal: { type: Number, required: true },
  classTeacherRemarks: { type: String, required: true },
  headTeacherRemarks: { type: String, required: true },
  overallAverageScore: { type: Number, required: true },
  overallPerformanceLevel: { type: String, required: true },
  closingDate: String,
  nextTermOpeningDate: String,
  classPosition: Number,
  classPopulation: Number,
  streamPosition: Number,
  streamPopulation: Number,
  overallPosition: Number,
  overallPopulation: Number,
  totalMarks: Number,
  meanPoints: Number,
  meanGrade: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const SchemeOfWorkSchema = new Schema({
  _id: { type: String, required: true },
  teacherId: { type: String, required: true },
  learningAreaId: { type: String, required: true },
  classRoomId: { type: String, required: true },
  streamId: String,
  academicYearId: { type: String, required: true },
  termId: { type: String, required: true },
  title: { type: String, required: true },
  entries: Schema.Types.Mixed,
  status: { type: String, default: 'DRAFT' },
  submittedAt: Date,
  reviewedByUserId: String,
  reviewedAt: Date,
  reviewRemarks: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const LessonPlanSchema = new Schema({
  _id: { type: String, required: true },
  schemeOfWorkEntryId: String,
  teacherId: { type: String, required: true },
  learningAreaId: { type: String, required: true },
  classRoomId: { type: String, required: true },
  streamId: String,
  lessonDate: { type: String, required: true },
  durationMinutes: { type: Number, default: 40 },
  rollBoys: Number,
  rollGirls: Number,
  strand: { type: String, required: true },
  subStrand: { type: String, required: true },
  specificLearningOutcomes: [String],
  keyInquiryQuestions: [String],
  weekNumber: Number,
  lessonNumber: Number,
  lessonTime: String,
  pcis: [String],
  pciIntegrations: [Schema.Types.Mixed],
  differentiation: String,
  otherLearningAreas: [String],
  communityServiceActivities: String,
  nonFormalActivity: String,
  assessmentRubric: [Schema.Types.Mixed],
  learningExperiences: [String],
  assessmentMethods: [String],
  coreCompetenciesAddressed: [String],
  valuesAddressed: [String],
  learningResources: [String],
  steps: Schema.Types.Mixed,
  extendedActivity: String,
  teacherSelfReflection: String,
  status: { type: String, default: 'DRAFT' },
  submittedAt: Date,
  reviewedByUserId: String,
  reviewedAt: Date,
  reviewRemarks: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const TimetableSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  termId: { type: String, required: true },
  classRoomId: { type: String, required: true },
  streamId: { type: String, required: true },
  slots: Schema.Types.Mixed,
  periods: Schema.Types.Mixed,
  days: Schema.Types.Mixed,
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const AttendanceRegisterSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  classRoomId: { type: String, required: true },
  streamId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  termId: { type: String, required: true },
  date: { type: String, required: true },
  type: { type: String, required: true },
  lessonId: String,
  markedByTeacherId: { type: String, required: true },
  entries: Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const FeeStructureSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  termId: { type: String, required: true },
  gradeLevel: { type: String, required: true },
  title: { type: String, required: true },
  items: Schema.Types.Mixed,
  dueDate: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const StudentInvoiceSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  studentId: { type: String, required: true },
  feeStructureId: { type: String, required: true },
  academicYearId: { type: String, required: true },
  termId: { type: String, required: true },
  invoiceNumber: { type: String, required: true, unique: true },
  items: Schema.Types.Mixed,
  amountBilled: { type: Number, required: true },
  discountAmount: { type: Number, default: 0 },
  amountPayable: { type: Number, required: true },
  amountPaid: { type: Number, default: 0 },
  balance: { type: Number, required: true },
  status: { type: String, default: 'UNPAID' },
  dueDate: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const PaymentSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  invoiceId: { type: String, required: true },
  studentId: { type: String, required: true },
  receiptNumber: { type: String, required: true, unique: true },
  amount: { type: Number, required: true },
  paymentMethod: { type: String, required: true },
  transactionReference: { type: String, required: true, unique: true },
  mpesaPhoneNumber: String,
  paymentDate: { type: String, required: true },
  recordedByUserId: { type: String, required: true },
  status: { type: String, default: 'COMPLETED' },
  notes: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const ExpenseSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  voucherNumber: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  title: { type: String, required: true },
  amount: { type: Number, required: true },
  paymentMethod: { type: String, required: true },
  paymentReference: { type: String, required: true },
  payee: { type: String, required: true },
  expenseDate: { type: String, required: true },
  status: { type: String, default: 'PAID' },
  notes: String,
  recordedByUserId: { type: String, required: true },
  approvedByUserId: String,
  receiptUrl: String,
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const OtherIncomeSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  receiptNumber: { type: String, required: true, unique: true },
  source: { type: String, required: true },
  title: { type: String, required: true },
  amount: { type: Number, required: true },
  paymentMethod: { type: String, required: true },
  paymentReference: { type: String, required: true },
  receivedFrom: { type: String, required: true },
  incomeDate: { type: String, required: true },
  notes: String,
  recordedByUserId: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Compile Models
const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
const StudentModel = mongoose.models.Student || mongoose.model('Student', StudentSchema);
const TeacherModel = mongoose.models.Teacher || mongoose.model('Teacher', TeacherSchema);
const GuardianModel = mongoose.models.Guardian || mongoose.model('Guardian', GuardianSchema);
const SchoolModel = mongoose.models.School || mongoose.model('School', SchoolSchema);
const AcademicYearModel = mongoose.models.AcademicYear || mongoose.model('AcademicYear', AcademicYearSchema);
const AcademicTermModel = mongoose.models.AcademicTerm || mongoose.model('AcademicTerm', AcademicTermSchema);
const ClassRoomModel = mongoose.models.ClassRoom || mongoose.model('ClassRoom', ClassRoomSchema);
const StreamModel = mongoose.models.Stream || mongoose.model('Stream', StreamSchema);
const LearningAreaModel = mongoose.models.LearningArea || mongoose.model('LearningArea', LearningAreaSchema);
const StrandModel = mongoose.models.Strand || mongoose.model('Strand', StrandSchema);
const SubStrandModel = mongoose.models.SubStrand || mongoose.model('SubStrand', SubStrandSchema);
const FormativeModel = mongoose.models.FormativeAssessment || mongoose.model('FormativeAssessment', FormativeAssessmentSchema);
const SummativeModel = mongoose.models.SummativeAssessment || mongoose.model('SummativeAssessment', SummativeAssessmentSchema);
const ReportCardModel = mongoose.models.CBCReportCard || mongoose.model('CBCReportCard', CBCReportCardSchema);
const SchemeModel = mongoose.models.SchemeOfWork || mongoose.model('SchemeOfWork', SchemeOfWorkSchema);
const LessonPlanModel = mongoose.models.LessonPlan || mongoose.model('LessonPlan', LessonPlanSchema);
const TimetableModel = mongoose.models.Timetable || mongoose.model('Timetable', TimetableSchema);
const AttendanceModel = mongoose.models.AttendanceRegister || mongoose.model('AttendanceRegister', AttendanceRegisterSchema);
const FeeStructureModel = mongoose.models.FeeStructure || mongoose.model('FeeStructure', FeeStructureSchema);
const InvoiceModel = mongoose.models.StudentInvoice || mongoose.model('StudentInvoice', StudentInvoiceSchema);
const PaymentModel = mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);
const ExpenseModel = mongoose.models.Expense || mongoose.model('Expense', ExpenseSchema);
const OtherIncomeModel = mongoose.models.OtherIncome || mongoose.model('OtherIncome', OtherIncomeSchema);
const ClassTeacherAssignmentModel = mongoose.models.ClassTeacherAssignment || mongoose.model('ClassTeacherAssignment', ClassTeacherAssignmentSchema);
const SubjectTeacherAssignmentModel = mongoose.models.SubjectTeacherAssignment || mongoose.model('SubjectTeacherAssignment', SubjectTeacherAssignmentSchema);
const DeletedStudentSchema = new Schema({
  _id: { type: String, required: true },
  studentId: { type: String, required: true },
  admissionNumber: { type: String, required: true },
  firstName: { type: String, required: true },
  middleName: String,
  lastName: { type: String, required: true },
  upiNumber: String,
  schoolId: { type: String, required: true },
  gradeLevel: { type: String, required: true },
  classroomId: String,
  streamId: String,
  academicYearId: String,
  studentData: { type: Schema.Types.Mixed, required: true },
  linkedData: { type: Schema.Types.Mixed, default: {} },
  pendingWorkCleared: { type: Schema.Types.Mixed, default: {} },
  deletedAt: { type: Date, default: Date.now },
  deletedByUserId: String,
  retentionDays: Number, retentionPolicyYears: Number, retentionExpiresAt: Date, archivedAt: Date,
  reason: String
}, { timestamps: true });
const ArchiveRetentionPolicyModel = mongoose.models.ArchiveRetentionPolicy || mongoose.model('ArchiveRetentionPolicy', new Schema({
  _id: String, schoolId: String, retentionDays: Number, autoDeleteEnabled: Boolean, updatedByUserId: String,
}, { timestamps: true }));
const DeletedStudentModel = mongoose.models.DeletedStudent || mongoose.model('DeletedStudent', DeletedStudentSchema);

// --- Complete MongoDB Repository Implementations ---

export class MongoUserRepository implements IUserRepository {
  public async findById(id: string): Promise<User | null> {
    const doc = await UserModel.findById(id).lean();
    if (!doc) return null;
    return User.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByEmail(email: string): Promise<User | null> {
    if (!email || email.trim() === '') return null;
    const doc = await UserModel.findOne({ email: email.toLowerCase().trim() }).lean();
    if (!doc) return null;
    return User.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByPhone(phone: string): Promise<User | null> {
    if (!phone || phone.trim() === '') return null;
    const subscriber = PhoneUtils.getSubscriberDigits(phone);
    let doc: any = null;
    if (subscriber.length >= 7) {
      doc = await UserModel.findOne({ phone: { $regex: `${subscriber}$` } }).lean();
    }
    if (!doc) {
      doc = await UserModel.findOne({ phone: phone.trim() }).lean();
    }
    if (!doc) return null;
    return User.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findAll(filters?: { schoolId?: string; role?: string }): Promise<User[]> {
    const query: any = {};
    if (filters?.schoolId) query.schoolId = filters.schoolId;
    if (filters?.role) query.role = filters.role;
    const docs = await UserModel.find(query).lean();
    return docs.map((d: any) => User.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async save(user: User): Promise<void> {
    await UserModel.findOneAndUpdate({ _id: user.id }, { ...user.toJSON(), _id: user.id }, { upsert: true });
  }
  public async update(user: User): Promise<void> {
    await UserModel.findByIdAndUpdate(user.id, user.toJSON());
  }
  public async delete(id: string): Promise<void> {
    await UserModel.findByIdAndDelete(id);
  }
}

const parentAccessSchema = new Schema({userId:{type:String,required:true},studentId:{type:String,required:true},schoolId:{type:String,required:true},canViewFinances:{type:Boolean,default:true},canViewAcademics:{type:Boolean,default:true}});
parentAccessSchema.index({userId:1,studentId:1},{unique:true});
const ParentAccessModel=mongoose.models.ParentLearnerAccess||mongoose.model('ParentLearnerAccess',parentAccessSchema);
export class MongoStudentRepository implements IStudentRepository {
  async deleteParentPermissions(userId:string,studentId:string) { await ParentAccessModel.deleteOne({userId,studentId}); }
  async findParentPermissions(userId:string) {
    const rows=await ParentAccessModel.find({userId}).lean();
    return rows.map((row:any)=>({studentId:row.studentId,canViewFinances:row.canViewFinances!==false,canViewAcademics:row.canViewAcademics!==false}));
  }
  async saveParentPermissions(userId:string,studentId:string,schoolId:string,permissions:{canViewFinances:boolean;canViewAcademics:boolean}) {
    await ParentAccessModel.updateOne({userId,studentId},{$set:{schoolId,...permissions}},{upsert:true});
  }
  public async findById(id: string): Promise<Student | null> {
    const doc = await StudentModel.findById(id).lean();
    if (!doc) return null;
    return Student.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByAdmissionNumber(admissionNumber: string, schoolId?: string): Promise<Student | null> {
    const query: any = { admissionNumber };
    if (schoolId) query.schoolId = schoolId;
    const doc = await StudentModel.findOne(query).lean();
    if (!doc) return null;
    return Student.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByUpiNumber(upiNumber: string): Promise<Student | null> {
    const doc = await StudentModel.findOne({ upiNumber }).lean();
    if (!doc) return null;
    return Student.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByGuardianId(guardianId: string): Promise<Student[]> {
    const docs = await StudentModel.find({ guardianIds: guardianId }).lean();
    return docs.map((doc: any) => Student.create(doc as any, doc._id, doc.createdAt, doc.updatedAt));
  }
  public async findAll(filters?: StudentFilterCriteria): Promise<Student[]> {
    const query: any = {};
    if (filters?.schoolId) query.schoolId = filters.schoolId;
    if (filters?.gradeLevel) query.gradeLevel = filters.gradeLevel;
    if (filters?.streamId) query.streamId = filters.streamId;
    if (filters?.academicYearId) query.academicYearId = filters.academicYearId;
    if (filters?.guardianId) query.guardianIds = filters.guardianId;
    if (filters?.search) {
      const searchRaw = filters.search.trim();
      const searchDigits = searchRaw.replace(/\D/g, '');
      const paddedAdm = searchDigits ? searchDigits.padStart(4, '0') : '';
      const orClauses: any[] = [
        { firstName: { $regex: searchRaw, $options: 'i' } },
        { lastName: { $regex: searchRaw, $options: 'i' } },
        { admissionNumber: { $regex: searchRaw, $options: 'i' } }
      ];
      if (paddedAdm) {
        orClauses.push({ admissionNumber: paddedAdm });
      }
      query.$or = orClauses;
    }
    const docs = await StudentModel.find(query).lean();
    return docs.map((d: any) => Student.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async findByIds(ids: string[]): Promise<Student[]> {
    const docs = await StudentModel.find({ _id: { $in: ids } }).lean();
    return docs.map((d: any) => Student.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async save(student: Student): Promise<void> {
    await StudentModel.findOneAndUpdate({ _id: student.id }, { ...student.toJSON(), _id: student.id }, { upsert: true });
  }
  public async update(student: Student): Promise<void> {
    await StudentModel.findByIdAndUpdate(student.id, student.toJSON());
  }
  public async delete(id: string): Promise<void> {
    await StudentModel.findByIdAndDelete(id);
  }
}

export class MongoTeacherRepository implements ITeacherRepository {
  public async findById(id: string): Promise<Teacher | null> {
    const doc = await TeacherModel.findById(id).lean();
    if (!doc) return null;
    return Teacher.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByUserId(userId: string): Promise<Teacher | null> {
    const doc = await TeacherModel.findOne({ userId }).lean();
    if (!doc) return null;
    return Teacher.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByEmployeeNumber(empNumber: string): Promise<Teacher | null> {
    const doc = await TeacherModel.findOne({ employeeNumber: empNumber }).lean();
    if (!doc) return null;
    return Teacher.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findAll(): Promise<Teacher[]> {
    const docs = await TeacherModel.find().lean();
    return docs.map((d: any) => Teacher.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async save(teacher: Teacher): Promise<void> {
    await TeacherModel.findOneAndUpdate({ _id: teacher.id }, { ...teacher.toJSON(), _id: teacher.id }, { upsert: true });
  }
  public async update(teacher: Teacher): Promise<void> {
    await TeacherModel.findByIdAndUpdate(teacher.id, teacher.toJSON());
  }
  public async delete(id: string): Promise<void> {
    await TeacherModel.findByIdAndDelete(id);
  }
}

export class MongoGuardianRepository implements IGuardianRepository {
  public async findById(id: string): Promise<Guardian | null> {
    const doc = await GuardianModel.findById(id).lean();
    if (!doc) return null;
    return Guardian.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByUserId(userId: string): Promise<Guardian | null> {
    const doc = await GuardianModel.findOne({ userId }).lean();
    if (!doc) return null;
    return Guardian.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByStudentId(studentId: string): Promise<Guardian[]> {
    const docs = await GuardianModel.find({ studentIds: studentId }).lean();
    return docs.map((d: any) => Guardian.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async findByPhone(phone: string): Promise<Guardian | null> {
    const subscriber = PhoneUtils.getSubscriberDigits(phone);
    let doc: any = null;
    if (subscriber.length >= 7) {
      doc = await GuardianModel.findOne({ emergencyContact: { $regex: `${subscriber}$` } }).lean();
    }
    if (!doc) {
      doc = await GuardianModel.findOne({ emergencyContact: phone }).lean();
    }
    if (!doc) return null;
    return Guardian.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findAll(): Promise<Guardian[]> {
    const docs = await GuardianModel.find().lean();
    return docs.map((d: any) => Guardian.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async save(guardian: Guardian): Promise<void> {
    await GuardianModel.findOneAndUpdate({ _id: guardian.id }, { ...guardian.toJSON(), _id: guardian.id }, { upsert: true });
  }
  public async update(guardian: Guardian): Promise<void> {
    await GuardianModel.findByIdAndUpdate(guardian.id, guardian.toJSON());
  }
  public async delete(id: string): Promise<void> {
    await GuardianModel.findByIdAndDelete(id);
  }
}

export class MongoAcademicRepository implements IAcademicRepository {
  public async getSchool(id?: string): Promise<School | null> {
    const doc = id ? await SchoolModel.findById(id).lean() : await SchoolModel.findOne().lean();
    if (!doc) return null;
    return School.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async saveSchool(school: School): Promise<void> {
    await SchoolModel.findOneAndUpdate({ _id: school.id }, { ...school.toJSON(), _id: school.id }, { upsert: true });
  }
  public async updateSchool(school: School): Promise<void> {
    await SchoolModel.findByIdAndUpdate(school.id, school.toJSON());
  }
  public async findYearById(id: string): Promise<AcademicYear | null> {
    const doc = await AcademicYearModel.findById(id).lean();
    if (!doc) return null;
    return AcademicYear.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findCurrentYear(schoolId?: string): Promise<AcademicYear | null> {
    const query: any = { isCurrent: true };
    if (schoolId) query.schoolId = schoolId;
    const doc = await AcademicYearModel.findOne(query).lean();
    if (!doc) return null;
    return AcademicYear.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findAllYears(schoolId?: string): Promise<AcademicYear[]> {
    const query: any = {};
    if (schoolId) query.schoolId = schoolId;
    const docs = await AcademicYearModel.find(query).lean();
    return docs.map((d: any) => AcademicYear.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveYear(year: AcademicYear): Promise<void> {
    await AcademicYearModel.findOneAndUpdate({ _id: year.id }, { ...year.toJSON(), _id: year.id }, { upsert: true });
  }
  public async updateYear(year: AcademicYear): Promise<void> {
    await AcademicYearModel.findByIdAndUpdate(year.id, year.toJSON());
  }
  public async findTermById(id: string): Promise<AcademicTerm | null> {
    const doc = await AcademicTermModel.findById(id).lean();
    if (!doc) return null;
    return AcademicTerm.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findCurrentTerm(yearId?: string): Promise<AcademicTerm | null> {
    const query: any = { isCurrent: true };
    if (yearId) query.academicYearId = yearId;
    const doc = await AcademicTermModel.findOne(query).lean();
    if (!doc) return null;
    return AcademicTerm.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findTermsByYear(yearId: string): Promise<AcademicTerm[]> {
    const docs = await AcademicTermModel.find({ academicYearId: yearId }).lean();
    return docs.map((d: any) => AcademicTerm.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveTerm(term: AcademicTerm): Promise<void> {
    await AcademicTermModel.findOneAndUpdate({ _id: term.id }, { ...term.toJSON(), _id: term.id }, { upsert: true });
  }
  public async updateTerm(term: AcademicTerm): Promise<void> {
    await AcademicTermModel.findByIdAndUpdate(term.id, term.toJSON());
  }
  public async findClassById(id: string): Promise<ClassRoom | null> {
    const doc = await ClassRoomModel.findById(id).lean();
    if (!doc) return null;
    return ClassRoom.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findAllClasses(schoolId?: string): Promise<ClassRoom[]> {
    const query: any = {};
    if (schoolId) query.schoolId = schoolId;
    const docs = await ClassRoomModel.find(query).lean();
    return docs.map((d: any) => ClassRoom.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveClass(classRoom: ClassRoom): Promise<void> {
    await ClassRoomModel.findOneAndUpdate({ _id: classRoom.id }, { ...classRoom.toJSON(), _id: classRoom.id }, { upsert: true });
  }
  public async findStreamById(id: string): Promise<Stream | null> {
    const doc = await StreamModel.findById(id).lean();
    if (!doc) return null;
    return Stream.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findStreamsByClass(classRoomId: string): Promise<Stream[]> {
    const docs = await StreamModel.find({ classRoomId }).lean();
    return docs.map((d: any) => Stream.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async findAllStreams(): Promise<Stream[]> {
    const docs = await StreamModel.find().lean();
    return docs.map((d: any) => Stream.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveStream(stream: Stream): Promise<void> {
    await StreamModel.findOneAndUpdate({ _id: stream.id }, { ...stream.toJSON(), _id: stream.id }, { upsert: true });
  }
  public async updateStream(stream: Stream): Promise<void> {
    await StreamModel.findByIdAndUpdate(stream.id, stream.toJSON());
  }
  public async findGlobalSubjectById(id: string): Promise<GlobalSubject | null> {
    return null;
  }
  public async findAllGlobalSubjects(schoolId?: string): Promise<GlobalSubject[]> {
    return [];
  }
  public async saveGlobalSubject(subject: GlobalSubject): Promise<void> {}
  public async findLearningAreaById(id: string): Promise<LearningArea | null> {
    const doc = await LearningAreaModel.findById(id).lean();
    if (!doc) return null;
    return LearningArea.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findAllLearningAreas(filters?: { gradeLevel?: CBCGradeLevel; schoolId?: string; globalSubjectId?: string }): Promise<LearningArea[]> {
    const query: any = {};
    if (filters?.gradeLevel) query.gradeLevel = filters.gradeLevel;
    if (filters?.schoolId) query.schoolId = filters.schoolId;
    if (filters?.globalSubjectId) query.globalSubjectId = filters.globalSubjectId;
    const docs = await LearningAreaModel.find(query).lean();
    return docs.map((d: any) => LearningArea.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveLearningArea(area: LearningArea): Promise<void> {
    await LearningAreaModel.findOneAndUpdate({ _id: area.id }, { ...area.toJSON(), _id: area.id }, { upsert: true });
  }
  public async deleteClass(id: string): Promise<void> {
    await ClassRoomModel.findByIdAndDelete(id);
    await StreamModel.deleteMany({ classRoomId: id });
  }
  public async deleteStream(id: string): Promise<void> {
    await StreamModel.findByIdAndDelete(id);
  }
  public async deleteLearningArea(id: string): Promise<void> {
    await LearningAreaModel.findByIdAndDelete(id);
  }

  public async saveClassTeacherAssignment(assignment: ClassTeacherAssignment): Promise<void> {
    await ClassTeacherAssignmentModel.findOneAndUpdate(
      { _id: assignment.id },
      { ...assignment.toJSON(), _id: assignment.id },
      { upsert: true }
    );
  }

  public async findClassTeacherAssignments(filters?: {
    schoolId?: string;
    academicYearId?: string;
    classRoomId?: string;
    streamId?: string;
    teacherId?: string;
    isActive?: boolean;
  }): Promise<ClassTeacherAssignment[]> {
    const query: any = {};
    if (filters?.schoolId) query.schoolId = filters.schoolId;
    if (filters?.academicYearId) query.academicYearId = filters.academicYearId;
    if (filters?.classRoomId) query.classRoomId = filters.classRoomId;
    if (filters?.streamId) query.streamId = filters.streamId;
    if (filters?.teacherId) query.teacherId = filters.teacherId;
    if (filters?.isActive !== undefined) query.isActive = filters.isActive;
    const docs = await ClassTeacherAssignmentModel.find(query).sort({ createdAt: -1 }).lean();
    return docs.map((d: any) => ClassTeacherAssignment.create(d, d._id, d.createdAt, d.updatedAt));
  }

  public async saveSubjectTeacherAssignment(assignment: SubjectTeacherAssignment): Promise<void> {
    await SubjectTeacherAssignmentModel.findOneAndUpdate(
      { _id: assignment.id },
      { ...assignment.toJSON(), _id: assignment.id },
      { upsert: true }
    );
  }

  public async findSubjectTeacherAssignments(filters?: {
    schoolId?: string;
    academicYearId?: string;
    classRoomId?: string;
    streamId?: string;
    learningAreaId?: string;
    teacherId?: string;
    role?: string;
    isActive?: boolean;
  }): Promise<SubjectTeacherAssignment[]> {
    const query: any = {};
    if (filters?.schoolId) query.schoolId = filters.schoolId;
    if (filters?.academicYearId) query.academicYearId = filters.academicYearId;
    if (filters?.classRoomId) query.classRoomId = filters.classRoomId;
    if (filters?.streamId) query.streamId = filters.streamId;
    if (filters?.learningAreaId) query.learningAreaId = filters.learningAreaId;
    if (filters?.teacherId) query.teacherId = filters.teacherId;
    if (filters?.role) query.role = filters.role;
    if (filters?.isActive !== undefined) query.isActive = filters.isActive;
    const docs = await SubjectTeacherAssignmentModel.find(query).sort({ createdAt: -1 }).lean();
    return docs.map((d: any) => SubjectTeacherAssignment.create(d, d._id, d.createdAt, d.updatedAt));
  }
}

export class MongoCBCAssessmentRepository implements ICBCAssessmentRepository {
  public async findStrandsByIds(ids:string[]):Promise<Strand[]>{const docs=await StrandModel.find({_id:{$in:ids}}).lean();return docs.map((d:any)=>Strand.create(d,d._id,d.createdAt,d.updatedAt));}
  public async findSubStrandsByIds(ids:string[]):Promise<SubStrand[]>{const docs=await SubStrandModel.find({_id:{$in:ids}}).lean();return docs.map((d:any)=>SubStrand.create(d,d._id,d.createdAt,d.updatedAt));}

  public async findStrandById(id: string): Promise<Strand | null> {
    const doc = await StrandModel.findById(id).lean();
    if (!doc) return null;
    return Strand.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findStrandsByLearningArea(learningAreaId: string, gradeLevel?: CBCGradeLevel): Promise<Strand[]> {
    const query: any = { learningAreaId };
    if (gradeLevel) query.gradeLevel = gradeLevel;
    const docs = await StrandModel.find(query).lean();
    return docs.map((d: any) => Strand.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveStrand(strand: Strand): Promise<void> {
    await StrandModel.findOneAndUpdate({ _id: strand.id }, { ...strand.toJSON(), _id: strand.id }, { upsert: true });
  }
  public async deleteStrand(id: string): Promise<void> {
    await StrandModel.findByIdAndDelete(id);
    await SubStrandModel.deleteMany({ strandId: id });
  }
  public async findSubStrandById(id: string): Promise<SubStrand | null> {
    const doc = await SubStrandModel.findById(id).lean();
    if (!doc) return null;
    return SubStrand.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findSubStrandsByStrand(strandId: string): Promise<SubStrand[]> {
    const docs = await SubStrandModel.find({ strandId }).lean();
    return docs.map((d: any) => SubStrand.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveSubStrand(subStrand: SubStrand): Promise<void> {
    await SubStrandModel.findOneAndUpdate({ _id: subStrand.id }, { ...subStrand.toJSON(), _id: subStrand.id }, { upsert: true });
  }
  public async deleteSubStrand(id: string): Promise<void> {
    await SubStrandModel.findByIdAndDelete(id);
  }
  public async findFormativeById(id: string): Promise<FormativeAssessment | null> {
    const doc = await FormativeModel.findById(id).lean();
    if (!doc) return null;
    return FormativeAssessment.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findFormatives(filters: FormativeFilterCriteria): Promise<FormativeAssessment[]> {
    const query: any = {};
    if (filters.studentId) query.studentId = filters.studentId;
    if (filters.learningAreaId) query.learningAreaId = filters.learningAreaId;
    if (filters.termId) query.termId = filters.termId;
    if (filters.academicYearId) query.academicYearId = filters.academicYearId;
    if (filters.subStrandId) query.subStrandId = filters.subStrandId;
    const docs = await FormativeModel.find(query).lean();
    return docs.map((d: any) => FormativeAssessment.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveFormative(assessment: FormativeAssessment): Promise<void> {
    await FormativeModel.findOneAndUpdate({ _id: assessment.id }, { ...assessment.toJSON(), _id: assessment.id }, { upsert: true });
  }
  public async updateFormative(assessment: FormativeAssessment): Promise<void> {
    await FormativeModel.findByIdAndUpdate(assessment.id, assessment.toJSON());
  }
  public async deleteFormative(id: string): Promise<void> {
    await FormativeModel.findByIdAndDelete(id);
  }
  public async deleteFormativesByStudent(studentId: string): Promise<void> {
    await FormativeModel.deleteMany({ studentId });
  }
  public async findSummativeById(id: string): Promise<SummativeAssessment | null> {
    const doc = await SummativeModel.findById(id).lean();
    if (!doc) return null;
    return SummativeAssessment.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findSummatives(filters: SummativeFilterCriteria): Promise<SummativeAssessment[]> {
    const query: any = {};
    if (filters.studentId) query.studentId = filters.studentId;
    if (filters.learningAreaId) query.learningAreaId = filters.learningAreaId;
    if (filters.termId) query.termId = filters.termId;
    if (filters.academicYearId) query.academicYearId = filters.academicYearId;
    const docs = await SummativeModel.find(query).lean();
    return docs.map((d: any) => SummativeAssessment.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveSummative(assessment: SummativeAssessment): Promise<void> {
    await SummativeModel.findOneAndUpdate({ _id: assessment.id }, { ...assessment.toJSON(), _id: assessment.id }, { upsert: true });
  }
  public async updateSummative(assessment: SummativeAssessment): Promise<void> {
    await SummativeModel.findByIdAndUpdate(assessment.id, assessment.toJSON());
  }
  public async deleteSummative(id: string): Promise<void> {
    await SummativeModel.findByIdAndDelete(id);
  }
  public async deleteSummativesByStudent(studentId: string): Promise<void> {
    await SummativeModel.deleteMany({ studentId });
  }
  public async findReportCardById(id: string): Promise<CBCReportCard | null> {
    const doc = await ReportCardModel.findById(id).lean();
    if (!doc) return null;
    return CBCReportCard.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findReportCard(studentId: string, termId: string, academicYearId: string): Promise<CBCReportCard | null> {
    const doc = await ReportCardModel.findOne({ studentId, termId, academicYearId }).lean();
    if (!doc) return null;
    return CBCReportCard.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findReportCardsByStudent(studentId: string): Promise<CBCReportCard[]> {
    const docs = await ReportCardModel.find({ studentId }).lean();
    return docs.map((d: any) => CBCReportCard.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async findReportCardsByTerm(termId: string, streamId?: string): Promise<CBCReportCard[]> {
    const query: any = { termId };
    if (streamId) query.streamId = streamId;
    const docs = await ReportCardModel.find(query).lean();
    return docs.map((d: any) => CBCReportCard.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveReportCard(reportCard: CBCReportCard): Promise<void> {
    await ReportCardModel.findOneAndUpdate({ _id: reportCard.id }, { ...reportCard.toJSON(), _id: reportCard.id }, { upsert: true });
  }
  public async updateReportCard(reportCard: CBCReportCard): Promise<void> {
    await ReportCardModel.findByIdAndUpdate(reportCard.id, reportCard.toJSON());
  }
  public async deleteReportCardsByStudent(studentId: string): Promise<void> {
    await ReportCardModel.deleteMany({ studentId });
  }
}

export class MongoSchemeOfWorkRepository implements ISchemeOfWorkRepository {
  public async findById(id: string): Promise<SchemeOfWork | null> {
    const doc = await SchemeModel.findById(id).lean();
    if (!doc) return null;
    return SchemeOfWork.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findAll(filters?: SchemeFilterCriteria): Promise<SchemeOfWork[]> {
    const query: any = {};
    if (filters?.teacherId) query.teacherId = filters.teacherId;
    if (filters?.learningAreaId) query.learningAreaId = filters.learningAreaId;
    if (filters?.classRoomId) query.classRoomId = filters.classRoomId;
    if (filters?.termId) query.termId = filters.termId;
    if (filters?.academicYearId) query.academicYearId = filters.academicYearId;
    if (filters?.status) query.status = filters.status;
    const docs = await SchemeModel.find(query).lean();
    return docs.map((d: any) => SchemeOfWork.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async save(scheme: SchemeOfWork): Promise<void> {
    await SchemeModel.findOneAndUpdate({ _id: scheme.id }, { ...scheme.toJSON(), _id: scheme.id }, { upsert: true });
  }
  public async update(scheme: SchemeOfWork): Promise<void> {
    await SchemeModel.findByIdAndUpdate(scheme.id, scheme.toJSON());
  }
  public async delete(id: string): Promise<void> {
    await SchemeModel.findByIdAndDelete(id);
  }
}

export class MongoLessonPlanRepository implements ILessonPlanRepository {
  public async findById(id: string): Promise<LessonPlan | null> {
    const doc = await LessonPlanModel.findById(id).lean();
    if (!doc) return null;
    return LessonPlan.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findAll(filters?: LessonPlanFilterCriteria): Promise<LessonPlan[]> {
    const query: any = {};
    if (filters?.teacherId) query.teacherId = filters.teacherId;
    if (filters?.learningAreaId) query.learningAreaId = filters.learningAreaId;
    if (filters?.classRoomId) query.classRoomId = filters.classRoomId;
    if (filters?.streamId) query.streamId = filters.streamId;
    const docs = await LessonPlanModel.find(query).lean();
    return docs.map((d: any) => LessonPlan.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async findBySchemeEntryId(schemeEntryId: string): Promise<LessonPlan[]> {
    const docs = await LessonPlanModel.find({ schemeOfWorkEntryId: schemeEntryId }).lean();
    return docs.map((d: any) => LessonPlan.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async save(lessonPlan: LessonPlan): Promise<void> {
    await LessonPlanModel.findOneAndUpdate({ _id: lessonPlan.id }, { ...lessonPlan.toJSON(), _id: lessonPlan.id }, { upsert: true });
  }
  public async update(lessonPlan: LessonPlan): Promise<void> {
    await LessonPlanModel.findByIdAndUpdate(lessonPlan.id, lessonPlan.toJSON());
  }
  public async delete(id: string): Promise<void> {
    await LessonPlanModel.findByIdAndDelete(id);
  }
}

export class MongoTimetableRepository implements ITimetableRepository {
  public async findById(id: string): Promise<Timetable | null> {
    const doc = await TimetableModel.findById(id).lean();
    if (!doc) return null;
    return Timetable.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByStream(streamId: string, termId?: string): Promise<Timetable | null> {
    const filter: any = { streamId };
    if (termId && termId.trim() !== '') filter.termId = termId;
    const doc = await TimetableModel.findOne(filter).sort({ updatedAt: -1 }).lean();
    if (!doc) return null;
    return Timetable.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findByClass(classRoomId: string, termId?: string): Promise<Timetable[]> {
    const filter: any = { classRoomId };
    if (termId && termId.trim() !== '') filter.termId = termId;
    const docs = await TimetableModel.find(filter).sort({ updatedAt: -1 }).lean();
    return docs.map((d: any) => Timetable.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async findByTeacher(teacherId: string, termId?: string): Promise<any[]> {
    const filter: any = {};
    if (termId && termId.trim() !== '') filter.termId = termId;
    const docs = await TimetableModel.find(filter).lean();
    const slots: any[] = [];
    for (const t of docs) {
      if (Array.isArray(t.slots)) {
        for (const s of t.slots) {
          if (s.teacherId === teacherId) {
            slots.push({
              id: s.id,
              dayOfWeek: s.dayOfWeek,
              periodNumber: s.periodNumber,
              streamId: t.streamId,
              classRoomId: t.classRoomId,
              learningAreaName: s.learningAreaName,
              learningAreaId: s.learningAreaId,
              teacherName: s.teacherName,
              roomName: s.roomName,
              startTime: s.startTime,
              endTime: s.endTime,
              isBreak: s.isBreak ?? false,
              isLunch: s.isLunch ?? false,
              label: s.label
            });
          }
        }
      }
    }
    return slots;
  }
  public async save(timetable: Timetable): Promise<void> {
    await TimetableModel.findOneAndUpdate({ _id: timetable.id }, { ...timetable.toJSON(), _id: timetable.id }, { upsert: true });
  }
  public async update(timetable: Timetable): Promise<void> {
    await TimetableModel.findByIdAndUpdate(timetable.id, timetable.toJSON());
  }
  public async delete(id: string): Promise<void> {
    await TimetableModel.findByIdAndDelete(id);
  }
}

export class MongoAttendanceRepository implements IAttendanceRepository {
  public async findRegisterById(id: string): Promise<AttendanceRegister | null> {
    const doc = await AttendanceModel.findById(id).lean();
    if (!doc) return null;
    return AttendanceRegister.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findRegister(streamId: string, date: string, type: AttendanceType): Promise<AttendanceRegister | null> {
    const doc = await AttendanceModel.findOne({ streamId, date, type }).lean();
    if (!doc) return null;
    return AttendanceRegister.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findRegisters(filters: AttendanceFilterCriteria): Promise<AttendanceRegister[]> {
    const query: any = {};
    if (filters.schoolId) query.schoolId = filters.schoolId;
    if (filters.classRoomId) query.classRoomId = filters.classRoomId;
    if (filters.streamId) query.streamId = filters.streamId;
    if (filters.termId) query.termId = filters.termId;
    if (filters.academicYearId) query.academicYearId = filters.academicYearId;
    if (filters.type) query.type = filters.type;
    const docs = await AttendanceModel.find(query).lean();
    return docs.map((d: any) => AttendanceRegister.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveRegister(register: AttendanceRegister): Promise<void> {
    await AttendanceModel.findOneAndUpdate({ _id: register.id }, { ...register.toJSON(), _id: register.id }, { upsert: true });
  }
  public async updateRegister(register: AttendanceRegister): Promise<void> {
    await AttendanceModel.findByIdAndUpdate(register.id, register.toJSON());
  }
  public async findRegistersByStudent(studentId: string): Promise<AttendanceRegister[]> {
    const docs = await AttendanceModel.find({ 'entries.studentId': studentId }).lean();
    return docs.map((d: any) => AttendanceRegister.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async removeStudentFromRegisters(studentId: string): Promise<void> {
    const registers = await this.findRegistersByStudent(studentId);
    for (const reg of registers) {
      reg.removeEntry(studentId);
      await this.saveRegister(reg);
    }
  }
}

export class MongoFeeRepository implements IFeeRepository {
  public async findFeeStructureById(id: string): Promise<FeeStructure | null> {
    const doc = await FeeStructureModel.findById(id).lean();
    if (!doc) return null;
    return FeeStructure.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findFeeStructure(gradeLevel: CBCGradeLevel, termId: string, academicYearId: string): Promise<FeeStructure | null> {
    const doc = await FeeStructureModel.findOne({
      gradeLevel,
      academicYearId,
      $or: [{ termId }, { termId: 'ALL' }, { termId: 'ANNUAL' }, { termId: { $exists: false } }]
    }).lean() || await FeeStructureModel.findOne({ gradeLevel, academicYearId }).lean() || await FeeStructureModel.findOne({ gradeLevel }).lean();
    if (!doc) return null;
    return FeeStructure.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findAllFeeStructures(schoolId?: string): Promise<FeeStructure[]> {
    const query: any = {};
    if (schoolId) query.schoolId = schoolId;
    const docs = await FeeStructureModel.find(query).lean();
    return docs.map((d: any) => FeeStructure.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveFeeStructure(feeStructure: FeeStructure): Promise<void> {
    await FeeStructureModel.findOneAndUpdate({ _id: feeStructure.id }, { ...feeStructure.toJSON(), _id: feeStructure.id }, { upsert: true });
  }
  public async updateFeeStructure(feeStructure: FeeStructure): Promise<void> {
    await FeeStructureModel.findByIdAndUpdate(feeStructure.id, feeStructure.toJSON());
  }
  public async deleteFeeStructure(id: string): Promise<void> {
    await FeeStructureModel.findByIdAndDelete(id);
  }
  public async findInvoiceById(id: string): Promise<StudentInvoice | null> {
    const doc = await InvoiceModel.findById(id).lean();
    if (!doc) return null;
    return StudentInvoice.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findInvoiceByNumber(invoiceNumber: string): Promise<StudentInvoice | null> {
    const doc = await InvoiceModel.findOne({ invoiceNumber }).lean();
    if (!doc) return null;
    return StudentInvoice.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findInvoices(filters: InvoiceFilterCriteria): Promise<StudentInvoice[]> {
    const query: any = {};
    if (filters.schoolId) query.schoolId = filters.schoolId;
    if (filters.studentId) query.studentId = filters.studentId;
    if (filters.termId) query.termId = filters.termId;
    if (filters.academicYearId) query.academicYearId = filters.academicYearId;
    if (filters.status) query.status = filters.status;
    const docs = await InvoiceModel.find(query).lean();
    return docs.map((d: any) => StudentInvoice.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async saveInvoice(invoice: StudentInvoice): Promise<void> {
    await InvoiceModel.findOneAndUpdate({ _id: invoice.id }, { ...invoice.toJSON(), _id: invoice.id }, { upsert: true });
  }
  public async updateInvoice(invoice: StudentInvoice): Promise<void> {
    await InvoiceModel.findByIdAndUpdate(invoice.id, invoice.toJSON());
  }
  public async deleteInvoice(id: string): Promise<void> {
    await InvoiceModel.deleteOne({ _id: id });
  }
  public async deleteInvoicesByStudentId(studentId: string): Promise<void> {
    await InvoiceModel.deleteMany({ studentId });
  }
  public async findPaymentById(id: string): Promise<Payment | null> {
    const doc = await PaymentModel.findById(id).lean();
    if (!doc) return null;
    return Payment.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findPaymentByReceiptNumber(receiptNumber: string): Promise<Payment | null> {
    const doc = await PaymentModel.findOne({ receiptNumber }).lean();
    if (!doc) return null;
    return Payment.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findPaymentByReference(reference: string): Promise<Payment | null> {
    const doc = await PaymentModel.findOne({ transactionReference: reference }).lean();
    if (!doc) return null;
    return Payment.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }
  public async findPayments(filters: PaymentFilterCriteria): Promise<Payment[]> {
    const query: any = {};
    if (filters.schoolId) query.schoolId = filters.schoolId;
    if (filters.studentId) query.studentId = filters.studentId;
    if (filters.studentIds) {
      query.studentId = { $in: filters.studentId
        ? filters.studentIds.filter(id => id === filters.studentId)
        : filters.studentIds };
    }
    if (filters.invoiceId) query.invoiceId = filters.invoiceId;
    const docs = await PaymentModel.find(query).lean();
    return docs.map((d: any) => Payment.create(d, d._id, d.createdAt, d.updatedAt));
  }
  public async savePayment(payment: Payment): Promise<void> {
    await PaymentModel.findOneAndUpdate({ _id: payment.id }, { ...payment.toJSON(), _id: payment.id }, { upsert: true });
  }
  public async updatePayment(payment: Payment): Promise<void> {
    await PaymentModel.findByIdAndUpdate(payment.id, payment.toJSON());
  }
  public async deletePaymentsByStudentId(studentId: string): Promise<void> {
    await PaymentModel.deleteMany({ studentId });
  }

  // Expenses
  public async findExpenseById(id: string): Promise<Expense | null> {
    const doc = await ExpenseModel.findById(id).lean();
    if (!doc) return null;
    return Expense.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findExpenseByVoucherNumber(voucherNumber: string): Promise<Expense | null> {
    const doc = await ExpenseModel.findOne({ voucherNumber }).lean();
    if (!doc) return null;
    return Expense.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findExpenses(filters: ExpenseFilterCriteria): Promise<Expense[]> {
    const query: any = {};
    if (filters.schoolId) query.schoolId = filters.schoolId;
    if (filters.category) query.category = filters.category;
    if (filters.status) query.status = filters.status;
    if (filters.startDate || filters.endDate) {
      query.expenseDate = {};
      if (filters.startDate) query.expenseDate.$gte = filters.startDate;
      if (filters.endDate) query.expenseDate.$lte = filters.endDate;
    }
    if (filters.payee) query.payee = { $regex: filters.payee, $options: 'i' };
    const docs = await ExpenseModel.find(query).sort({ expenseDate: -1 }).lean();
    return docs.map((d: any) => Expense.create(d, d._id, d.createdAt, d.updatedAt));
  }

  public async saveExpense(expense: Expense): Promise<void> {
    await ExpenseModel.findOneAndUpdate({ _id: expense.id }, { ...expense.toJSON(), _id: expense.id }, { upsert: true });
  }

  public async updateExpense(expense: Expense): Promise<void> {
    await ExpenseModel.findByIdAndUpdate(expense.id, expense.toJSON());
  }

  public async deleteExpense(id: string): Promise<void> {
    await ExpenseModel.findByIdAndDelete(id);
  }

  // Other Income
  public async findOtherIncomeById(id: string): Promise<OtherIncome | null> {
    const doc = await OtherIncomeModel.findById(id).lean();
    if (!doc) return null;
    return OtherIncome.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findOtherIncomeByReceiptNumber(receiptNumber: string): Promise<OtherIncome | null> {
    const doc = await OtherIncomeModel.findOne({ receiptNumber }).lean();
    if (!doc) return null;
    return OtherIncome.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findOtherIncome(filters: OtherIncomeFilterCriteria): Promise<OtherIncome[]> {
    const query: any = {};
    if (filters.schoolId) query.schoolId = filters.schoolId;
    if (filters.source) query.source = filters.source;
    if (filters.startDate || filters.endDate) {
      query.incomeDate = {};
      if (filters.startDate) query.incomeDate.$gte = filters.startDate;
      if (filters.endDate) query.incomeDate.$lte = filters.endDate;
    }
    const docs = await OtherIncomeModel.find(query).sort({ incomeDate: -1 }).lean();
    return docs.map((d: any) => OtherIncome.create(d, d._id, d.createdAt, d.updatedAt));
  }

  public async saveOtherIncome(income: OtherIncome): Promise<void> {
    await OtherIncomeModel.findOneAndUpdate({ _id: income.id }, { ...income.toJSON(), _id: income.id }, { upsert: true });
  }

  public async updateOtherIncome(income: OtherIncome): Promise<void> {
    await OtherIncomeModel.findByIdAndUpdate(income.id, income.toJSON());
  }

  public async deleteOtherIncome(id: string): Promise<void> {
    await OtherIncomeModel.findByIdAndDelete(id);
  }

  // Fee Deadline Notice Banner Settings
  private feeBannerConfigs: Map<string, FeeBannerConfig> = new Map();

  public async getFeeBannerConfig(schoolId?: string): Promise<FeeBannerConfig | null> {
    const key = schoolId || 'school-001';
    return this.feeBannerConfigs.get(key) || null;
  }

  public async saveFeeBannerConfig(config: FeeBannerConfig): Promise<void> {
    const key = config.schoolId || 'school-001';
    this.feeBannerConfigs.set(key, config);
  }

  // Concurrency Locking
  private lockQueues: Map<string, Promise<any>> = new Map();
  public async withLock<T>(key: string, operation: () => Promise<T>): Promise<T> {
    const currentLock = this.lockQueues.get(key) || Promise.resolve();
    let releaseLock: () => void;
    const newLock = new Promise<void>(resolve => { releaseLock = resolve; });
    this.lockQueues.set(key, currentLock.then(() => newLock));

    try {
      await currentLock;
      return await operation();
    } finally {
      releaseLock!();
    }
  }

  // Student Fee Credits
  private credits: Map<string, StudentFeeCredit> = new Map();
  private creditApplications: Map<string, FeeCreditApplication> = new Map();
  private reversalRequests: Map<string, TransactionReversalRequest> = new Map();

  public async findCreditById(id: string): Promise<StudentFeeCredit | null> {
    return this.credits.get(id) || null;
  }

  public async findCredits(filters: { studentId?: string; schoolId?: string; status?: string }): Promise<StudentFeeCredit[]> {
    let result = Array.from(this.credits.values());
    if (filters.studentId) result = result.filter(c => c.studentId === filters.studentId);
    if (filters.schoolId) result = result.filter(c => c.schoolId === filters.schoolId);
    if (filters.status) result = result.filter(c => c.status === filters.status);
    return result;
  }

  public async saveCredit(credit: StudentFeeCredit): Promise<void> {
    this.credits.set(credit.id, credit);
  }

  public async updateCredit(credit: StudentFeeCredit): Promise<void> {
    this.credits.set(credit.id, credit);
  }

  public async saveCreditApplication(application: FeeCreditApplication): Promise<void> {
    this.creditApplications.set(application.id, application);
  }

  public async findCreditApplications(filters: {
    studentId?: string;
    studentIds?: string[];
    invoiceId?: string;
    creditId?: string;
    receiptNumber?: string;
    applicationReference?: string;
    academicYearId?: string;
    termId?: string;
    status?: string;
    transactionType?: string;
  }): Promise<FeeCreditApplication[]> {
    let result = Array.from(this.creditApplications.values());
    if (filters.studentId) result = result.filter(a => a.studentId === filters.studentId);
    if (filters.studentIds && filters.studentIds.length > 0) result = result.filter(a => filters.studentIds!.includes(a.studentId));
    if (filters.invoiceId) result = result.filter(a => a.invoiceId === filters.invoiceId);
    if (filters.creditId) result = result.filter(a => a.creditId === filters.creditId);
    if (filters.receiptNumber) result = result.filter(a => a.receiptNumber === filters.receiptNumber);
    if (filters.applicationReference) result = result.filter(a => a.applicationReference === filters.applicationReference);
    if (filters.academicYearId) result = result.filter(a => a.academicYearId === filters.academicYearId);
    if (filters.termId) result = result.filter(a => a.termId === filters.termId);
    if (filters.status) result = result.filter(a => a.status === filters.status);
    if (filters.transactionType) result = result.filter(a => a.transactionType === filters.transactionType);
    return result;
  }

  public async findCreditApplicationById(id: string): Promise<FeeCreditApplication | null> {
    return this.creditApplications.get(id) || null;
  }

  public async findCreditApplicationByReceiptNumber(receiptNumber: string): Promise<FeeCreditApplication | null> {
    return Array.from(this.creditApplications.values()).find(a => a.receiptNumber === receiptNumber) || null;
  }

  // Transaction Reversals
  public async saveReversalRequest(request: TransactionReversalRequest): Promise<void> {
    this.reversalRequests.set(request.id, request);
  }

  public async findReversalRequestById(id: string): Promise<TransactionReversalRequest | null> {
    return this.reversalRequests.get(id) || null;
  }

  public async findReversalRequestByReference(ref: string): Promise<TransactionReversalRequest | null> {
    return Array.from(this.reversalRequests.values()).find(r => r.requestReference === ref) || null;
  }

  public async findReversalRequests(filters: ReversalRequestFilterCriteria): Promise<TransactionReversalRequest[]> {
    let result = Array.from(this.reversalRequests.values());
    if (filters.schoolId) result = result.filter(r => r.schoolId === filters.schoolId);
    if (filters.studentId) result = result.filter(r => r.studentId === filters.studentId);
    if (filters.studentIds && filters.studentIds.length > 0) result = result.filter(r => filters.studentIds!.includes(r.studentId));
    if (filters.status) result = result.filter(r => r.status === filters.status);
    if (filters.transactionType) result = result.filter(r => r.transactionType === filters.transactionType);
    if (filters.transactionId) result = result.filter(r => r.transactionId === filters.transactionId);
    if (filters.transactionReference) result = result.filter(r => r.transactionReference === filters.transactionReference);
    if (filters.requestReference) result = result.filter(r => r.requestReference === filters.requestReference);
    if (filters.requestedByUserId) result = result.filter(r => r.requestedByUserId === filters.requestedByUserId);
    if (filters.startDate) result = result.filter(r => new Date(r.requestedAt) >= new Date(filters.startDate!));
    if (filters.endDate) result = result.filter(r => new Date(r.requestedAt) <= new Date(filters.endDate!));
    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(
        r =>
          r.requestReference.toLowerCase().includes(q) ||
          r.transactionReference.toLowerCase().includes(q) ||
          r.studentName.toLowerCase().includes(q) ||
          r.admissionNumber.toLowerCase().includes(q) ||
          (r.reason && r.reason.toLowerCase().includes(q))
      );
    }
    return result.sort((a, b) => b.requestedAt.getTime() - a.requestedAt.getTime());
  }

  public async findActiveReversalRequestForTransaction(transactionId: string): Promise<TransactionReversalRequest | null> {
    return (
      Array.from(this.reversalRequests.values()).find(
        r => r.transactionId === transactionId && (r.status === 'PENDING_ADMIN_APPROVAL' || r.status === 'PROCESSING')
      ) || null
    );
  }
}

export class MongoDeletedStudentRepository implements IDeletedStudentRepository {
  public async getRetentionPolicy(schoolId: string): Promise<ArchiveRetentionPolicy | null> {
    const row = await ArchiveRetentionPolicyModel.findById(schoolId).lean();
    return row ? { schoolId, retentionDays: row.retentionDays, autoDeleteEnabled: row.autoDeleteEnabled,
      updatedAt: row.updatedAt?.toISOString(), updatedByUserId: row.updatedByUserId } : null;
  }
  public async saveRetentionPolicy(policy: ArchiveRetentionPolicy): Promise<void> {
    await ArchiveRetentionPolicyModel.findByIdAndUpdate(policy.schoolId, { $set: policy }, { upsert: true });
  }
  public async save(deletedStudent: DeletedStudent): Promise<void> {
    await DeletedStudentModel.findOneAndUpdate(
      { _id: deletedStudent.id },
      { ...deletedStudent.toJSON(), _id: deletedStudent.id },
      { upsert: true }
    );
  }

  public async findById(id: string): Promise<DeletedStudent | null> {
    const doc = await DeletedStudentModel.findById(id).lean();
    if (!doc) return null;
    return DeletedStudent.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findByStudentId(studentId: string): Promise<DeletedStudent | null> {
    const doc = await DeletedStudentModel.findOne({ studentId }).sort({ deletedAt: -1 }).lean();
    if (!doc) return null;
    return DeletedStudent.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findByAdmissionNumber(admissionNumber: string, schoolId?: string): Promise<DeletedStudent | null> {
    const query: any = { admissionNumber };
    if (schoolId) query.schoolId = schoolId;
    const doc = await DeletedStudentModel.findOne(query).sort({ deletedAt: -1 }).lean();
    if (!doc) return null;
    return DeletedStudent.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findAll(filters?: DeletedStudentFilterCriteria): Promise<DeletedStudent[]> {
    const query: any = {};
    if (filters?.schoolId) query.schoolId = filters.schoolId;
    if (filters?.gradeLevel) query.gradeLevel = filters.gradeLevel;
    if (filters?.search) {
      const searchRaw = filters.search.trim();
      const searchDigits = searchRaw.replace(/\D/g, '');
      const paddedAdm = searchDigits ? searchDigits.padStart(4, '0') : '';
      const orClauses: any[] = [
        { firstName: { $regex: searchRaw, $options: 'i' } },
        { lastName: { $regex: searchRaw, $options: 'i' } },
        { admissionNumber: { $regex: searchRaw, $options: 'i' } }
      ];
      if (paddedAdm) {
        orClauses.push({ admissionNumber: paddedAdm });
      }
      query.$or = orClauses;
    }
    const docs = await DeletedStudentModel.find(query).sort({ deletedAt: -1 }).lean();
    return docs.map((d: any) => DeletedStudent.create(d, d._id, d.createdAt, d.updatedAt));
  }

  public async delete(id: string): Promise<void> {
    await DeletedStudentModel.findByIdAndDelete(id);
  }
}

const StudentSponsorshipSchema = new Schema({
  _id: { type: String, required: true },
  schoolId: { type: String, required: true },
  studentId: { type: String, required: true, unique: true },
  admissionNumber: { type: String, required: true },
  studentName: { type: String, required: true },
  gradeLevel: { type: String, required: true },
  streamName: String,
  gender: String,
  sponsorshipType: { type: String, required: true },
  sponsorshipStatus: { type: String, default: 'ACTIVE' },
  coverage: { type: Schema.Types.Mixed, default: {} },
  sponsorName: { type: String, required: true },
  sponsorContact: String,
  termlySubsidyAmount: { type: Number, default: 0 },
  annualSubsidyAmount: { type: Number, default: 0 },
  startDate: { type: String, required: true },
  endDate: String,
  academicYearId: String,
  approvalReference: { type: String, required: true },
  approvedByUserId: { type: String, required: true },
  approvedByUserName: { type: String, required: true },
  reasonNotes: String,
  confidentialNotes: String
}, { timestamps: true });

const StudentSponsorshipModel = mongoose.models.StudentSponsorship || mongoose.model('StudentSponsorship', StudentSponsorshipSchema);

export class MongoStudentSponsorshipRepository implements IStudentSponsorshipRepository {
  public async save(sponsorship: StudentSponsorship): Promise<void> {
    await StudentSponsorshipModel.findOneAndUpdate(
      { _id: sponsorship.id },
      { ...sponsorship.toJSON(), _id: sponsorship.id },
      { upsert: true }
    );
  }

  public async update(sponsorship: StudentSponsorship): Promise<void> {
    await this.save(sponsorship);
  }

  public async findById(id: string): Promise<StudentSponsorship | null> {
    const doc = await StudentSponsorshipModel.findById(id).lean();
    if (!doc) return null;
    return StudentSponsorship.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findByStudentId(studentId: string): Promise<StudentSponsorship | null> {
    const doc = await StudentSponsorshipModel.findOne({ studentId }).lean();
    if (!doc) return null;
    return StudentSponsorship.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findByAdmissionNumber(admissionNumber: string, schoolId?: string): Promise<StudentSponsorship | null> {
    const query: any = { admissionNumber: new RegExp(`^${admissionNumber}$`, 'i') };
    if (schoolId) query.schoolId = schoolId;
    const doc = await StudentSponsorshipModel.findOne(query).lean();
    if (!doc) return null;
    return StudentSponsorship.create(doc as any, doc._id, doc.createdAt, doc.updatedAt);
  }

  public async findAll(filters?: SponsorshipFilterCriteria): Promise<StudentSponsorship[]> {
    const query: any = {};
    if (filters?.schoolId) query.schoolId = filters.schoolId;
    if (filters?.studentId) query.studentId = filters.studentId;
    if (filters?.gradeLevel) query.gradeLevel = filters.gradeLevel;
    if (filters?.sponsorshipType) query.sponsorshipType = filters.sponsorshipType;
    if (filters?.sponsorshipStatus) query.sponsorshipStatus = filters.sponsorshipStatus;
    if (filters?.academicYearId) query.academicYearId = filters.academicYearId;
    if (filters?.search) {
      const q = filters.search;
      query.$or = [
        { studentName: { $regex: q, $options: 'i' } },
        { admissionNumber: { $regex: q, $options: 'i' } },
        { approvalReference: { $regex: q, $options: 'i' } },
        { sponsorName: { $regex: q, $options: 'i' } }
      ];
    }
    const docs = await StudentSponsorshipModel.find(query).sort({ createdAt: -1 }).lean();
    return docs.map((d: any) => StudentSponsorship.create(d as any, d._id, d.createdAt, d.updatedAt));
  }

  public async delete(id: string): Promise<void> {
    await StudentSponsorshipModel.findByIdAndDelete(id);
  }

  public async getStats(schoolId?: string): Promise<SponsorshipStats> {
    const list = await this.findAll(schoolId ? { schoolId } : undefined);
    const byType: Record<string, number> = {};
    const byGrade: Record<string, number> = {};
    let totalTermlySubsidy = 0;
    let totalAnnualSubsidy = 0;
    let activeCount = 0;
    let suspendedCount = 0;
    let completedCount = 0;
    let lunchCoveredCount = 0;
    let tuitionCoveredCount = 0;

    for (const s of list) {
      byType[s.sponsorshipType] = (byType[s.sponsorshipType] || 0) + 1;
      byGrade[s.gradeLevel] = (byGrade[s.gradeLevel] || 0) + 1;

      if (s.sponsorshipStatus === SponsorshipStatus.ACTIVE) {
        activeCount++;
        totalTermlySubsidy += s.termlySubsidyAmount;
        totalAnnualSubsidy += s.annualSubsidyAmount;
      } else if (s.sponsorshipStatus === SponsorshipStatus.SUSPENDED) {
        suspendedCount++;
      } else if (s.sponsorshipStatus === SponsorshipStatus.COMPLETED) {
        completedCount++;
      }

      if (s.coverage.lunchCovered) lunchCoveredCount++;
      if (s.coverage.tuitionCovered) tuitionCoveredCount++;
    }

    return {
      totalSponsoredStudents: list.length,
      activeCount,
      suspendedCount,
      completedCount,
      totalTermlySubsidy,
      totalAnnualSubsidy,
      byType,
      byGrade,
      lunchCoveredCount,
      tuitionCoveredCount
    };
  }
}


