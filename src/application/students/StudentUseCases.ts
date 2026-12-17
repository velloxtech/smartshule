import { AcademicAccessService } from '../academic-features/AcademicAccessService';
import { normalizeAdmissionFamily } from './AdmissionFamily';
import { FormativeAssessment, SummativeAssessment, CBCReportCard } from '../../core/domain/cbc/CbcAssessment';
import { LunchEnrollment } from '../../core/domain/finance/LunchEnrollment';
import { AttendanceRegister } from '../../core/domain/attendance/Attendance';
import { EDiaryEntry } from '../../core/domain/ediary/EDiaryEntry';
import { StudentProgressPhoto } from '../../core/domain/media/StudentProgressPhoto';
import { ArchiveRetentionService } from '../archive/ArchiveRetentionService';
import { archiveExpiry } from '../../core/domain/user/ArchiveRetentionPolicy';
import {TeacherAssignmentAccess} from '../shared/TeacherAssignmentAccess';
import { loadUsersByIds } from '../shared/LoadUsersByIds';
import { assessmentResults } from '../../core/domain/cbc/AssessmentScore';
import { releasePreviousClassTeacherDuty } from '../shared/ClassTeacherAssignmentPolicy';
import { IStudentRepository, StudentFilterCriteria } from '../../core/ports/repositories/IStudentRepository';
import { IGuardianRepository, ITeacherRepository } from '../../core/ports/repositories/ITeacherRepository';
import { IUserRepository } from '../../core/ports/repositories/IUserRepository';
import { IAcademicRepository } from '../../core/ports/repositories/IAcademicRepository';
import { IFeeRepository } from '../../core/ports/repositories/IFeeRepository';
import { ICBCAssessmentRepository } from '../../core/ports/repositories/ICbcAssessmentRepository';
import { IAttendanceRepository } from '../../core/ports/repositories/ITimetableRepository';
import { ILunchFeeRepository } from '../../core/ports/repositories/ILunchFeeRepository';
import { IDeletedStudentRepository, DeletedStudentFilterCriteria } from '../../core/ports/repositories/IDeletedStudentRepository';
import { IComplaintRepository } from '../../core/ports/repositories/IComplaintRepository';
import { IEDiaryRepository } from '../../core/ports/repositories/IEDiaryRepository';
import { IMediaRepository } from '../../core/ports/repositories/IMediaRepository';
import { IStudentSponsorshipRepository } from '../../core/ports/repositories/IStudentSponsorshipRepository';
import { Student, StudentGender, CBCGradeLevel, StudentStatus, ParentDetails } from '../../core/domain/user/Student';
import { DeletedStudent, DeletedStudentLinkedData, ClearedPendingWork } from '../../core/domain/user/DeletedStudent';
import { Guardian, GuardianRelationship } from '../../core/domain/user/Guardian';
import { User, UserRole, UserStatus, isBillingAuthorizedRole } from '../../core/domain/user/User';
import { IdGenerator, NotFoundError, ConflictError, ValidationError, ForbiddenError } from '../../core/domain/shared/Errors';
import { IPasswordHasher } from '../../core/ports/services/IExternalServices';
import { StudentInvoice, InvoiceStatus, FeeStructure, FeeItem, Payment, PaymentStatus } from '../../core/domain/finance/Fee';
import { ClassRoom, EducationLevel } from '../../core/domain/academic/ClassRoom';
import { ClassTeacherAssignment } from '../../core/domain/academic/TeacherAssignment';
import { GuardianIdentityResolver } from '../shared/GuardianIdentityResolver';
import { PhoneUtils } from '../../infrastructure/utils/PhoneUtils';

export const CBC_GRADE_PROGRESSION: Record<CBCGradeLevel, CBCGradeLevel | 'GRADUATED'> = {
  [CBCGradeLevel.PLAYGROUP]: CBCGradeLevel.PP1,
  [CBCGradeLevel.PP1]: CBCGradeLevel.PP2,
  [CBCGradeLevel.PP2]: CBCGradeLevel.GRADE_1,
  [CBCGradeLevel.GRADE_1]: CBCGradeLevel.GRADE_2,
  [CBCGradeLevel.GRADE_2]: CBCGradeLevel.GRADE_3,
  [CBCGradeLevel.GRADE_3]: CBCGradeLevel.GRADE_4,
  [CBCGradeLevel.GRADE_4]: CBCGradeLevel.GRADE_5,
  [CBCGradeLevel.GRADE_5]: CBCGradeLevel.GRADE_6,
  [CBCGradeLevel.GRADE_6]: CBCGradeLevel.GRADE_7,
  [CBCGradeLevel.GRADE_7]: CBCGradeLevel.GRADE_8,
  [CBCGradeLevel.GRADE_8]: CBCGradeLevel.GRADE_9,
  [CBCGradeLevel.GRADE_9]: CBCGradeLevel.SENIOR_1,
  [CBCGradeLevel.SENIOR_1]: CBCGradeLevel.SENIOR_2,
  [CBCGradeLevel.SENIOR_2]: CBCGradeLevel.SENIOR_3,
  [CBCGradeLevel.SENIOR_3]: 'GRADUATED',
};

export type TeacherContinuityMode = 'FOLLOW_COHORT' | 'DESTINATION_DEFAULT' | 'LEAVE_PENDING';

export interface PromoteStudentDTO {
  targetGradeLevel?: CBCGradeLevel;
  targetAcademicYearId?: string;
  targetTermId?: string;
  targetClassroomId?: string;
  targetStreamId?: string;
  carryForwardBalance?: boolean;
  teacherContinuityMode?: TeacherContinuityMode;
}

export interface BulkPromoteStudentsDTO {
  studentIds: string[];
  targetGradeLevel?: CBCGradeLevel;
  targetAcademicYearId?: string;
  targetTermId?: string;
  targetClassroomId?: string;
  targetStreamId?: string;
  carryForwardBalance?: boolean;
  teacherContinuityMode?: TeacherContinuityMode;
}

export interface UserContext {
  userId: string;
  email: string;
  role: UserRole;
  schoolId?: string;
}

export interface RegisterStudentDTO {
  parentDetails?: Partial<ParentDetails>;
  primaryContact?: 'MOTHER' | 'FATHER' | 'OTHER';
  admissionNumber?: string;
  upiNumber?: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth: string;
  gender: StudentGender;
  gradeLevel: CBCGradeLevel;
  classroomId?: string;
  streamId?: string;
  schoolId: string;
  academicYearId: string;
  termId?: string;
  medicalConditions?: string;
  specialNeeds?: string;
  profilePhotoUrl?: string;
  createParentAccount?: boolean;
  sendWelcomeSms?: boolean;
  authorizeBilling?: boolean;
  admissionFee?: number;
  guardian?: {
    firstName: string;
    lastName: string;
    email?: string;
    phone: string;
    nationalId?: string;
    relationship: GuardianRelationship;
    emergencyContact: string;
    occupation?: string;
  };
}

export interface UpdateStudentDTO {
  admissionNumber?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  name?: string;
  gender?: StudentGender;
  dateOfBirth?: string;
  medicalConditions?: string;
  specialNeeds?: string;
  gradeLevel?: CBCGradeLevel;
  classroomId?: string;
  streamId?: string;
  academicYearId?: string;
  status?: StudentStatus;
  profilePhotoUrl?: string;
  upiNumber?: string;
  // Guardian & Contact details (editable by admin and parent, especially phone numbers)
  phone?: string;
  guardianPhone?: string;
  emergencyContact?: string;
  guardianEmail?: string;
  guardianName?: string;
  guardian?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    emergencyContact?: string;
    nationalId?: string;
    relationship?: GuardianRelationship;
    occupation?: string;
  };
}

export class StudentUseCases {
  public academicAccess?: AcademicAccessService;
  public readonly archiveRetention?: ArchiveRetentionService;
  constructor(
    private readonly studentRepository: IStudentRepository,
    private readonly guardianRepository: IGuardianRepository,
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly academicRepository?: IAcademicRepository,
    private readonly feeRepository?: IFeeRepository,
    private readonly CBCRepository?: ICBCAssessmentRepository,
    private readonly attendanceRepository?: IAttendanceRepository,
    private readonly lunchFeeRepository?: ILunchFeeRepository,
    private readonly deletedStudentRepository?: IDeletedStudentRepository,
    private readonly complaintRepository?: IComplaintRepository,
    private readonly ediaryRepository?: IEDiaryRepository,
    private readonly mediaRepository?: IMediaRepository,
    private readonly studentSponsorshipRepository?: IStudentSponsorshipRepository,
    private readonly teacherRepository?: ITeacherRepository
  ) {
    if (deletedStudentRepository) this.archiveRetention = new ArchiveRetentionService(deletedStudentRepository, studentRepository);
  }

  public async hasStudentBeenBilledAdmission(studentId: string): Promise<boolean> {
    if (!this.feeRepository) return false;
    try {
      const invoices = await this.feeRepository.findInvoices({ studentId });
      for (const inv of invoices) {
        if (Array.isArray(inv.items)) {
          for (const it of inv.items) {
            if (it.category === 'ADMISSION' || (it.name && it.name.toLowerCase().includes('admission'))) {
              return true;
            }
          }
        }
      }
    } catch {
      // ignore
    }
    return false;
  }

  public async registerStudent(dto: RegisterStudentDTO, requestingUser?: UserContext) {
    const { parentDetails, guardian } = normalizeAdmissionFamily(dto);
    dto = { ...dto, guardian };

    let admissionNumber: string;
    if (dto.admissionNumber && dto.admissionNumber.trim()) {
      admissionNumber = IdGenerator.formatAdmissionNumber(dto.admissionNumber);
    } else {
      const allStudents = await this.studentRepository.findAll({ schoolId: dto.schoolId });
      let deletedAdms: string[] = [];
      try {
        if (this.deletedStudentRepository) {
          const deleted = await this.deletedStudentRepository.findAll({ schoolId: dto.schoolId });
          deletedAdms = deleted.map(d => d.admissionNumber);
        }
      } catch {
        // ignore if not configured
      }
      const allKnown = [
        ...allStudents.map(s => s.admissionNumber),
        ...deletedAdms
      ];
      admissionNumber = IdGenerator.generateNextAdmissionNumber(allKnown);
    }

    const existing = await this.studentRepository.findByAdmissionNumber(admissionNumber, dto.schoolId);
    if (existing) {
      throw new ConflictError(`Student with admission number '${admissionNumber}' already exists.`);
    }

    const upiNumber = (dto.upiNumber && dto.upiNumber.trim() !== '') ? dto.upiNumber.trim() : undefined;
    if (upiNumber) {
      const existingUpi = await this.studentRepository.findByUpiNumber(upiNumber);
      if (existingUpi) {
        throw new ConflictError(`Student with UPI number '${upiNumber}' already exists.`);
      }
    }

    const guardianIds: string[] = [];
    let guardianUser: User | null = null;
    let isExistingParent = false;
    const shouldCreateAccount = dto.createParentAccount !== false;

    if (dto.guardian) {
      const guardianEmail = dto.guardian.email?.trim() ? dto.guardian.email.trim().toLowerCase() : undefined;
      const guardianPhone = dto.guardian.phone?.trim();

      // Check if user already exists for guardian by email or by phone
      if (guardianEmail) {
        guardianUser = await this.userRepository.findByEmail(guardianEmail);
      }
      if (!guardianUser && guardianPhone) {
        guardianUser = await this.userRepository.findByPhone(guardianPhone);
      }
      if (!guardianUser && guardianPhone) {
        const existingGuardian = await this.guardianRepository.findByPhone(guardianPhone);
        if (existingGuardian) {
          guardianUser = await this.userRepository.findById(existingGuardian.userId);
        }
      }

      isExistingParent = !!guardianUser;

      if (!guardianUser && shouldCreateAccount) {
        // Use Phone Number as default password for parent account (with National ID fallback), requiring password change on first login
        const parentDefaultPassword = guardianPhone || dto.guardian.nationalId?.trim() || process.env.DEFAULT_PARENT_PASSWORD || dto.admissionNumber || 'Parent@123';
        const defaultPasswordHash = await this.passwordHasher.hash(parentDefaultPassword);
        guardianUser = User.create(
          {
            email: guardianEmail,
            passwordHash: defaultPasswordHash,
            firstName: dto.guardian.firstName,
            lastName: dto.guardian.lastName,
            role: UserRole.GUARDIAN,
            phone: guardianPhone,
            status: UserStatus.ACTIVE,
            schoolId: dto.schoolId,
            mustChangePassword: true
          },
          IdGenerator.generate()
        );
        await this.userRepository.save(guardianUser);
      } else if (guardianUser) {
        let updated = false;
        if (guardianEmail && !guardianUser.email) {
          guardianUser.updateEmail(guardianEmail);
          updated = true;
        }
        if (guardianPhone && !guardianUser.phone) {
          guardianUser.updateProfile(undefined, undefined, guardianPhone);
          updated = true;
        }
        if (updated) {
          await this.userRepository.update(guardianUser);
        }
      }

      let guardian: Guardian | null = null;
      if (guardianUser) {
        guardian = await this.guardianRepository.findByUserId(guardianUser.id);
      }
      if (!guardian && guardianPhone) {
        guardian = await this.guardianRepository.findByPhone(guardianPhone);
      }

      if (!guardian) {
        guardian = Guardian.create(
          {
            userId: guardianUser ? guardianUser.id : IdGenerator.generate(),
            nationalId: dto.guardian.nationalId,
            occupation: dto.guardian.occupation,
            relationship: dto.guardian.relationship,
            emergencyContact: dto.guardian.emergencyContact,
            studentIds: []
          },
          IdGenerator.generate()
        );
        await this.guardianRepository.save(guardian);
      }

      guardianIds.push(guardian.id);
    }

    const studentId = IdGenerator.generate();

    // Verify classroom exists in database (or auto-provision if not found)
    let classroomId = dto.classroomId;
    if (this.academicRepository) {
      const classes = await this.academicRepository.findAllClasses(dto.schoolId);
      let matchedClass = dto.classroomId
        ? classes.find(c => c.id === dto.classroomId)
        : classes.find(c => c.gradeLevel === dto.gradeLevel);

      if (!matchedClass) {
        const gradeName = dto.gradeLevel.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        const educationLevel = ['PLAYGROUP', 'PP1', 'PP2'].includes(dto.gradeLevel)
          ? EducationLevel.PRE_PRIMARY
          : ['GRADE_1', 'GRADE_2', 'GRADE_3'].includes(dto.gradeLevel)
          ? EducationLevel.LOWER_PRIMARY
          : ['GRADE_4', 'GRADE_5', 'GRADE_6'].includes(dto.gradeLevel)
          ? EducationLevel.UPPER_PRIMARY
          : ['GRADE_7', 'GRADE_8', 'GRADE_9'].includes(dto.gradeLevel)
          ? EducationLevel.JUNIOR_SCHOOL
          : EducationLevel.SENIOR_SCHOOL;

        const newClass = ClassRoom.create(
          {
            name: gradeName,
            gradeLevel: dto.gradeLevel,
            educationLevel,
            schoolId: dto.schoolId || 'school-001'
          },
          IdGenerator.generate()
        );
        await this.academicRepository.saveClass(newClass);
        matchedClass = newClass;
      }
      classroomId = matchedClass.id;
    }

    let streamId = dto.streamId;
    if (!streamId && classroomId && this.academicRepository) {
      try {
        const streams = await this.academicRepository.findStreamsByClass(classroomId);
        if (streams && streams.length > 0) {
          streamId = streams[0].id;
        }
      } catch {}
    }

    const student = Student.create(
      {
        admissionNumber,
        upiNumber,
        firstName: dto.firstName,
        middleName: dto.middleName,
        lastName: dto.lastName,
        dateOfBirth: dto.dateOfBirth,
        gender: dto.gender,
        gradeLevel: dto.gradeLevel,
        classroomId,
        streamId: streamId || undefined,
        schoolId: dto.schoolId,
        academicYearId: dto.academicYearId,
        guardianIds,
        parentDetails,
        medicalConditions: dto.medicalConditions,
        specialNeeds: dto.specialNeeds,
        profilePhotoUrl: dto.profilePhotoUrl,
        status: StudentStatus.ACTIVE
      },
      studentId
    );

    await this.studentRepository.save(student);

    // Link student to guardian if created
    for (const gid of guardianIds) {
      const guardian = await this.guardianRepository.findById(gid);
      if (guardian) {
        guardian.linkStudent(student.id);
        await this.guardianRepository.update(guardian);
      }
    }

    // Billing authorization check:
    // Only Accounts, Headteacher, or School Admin accounts are authorized to bill students.
    // If authorizeBilling is explicitly false (e.g. data ingestion / import), we never bill.
    // If authorizeBilling is explicitly true, we verify the requesting user has an authorized role.
    // If authorizeBilling is undefined, we bill if the user has an authorized role or in unauthenticated test calls.
    const isBillingAuthorized = !requestingUser || isBillingAuthorizedRole(requestingUser.role);
    if (dto.authorizeBilling === true && requestingUser && !isBillingAuthorizedRole(requestingUser.role)) {
      throw new ForbiddenError(
        `Billing authorization denied. Only Accounts, Headteacher, or School Admin accounts are authorized to bill students (Role "${requestingUser.role}" is not authorized).`
      );
    }

    const shouldBillOnAdmission = dto.authorizeBilling !== false && isBillingAuthorized;

    // Look for the class fee structure and add invoice in full if authorized
    let createdInvoice: any = null;
    if (shouldBillOnAdmission && this.feeRepository) {
      try {
        const schoolId = student.schoolId || dto.schoolId || 'school-001';
        let academicYearId: string | undefined = student.academicYearId || dto.academicYearId;
        let termId: string | undefined = dto.termId;

        if (!academicYearId && this.academicRepository) {
          const currentYear = await this.academicRepository.findCurrentYear(schoolId);
          academicYearId = currentYear?.id;
        }
        if (!academicYearId) {
          academicYearId = `year-${new Date().getFullYear()}`;
        }

        if (!termId && this.academicRepository) {
          const currentTerm = await this.academicRepository.findCurrentTerm(academicYearId);
          termId = currentTerm?.id;
        }

        if (!termId) {
          termId = `term-${academicYearId}-t1`;
        }

        // Try exact match by gradeLevel, termId, academicYearId
        let feeStructure: FeeStructure | null = null;
        if (termId && academicYearId) {
          feeStructure = await this.feeRepository.findFeeStructure(student.gradeLevel, termId, academicYearId);
        }

        // Fallback to any fee structure matching this grade level in the school
        if (!feeStructure) {
          const allStructures = await this.feeRepository.findAllFeeStructures(schoolId);
          feeStructure = allStructures.find(fs => fs.gradeLevel === student.gradeLevel && (fs.termId === termId || fs.termId === 'ALL')) || null;
        }

        const termNum = termId.toLowerCase().includes('t2') || termId.toLowerCase().includes('term-2') ? 2 : (termId.toLowerCase().includes('t3') || termId.toLowerCase().includes('term-3') ? 3 : 1);

        // If no fee structure exists for this grade in the DB, create ratified Grace Seeds School termly fee structure
        if (!feeStructure) {
          const isUpperPrimary = ['GRADE_4', 'GRADE_5', 'GRADE_6'].includes(student.gradeLevel);
          const isLowerPrimary = ['GRADE_1', 'GRADE_2', 'GRADE_3'].includes(student.gradeLevel);
          const isPrePrimary = ['PLAYGROUP', 'PP1', 'PP2'].includes(student.gradeLevel);

          const gradeName = student.gradeLevel.replace('_', ' ');
          const tuitionTerm = isUpperPrimary ? 5700 : (isLowerPrimary ? 5000 : (isPrePrimary ? 4500 : 5000));
          const activityTerm = (isUpperPrimary || isLowerPrimary) ? 500 : (isPrePrimary ? 300 : 500);
          const assessmentTerm = 300;

          const defaultItems: FeeItem[] = [
            {
              id: IdGenerator.generate(),
              name: 'Tuition Fee',
              amount: tuitionTerm,
              category: 'TUITION',
              isOptional: false,
            },
          ];

          if (termNum !== 3) {
            defaultItems.push({
              id: IdGenerator.generate(),
              name: 'Activity Fee',
              amount: activityTerm,
              category: 'ACTIVITY',
              isOptional: false,
            });
          }

          defaultItems.push({
            id: IdGenerator.generate(),
            name: 'Assessment Fee',
            amount: assessmentTerm,
            category: 'ASSESSMENT',
            isOptional: false,
          });

          feeStructure = FeeStructure.create(
            {
              schoolId,
              academicYearId: academicYearId || `year-${new Date().getFullYear()}`,
              termId,
              gradeLevel: student.gradeLevel,
              title: `${gradeName} CBC Term ${termNum} Fee Schedule`,
              items: defaultItems,
              dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            },
            IdGenerator.generate()
          );

          await this.feeRepository.saveFeeStructure(feeStructure);
        }

        if (feeStructure) {
          const isWholeYearStructure = !feeStructure.termId || feeStructure.termId === 'ALL' || feeStructure.termId === 'ANNUAL';
          // A student invoice MUST always be attached to a concrete academic term in academic_terms (never 'ALL' or 'ANNUAL')
          let targetTermId = (termId && termId !== 'ALL' && termId !== 'ANNUAL')
            ? termId
            : (!isWholeYearStructure && feeStructure.termId ? feeStructure.termId : `term-${academicYearId}-t1`);

          // Ensure academicYearId matches the term's academic year for foreign key integrity
          let invoiceYear = academicYearId || `year-${new Date().getFullYear()}`;
          if (this.academicRepository) {
            try {
              const termObj = await this.academicRepository.findTermById(targetTermId);
              if (termObj?.academicYearId) {
                invoiceYear = termObj.academicYearId;
              }
            } catch {}
          }

          // Check if invoice already exists
          const existingInvoices = await this.feeRepository.findInvoices({
            studentId: student.id,
            termId: targetTermId,
            academicYearId: invoiceYear,
          });

          if (existingInvoices.length === 0) {
            const invoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
            const dueDate = feeStructure.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            const invoiceItems: FeeItem[] = [];

            if (isWholeYearStructure) {
              for (const it of feeStructure.items) {
                // Routine items: exclude admission fee from base loop; we attach it explicitly once if not previously billed
                if (it.category === 'ADMISSION' || (it.name && it.name.toLowerCase().includes('admission'))) {
                  continue;
                }
                let amt = Number(it.amount) || 0;
                if (it.termBreakdown) {
                  if (termNum === 1 && it.termBreakdown.term1 !== undefined) amt = Number(it.termBreakdown.term1);
                  else if (termNum === 2 && it.termBreakdown.term2 !== undefined) amt = Number(it.termBreakdown.term2);
                  else if (termNum === 3 && it.termBreakdown.term3 !== undefined) amt = Number(it.termBreakdown.term3);
                }

                if (amt > 0) {
                  invoiceItems.push({
                    id: IdGenerator.generate(),
                    name: it.name,
                    amount: amt,
                    category: it.category,
                    isOptional: it.isOptional,
                  });
                }
              }
            } else {
              for (const it of feeStructure.items) {
                // Exclude any existing admission item to prevent duplicate
                if (it.category === 'ADMISSION' || (it.name && it.name.toLowerCase().includes('admission'))) {
                  continue;
                }
                invoiceItems.push({
                  id: IdGenerator.generate(),
                  name: it.name,
                  amount: Number(it.amount) || 0,
                  category: it.category,
                  isOptional: it.isOptional,
                });
              }
            }

            // Check if student was ever billed admission fee before
            const alreadyBilledAdmission = await this.hasStudentBeenBilledAdmission(student.id);
            if (!alreadyBilledAdmission) {
              const admissionFeeAmount = dto.admissionFee !== undefined ? Number(dto.admissionFee) : 1500;
              if (admissionFeeAmount > 0) {
                invoiceItems.push({
                  id: IdGenerator.generate(),
                  name: 'Admission Fee',
                  amount: admissionFeeAmount,
                  category: 'ADMISSION',
                  isOptional: false,
                });
              }
            }

            const totalPayable = invoiceItems.reduce((sum, i) => sum + i.amount, 0);

            const invoice = StudentInvoice.create(
              {
                schoolId: student.schoolId,
                studentId: student.id,
                feeStructureId: feeStructure.id,
                academicYearId: invoiceYear,
                termId: targetTermId,
                invoiceNumber,
                items: invoiceItems.length > 0 ? invoiceItems : feeStructure.items,
                amountBilled: totalPayable > 0 ? totalPayable : feeStructure.totalAmount,
                discountAmount: 0,
                amountPayable: totalPayable > 0 ? totalPayable : feeStructure.totalAmount,
                amountPaid: 0,
                balance: totalPayable > 0 ? totalPayable : feeStructure.totalAmount,
                status: InvoiceStatus.UNPAID,
                dueDate,
              },
              IdGenerator.generate()
            );

            await this.feeRepository.saveInvoice(invoice);
            createdInvoice = invoice.toJSON();
          }
        }
      } catch (feeError) {
        console.error('[StudentUseCases] Error attaching class fee structure to admitted student:', feeError);
      }
    }

    return {
      ...student.toJSON(),
      feeBalance: createdInvoice ? createdInvoice.balance : 0,
      totalFee: createdInvoice ? createdInvoice.amountPayable : 0,
      guardian: dto.guardian ? {
        id: guardianIds[0],
        firstName: dto.guardian.firstName,
        lastName: dto.guardian.lastName,
        phone: dto.guardian.phone,
        email: dto.guardian.email,
        relationship: dto.guardian.relationship,
        nationalId: dto.guardian.nationalId,
        parentAccountCreated: shouldCreateAccount && !!guardianUser,
        isExistingParent: isExistingParent
      } : null,
      guardianName: dto.guardian ? `${dto.guardian.firstName} ${dto.guardian.lastName}` : undefined,
      guardianPhone: dto.guardian ? dto.guardian.phone : undefined,
      invoice: createdInvoice
    };
  }

  public async updateStudent(studentId: string, dto: UpdateStudentDTO, requestingUser?: UserContext & { isGuardianRoute?: boolean }) {
    const isParent = requestingUser?.role === UserRole.PARENT || requestingUser?.role === UserRole.GUARDIAN || Boolean(requestingUser?.isGuardianRoute);
    if (isParent && requestingUser) {
      const childIds = await this.getLinkedStudentIdsForUser(requestingUser.userId);
      if (!childIds.includes(studentId)) {
        throw new ForbiddenError('Access denied: You are only permitted to update details for your registered child.');
      }
    }

    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student', studentId);
    }

    if (requestingUser?.schoolId && student.schoolId !== requestingUser.schoolId) throw new ForbiddenError('School access denied.');
    if (!isParent && dto.status === StudentStatus.TRANSFERRED && !this.deletedStudentRepository)
      throw new ValidationError('Archive storage is required before transferring a learner.');

    const previousStatus = student.status;

    // 1. Resolve student name fields
    let firstName = dto.firstName;
    let lastName = dto.lastName;
    let middleName = dto.middleName;
    if (dto.name && (!firstName || !lastName)) {
      const parts = dto.name.trim().split(/\s+/);
      if (parts.length === 1) {
        firstName = parts[0];
      } else if (parts.length === 2) {
        firstName = parts[0];
        lastName = parts[1];
      } else if (parts.length >= 3) {
        firstName = parts[0];
        middleName = parts.slice(1, -1).join(' ');
        lastName = parts[parts.length - 1];
      }
    }

    // 2. Update Student demographic, medical and identifier profile
    student.updateProfile(
      firstName,
      middleName,
      lastName,
      dto.gender,
      dto.dateOfBirth,
      dto.medicalConditions,
      dto.specialNeeds,
      dto.upiNumber
    );

    if (dto.profilePhotoUrl !== undefined) {
      student.setProfilePhoto(dto.profilePhotoUrl);
    }

    // 3. Administrative changes (Grade, Stream, Status, Admission Number - Admin roles only)
    if (!isParent) {
      if (dto.admissionNumber !== undefined && dto.admissionNumber.trim() !== '') {
        const formattedAdm = IdGenerator.formatAdmissionNumber(dto.admissionNumber);
        if (formattedAdm !== student.admissionNumber) {
          const existing = await this.studentRepository.findByAdmissionNumber(formattedAdm, student.schoolId);
          if (existing && existing.id !== student.id) {
            throw new ConflictError(`Student with admission number '${formattedAdm}' already exists.`);
          }
          student.setAdmissionNumber(formattedAdm);

          if (this.studentSponsorshipRepository) {
            try {
              const sp = await this.studentSponsorshipRepository.findByStudentId(student.id);
              if (sp) {
                sp.updateDetails({
                  admissionNumber: formattedAdm,
                  studentName: student.fullName,
                  gradeLevel: student.gradeLevel,
                  gender: student.gender
                });
                await this.studentSponsorshipRepository.save(sp);
              }
            } catch {
              // ignore if sponsorship not found
            }
          }
        }
      }

      if (dto.gradeLevel || dto.classroomId || dto.streamId || dto.academicYearId) {
        student.promoteOrTransfer(
          dto.gradeLevel || student.gradeLevel,
          dto.classroomId || student.classroomId,
          dto.streamId !== undefined ? dto.streamId : student.streamId,
          dto.academicYearId || student.academicYearId
        );
      }

      if (dto.status) {
        student.setStatus(dto.status);
      }
    }

    await this.studentRepository.update(student);

    // 4. Update Guardian Details & Phone Numbers (Editable by both Admin and Parent)
    const guardians = await this.guardianRepository.findByStudentId(studentId);
    let targetGuardian = isParent && requestingUser
      ? (guardians.find(g => g.userId === requestingUser.userId) || await this.guardianRepository.findByUserId(requestingUser.userId))
      : guardians[0];

    if (!targetGuardian && student.guardianIds && student.guardianIds.length > 0) {
      targetGuardian = await this.guardianRepository.findById(student.guardianIds[0]);
    }

    const newPhone = dto.guardian?.phone || dto.guardianPhone || dto.phone;
    const newEmergencyContact = dto.guardian?.emergencyContact || dto.emergencyContact || newPhone;
    const newEmail = dto.guardian?.email || dto.guardianEmail;

    // Resolve guardian name if provided
    let guardianFirstName = dto.guardian?.firstName;
    let guardianLastName = dto.guardian?.lastName;
    if (dto.guardianName && (!guardianFirstName || !guardianLastName)) {
      const gParts = dto.guardianName.trim().split(/\s+/);
      guardianFirstName = gParts[0];
      guardianLastName = gParts.slice(1).join(' ') || gParts[0];
    }

    if (targetGuardian) {
      if (!targetGuardian.studentIds.includes(student.id)) {
        targetGuardian.linkStudent(student.id);
      }
      if (!student.guardianIds.includes(targetGuardian.id)) {
        student.addGuardian(targetGuardian.id);
        await this.studentRepository.update(student);
      }

      targetGuardian.updateDetails({
        emergencyContact: newEmergencyContact,
        nationalId: dto.guardian?.nationalId,
        occupation: dto.guardian?.occupation,
        relationship: dto.guardian?.relationship
      });
      await this.guardianRepository.update(targetGuardian);

      const guardianUser = await this.userRepository.findById(targetGuardian.userId);
      if (guardianUser) {
        guardianUser.updateProfile(
          guardianFirstName || guardianUser.firstName,
          guardianLastName || guardianUser.lastName,
          newPhone || guardianUser.phone
        );
        if (newEmail !== undefined) {
          const cleanEmail = newEmail.trim() ? newEmail.trim().toLowerCase() : undefined;
          guardianUser.updateEmail(cleanEmail);
        }
        await this.userRepository.update(guardianUser);
      }
    } else if (newPhone || guardianFirstName || dto.guardian) {
      // Provision guardian & user if none existed
      const parentUser = User.create(
        {
          email: newEmail?.trim() ? newEmail.trim().toLowerCase() : undefined,
          passwordHash: await this.passwordHasher.hash(newPhone || newEmergencyContact || 'Parent@123'),
          firstName: guardianFirstName || 'Parent',
          lastName: guardianLastName || student.lastName,
          role: UserRole.GUARDIAN,
          phone: newPhone || '+254700000000',
          status: UserStatus.ACTIVE,
          schoolId: student.schoolId
        },
        IdGenerator.generate()
      );
      await this.userRepository.save(parentUser);

      const newG = Guardian.create(
        {
          userId: parentUser.id,
          nationalId: dto.guardian?.nationalId,
          occupation: dto.guardian?.occupation,
          relationship: dto.guardian?.relationship || GuardianRelationship.MOTHER,
          emergencyContact: newEmergencyContact || newPhone || '+254700000000',
          studentIds: [student.id]
        },
        IdGenerator.generate()
      );
      await this.guardianRepository.save(newG);
      student.addGuardian(newG.id);
      await this.studentRepository.update(student);
      targetGuardian = newG;
    }

    // Retrieve fresh guardian data to return consistent shape
    const freshGuardians = await this.guardianRepository.findByStudentId(studentId);
    let primaryG = targetGuardian || freshGuardians[0] || null;
    let primaryU = primaryG ? await this.userRepository.findById(primaryG.userId) : null;

    let archivedId: string | undefined;
    if (!isParent && student.status === StudentStatus.TRANSFERRED) {
      try {
        const result = await this.deleteStudent(student.id, { deletedByUserId: requestingUser?.userId, reason: 'Transferred to another school' });
        archivedId = result.deletedStudent.id;
      } catch (error) {
        // A storage failure before snapshot creation must not leave a learner marked transferred.
        // If a snapshot exists, keep the isolated state so Restore can recover any partial cleanup.
        if (this.deletedStudentRepository && !await this.deletedStudentRepository.findByStudentId(student.id)) {
          student.setStatus(previousStatus);
          await this.studentRepository.update(student);
        }
        throw error;
      }
    }

    return {
      ...student.toJSON(),
      archived: Boolean(archivedId),
      archivedId,
      guardian: primaryG ? {
        id: primaryG.id,
        firstName: primaryU?.firstName,
        lastName: primaryU?.lastName,
        phone: primaryU?.phone,
        email: primaryU?.email,
        emergencyContact: primaryG.emergencyContact,
        relationship: primaryG.relationship,
        nationalId: primaryG.nationalId
      } : null,
      guardianName: primaryU ? `${primaryU.firstName} ${primaryU.lastName}` : (dto.guardianName || 'Parent / Guardian'),
      guardianPhone: newPhone || primaryU?.phone || primaryG?.emergencyContact || 'N/A'
    };
  }

  public async getLinkedStudentIdsForUser(userId: string): Promise<string[]> {
    const res = await GuardianIdentityResolver.resolveLinkedStudentIdsForUser({
      userId,
      guardianRepository: this.guardianRepository,
      studentRepository: this.studentRepository,
      userRepository: this.userRepository
    });
    return res.studentIds;
  }

  private async hydrateStudentAcademicMetadata(
    studentJson: any,
    classCache?: Map<string, any>,
    streamCache?: Map<string, any>,
    yearCache?: Map<string, any>
  ): Promise<any> {
    let className = studentJson.className;
    let streamName = studentJson.streamName;
    let academicYearName = studentJson.academicYearName || studentJson.academicYear;

    if (this.academicRepository) {
      if (!className && studentJson.classroomId) {
        try {
          if (classCache && classCache.has(studentJson.classroomId)) {
            className = classCache.get(studentJson.classroomId)?.name;
          } else {
            const cls = await this.academicRepository.findClassById(studentJson.classroomId);
            if (cls) {
              className = cls.name;
              if (classCache) classCache.set(studentJson.classroomId, cls);
            }
          }
        } catch {}
      }

      // If classroomId was missing on student, resolve from gradeLevel
      if (!className && !studentJson.classroomId && studentJson.gradeLevel) {
        try {
          const classes = await this.academicRepository.findAllClasses(studentJson.schoolId);
          const matched = classes.find(c => c.gradeLevel === studentJson.gradeLevel);
          if (matched) {
            studentJson.classroomId = matched.id;
            className = matched.name;
            if (classCache) classCache.set(matched.id, matched);
          }
        } catch {}
      }

      if (!streamName && studentJson.streamId) {
        try {
          if (streamCache && streamCache.has(studentJson.streamId)) {
            streamName = streamCache.get(studentJson.streamId)?.name;
          } else {
            const str = await this.academicRepository.findStreamById(studentJson.streamId);
            if (str) {
              streamName = str.name;
              if (streamCache) streamCache.set(studentJson.streamId, str);
            }
          }
        } catch {}
      }

      // If streamId was missing on student, resolve default stream from classroomId
      if (!streamName && !studentJson.streamId && studentJson.classroomId) {
        try {
          const streams = await this.academicRepository.findStreamsByClass(studentJson.classroomId);
          if (streams && streams.length > 0) {
            studentJson.streamId = streams[0].id;
            streamName = streams[0].name;
            if (streamCache) streamCache.set(streams[0].id, streams[0]);
          }
        } catch {}
      }

      if (!academicYearName && studentJson.academicYearId) {
        try {
          if (yearCache && yearCache.has(studentJson.academicYearId)) {
            academicYearName = yearCache.get(studentJson.academicYearId)?.name;
          } else {
            const yr = await this.academicRepository.findYearById(studentJson.academicYearId);
            if (yr) {
              academicYearName = yr.name;
              if (yearCache) yearCache.set(studentJson.academicYearId, yr);
            }
          }
        } catch {}
      }
    }

    // Fallbacks if not found in repository
    if (!className && studentJson.gradeLevel) {
      const upper = String(studentJson.gradeLevel).toUpperCase().trim();
      if (upper === 'PP1' || upper === 'PRE_PRIMARY_1') {
        className = 'PP1';
      } else if (upper === 'PP2' || upper === 'PRE_PRIMARY_2') {
        className = 'PP2';
      } else if (upper === 'PLAYGROUP') {
        className = 'Playgroup';
      } else {
        const g = upper.replace(/_/g, ' ');
        className = (g.charAt(0) + g.slice(1).toLowerCase()).replace(/pp([12])/i, 'PP$1').replace(/grade\s*(\d+)/i, 'Grade $1');
      }
    }

    if (!streamName && studentJson.streamId) {
      const sid = String(studentJson.streamId);
      const match = sid.match(/stream-[^-]+-([a-zA-Z0-9]+)/i);
      if (match && match[1]) {
        streamName = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase() + ' Stream';
      } else if (!sid.startsWith('cls-') && !sid.startsWith('stream-') && sid.length <= 15) {
        streamName = sid;
      }
    }

    if (!academicYearName && studentJson.academicYearId) {
      const yid = String(studentJson.academicYearId);
      const match = yid.match(/(20\d{2})/);
      academicYearName = match ? match[1] : '2026';
    }

    return {
      ...studentJson,
      className: className || undefined,
      streamName: streamName || undefined,
      academicYearName: academicYearName || '2026',
      academicYear: academicYearName || '2026',
    };
  }

  private resolveBackendLearningAreaName(idOrName: string): string {
    if (!idOrName) return 'Core Learning Area';
    const clean = idOrName.toUpperCase();
    if (clean.includes('CREATIVE') || clean.includes('CREA') || clean.includes('CRA')) return 'Creative Arts Activities';
    if (clean.includes('READING') || clean.includes('REA') || clean.includes('LITERACY')) return 'English Reading Activities';
    if (clean.includes('KUSOMA') || clean.includes('WKU') || clean.includes('KUSO')) return 'Kusoma Activities';
    if (clean.includes('ENVIRONMENT') || clean.includes('SENV') || clean.includes('ENVI')) return 'Environmental Activities';
    if (clean.includes('ENG')) return 'English Language Activities';
    if (clean.includes('KIS')) return 'Kiswahili Language Activities';
    if (clean.includes('MAT')) return 'Mathematical Activities';
    if (clean.includes('CRE') || clean.includes('RELIGIOUS')) return 'Christian Religious Education';
    if (clean.includes('SCI')) return 'Science and Technology';
    if (clean.includes('SST') || clean.includes('SOC')) return 'Social Studies';
    if (clean.includes('AGR')) return 'Agriculture & Nutrition';
    if (clean.includes('PRET')) return 'Pre-Technical Studies';
    if (clean.includes('HLTH')) return 'Health Education';
    if (clean.includes('BUS')) return 'Business Studies';
    if (clean.includes('COMP')) return 'Computer Science';
    return idOrName.replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  private async getTeacherAssignments(userId: string): Promise<{
    teacherId: string;
    isClassTeacherFor: (classRoomId?: string, streamId?: string) => boolean;
    isSubjectTeacherFor: (classRoomId?: string, streamId?: string) => boolean;
    assignedClassroomIds: Set<string>;
    assignedStreamIds: Set<string>;
    allAssignedIds: Set<string>;
  }> {
    const emptyResult = {
      teacherId: '',
      isClassTeacherFor: () => false,
      isSubjectTeacherFor: () => false,
      assignedClassroomIds: new Set<string>(),
      assignedStreamIds: new Set<string>(),
      allAssignedIds: new Set<string>()
    };

    if (!this.teacherRepository) return emptyResult;
    let teacher = await this.teacherRepository.findByUserId(userId);
    if (!teacher) {
      teacher = await this.teacherRepository.findById(userId);
    }
    if (!teacher) return emptyResult;

    const assignedClassroomIds = new Set<string>();
    const assignedStreamIds = new Set<string>();
    const classTeacherClassroomIds = new Set<string>();
    const classTeacherStreamIds = new Set<string>();
    const subjectTeacherClassroomIds = new Set<string>();
    const subjectTeacherStreamIds = new Set<string>();

    for (const sid of teacher.assignedClassStreamIds || []) {
      assignedStreamIds.add(sid);
      classTeacherStreamIds.add(sid);
    }

    if (this.academicRepository) {
      try {
        const ctas = await this.academicRepository.findClassTeacherAssignments({
          teacherId: teacher.id,
          isActive: true
        });
        for (const a of ctas) {
          if (a.classRoomId) {
            assignedClassroomIds.add(a.classRoomId);
            classTeacherClassroomIds.add(a.classRoomId);
          }
          if (a.streamId) {
            assignedStreamIds.add(a.streamId);
            classTeacherStreamIds.add(a.streamId);
          }
        }
      } catch {}

      try {
        const stas = await this.academicRepository.findSubjectTeacherAssignments({
          teacherId: teacher.id,
          isActive: true
        });
        for (const s of stas) {
          if (s.classRoomId) {
            assignedClassroomIds.add(s.classRoomId);
            subjectTeacherClassroomIds.add(s.classRoomId);
          }
          if (s.streamId) {
            assignedStreamIds.add(s.streamId);
            subjectTeacherStreamIds.add(s.streamId);
          }
        }
      } catch {}
    }

    const allAssignedIds = new Set<string>([...assignedClassroomIds, ...assignedStreamIds]);

    const isClassTeacherFor = (classRoomId?: string, streamId?: string) => {
      if (streamId && classTeacherStreamIds.has(streamId)) return true;
      if (classRoomId && classTeacherClassroomIds.has(classRoomId)) return true;
      return false;
    };

    const isSubjectTeacherFor = (classRoomId?: string, streamId?: string) => {
      if (streamId && subjectTeacherStreamIds.has(streamId)) return true;
      if (classRoomId && subjectTeacherClassroomIds.has(classRoomId)) return true;
      return false;
    };

    return {
      teacherId: teacher.id,
      isClassTeacherFor,
      isSubjectTeacherFor,
      assignedClassroomIds,
      assignedStreamIds,
      allAssignedIds
    };
  }

  public async getStudentById(studentId: string, requestingUser?: UserContext & { isGuardianRoute?: boolean }) {
    const isParent = requestingUser?.role === UserRole.PARENT || requestingUser?.role === UserRole.GUARDIAN || Boolean(requestingUser?.isGuardianRoute);
    if (isParent && requestingUser) {
      const childIds = await this.getLinkedStudentIdsForUser(requestingUser.userId);
      if (!childIds.includes(studentId)) {
        throw new ForbiddenError('Access denied: You are only permitted to view details for your registered child.');
      }
    }

    const isTeacher = requestingUser?.role === UserRole.TEACHER;
    let teacherInfo: any = null;
    if (isTeacher && requestingUser) {
      teacherInfo = await this.getTeacherAssignments(requestingUser.userId);
    }

    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student', studentId);
    }

    if (isTeacher && teacherInfo) {
      const streamMatch = student.streamId && (teacherInfo.assignedStreamIds.has(student.streamId) || teacherInfo.allAssignedIds.has(student.streamId));
      const classMatch = student.classroomId && (teacherInfo.assignedClassroomIds.has(student.classroomId) || teacherInfo.allAssignedIds.has(student.classroomId));
      if (!streamMatch && !classMatch) {
        throw new ForbiddenError('Access denied: You are not assigned to this learner\'s class or subjects.');
      }
    }

    if(isTeacher && requestingUser) {
      if(!this.academicRepository||!this.teacherRepository||!await new TeacherAssignmentAccess(this.academicRepository,this.teacherRepository).canClassTeacher(requestingUser,{schoolId:student.schoolId,classRoomId:student.classroomId,streamId:student.streamId}))throw new ForbiddenError('Learners and guardians are available only to the assigned class teacher.');
    }

    const guardiansByStudentId = await this.guardianRepository.findByStudentId(studentId);
    const guardiansList = [...guardiansByStudentId];
    for (const gid of student.guardianIds || []) {
      if (!guardiansList.some(g => g.id === gid)) {
        const g = await this.guardianRepository.findById(gid);
        if (g) guardiansList.push(g);
      }
    }

    const guardianDetails = await Promise.all(
      guardiansList.map(async g => {
        const u = await this.userRepository.findById(g.userId);
        return {
          ...g.toJSON(),
          user: u ? u.toJSON() : null
        };
      })
    );

    const primaryG = guardianDetails[0] || null;
    const gPhone = primaryG?.user?.phone || primaryG?.emergencyContact || undefined;
    const gName = primaryG?.user ? `${primaryG.user.firstName} ${primaryG.user.lastName}` : undefined;

    const studentWithAcademics = await this.hydrateStudentAcademicMetadata(student.toJSON());

    let sponsorshipJson: any = null;
    if (this.studentSponsorshipRepository) {
      try {
        const sp = await this.studentSponsorshipRepository.findByStudentId(studentId);
        if (sp && sp.sponsorshipStatus === 'ACTIVE') {
          sponsorshipJson = sp.toJSON();
        }
      } catch {}
    }

    const isClassTeacher = isTeacher && teacherInfo ? teacherInfo.isClassTeacherFor(student.classroomId, student.streamId) : true;
    if (isTeacher && !isClassTeacher) {
      studentWithAcademics.parentDetails = undefined;
      if (primaryG) {
        primaryG.nationalId = undefined;
      }
      for (const gd of guardianDetails) {
        gd.nationalId = undefined;
      }
    }

    return {
      ...studentWithAcademics,
      feeBalance: (isTeacher && !isClassTeacher) ? null : (sponsorshipJson ? 0 : (studentWithAcademics.feeBalance ?? 0)),
      isSponsored: (isTeacher && !isClassTeacher) ? false : !!sponsorshipJson,
      sponsorship: (isTeacher && !isClassTeacher) ? null : sponsorshipJson,
      guardian: primaryG ? {
        id: primaryG.id,
        firstName: primaryG.user?.firstName,
        lastName: primaryG.user?.lastName,
        phone: primaryG.user?.phone,
        email: primaryG.user?.email,
        emergencyContact: primaryG.emergencyContact,
        relationship: primaryG.relationship,
        nationalId: (isTeacher && !isClassTeacher) ? undefined : primaryG.nationalId
      } : null,
      guardianName: gName,
      guardianPhone: gPhone,
      guardians: guardianDetails
    };
  }

  public async listAssessmentRoster(filters:StudentFilterCriteria & {requestingUser?:UserContext;termId?:string;learningAreaId?:string}={}) {
    const actor=filters.requestingUser;
    if(!actor||!['TEACHER','ADMIN','SCHOOL_ADMIN','SUPER_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER'].includes(actor.role||''))throw new ForbiddenError('Teaching roster access denied.');
    if(!actor.schoolId||filters.schoolId&&filters.schoolId!==actor.schoolId)throw new ForbiddenError('School access denied.');
    if(!this.academicRepository||!this.teacherRepository)throw new ForbiddenError('Teaching assignments cannot be verified.');
    const access=new TeacherAssignmentAccess(this.academicRepository,this.teacherRepository);
    const students=await this.studentRepository.findAll({...filters,schoolId:actor.schoolId});const result=[];
    const scopeCache=new Map<string,Promise<boolean>>();
    for(const student of students){const scope={schoolId:student.schoolId,classRoomId:student.classroomId,streamId:student.streamId,academicYearId:filters.academicYearId,termId:filters.termId,learningAreaId:filters.learningAreaId};const key=JSON.stringify(scope);if(!scopeCache.has(key))scopeCache.set(key,access.can(actor,scope));if(!await scopeCache.get(key))continue;
      const row=student.toJSON();result.push({id:row.id,firstName:row.firstName,middleName:row.middleName,lastName:row.lastName,fullName:row.fullName,admissionNumber:row.admissionNumber,gender:row.gender,gradeLevel:row.gradeLevel,classroomId:row.classroomId,classRoomId:row.classroomId,streamId:row.streamId,status:row.status});
    }return result;
  }

  public async listStudents(filters?: StudentFilterCriteria & { requestingUser?: UserContext }) {
    const isParent = filters?.requestingUser?.role === UserRole.PARENT || filters?.requestingUser?.role === UserRole.GUARDIAN;
    const isTeacher = filters?.requestingUser?.role === UserRole.TEACHER;
    let teacherInfo: any = null;
    let students: Student[];

    if (isParent && filters?.requestingUser) {
      const childIds = await this.getLinkedStudentIdsForUser(filters.requestingUser.userId);
      if (childIds.length === 0) {
        return [];
      }
      students = await this.studentRepository.findByIds(childIds);
    } else if (isTeacher && filters?.requestingUser) {
      teacherInfo = await this.getTeacherAssignments(filters.requestingUser.userId);
      const allStudents = await this.studentRepository.findAll(filters);
      const directoryAccess=this.academicRepository&&this.teacherRepository?new TeacherAssignmentAccess(this.academicRepository,this.teacherRepository):null;
      students=[];const scopeCache=new Map<string,Promise<boolean>>();
      for(const student of allStudents){if(!directoryAccess)continue;const scope={schoolId:student.schoolId,classRoomId:student.classroomId,streamId:student.streamId,academicYearId:filters.academicYearId};const key=JSON.stringify(scope);if(!scopeCache.has(key))scopeCache.set(key,directoryAccess.canClassTeacher(filters.requestingUser,scope));if(await scopeCache.get(key))students.push(student);}
    } else {
      students = await this.studentRepository.findAll(filters);
    }

    if (students.length === 0) return [];

    const allGuardians = this.guardianRepository.findForStudents
      ? await this.guardianRepository.findForStudents(students.map(s => s.id), students.flatMap(s => s.guardianIds || []))
      : await this.guardianRepository.findAll();
    const guardianMap = new Map<string, any>();
    const studentToGuardiansMap = new Map<string, any[]>();

    for (const g of allGuardians) {
      guardianMap.set(g.id, g);
      for (const stId of g.studentIds || []) {
        if (!studentToGuardiansMap.has(stId)) {
          studentToGuardiansMap.set(stId, []);
        }
        studentToGuardiansMap.get(stId)!.push(g);
      }
    }

    const userCache = new Map<string, any>();
    try {
      const usersList = await loadUsersByIds(this.userRepository, allGuardians.map(g => g.userId));
      for (const guardian of allGuardians) userCache.set(guardian.userId, null);
      for (const u of usersList.values()) {
        userCache.set(u.id, u.toJSON());
      }
    } catch {}

    const getUser = async (userId: string) => {
      if (!userId) return null;
      if (userCache.has(userId)) return userCache.get(userId);
      const u = await this.userRepository.findById(userId);
      const json = u ? u.toJSON() : null;
      userCache.set(userId, json);
      return json;
    };

    const classCache = new Map<string, any>();
    const streamCache = new Map<string, any>();
    const yearCache = new Map<string, any>();

    if (this.academicRepository) {
      try {
        const [classes, streams, years] = await Promise.all([
          this.academicRepository.findAllClasses().catch(() => []),
          this.academicRepository.findAllStreams().catch(() => []),
          this.academicRepository.findAllYears().catch(() => [])
        ]);
        for (const c of classes) classCache.set(c.id, c);
        for (const s of streams) streamCache.set(s.id, s);
        for (const y of years) yearCache.set(y.id, y);
      } catch {}
    }

    // Load fee balances for students if fee repository is available
    const studentFeeMap = new Map<string, { balance: number; billed: number; paid: number; priorArrears: number }>();
    let currentTermId = '';

    if (this.feeRepository) {
      try {
        if (this.academicRepository) {
          try {
            const activeYear = await this.academicRepository.findCurrentYear();
            if (activeYear) {
              const terms = await this.academicRepository.findTermsByYear(activeYear.id);
              const activeTerm = terms.find(t => t.isCurrent) || terms[0];
              if (activeTerm) {
                currentTermId = activeTerm.id;
              }
            }
          } catch {}
        }

        const studentIds = students.map(s => s.id);
        const invoices = await this.feeRepository.findInvoices({
          studentIds: studentIds.length > 1 ? studentIds : undefined,
          studentId: studentIds.length === 1 ? studentIds[0] : undefined
        });

        const invoicesByStudent = new Map<string, any[]>();
        for (const inv of invoices) {
          if (inv.status === InvoiceStatus.CARRIED_FORWARD) continue;
          const list = invoicesByStudent.get(inv.studentId) || [];
          list.push(inv);
          invoicesByStudent.set(inv.studentId, list);
        }

        for (const [studentId, invs] of invoicesByStudent.entries()) {
          // Identify primary fee invoice: prefer current term's regular fee invoice, or latest non-manual invoice
          const currentInv =
            invs.find(i => i.termId === currentTermId && i.feeStructureId !== 'MANUAL_ARREARS' && !i.invoiceNumber.includes('ARR')) ||
            invs.find(i => i.feeStructureId !== 'MANUAL_ARREARS' && !i.invoiceNumber.includes('ARR')) ||
            invs[0];

          let billed = 0;
          let priorArrears = 0;
          let paid = 0;
          let balance = 0;

          if (currentInv) {
            let termItemsSum = 0;
            let cfArrears = 0;

            if (Array.isArray(currentInv.items) && currentInv.items.length > 0) {
              for (const it of currentInv.items) {
                const itAmt = Number(it.amount) || 0;
                const itName = (it.name || '').toLowerCase();
                const isArrear =
                  itName.includes('arrear') ||
                  itName.includes('carried forward') ||
                  itName.includes('previous balance');
                if (isArrear) {
                  cfArrears += itAmt;
                } else {
                  termItemsSum += itAmt;
                }
              }
            } else {
              termItemsSum = Number(currentInv.amountPayable) || Number(currentInv.amountBilled) || 0;
            }

            billed = Math.round(termItemsSum * 100) / 100;
            priorArrears += Math.round(cfArrears * 100) / 100;
            paid += Number(currentInv.amountPaid) || 0;
            balance += Number(currentInv.balance) || 0;

            // Secondary invoices (manual arrears or older unpaid invoices)
            for (const other of invs) {
              if (other.id === currentInv.id) continue;
              const isManualArrear =
                other.feeStructureId === 'MANUAL_ARREARS' ||
                other.invoiceNumber.includes('ARR') ||
                other.invoiceNumber.toLowerCase().includes('arrear');

              if (isManualArrear) {
                const payable = Number(other.amountPayable) || Number(other.amountBilled) || 0;
                priorArrears += Math.round(payable * 100) / 100;
                paid += Number(other.amountPaid) || 0;
                balance += Number(other.balance) || 0;
              } else if (Number(other.balance) > 0) {
                priorArrears += Math.round(Number(other.balance) * 100) / 100;
                balance += Number(other.balance) || 0;
              }
            }
          }

          studentFeeMap.set(studentId, {
            balance: Math.round(balance * 100) / 100,
            billed: Math.round(billed * 100) / 100,
            paid: Math.round(paid * 100) / 100,
            priorArrears: Math.round(priorArrears * 100) / 100
          });
        }
      } catch {}
    }

    // Load active sponsorships if repository is available
    const sponsorshipMap = new Map<string, any>();
    if (this.studentSponsorshipRepository) {
      try {
        const sponsorships = await this.studentSponsorshipRepository.findAll();
        for (const sp of sponsorships) {
          if (sp.sponsorshipStatus === 'ACTIVE') {
            sponsorshipMap.set(sp.studentId, sp);
          }
        }
      } catch {}
    }

    const hydrated = await Promise.all(
      students.map(async s => {
        const studentJson = await this.hydrateStudentAcademicMetadata(s.toJSON(), classCache, streamCache, yearCache);
        const linkedGuardians: any[] = [];

        // 1. Check student.guardianIds
        for (const gid of s.guardianIds || []) {
          const g = guardianMap.get(gid);
          if (g && !linkedGuardians.some(x => x.id === g.id)) {
            linkedGuardians.push(g);
          }
        }

        // 2. Check guardian.studentIds reverse lookup
        const reverseLinked = studentToGuardiansMap.get(s.id) || [];
        for (const g of reverseLinked) {
          if (!linkedGuardians.some(x => x.id === g.id)) {
            linkedGuardians.push(g);
          }
        }

        const guardianDetails = await Promise.all(
          linkedGuardians.map(async g => {
            const user = await getUser(g.userId);
            return {
              ...g.toJSON(),
              user
            };
          })
        );

        const primaryGuardian = guardianDetails[0] || null;
        const guardianSummary = primaryGuardian
          ? {
              id: primaryGuardian.id,
              userId: primaryGuardian.userId,
              firstName: primaryGuardian.user?.firstName || '',
              lastName: primaryGuardian.user?.lastName || '',
              phone: primaryGuardian.emergencyContact || primaryGuardian.user?.phone || '',
              email: primaryGuardian.user?.email || '',
              relationship: primaryGuardian.relationship,
              nationalId: primaryGuardian.nationalId
            }
          : null;

        const gName = primaryGuardian?.user
          ? `${primaryGuardian.user.firstName} ${primaryGuardian.user.lastName}`
          : undefined;
        const gPhone = primaryGuardian?.emergencyContact || primaryGuardian?.user?.phone || undefined;

        const sp = sponsorshipMap.get(s.id) || null;

        const feeInfo = studentFeeMap.get(s.id) || { balance: 0, billed: 0, paid: 0, priorArrears: 0 };

        // Invoices are the single authoritative source of truth for billed fees and balances.
        // Fee structures define what can be charged, but only invoices establish what a learner has actually been billed.
        // If a student has no invoices generated for this term, billed fees are 0.
        const hasInvoices = (feeInfo.billed > 0 || feeInfo.priorArrears > 0 || feeInfo.paid > 0);
        const isUnbilled = !sp && !hasInvoices;

        const totalDue = sp ? 0 : Math.round((feeInfo.billed + feeInfo.priorArrears) * 100) / 100;
        const overpayment = !sp && feeInfo.paid > totalDue ? Math.round((feeInfo.paid - totalDue) * 100) / 100 : 0;
        const arrearsDue = !sp && feeInfo.paid < totalDue ? Math.round((totalDue - feeInfo.paid) * 100) / 100 : 0;
        const balance = sp ? 0 : (overpayment > 0 ? -overpayment : arrearsDue);

        const isClassTeacher = isTeacher && teacherInfo ? teacherInfo.isClassTeacherFor(s.classroomId, s.streamId) : true;
        if (isTeacher && !isClassTeacher) {
          studentJson.parentDetails = undefined;
          if (guardianSummary) {
            guardianSummary.nationalId = undefined;
          }
          for (const gd of guardianDetails) {
            gd.nationalId = undefined;
          }
          return {
            ...studentJson,
            feeBalance: null,
            totalFee: null,
            totalPaid: null,
            creditBalance: null,
            priorArrears: null,
            totalDue: null,
            arrearsDue: null,
            balance: null,
            isSponsored: false,
            sponsorship: null,
            hasInvoices: false,
            isUnbilled: true,
            guardian: guardianSummary,
            guardians: guardianDetails,
            guardianName: gName,
            guardianPhone: gPhone,
            emergencyContactName: gName,
            emergencyContactPhone: gPhone
          };
        }

        return {
          ...studentJson,
          feeBalance: balance,
          totalFee: sp ? 0 : feeInfo.billed,
          totalPaid: sp ? 0 : feeInfo.paid,
          creditBalance: sp ? 0 : overpayment,
          priorArrears: sp ? 0 : feeInfo.priorArrears,
          totalDue: sp ? 0 : totalDue,
          arrearsDue: sp ? 0 : arrearsDue,
          balance: balance,
          hasInvoices: hasInvoices,
          isUnbilled: isUnbilled,
          isSponsored: !!sp,
          sponsorship: sp ? (typeof sp.toJSON === 'function' ? sp.toJSON() : sp) : null,
          guardian: guardianSummary,
          guardians: guardianDetails,
          guardianName: gName,
          guardianPhone: gPhone,
          emergencyContactName: gName,
          emergencyContactPhone: gPhone
        };
      })
    );

    return hydrated;
  }

  public async linkGuardianToStudent(studentId: string, guardianId: string) {
    const student = await this.studentRepository.findById(studentId);
    if (!student) throw new NotFoundError('Student', studentId);

    let guardian = await this.guardianRepository.findById(guardianId);
    if (!guardian) {
      guardian = await this.guardianRepository.findByUserId(guardianId);
    }
    if (!guardian) {
      const allG = await this.guardianRepository.findAll();
      guardian = allG.find(g => g.userId === guardianId) || null;
    }
    if (!guardian) {
      // If guardianId belongs to an existing User (e.g. registered parent account)
      const user = await this.userRepository.findById(guardianId);
      if (user) {
        guardian = Guardian.create(
          {
            userId: user.id,
            nationalId: 'N/A',
            relationship: GuardianRelationship.MOTHER,
            emergencyContact: user.phone || '+254700000000',
            studentIds: [student.id]
          },
          IdGenerator.generate()
        );
        await this.guardianRepository.save(guardian);
      }
    }
    if (!guardian) throw new NotFoundError('Guardian', guardianId);

    student.addGuardian(guardian.id);
    guardian.linkStudent(student.id);

    await this.studentRepository.update(student);
    await this.guardianRepository.update(guardian);

    return { message: 'Guardian linked successfully' };
  }

  public async searchParents(query: string = '', schoolId?: string) {
    // 1. Fetch both GUARDIAN and PARENT roles, plus any users linked to Guardian records
    const guardianUsers = await this.userRepository.findAll({ schoolId, role: UserRole.GUARDIAN });
    const parentRoleUsers = await this.userRepository.findAll({ schoolId, role: UserRole.PARENT });

    // Combine unique candidate users
    const userMap = new Map<string, User>();
    for (const u of [...guardianUsers, ...parentRoleUsers]) {
      userMap.set(u.id, u);
    }

    // Also check all guardians table to include dual-role staff/teachers who are parents
    const allGuardians = await this.guardianRepository.findAll();
    for (const g of allGuardians) {
      if (g.userId && !userMap.has(g.userId)) {
        const u = await this.userRepository.findById(g.userId);
        if (u) userMap.set(u.id, u);
      }
    }

    const allCandidateUsers = Array.from(userMap.values());
    const normalizedQ = (query || '').trim().toLowerCase();
    const queryDigits = PhoneUtils.getSubscriberDigits(query || '');

    // Map each candidate with their guardian record and check match
    const parentCandidates = [];
    for (const u of allCandidateUsers) {
      let guardian = await this.guardianRepository.findByUserId(u.id);
      if (!guardian && u.phone) {
        guardian = await this.guardianRepository.findByPhone(u.phone);
      }

      const nationalId = guardian?.nationalId && guardian.nationalId !== 'N/A' ? guardian.nationalId : '';
      const fullName = `${u.firstName} ${u.lastName}`.trim();
      const phone = u.phone || guardian?.emergencyContact || '';
      const email = u.email || '';

      // Check match
      let isMatch = false;
      if (!normalizedQ) {
        isMatch = true;
      } else {
        if (fullName.toLowerCase().includes(normalizedQ)) isMatch = true;
        if (u.firstName?.toLowerCase().includes(normalizedQ)) isMatch = true;
        if (u.lastName?.toLowerCase().includes(normalizedQ)) isMatch = true;
        if (email.toLowerCase().includes(normalizedQ)) isMatch = true;
        if (nationalId.toLowerCase().includes(normalizedQ)) isMatch = true;
        if (phone && PhoneUtils.areMatches(phone, query)) isMatch = true;
        if (phone && queryDigits.length >= 6 && PhoneUtils.getSubscriberDigits(phone).includes(queryDigits)) isMatch = true;
      }

      if (isMatch) {
        parentCandidates.push({ user: u, guardian, nationalId, fullName, phone, email });
      }
    }

    // Sort: exact phone, national ID, or name start matches first
    if (normalizedQ) {
      parentCandidates.sort((a, b) => {
        const aNameMatch = a.fullName.toLowerCase().startsWith(normalizedQ) ? -1 : 0;
        const bNameMatch = b.fullName.toLowerCase().startsWith(normalizedQ) ? -1 : 0;
        if (aNameMatch !== bNameMatch) return aNameMatch - bNameMatch;
        const aPhoneMatch = PhoneUtils.areMatches(a.phone, query) ? -1 : 0;
        const bPhoneMatch = PhoneUtils.areMatches(b.phone, query) ? -1 : 0;
        return aPhoneMatch - bPhoneMatch;
      });
    }

    // Return top matching parents
    const limitedCandidates = parentCandidates.slice(0, 40);

    const results = [];
    for (const item of limitedCandidates) {
      const u = item.user;
      const guardian = item.guardian;

      // Check linked students
      const resolved = await GuardianIdentityResolver.resolveLinkedStudentIdsForUser({
        userId: u.id,
        userPhone: u.phone,
        userEmail: u.email || undefined,
        guardianRepository: this.guardianRepository,
        studentRepository: this.studentRepository,
        userRepository: this.userRepository
      });

      // Find any duplicate accounts sharing the same phone
      const duplicateAccounts = u.phone ? allCandidateUsers.filter(
        other => other.id !== u.id && other.phone && PhoneUtils.areMatches(other.phone, u.phone)
      ).map(other => ({
        id: other.id,
        fullName: `${other.firstName} ${other.lastName}`.trim(),
        email: other.email,
        phone: other.phone,
        createdAt: other.createdAt
      })) : [];

      results.push({
        userId: u.id,
        guardianId: guardian?.id || null,
        firstName: u.firstName,
        lastName: u.lastName,
        fullName: item.fullName || 'Parent / Guardian',
        phone: item.phone,
        email: item.email,
        nationalId: item.nationalId || (guardian?.nationalId !== 'N/A' ? guardian?.nationalId : '') || '',
        relationship: guardian?.relationship || 'PARENT',
        role: u.role,
        linkedStudents: resolved.students.map(s => ({
          id: s.id,
          admissionNumber: s.admissionNumber,
          fullName: s.fullName,
          gradeLevel: s.gradeLevel,
          status: s.status
        })),
        linkedStudentCount: resolved.students.length,
        duplicateAccounts
      });
    }

    return results;
  }

  public async linkParentToLearners(dto: {
    parentUserId: string;
    studentIds: string[];
    relationship?: string;
    isPrimary?: boolean;
    canViewAcademics?: boolean;
    canViewFinances?: boolean;
    requestingUser?: any;
  }) {
    const { parentUserId, studentIds, relationship = 'PARENT', isPrimary = true, canViewAcademics = true, canViewFinances = true, requestingUser } = dto;
    const parentUser = await this.userRepository.findById(parentUserId);
    if (!parentUser) throw new NotFoundError('Parent User', parentUserId);
    if(requestingUser && (![UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.ADMISSIONS].includes(requestingUser.role) || !requestingUser.schoolId || parentUser.schoolId!==requestingUser.schoolId))throw new ForbiddenError('Parent linking requires an authorized administrator in the same school.');
    for(const id of studentIds){const student=await this.studentRepository.findById(id);if(!student||student.schoolId!==parentUser.schoolId)throw new ForbiddenError('The parent and learner must belong to the same school.');}


    let guardian = await this.guardianRepository.findByUserId(parentUser.id);
    if (!guardian) {
      guardian = Guardian.create({
        userId: parentUser.id,
        nationalId: 'N/A',
        relationship: (relationship as any) || GuardianRelationship.MOTHER,
        emergencyContact: parentUser.phone || '+254700000000',
        studentIds: []
      }, IdGenerator.generate());
      await this.guardianRepository.save(guardian);
    }

    // Duplicate-phone accounts require an explicit administrative link of their own.

    const pool = (this.studentRepository as any).pool;
    const linkedResults = [];

    for (const studentId of studentIds) {
      const student = await this.studentRepository.findById(studentId);
      if (!student) continue;

      if(this.studentRepository.saveParentPermissions)await this.studentRepository.saveParentPermissions(parentUser.id,student.id,student.schoolId,{canViewFinances,canViewAcademics});
      student.addGuardian(guardian.id);
      guardian.linkStudent(student.id);

      await this.studentRepository.update(student);
      await this.guardianRepository.update(guardian);

      if (pool && !this.studentRepository.saveParentPermissions) {
        try {
          await pool.query(
            `INSERT INTO student_parent_links (
              id, school_id, parent_user_id, guardian_id, student_id, relationship_type, is_primary, can_view_academics, can_view_finances, created_by_user_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            ON CONFLICT (school_id, parent_user_id, student_id) DO UPDATE SET
              guardian_id = EXCLUDED.guardian_id,
              relationship_type = EXCLUDED.relationship_type,
              is_primary = EXCLUDED.is_primary,
              can_view_academics = EXCLUDED.can_view_academics,
              can_view_finances = EXCLUDED.can_view_finances,
              updated_at = NOW()`,
            [
              `link-${IdGenerator.generate()}`,
              student.schoolId || parentUser.schoolId || 'school-001',
              parentUser.id,
              guardian.id,
              student.id,
              relationship,
              isPrimary,
              canViewAcademics,
              canViewFinances,
              requestingUser?.userId || null
            ]
          );

        } catch (dbErr) {
          console.warn('student_parent_links write skipped:', dbErr);
        }
      }

      linkedResults.push({
        studentId: student.id,
        name: student.fullName,
        admissionNumber: student.admissionNumber,
        gradeLevel: student.gradeLevel
      });
    }

    return {
      success: true,
      message: `Successfully linked ${linkedResults.length} learner(s) to parent ${parentUser.firstName} ${parentUser.lastName}`,
      linkedStudents: linkedResults
    };
  }

  public async createAndLinkParent(dto: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    nationalId?: string;
    relationship?: string;
    studentId: string;
    isPrimary?: boolean;
    schoolId?: string;
    requestingUser?: any;
  }) {
    const {
      firstName,
      lastName,
      phone,
      email,
      nationalId,
      relationship = 'MOTHER',
      studentId,
      isPrimary = true,
      schoolId = 'school-001',
      requestingUser
    } = dto;

    if (!firstName?.trim() || !lastName?.trim()) {
      throw new ValidationError('First name and last name are required for parent account.');
    }
    if (!phone?.trim()) {
      throw new ValidationError('A valid phone number is required for parent communications.');
    }
    const cleanPhone = PhoneUtils.toInternational(phone) || phone.trim();

    // Check if user already exists with this phone or email
    let parentUser = await this.userRepository.findByPhone(cleanPhone);
    if (!parentUser && phone.trim()) {
      parentUser = await this.userRepository.findByPhone(phone.trim());
    }
    if (!parentUser && email?.trim()) {
      parentUser = await this.userRepository.findByEmail(email.trim().toLowerCase());
    }

    if (!parentUser) {
      // Create new parent user with phone as default password
      const defaultPassword = cleanPhone || nationalId?.trim() || 'Parent@123';
      const defaultHash = await this.passwordHasher.hash(defaultPassword);
      parentUser = User.create(
        {
          email: email?.trim() ? email.trim().toLowerCase() : undefined,
          passwordHash: defaultHash,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          role: UserRole.GUARDIAN,
          phone: cleanPhone,
          status: UserStatus.ACTIVE,
          schoolId,
          mustChangePassword: true
        },
        IdGenerator.generate()
      );
      await this.userRepository.save(parentUser);
    } else {
      parentUser.updateProfile(firstName.trim(), lastName.trim(), cleanPhone);
      if (email?.trim() && !parentUser.email) {
        parentUser.updateEmail(email.trim().toLowerCase());
      }
      await this.userRepository.update(parentUser);
    }

    // Ensure Guardian record
    let guardian = await this.guardianRepository.findByUserId(parentUser.id);
    if (!guardian) {
      guardian = Guardian.create(
        {
          userId: parentUser.id,
          nationalId: nationalId?.trim() || 'N/A',
          relationship: (relationship as any) || GuardianRelationship.MOTHER,
          emergencyContact: cleanPhone,
          studentIds: [studentId]
        },
        IdGenerator.generate()
      );
      await this.guardianRepository.save(guardian);
    } else {
      if (nationalId?.trim() && (!guardian.nationalId || guardian.nationalId === 'N/A')) {
        (guardian as any)._props.nationalId = nationalId.trim();
      }
      guardian.linkStudent(studentId);
      await this.guardianRepository.update(guardian);
    }

    // Link learner
    const linkRes = await this.linkParentToLearners({
      parentUserId: parentUser.id,
      studentIds: [studentId],
      relationship,
      isPrimary,
      canViewAcademics: true,
      canViewFinances: true,
      requestingUser
    });

    return {
      success: true,
      message: `Parent ${parentUser.fullName} successfully registered and linked to learner.`,
      parent: {
        userId: parentUser.id,
        guardianId: guardian.id,
        fullName: parentUser.fullName,
        phone: parentUser.phone,
        email: parentUser.email,
        nationalId: guardian.nationalId,
        relationship
      },
      linkResult: linkRes
    };
  }

  public async unlinkParentFromLearner(dto: {
    parentUserId: string;
    studentId: string;
    requestingUser?: any;
  }) {
    const { parentUserId, studentId } = dto;
    const parentUser = await this.userRepository.findById(parentUserId);
    if (!parentUser) throw new NotFoundError('Parent User', parentUserId);

    const student = await this.studentRepository.findById(studentId);
    if (!student) throw new NotFoundError('Student', studentId);
    if(dto.requestingUser && (![UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.ADMISSIONS].includes(dto.requestingUser.role) || parentUser.schoolId!==dto.requestingUser.schoolId || student.schoolId!==dto.requestingUser.schoolId))throw new ForbiddenError('Parent unlinking requires an authorized administrator in the same school.');


    const guardian = await this.guardianRepository.findByUserId(parentUser.id);
    if (guardian) {
      guardian.unlinkStudent(student.id);
      await this.guardianRepository.update(guardian);
      student.removeGuardian(guardian.id);
    }

    student.removeGuardian(parentUser.id);
    await this.studentRepository.deleteParentPermissions?.(parentUser.id,student.id);
    const pool = (this.studentRepository as any).pool;
    if (pool && !this.studentRepository.deleteParentPermissions) {
      try {
        await pool.query(
          `DELETE FROM student_parent_links WHERE parent_user_id = $1 AND student_id = $2`,
          [parentUser.id, student.id]
        );
      } catch {}
    }

    await this.studentRepository.update(student);

    return {
      success: true,
      message: `Learner ${student.fullName} unlinked successfully from ${parentUser.firstName} ${parentUser.lastName}`
    };
  }

  public async getParentFamilyTree(parentUserId: string, schoolId?: string) {
    const user = await this.userRepository.findById(parentUserId);
    if (!user) throw new NotFoundError('Parent User', parentUserId);

    const resolved = await GuardianIdentityResolver.resolveLinkedStudentIdsForUser({
      userId: user.id,
      userPhone: user.phone,
      userEmail: user.email || undefined,
      guardianRepository: this.guardianRepository,
      studentRepository: this.studentRepository,
      userRepository: this.userRepository
    });

    const students = resolved.students;
    const enrichedChildren = [];

    for (const s of students) {
      let feeBalance = 0;
      let financialStatus = 'UNBILLED';
      if (this.feeRepository) {
        try {
          const invoices = await this.feeRepository.findInvoices({ studentId: s.id });
          const activeInvoices = invoices.filter(i => (i.status as any) !== 'CARRIED_FORWARD');
          if (activeInvoices.length > 0) {
            feeBalance = activeInvoices.reduce((sum, inv) => sum + (Number(inv.balance) || 0), 0);
            financialStatus = feeBalance <= 0 ? 'CLEARED' : 'ARREARS';
          }
        } catch {}
      }

      enrichedChildren.push({
        id: s.id,
        admissionNumber: s.admissionNumber,
        firstName: s.firstName,
        lastName: s.lastName,
        fullName: s.fullName,
        gradeLevel: s.gradeLevel,
        status: s.status,
        feeBalance,
        financialStatus
      });
    }

    return {
      parent: {
        userId: user.id,
        fullName: `${user.firstName} ${user.lastName}`.trim(),
        phone: user.phone,
        email: user.email,
        role: user.role
      },
      children: enrichedChildren
    };
  }

  public async resolveDuplicateParents(dto: {
    primaryUserId: string;
    duplicateUserIds: string[];
    requestingUser?: any;
  }) {
    const { primaryUserId, duplicateUserIds } = dto;
    const primaryUser = await this.userRepository.findById(primaryUserId);
    if (!primaryUser) throw new NotFoundError('Primary Parent User', primaryUserId);

    let primaryGuardian = await this.guardianRepository.findByUserId(primaryUser.id);
    if (!primaryGuardian) {
      primaryGuardian = Guardian.create({
        userId: primaryUser.id,
        nationalId: 'N/A',
        relationship: GuardianRelationship.MOTHER,
        emergencyContact: primaryUser.phone || '+254700000000',
        studentIds: []
      }, IdGenerator.generate());
      await this.guardianRepository.save(primaryGuardian);
    }

    const pool = (this.studentRepository as any).pool;

    for (const dupId of duplicateUserIds) {
      if (dupId === primaryUserId) continue;
      const dupGuardian = await this.guardianRepository.findByUserId(dupId);
      if (dupGuardian) {
        for (const sid of (dupGuardian.studentIds || [])) {
          primaryGuardian.linkStudent(sid);
          const student = await this.studentRepository.findById(sid);
          if (student) {
            student.addGuardian(primaryGuardian.id);
            await this.studentRepository.update(student);
          }
        }
      }

      if (pool) {
        try {
          await pool.query(
            `UPDATE student_parent_links 
             SET parent_user_id = $1, guardian_id = $2, updated_at = NOW() 
             WHERE parent_user_id = $3
             ON CONFLICT (school_id, parent_user_id, student_id) DO NOTHING`,
            [primaryUser.id, primaryGuardian.id, dupId]
          );
        } catch {}
      }
    }

    await this.guardianRepository.update(primaryGuardian);

    return {
      success: true,
      message: `Merged ${duplicateUserIds.length} duplicate parent account(s) into ${primaryUser.firstName} ${primaryUser.lastName}`
    };
  }

  public async getGuardianPortalData(userId: string) {
    const res = await GuardianIdentityResolver.resolveLinkedStudentIdsForUser({
      userId,
      guardianRepository: this.guardianRepository,
      studentRepository: this.studentRepository,
      userRepository: this.userRepository
    });
    const childIds = res.studentIds;
    const permissions = await this.studentRepository.findParentPermissions?.(userId) || [];
    const deniedFinance = new Set(permissions.filter(p=>!p.canViewFinances).map(p=>p.studentId));
    const deniedAcademics = new Set(permissions.filter(p=>!p.canViewAcademics).map(p=>p.studentId));
    let guardian = res.guardian;
    const user = await this.userRepository.findById(userId);

    if (!guardian) {
      guardian = Guardian.create(
        {
          userId,
          nationalId: '28475921',
          relationship: GuardianRelationship.MOTHER,
          emergencyContact: user?.phone || '+254777000777',
          studentIds: childIds
        },
        IdGenerator.generate()
      );
      await this.guardianRepository.save(guardian);
    }

    const rawStudents = res.students.length > 0 ? res.students : await this.studentRepository.findByIds(childIds);
    // Exclude withdrawn or soft-deleted learners so parent portal displays only active children
    const students = rawStudents.filter(s => s.status !== StudentStatus.WITHDRAWN && (s as any).status !== 'WITHDRAWN');

    const childrenDetails = await Promise.all(
      students.map(async s => {
        let sp: any = null;
        if (this.studentSponsorshipRepository) {
          try {
            const foundSp = await this.studentSponsorshipRepository.findByStudentId(s.id);
            if (foundSp && foundSp.sponsorshipStatus === 'ACTIVE') {
              sp = typeof foundSp.toJSON === 'function' ? foundSp.toJSON() : foundSp;
            }
          } catch {}
        }

        let feeInfo = {
          totalBilled: 0,
          totalPaid: 0,
          balance: 0,
          arrearsAmount: 0,
          previousTermArrears: 0,
          currentTermBilledFees: 0,
          totalOutstanding: 0,
          hasArrears: false,
          hasInvoices: false,
          financialStatus: 'UNBILLED' as 'SPONSORED' | 'OVERPAID' | 'CLEARED' | 'PARTIAL' | 'ARREARS' | 'UNBILLED',
          statusLabel: 'Not Billed',
          isCleared: false,
          isSponsored: false,
          sponsorship: null as any,
          overpayment: 0,
          creditBalance: 0,
          availableCredit: 0,
          totalCreditApplied: 0,
          dueDate: null as string | null,
          invoices: [] as any[],
          payments: [] as any[],
          credits: [] as any[],
          creditApplications: [] as any[],
          creditReceipts: [] as any[]
        };
        if (this.feeRepository) {
          const invoices = await this.feeRepository.findInvoices({ studentId: s.id });
          const payments = await this.feeRepository.findPayments({ studentId: s.id });
          const credits = await this.feeRepository.findCredits({ studentId: s.id });
          const creditApplications = await this.feeRepository.findCreditApplications({ studentId: s.id });
          const availableCredit = credits
            .filter(c => c.status === 'AVAILABLE' || c.status === 'PARTIALLY_USED')
            .reduce((sum, c) => sum + (Number(c.balance) || 0), 0);
          const totalCreditApplied = creditApplications.reduce(
            (sum, app) => sum + (Number(app.amountApplied) || 0),
            0
          );

          const activeInvoices = invoices.filter(inv => (inv.status as any) !== 'CARRIED_FORWARD' && (inv.status as any) !== InvoiceStatus.CARRIED_FORWARD);
          const totalPaid = Math.round(payments.filter(p => p.status === 'COMPLETED' || (p.status as any) === PaymentStatus.COMPLETED).reduce((acc, p) => acc + (Number(p.amount) || 0), 0) * 100) / 100;
          const activeBalance = Math.round(activeInvoices.reduce((sum, inv) => sum + (Number(inv.balance) || 0), 0) * 100) / 100;
          const totalOwed = Math.round(activeInvoices.reduce((sum, inv) => sum + (Number(inv.amountPayable) || Number(inv.amountBilled) || 0), 0) * 100) / 100;
          const overpayment = !sp && totalPaid > totalOwed ? Math.round((totalPaid - totalOwed) * 100) / 100 : 0;
          const totalAvailableCredit = Math.round(Math.max(overpayment, availableCredit) * 100) / 100;
          const calculatedBalance = sp ? 0 : (totalAvailableCredit > 0 && activeBalance <= 0 ? -totalAvailableCredit : activeBalance);

          // Identify arrears explicitly from active invoices without duplicate counting
          let arrearsAmount = 0;
          for (const inv of activeInvoices) {
            if (inv.feeStructureId === 'MANUAL_ARREARS' || inv.invoiceNumber.includes('ARR')) {
              arrearsAmount += Number(inv.balance) || 0;
            } else if (Array.isArray(inv.items)) {
              let invArrearItems = 0;
              for (const it of inv.items) {
                if (it.name && (it.name.toLowerCase().includes('arrear') || it.name.toLowerCase().includes('carried forward'))) {
                  invArrearItems += Number(it.amount) || 0;
                }
              }
              arrearsAmount += Math.min(invArrearItems, Number(inv.balance) || 0);
            }
          }
          const effectiveArrears = Math.round(Math.min(arrearsAmount, activeBalance) * 100) / 100;
          const currentTermBilledFees = Math.max(0, Math.round((activeBalance - effectiveArrears) * 100) / 100);

          const activeInvoice = activeInvoices.find(inv => inv.balance > 0) || activeInvoices[0] || invoices[0];
          const dueDate = activeInvoice ? activeInvoice.dueDate : null;
          const hasInvoices = activeInvoices.length > 0;

          // Determine accurate financial status
          let financialStatus: 'SPONSORED' | 'OVERPAID' | 'CLEARED' | 'PARTIAL' | 'ARREARS' | 'UNBILLED' = 'ARREARS';
          let statusLabel = 'Arrears Outstanding';
          if (sp) {
            financialStatus = 'SPONSORED';
            statusLabel = '100% Scholarship (Exempt)';
          } else if (totalAvailableCredit > 0 && activeBalance <= 0) {
            financialStatus = 'OVERPAID';
            statusLabel = `Advance Credit (+KES ${totalAvailableCredit.toLocaleString()})`;
          } else if (hasInvoices && calculatedBalance <= 0) {
            financialStatus = 'CLEARED';
            statusLabel = 'Fees Cleared';
          } else if (!hasInvoices && activeBalance === 0) {
            financialStatus = 'UNBILLED';
            statusLabel = 'Invoice Pending / Not Billed';
          } else if (totalPaid > 0 && calculatedBalance > 0) {
            financialStatus = 'PARTIAL';
            statusLabel = 'Partially Paid';
          } else if (calculatedBalance > 0) {
            financialStatus = 'ARREARS';
            statusLabel = 'Outstanding Balance';
          }

          feeInfo = {
            totalBilled: sp ? 0 : totalOwed,
            totalPaid: sp ? 0 : totalPaid,
            balance: calculatedBalance,
            arrearsAmount: sp ? 0 : effectiveArrears,
            previousTermArrears: sp ? 0 : effectiveArrears,
            currentTermBilledFees: sp ? 0 : currentTermBilledFees,
            totalOutstanding: sp ? 0 : activeBalance,
            hasArrears: calculatedBalance > 0,
            hasInvoices,
            financialStatus,
            statusLabel,
            isCleared: Boolean(sp) || (hasInvoices && calculatedBalance <= 0),
            isSponsored: !!sp,
            sponsorship: deniedFinance.has(s.id) ? null : sp,
            overpayment: totalAvailableCredit,
            creditBalance: totalAvailableCredit,
            availableCredit: sp ? 0 : Math.round(availableCredit * 100) / 100,
            totalCreditApplied: sp ? 0 : Math.round(totalCreditApplied * 100) / 100,
            dueDate: dueDate,
            invoices: invoices.map(i => i.toJSON()),
            payments: payments.map(p => p.toJSON()),
            credits: credits.map(c => c.toJSON()),
            creditApplications: creditApplications.map(a => a.toJSON()),
            creditReceipts: (() => {
              const map = new Map<string, any>();
              for (const app of creditApplications) {
                if (app.receiptNumber && app.receiptPayload) {
                  if (!map.has(app.receiptNumber)) {
                    map.set(app.receiptNumber, app.receiptPayload);
                  }
                }
              }
              return Array.from(map.values());
            })()
          };
        }

        let CBCSummary = {
          assessmentsCount: 0,
          formativesCount: 0,
          summativesCount: 0,
          formativeAssessments: [] as any[],
          latestEvaluations: [] as any[]
        };
        if (this.CBCRepository) {
          let [summatives, formatives] = await Promise.all([
            this.CBCRepository.findSummatives({ studentId: s.id }),
            this.CBCRepository.findFormatives({ studentId: s.id })
          ]);

          if(this.academicAccess&&!deniedAcademics.has(s.id)){
            const actor={userId,role:'PARENT',schoolId:s.schoolId};
            summatives=await this.academicAccess.parentRecords(actor,s.id,'summative',summatives);
            formatives=await this.academicAccess.parentRecords(actor,s.id,'formative',formatives);
          }else{summatives=[];formatives=[];}

          const hydratedFormatives = await Promise.all(
            formatives.map(async f => {
              const json = f.toJSON();
              const learningAreaName = this.resolveBackendLearningAreaName(json.learningAreaId);
              let subStrandTitle = json.subStrandId;
              let subStrandCode = '';
              try {
                if (this.CBCRepository?.findSubStrandById && json.subStrandId) {
                  const sub = await this.CBCRepository.findSubStrandById(json.subStrandId);
                  if (sub) {
                    subStrandTitle = sub.title;
                    subStrandCode = sub.code;
                  }
                }
              } catch {
                // fallback
              }

              let teacherName = 'Class Teacher';
              if (json.teacherId && this.userRepository) {
                try {
                  const teacher = await this.userRepository.findById(json.teacherId);
                  if (teacher) {
                    teacherName = `${teacher.firstName} ${teacher.lastName}`.trim();
                  }
                } catch {
                  // fallback
                }
              }

              return {
                ...json,
                learningAreaName,
                subStrandTitle,
                subStrandCode,
                teacherName
              };
            })
          );

          const areas = await this.academicRepository?.findAllLearningAreas().catch(() => []) || [];
          const areaNames = new Map(areas.map(a => [a.id, a.name]));
          const results = assessmentResults(summatives.map(ev => ev.toJSON()));
          CBCSummary = {
            assessmentsCount: summatives.length + formatives.length,
            formativesCount: formatives.length,
            summativesCount: summatives.length,
            formativeAssessments: hydratedFormatives,
            latestEvaluations: results.map(json => {
              const learningAreaName = areaNames.get(json.learningAreaId) || this.resolveBackendLearningAreaName(json.learningAreaId);
              return { ...json, learningAreaName, name: learningAreaName, score: json.percentageScore };
            })
          };
        }

        let attendanceStats = { attendanceRate: 0, todayStatus: 'NOT_RECORDED' };
        if (this.attendanceRepository) {
          const registers = await this.attendanceRepository.findRegisters({ schoolId: s.schoolId });
          let totalMarked = 0;
          let presentCount = 0;
          let todayStatus = 'NOT_RECORDED';
          const todayIso = new Date().toISOString().split('T')[0];
          for (const reg of registers) {
            const regDate = typeof reg.date === 'string' ? reg.date.split('T')[0] : ((reg.date as any) instanceof Date ? (reg.date as any).toISOString().split('T')[0] : String(reg.date));
            const entry = reg.entries.find(e => e.studentId === s.id);
            if (entry) {
              totalMarked++;
              if (entry.status === 'PRESENT'||entry.status==='LATE') presentCount++;
              if (regDate === todayIso) {
                todayStatus = entry.status;
              }
            }
          }
          attendanceStats = {
            attendanceRate: totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : 0,
            todayStatus
          };
        }

        let lunchInfo: any = null;
        if (this.lunchFeeRepository) {
          const lunchEnrollment = await this.lunchFeeRepository.findByStudentAndTerm(s.id);
          if (lunchEnrollment && lunchEnrollment.status === 'ACTIVE') {
            lunchInfo = lunchEnrollment.toJSON();
          }
        }

        const studentWithAcademics = await this.hydrateStudentAcademicMetadata(s.toJSON());

        return {
          ...studentWithAcademics,
          canViewFinances: !deniedFinance.has(s.id),
          canViewAcademics: !deniedAcademics.has(s.id),
          isSponsored: !!sp,
          sponsorship: deniedFinance.has(s.id) ? null : sp,
          isChargeExempt: !!sp,
          feeBalance: deniedFinance.has(s.id) ? null : feeInfo.balance,
          creditBalance: deniedFinance.has(s.id) ? null : feeInfo.creditBalance,
          fee: deniedFinance.has(s.id) ? null : feeInfo,
          CBC: deniedAcademics.has(s.id) ? null : CBCSummary,
          academicAccess: this.academicAccess&&!deniedAcademics.has(s.id)?await this.academicAccess.status({userId,role:'PARENT',schoolId:s.schoolId},s.id):undefined,
          attendance: attendanceStats,
          lunch: deniedFinance.has(s.id) ? null : lunchInfo
        };
      })
    );

    let feeBanner: any = null;
    if (this.feeRepository && typeof (this.feeRepository as any).getFeeBannerConfig === 'function') {
      try {
        const config = await (this.feeRepository as any).getFeeBannerConfig(students[0]?.schoolId || 'school-001');
        feeBanner = config ? config.toJSON() : null;
      } catch {
        // fallback
      }
    }

    return {
      guardian: {
        ...guardian.toJSON(),
        user: user ? user.toJSON() : null
      },
      children: childrenDetails,
      students: childrenDetails,
      feeBanner: feeBanner || {
        deadlineDate: '2026-11-15',
        bannerTitle: 'School Fee Payment Notice',
        isEnabled: true,
        showOnlyToDefaulters: true
      }
    };
  }

  public async updateGuardianProfile(userId: string, dto: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    nationalId?: string;
    relationship?: GuardianRelationship;
    emergencyContact?: string;
    occupation?: string;
  }) {
    let guardian = await this.guardianRepository.findByUserId(userId);
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundError('User', userId);
    }

    if (!guardian) {
      const childIds = await this.getLinkedStudentIdsForUser(userId);
      guardian = Guardian.create(
        {
          userId,
          nationalId: dto.nationalId || '28475921',
          relationship: dto.relationship || GuardianRelationship.MOTHER,
          emergencyContact: dto.emergencyContact || dto.phone || user.phone || '+254777000777',
          studentIds: childIds,
          occupation: dto.occupation
        },
        IdGenerator.generate()
      );
      await this.guardianRepository.save(guardian);
    } else {
      guardian.updateDetails({
        emergencyContact: dto.emergencyContact !== undefined ? dto.emergencyContact : guardian.emergencyContact,
        nationalId: dto.nationalId !== undefined ? dto.nationalId : guardian.nationalId,
        occupation: dto.occupation !== undefined ? dto.occupation : guardian.occupation,
        relationship: dto.relationship !== undefined ? dto.relationship : guardian.relationship
      });
      await this.guardianRepository.update(guardian);
    }

    user.updateProfile(
      dto.firstName !== undefined ? dto.firstName.trim() : user.firstName,
      dto.lastName !== undefined ? dto.lastName.trim() : user.lastName,
      dto.phone !== undefined ? dto.phone.trim() : user.phone
    );
    if (dto.email !== undefined) {
      const cleanEmail = dto.email && dto.email.trim() ? dto.email.trim().toLowerCase() : undefined;
      user.updateEmail(cleanEmail);
    }
    await this.userRepository.update(user);

    return this.getGuardianPortalData(userId);
  }

  public async promoteStudent(studentId: string, dto: PromoteStudentDTO = {}) {
    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student', studentId);
    }

    const previousGrade = student.gradeLevel;
    const nextGrade = dto.targetGradeLevel || CBC_GRADE_PROGRESSION[student.gradeLevel];

    if (nextGrade === 'GRADUATED') {
      student.setStatus(StudentStatus.GRADUATED);
      await this.studentRepository.update(student);
      return {
        student: student.toJSON(),
        previousGrade,
        newGrade: 'GRADUATED',
        status: StudentStatus.GRADUATED,
        carriedForwardBalance: 0,
        invoice: null,
        message: `${student.fullName} has completed senior secondary and graduated successfully.`
      };
    }

    let targetAcademicYearId = dto.targetAcademicYearId;
    let targetTermId = dto.targetTermId;

    if (!targetAcademicYearId && this.academicRepository) {
      const currentYear = await this.academicRepository.findCurrentYear(student.schoolId);
      targetAcademicYearId = currentYear?.id || student.academicYearId;
    }
    if (!targetAcademicYearId) targetAcademicYearId = student.academicYearId || `year-${new Date().getFullYear()}`;

    if (!targetTermId && this.academicRepository) {
      const currentTerm = await this.academicRepository.findCurrentTerm(targetAcademicYearId);
      targetTermId = currentTerm?.id;
    }
    if (!targetTermId) targetTermId = `term-${targetAcademicYearId}-t1`;

    const sourceClassroomId = student.classroomId;
    const sourceStreamId = student.streamId;
    const sourceAcademicYearId = student.academicYearId;
    let destinationClassroomId = dto.targetClassroomId;
    let destinationStreamId = dto.targetStreamId;

    if (this.academicRepository) {
      const schoolClasses = await this.academicRepository.findAllClasses(student.schoolId);
      const classById = new Map(schoolClasses.map(classroom => [classroom.id, classroom]));
      if (destinationClassroomId) {
        const selectedClass = classById.get(destinationClassroomId);
        if (!selectedClass) throw new NotFoundError('Classroom', destinationClassroomId);
        if (selectedClass.gradeLevel !== nextGrade) {
          throw new ValidationError('The selected classroom does not match the target grade.');
        }
      }

      if (destinationStreamId) {
        const selectedStream = await this.academicRepository.findStreamById(destinationStreamId);
        if (!selectedStream) throw new NotFoundError('Stream', destinationStreamId);
        const streamClass = classById.get(selectedStream.classRoomId);
        if (!streamClass || streamClass.gradeLevel !== nextGrade) {
          throw new ValidationError('The selected stream does not belong to the target grade.');
        }
        if (destinationClassroomId && destinationClassroomId !== streamClass.id) {
          throw new ValidationError('The selected stream does not belong to the selected classroom.');
        }
        destinationClassroomId = streamClass.id;
      }

      if (!destinationClassroomId) {
        const currentClass = sourceClassroomId ? classById.get(sourceClassroomId) : undefined;
        if (currentClass?.gradeLevel === nextGrade) {
          destinationClassroomId = currentClass.id;
        } else {
          const gradeClasses = schoolClasses.filter(classroom => classroom.gradeLevel === nextGrade);
          if (gradeClasses.length === 1) destinationClassroomId = gradeClasses[0].id;
          else if (gradeClasses.length > 1) {
            throw new ValidationError(`Select a target classroom for ${String(nextGrade).replace(/_/g, ' ')}.`);
          }
        }
      }
    }

    if (destinationStreamId === undefined && destinationClassroomId === sourceClassroomId) {
      destinationStreamId = sourceStreamId;
    }

    // Update student's grade, stream, classroom, academic year
    student.promoteOrTransfer(
      nextGrade as CBCGradeLevel,
      destinationClassroomId || student.classroomId,
      destinationStreamId,
      targetAcademicYearId
    );
    student.setStatus(StudentStatus.ACTIVE);
    await this.studentRepository.update(student);

    // Apply teacher continuity mode if specified
    if (dto.teacherContinuityMode && this.academicRepository) {
      try {
        const destClassroomId = destinationClassroomId || student.classroomId;
        const destStreamId = destinationStreamId;

        if (dto.teacherContinuityMode === 'FOLLOW_COHORT') {
          // Find active teacher for cohort's source class/stream
          const sourceAssignments = await this.academicRepository.findClassTeacherAssignments({
            schoolId: student.schoolId,
            academicYearId: sourceAcademicYearId,
            classRoomId: sourceClassroomId,
            streamId: sourceStreamId,
            isActive: true
          });

          if (sourceAssignments.length > 0 && destClassroomId && targetAcademicYearId) {
            const cohortTeacherId = sourceAssignments[0].teacherId;

            const targetAssignments = await this.academicRepository.findClassTeacherAssignments({
              schoolId: student.schoolId,
              academicYearId: targetAcademicYearId,
              classRoomId: destClassroomId,
              streamId: destStreamId,
              isActive: true
            });

            const alreadyAssigned = targetAssignments.some(a => a.teacherId === cohortTeacherId);
            if (!alreadyAssigned) {
              await releasePreviousClassTeacherDuty(this.academicRepository, {
                schoolId: student.schoolId, academicYearId: targetAcademicYearId,
                teacherId: cohortTeacherId, classRoomId: destClassroomId, streamId: destStreamId
              }, this.teacherRepository);
              for (const oldA of targetAssignments) {
                oldA.deactivate(new Date().toISOString().split('T')[0]);
                await this.academicRepository.saveClassTeacherAssignment(oldA);
              }

              const newAssignment = ClassTeacherAssignment.create(
                {
                  schoolId: student.schoolId,
                  academicYearId: targetAcademicYearId,
                  classRoomId: destClassroomId,
                  streamId: destStreamId,
                  teacherId: cohortTeacherId,
                  effectiveFrom: new Date().toISOString().split('T')[0],
                  isActive: true
                },
                IdGenerator.generate()
              );
              await this.academicRepository.saveClassTeacherAssignment(newAssignment);

              if (this.teacherRepository && destStreamId) {
                const teacher = await this.teacherRepository.findById(cohortTeacherId);
                if (teacher) {
                  teacher.assignStream(destStreamId);
                  await this.teacherRepository.update(teacher);
                }
              }

              if (destStreamId) {
                const st = await this.academicRepository.findStreamById(destStreamId);
                if (st) {
                  st.setClassTeacher(cohortTeacherId);
                  await this.academicRepository.updateStream(st);
                }
              }
            }
          }
        } else if (dto.teacherContinuityMode === 'LEAVE_PENDING') {
          if (destClassroomId && targetAcademicYearId) {
            const targetAssignments = await this.academicRepository.findClassTeacherAssignments({
              schoolId: student.schoolId,
              academicYearId: targetAcademicYearId,
              classRoomId: destClassroomId,
              streamId: destStreamId,
              isActive: true
            });
            for (const a of targetAssignments) {
              a.deactivate(new Date().toISOString().split('T')[0]);
              await this.academicRepository.saveClassTeacherAssignment(a);
            }
            if (destStreamId) {
              const st = await this.academicRepository.findStreamById(destStreamId);
              if (st) {
                st.setClassTeacher(undefined);
                await this.academicRepository.updateStream(st);
              }
            }
          }
        }
      } catch (continuityErr) {
        throw continuityErr;
      }
    }

    // Verify targetTermId and targetAcademicYearId foreign key integrity
    if (this.academicRepository) {
      try {
        const termObj = await this.academicRepository.findTermById(targetTermId);
        if (termObj?.academicYearId) {
          targetAcademicYearId = termObj.academicYearId;
        }
      } catch {}
    }

    let carriedForwardBalance = 0;
    let newInvoice: any = null;

    if (this.feeRepository) {
      try {
        const shouldCarryForward = dto.carryForwardBalance !== false;

        // 1. Calculate prior unpaid balance across all invoices
        const priorInvoices = await this.feeRepository.findInvoices({ studentId: student.id });
        const unpaidInvoices = priorInvoices.filter(
          inv => inv.status !== InvoiceStatus.CARRIED_FORWARD &&
                 inv.balance > 0 &&
                 !(inv.termId === targetTermId && inv.academicYearId === targetAcademicYearId)
        );
        carriedForwardBalance = shouldCarryForward
          ? unpaidInvoices.reduce((sum, inv) => sum + inv.balance, 0)
          : 0;

        // 2. Find fee structure for nextGrade
        let feeStructure = await this.feeRepository.findFeeStructure(nextGrade as CBCGradeLevel, targetTermId, targetAcademicYearId);
        if (!feeStructure) {
          const allStructures = await this.feeRepository.findAllFeeStructures(student.schoolId);
          feeStructure = allStructures.find(fs => fs.gradeLevel === nextGrade) || null;
        }

        if (!feeStructure) {
          const isUpperPrimary = ['GRADE_4', 'GRADE_5', 'GRADE_6'].includes(nextGrade);
          const isLowerPrimary = ['GRADE_1', 'GRADE_2', 'GRADE_3'].includes(nextGrade);
          const isPrePrimary = ['PLAYGROUP', 'PP1', 'PP2'].includes(nextGrade);

          const gradeName = nextGrade.replace('_', ' ');
          const tuitionTerm = isUpperPrimary ? 5700 : (isLowerPrimary ? 5000 : (isPrePrimary ? 4500 : 5000));
          const activityTerm = (isUpperPrimary || isLowerPrimary) ? 500 : (isPrePrimary ? 300 : 500);
          const assessmentTerm = 300;
          const admissionFee = 1500;

          const defaultItems: FeeItem[] = [
            {
              id: IdGenerator.generate(),
              name: 'Tuition Fee',
              amount: tuitionTerm * 3,
              category: 'TUITION',
              isOptional: false,
              termBreakdown: {
                term1: tuitionTerm,
                term2: tuitionTerm,
                term3: tuitionTerm,
              },
            },
            {
              id: IdGenerator.generate(),
              name: 'Activity Fee',
              amount: activityTerm * 2, // 1st & 2nd term ONLY
              category: 'ACTIVITY',
              isOptional: false,
              termBreakdown: {
                term1: activityTerm,
                term2: activityTerm,
                term3: 0,
              },
            },
            {
              id: IdGenerator.generate(),
              name: 'Assessment Fee',
              amount: assessmentTerm * 3,
              category: 'ASSESSMENT',
              isOptional: false,
              termBreakdown: {
                term1: assessmentTerm,
                term2: assessmentTerm,
                term3: assessmentTerm,
              },
            },
            {
              id: IdGenerator.generate(),
              name: 'Admission Fee',
              amount: admissionFee,
              category: 'ADMISSION',
              isOptional: true,
              termBreakdown: {
                term1: admissionFee,
                term2: 0,
                term3: 0,
              },
            },
          ];

          feeStructure = FeeStructure.create(
            {
              schoolId: student.schoolId,
              academicYearId: targetAcademicYearId,
              termId: 'ALL',
              gradeLevel: nextGrade as CBCGradeLevel,
              title: `${gradeName} Annual Fee Schedule`,
              items: defaultItems,
              dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            },
            IdGenerator.generate()
          );

          await this.feeRepository.saveFeeStructure(feeStructure);
        }

        // 3. Extract term items for promoted student (exclude one-time admission fee for continuing learner)
        const isWholeYearStructure = !feeStructure.termId || feeStructure.termId === 'ALL' || feeStructure.termId === 'ANNUAL';
        const termNum = targetTermId.toLowerCase().includes('t2') || targetTermId.toLowerCase().includes('term-2') ? 2 : (targetTermId.toLowerCase().includes('t3') || targetTermId.toLowerCase().includes('term-3') ? 3 : 1);
        const invoiceItems: FeeItem[] = [];

        if (isWholeYearStructure) {
          for (const it of feeStructure.items) {
            // Continuing students promoted to a higher class are not billed new admission fees
            if (it.category === 'ADMISSION' || it.name.toLowerCase().includes('admission')) {
              continue;
            }

            let amt = Number(it.amount) || 0;
            if (it.termBreakdown) {
              if (termNum === 1 && it.termBreakdown.term1 !== undefined) amt = Number(it.termBreakdown.term1);
              else if (termNum === 2 && it.termBreakdown.term2 !== undefined) amt = Number(it.termBreakdown.term2);
              else if (termNum === 3 && it.termBreakdown.term3 !== undefined) amt = Number(it.termBreakdown.term3);
            }

            if (amt > 0) {
              invoiceItems.push({
                id: IdGenerator.generate(),
                name: it.name,
                amount: amt,
                category: it.category,
                isOptional: it.isOptional,
              });
            }
          }
        } else {
          for (const it of feeStructure.items) {
            if (it.category === 'ADMISSION' || it.name.toLowerCase().includes('admission')) {
              continue;
            }
            invoiceItems.push({
              id: IdGenerator.generate(),
              name: it.name,
              amount: Number(it.amount) || 0,
              category: it.category,
              isOptional: it.isOptional,
            });
          }
        }

        const newClassPayable = invoiceItems.reduce((sum, it) => sum + it.amount, 0);

        // 4. Create or update target invoice with new class fees
        const existingTargetInvoices = await this.feeRepository.findInvoices({
          studentId: student.id,
          termId: targetTermId,
          academicYearId: targetAcademicYearId
        });

        const allItems = [...invoiceItems];
        if (carriedForwardBalance > 0) {
          allItems.push({
            id: IdGenerator.generate(),
            name: 'Arrears / Previous Balance Carried Forward',
            amount: carriedForwardBalance,
            category: 'OTHER',
            isOptional: false
          });
        }

        const totalPayable = newClassPayable + carriedForwardBalance;
        const dueDate = feeStructure.dueDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        if (existingTargetInvoices.length > 0) {
          const inv = existingTargetInvoices[0];
          const updatedInvoice = StudentInvoice.create(
            {
              schoolId: student.schoolId,
              studentId: student.id,
              feeStructureId: feeStructure.id,
              academicYearId: targetAcademicYearId,
              termId: targetTermId,
              invoiceNumber: inv.invoiceNumber,
              items: allItems.length > 0 ? allItems : feeStructure.items,
              amountBilled: totalPayable > 0 ? totalPayable : feeStructure.totalAmount,
              discountAmount: inv.discountAmount || 0,
              amountPayable: Math.max(0, totalPayable - (inv.discountAmount || 0)),
              amountPaid: inv.amountPaid || 0,
              balance: Math.max(0, totalPayable - (inv.discountAmount || 0) - (inv.amountPaid || 0)),
              status: Math.max(0, totalPayable - (inv.discountAmount || 0) - (inv.amountPaid || 0)) === 0
                ? InvoiceStatus.PAID
                : (inv.amountPaid > 0 ? InvoiceStatus.PARTIALLY_PAID : InvoiceStatus.UNPAID),
              dueDate: feeStructure.dueDate || inv.dueDate
            },
            inv.id,
            inv.createdAt
          );
          await this.feeRepository.updateInvoice(updatedInvoice);
          newInvoice = updatedInvoice.toJSON();
        } else {
          const invoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
          const invoice = StudentInvoice.create(
            {
              schoolId: student.schoolId,
              studentId: student.id,
              feeStructureId: feeStructure.id,
              academicYearId: targetAcademicYearId,
              termId: targetTermId,
              invoiceNumber,
              items: allItems.length > 0 ? allItems : feeStructure.items,
              amountBilled: totalPayable > 0 ? totalPayable : feeStructure.totalAmount,
              discountAmount: 0,
              amountPayable: totalPayable > 0 ? totalPayable : feeStructure.totalAmount,
              amountPaid: 0,
              balance: totalPayable > 0 ? totalPayable : feeStructure.totalAmount,
              status: InvoiceStatus.UNPAID,
              dueDate
            },
            IdGenerator.generate()
          );

          await this.feeRepository.saveInvoice(invoice);
          newInvoice = invoice.toJSON();
        }

        // 5. Mark prior unpaid invoices as CARRIED_FORWARD
        if (carriedForwardBalance > 0) {
          for (const prevInv of unpaidInvoices) {
            prevInv.markCarriedForward();
            await this.feeRepository.updateInvoice(prevInv);
          }
        }
      } catch (err) {
        console.error('[StudentUseCases] Error during fee structure charging on promotion:', err);
        throw err;
      }
    }

    return {
      student: {
        ...student.toJSON(),
        feeBalance: newInvoice ? newInvoice.balance : carriedForwardBalance,
        totalFee: newInvoice ? newInvoice.amountPayable : 0,
      },
      previousGrade,
      newGrade: nextGrade,
      carriedForwardBalance,
      invoice: newInvoice,
      message: carriedForwardBalance > 0
        ? `Successfully promoted ${student.fullName} from ${previousGrade.replace('_', ' ')} to ${nextGrade.replace('_', ' ')}. Invoiced for new grade (KES ${(newInvoice ? newInvoice.amountPayable - carriedForwardBalance : 0).toLocaleString()}) and previous balance of KES ${carriedForwardBalance.toLocaleString()} carried forward.`
        : `Successfully promoted ${student.fullName} from ${previousGrade.replace('_', ' ')} to ${nextGrade.replace('_', ' ')}. Invoiced for ${nextGrade.replace('_', ' ')} (KES ${(newInvoice ? newInvoice.amountPayable : 0).toLocaleString()}).`
    };
  }

  public async promoteStudentsBulk(dto: BulkPromoteStudentsDTO) {
    const studentIds = [...new Set(dto.studentIds)];
    if (studentIds.length !== dto.studentIds.length) {
      throw new ValidationError('The promotion list contains duplicate learners. Refresh the selection and try again.');
    }

    // Validate the entire cohort before changing any learner. Previously missing
    // IDs were discovered inside the mutation loop, after earlier learners had
    // already been promoted.
    const students = await Promise.all(studentIds.map(id => this.studentRepository.findById(id)));
    const missingIds = studentIds.filter((_, index) => !students[index]);
    if (missingIds.length) {
      throw new NotFoundError('Student', missingIds.join(', '));
    }

    const results: any[] = [];
    for (const studentId of studentIds) {
      // Do not turn an individual failure into a successful partial batch.
      // Let it abort the request so the caller never reports completion.
      const res = await this.promoteStudent(studentId, {
        targetGradeLevel: dto.targetGradeLevel,
        targetAcademicYearId: dto.targetAcademicYearId,
        targetTermId: dto.targetTermId,
        targetClassroomId: dto.targetClassroomId,
        targetStreamId: dto.targetStreamId,
        carryForwardBalance: dto.carryForwardBalance,
        teacherContinuityMode: dto.teacherContinuityMode
      });
      results.push(res);
    }

    return {
      totalRequested: studentIds.length,
      promotedCount: results.length,
      failedCount: 0,
      promoted: results,
      errors: []
    };
  }

  public async deleteStudent(
    id: string,
    options?: { deletedByUserId?: string; reason?: string }
  ): Promise<{ deletedStudent: DeletedStudent; pendingWorkCleared: ClearedPendingWork }> {
    if (!this.archiveRetention) throw new ValidationError('Archive storage is not available.');
    // Serialize directory removals so simultaneous sibling transfers cannot leave an orphaned parent login active.
    return this.archiveRetention.withArchiveLock('archive-student-directory', () => this.archiveStudent(id, options));
  }

  private async archiveStudent(id: string, options?: { deletedByUserId?: string; reason?: string }): Promise<{ deletedStudent: DeletedStudent; pendingWorkCleared: ClearedPendingWork }> {
    const student = await this.studentRepository.findById(id);
    if (!student) throw new NotFoundError('Student', id);

    if (!this.deletedStudentRepository) throw new ValidationError('Archive storage is not available.');
    const policy = await this.archiveRetention!.getForSchool(student.schoolId);
    if (await this.deletedStudentRepository.findByStudentId(id)) throw new ConflictError('An archive already exists for this learner. Restore or resolve that dossier before archiving again.');

    // 1. Gather all linked data across all domains
    // Invoices and Payments
    const invoices = this.feeRepository ? await this.feeRepository.findInvoices({ studentId: id }) : [];
    const payments = this.feeRepository ? await this.feeRepository.findPayments({ studentId: id }) : [];

    // Lunch Enrollments and Payments
    const lunchEnrollments = this.lunchFeeRepository ? await this.lunchFeeRepository.findEnrollments({ studentId: id }) : [];
    const lunchPayments = this.lunchFeeRepository ? await this.lunchFeeRepository.findPayments(undefined, id) : [];

    // Assessments and Report Cards
    const formativeAssessments = this.CBCRepository ? await this.CBCRepository.findFormatives({ studentId: id }) : [];
    const summativeAssessments = this.CBCRepository ? await this.CBCRepository.findSummatives({ studentId: id }) : [];
    const reportCards = this.CBCRepository && this.CBCRepository.findReportCardsByStudent
      ? await this.CBCRepository.findReportCardsByStudent(id)
      : [];

    // Attendance Records
    const attendanceRegisters = this.attendanceRepository && this.attendanceRepository.findRegistersByStudent
      ? await this.attendanceRepository.findRegistersByStudent(id)
      : [];
    const attendanceEntries = attendanceRegisters.map(reg => ({
      registerId: reg.id,
      register: { ...reg.toJSON(), entries: [] },
      date: reg.date,
      type: reg.type,
      streamId: reg.streamId,
      entry: reg.entries.find(e => e.studentId === id)
    })).filter(item => item.entry !== undefined);

    // Complaints
    const complaints = this.complaintRepository ? await this.complaintRepository.find({ complainantStudentId: id }) : [];

    // EDiary Entries
    const ediaryEntries = this.ediaryRepository ? await this.ediaryRepository.findByStudent(id) : [];

    // Visual Media & Help Requests
    const progressPhotos = this.mediaRepository ? await this.mediaRepository.findProgressPhotos({ studentId: id }) : [];
    const helpRequests = this.mediaRepository ? await this.mediaRepository.findHelpRequests({ studentId: id }) : [];

    // Guardians & Parents
    const guardians = await this.guardianRepository.findByStudentId(id);
    const enrichedGuardians: any[] = [];
    for (const g of guardians) {
      const parentUser = g.userId ? await this.userRepository.findById(g.userId) : null;
      // Check if this guardian has any OTHER active students in the school
      const otherStudentIds = (g.studentIds || []).filter(sId => sId !== id);
      let hasOtherActiveStudents = false;
      for (const otherId of otherStudentIds) {
        const otherStud = await this.studentRepository.findById(otherId);
        if (otherStud && otherStud.id !== id && otherStud.status === StudentStatus.ACTIVE && otherStud.schoolId === student.schoolId) {
          hasOtherActiveStudents = true;
          break;
        }
      }

      enrichedGuardians.push({
        id: g.id,
        userId: g.userId,
        nationalId: g.nationalId,
        occupation: g.occupation,
        relationship: g.relationship,
        emergencyContact: g.emergencyContact,
        studentIds: g.studentIds,
        hasOtherActiveStudents,
        willArchiveParentAccount: !hasOtherActiveStudents && Boolean(parentUser && [UserRole.PARENT, UserRole.GUARDIAN].includes(parentUser.role)),
        parentUser: parentUser ? {
          id: parentUser.id,
          firstName: parentUser.firstName,
          lastName: parentUser.lastName,
          fullName: parentUser.fullName,
          email: parentUser.email,
          phone: parentUser.phone,
          role: parentUser.role,
          status: parentUser.status,
          schoolId: parentUser.schoolId,
          passwordHash: parentUser.passwordHash,
          mustChangePassword: (parentUser as any).mustChangePassword
        } : null
      });
    }

    const archivedParentsCount = enrichedGuardians.filter(eg => eg.willArchiveParentAccount).length;

    // 2. Identify and record pending work to be cleared
    const pendingInvoices = invoices.filter(
      inv => inv.balance > 0 ||
             inv.status === InvoiceStatus.UNPAID ||
             inv.status === InvoiceStatus.PARTIALLY_PAID ||
             inv.status === InvoiceStatus.OVERDUE
    );
    const clearedInvoiceBalances = pendingInvoices.reduce((sum, inv) => sum + (inv.balance || 0), 0);
    const clearedInvoicesSummary = pendingInvoices.map(inv => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      balance: inv.balance,
      status: inv.status
    }));

    const pendingLunchEnrollments = lunchEnrollments.filter(
      enr => enr.balance > 0 || enr.paymentStatus !== 'PAID'
    );
    const clearedLunchBalances = pendingLunchEnrollments.reduce((sum, enr) => sum + (enr.balance || 0), 0);
    const clearedLunchSummary = pendingLunchEnrollments.map(enr => ({
      id: enr.id,
      planName: enr.planName,
      balance: enr.balance,
      paymentStatus: enr.paymentStatus
    }));

    const openComplaints = complaints.filter(
      c => c.status === 'OPEN' || c.status === 'INVESTIGATING' || c.status === 'IN_PROGRESS' || c.status === 'IN_REVIEW'
    );
    const resolvedComplaintsSummary = openComplaints.map(c => ({
      id: c.id,
      title: c.title
    }));

    // Build human-readable summary
    const summaryParts: string[] = [];
    if (pendingInvoices.length > 0) {
      summaryParts.push(`${pendingInvoices.length} pending fee invoice(s) totalling KES ${clearedInvoiceBalances.toLocaleString()} cleared`);
    }
    if (pendingLunchEnrollments.length > 0) {
      summaryParts.push(`${pendingLunchEnrollments.length} pending lunch fee balance(s) totalling KES ${clearedLunchBalances.toLocaleString()} cleared`);
    }
    if (openComplaints.length > 0) {
      summaryParts.push(`${openComplaints.length} pending complaint(s) resolved/closed`);
    }
    if (archivedParentsCount > 0) {
      summaryParts.push(`${archivedParentsCount} parent profile & user account(s) archived & removed from active directory`);
    } else if (guardians.length > 0) {
      summaryParts.push(`unlinked from ${guardians.length} guardian(s)`);
    }
    if (summaryParts.length === 0) {
      summaryParts.push('All student records cleared with zero pending balances or open tasks');
    }
    const summaryText = summaryParts.join('; ');

    const pendingWorkCleared: ClearedPendingWork = {
      clearedInvoicesCount: pendingInvoices.length,
      clearedInvoiceBalances,
      clearedInvoices: clearedInvoicesSummary,
      clearedLunchBalances,
      clearedLunchEnrollments: clearedLunchSummary,
      resolvedComplaintsCount: openComplaints.length,
      resolvedComplaints: resolvedComplaintsSummary,
      clearedEdiaryItemsCount: ediaryEntries.length,
      unlinkedGuardiansCount: guardians.length,
      clearedParentAccountsCount: archivedParentsCount,
      archivedParentsCount,
      summaryText
    };

    // 3. Assemble complete linked data snapshot
    const linkedData: DeletedStudentLinkedData = {
      invoices: invoices.map((i: any) => (typeof i.toJSON === 'function' ? i.toJSON() : i)),
      payments: payments.map((p: any) => (typeof p.toJSON === 'function' ? p.toJSON() : p)),
      lunchEnrollments: lunchEnrollments.map((l: any) => (typeof l.toJSON === 'function' ? l.toJSON() : l)),
      lunchPayments: lunchPayments.map((lp: any) => (typeof lp.toJSON === 'function' ? lp.toJSON() : lp)),
      formativeAssessments: formativeAssessments.map((f: any) => (typeof f.toJSON === 'function' ? f.toJSON() : f)),
      summativeAssessments: summativeAssessments.map((s: any) => (typeof s.toJSON === 'function' ? s.toJSON() : s)),
      reportCards: reportCards.map((r: any) => (typeof r.toJSON === 'function' ? r.toJSON() : r)),
      attendanceRecords: attendanceEntries,
      complaints: complaints.map((c: any) => (typeof c.toJSON === 'function' ? c.toJSON() : c)),
      ediaryEntries: ediaryEntries.map((e: any) => (typeof e.toJSON === 'function' ? e.toJSON() : e)),
      progressPhotos: progressPhotos.map((p: any) => (typeof p.toJSON === 'function' ? p.toJSON() : p)),
      helpRequests: helpRequests.map((h: any) => (typeof h.toJSON === 'function' ? h.toJSON() : h)),
      guardians: enrichedGuardians
    };

    // 4. Create and persist DeletedStudent archive entry in deleted_students table
    const deletedStudent = DeletedStudent.create(
      {
        studentId: student.id,
        admissionNumber: student.admissionNumber,
        firstName: student.firstName,
        middleName: student.middleName,
        lastName: student.lastName,
        upiNumber: student.upiNumber,
        schoolId: student.schoolId,
        gradeLevel: student.gradeLevel,
        classroomId: student.classroomId,
        streamId: student.streamId,
        academicYearId: student.academicYearId,
        studentData: student.toJSON(),
        linkedData,
        pendingWorkCleared,
        deletedAt: new Date(),
        deletedByUserId: options?.deletedByUserId,
        reason: options?.reason || 'Deleted by administrator',
        retentionDays: policy.retentionDays,
        retentionPolicyYears: 7,
        retentionExpiresAt: archiveExpiry(new Date(), policy.retentionDays),
        archivedAt: new Date()
      },
      IdGenerator.generate()
    );

    if (this.deletedStudentRepository) {
      await this.deletedStudentRepository.save(deletedStudent);
    }

    // 5. Clear active linked data and pending work from operational tables
    if (this.feeRepository) {
      if (this.feeRepository.deletePaymentsByStudentId) {
        await this.feeRepository.deletePaymentsByStudentId(id);
      }
      if (this.feeRepository.deleteInvoicesByStudentId) {
        await this.feeRepository.deleteInvoicesByStudentId(id);
      }
    }

    if (this.lunchFeeRepository) {
      if (this.lunchFeeRepository.deletePaymentsByStudentId) {
        await this.lunchFeeRepository.deletePaymentsByStudentId(id);
      }
      if (this.lunchFeeRepository.deleteEnrollmentsByStudentId) {
        await this.lunchFeeRepository.deleteEnrollmentsByStudentId(id);
      }
    }

    if (this.CBCRepository) {
      if (this.CBCRepository.deleteFormativesByStudent) {
        await this.CBCRepository.deleteFormativesByStudent(id);
      }
      if (this.CBCRepository.deleteSummativesByStudent) {
        await this.CBCRepository.deleteSummativesByStudent(id);
      }
      if (this.CBCRepository.deleteReportCardsByStudent) {
        await this.CBCRepository.deleteReportCardsByStudent(id);
      }
    }

    if (this.attendanceRepository && this.attendanceRepository.removeStudentFromRegisters) {
      await this.attendanceRepository.removeStudentFromRegisters(id);
    }

    if (this.complaintRepository) {
      for (const c of openComplaints) {
        c.resolve(
          options?.deletedByUserId || 'system',
          'Student archived and deleted from active system - pending issue cleared'
        );
        await this.complaintRepository.update(c);
      }
    }

    // Parents / Guardians: Safe suspension without destructive hard-deletion
    for (const eg of enrichedGuardians) {
      const g = guardians.find(orig => orig.id === eg.id);
      if (!g) continue;

      g.unlinkStudent(id);
      await this.guardianRepository.update(g);

      if (eg.willArchiveParentAccount && eg.userId) {
        const parentUser = await this.userRepository.findById(eg.userId);
        if (parentUser) {
          const isStaff = ![UserRole.PARENT, UserRole.GUARDIAN].includes(parentUser.role);

          if (!isStaff) {
            // Pure parent account: suspend active access, preserve user record for history & audit
            parentUser.setStatus(UserStatus.SUSPENDED);
            await this.userRepository.update(parentUser);
          }
          // Dual-role staff retain 100% of their staff account and permissions untouched
        }
      }
    }

    // Visual Media & Help Requests: resolve pending parent requests and delete photos
    if (this.mediaRepository) {
      for (const hr of helpRequests) {
        if (typeof (hr as any).resolve === 'function') {
          (hr as any).resolve('Student archived and deleted from active system - pending parent request closed');
          await this.mediaRepository.updateHelpRequest(hr);
        }
      }
      for (const p of progressPhotos) {
        if (this.mediaRepository.deleteProgressPhoto) {
          await this.mediaRepository.deleteProgressPhoto(p.id);
        }
      }
    }

    if (this.ediaryRepository) {
      for (const entry of ediaryEntries) {
        if (entry.studentId === id) {
          await this.ediaryRepository.delete(entry.id);
        }
      }
    }

    // 6. Delete student from active students table
    await this.studentRepository.delete(id);

    return {
      deletedStudent,
      pendingWorkCleared
    };
  }

  public async getDeletedStudents(filters?: DeletedStudentFilterCriteria): Promise<DeletedStudent[]> {
    if (!this.deletedStudentRepository) return [];
    return this.deletedStudentRepository.findAll(filters);
  }

  public async getDeletedStudentById(id: string, actor?: UserContext): Promise<DeletedStudent | null> {
    if (!this.deletedStudentRepository) return null;
    const row = await this.deletedStudentRepository.findById(id);
    if (actor && (!actor.schoolId || (row && row.schoolId !== actor.schoolId))) throw new ForbiddenError('School archive access denied.');
    return row;
  }

  public async restoreStudent(deletedStudentId: string, actor?: UserContext): Promise<Student> {
    if (!this.archiveRetention) throw new ValidationError('Archive storage is not available.');
    return this.archiveRetention.withArchiveLock(deletedStudentId, () => this.restoreArchivedStudent(deletedStudentId, actor));
  }

  private async restoreArchivedStudent(deletedStudentId: string, actor?: UserContext): Promise<Student> {
    if (!this.deletedStudentRepository) {
      throw new ValidationError('Deleted students repository is not available');
    }
    const archived = await this.deletedStudentRepository.findById(deletedStudentId);
    if (!archived) throw new NotFoundError('DeletedStudent', deletedStudentId);
    if (actor && (!actor.schoolId || archived.schoolId !== actor.schoolId)) throw new ForbiddenError('School archive access denied.');

    // Verify admission number is not taken by another active student
    const existing = await this.studentRepository.findByAdmissionNumber(archived.admissionNumber, archived.schoolId);
    if (existing && existing.id !== archived.studentId) {
      throw new ConflictError(
        `Cannot restore student: Admission number '${archived.admissionNumber}' is already in use by active student '${existing.fullName}'`
      );
    }

    // Restore student entity
    const sData = archived.studentData;
    const student = Student.create(
      {
        admissionNumber: archived.admissionNumber,
        upiNumber: archived.upiNumber,
        firstName: archived.firstName,
        middleName: archived.middleName,
        lastName: archived.lastName,
        dateOfBirth: sData.dateOfBirth,
        gender: sData.gender,
        gradeLevel: archived.gradeLevel as CBCGradeLevel,
        classroomId: archived.classroomId,
        streamId: archived.streamId,
        schoolId: archived.schoolId,
        academicYearId: archived.academicYearId || sData.academicYearId,
        guardianIds: sData.guardianIds || [],
        parentDetails: sData.parentDetails,
        medicalConditions: sData.medicalConditions,
        specialNeeds: sData.specialNeeds,
        status: StudentStatus.ACTIVE,
        profilePhotoUrl: sData.profilePhotoUrl
      },
      archived.studentId,
      new Date(sData.createdAt || Date.now()),
      new Date()
    );
    await this.studentRepository.save(student);

    // Restore invoices if available
    if (this.feeRepository && archived.linkedData.invoices) {
      for (const invData of archived.linkedData.invoices) {
        const inv = StudentInvoice.create(
          {
            schoolId: invData.schoolId,
            studentId: invData.studentId,
            feeStructureId: invData.feeStructureId,
            academicYearId: invData.academicYearId,
            termId: invData.termId,
            invoiceNumber: invData.invoiceNumber,
            items: invData.items,
            amountBilled: invData.amountBilled,
            discountAmount: invData.discountAmount || 0,
            amountPayable: invData.amountPayable,
            amountPaid: invData.amountPaid || 0,
            balance: invData.balance,
            status: invData.status,
            dueDate: invData.dueDate
          },
          invData.id,
          new Date(invData.createdAt || Date.now())
        );
        await this.feeRepository.saveInvoice(inv);
      }
    }

    // Restore payments if available
    if (this.feeRepository && archived.linkedData.payments) {
      for (const payData of archived.linkedData.payments) {
        const pay = Payment.create(
          {
            schoolId: payData.schoolId,
            invoiceId: payData.invoiceId,
            studentId: payData.studentId,
            receiptNumber: payData.receiptNumber,
            amount: payData.amount,
            paymentMethod: payData.paymentMethod,
            transactionReference: payData.transactionReference,
            mpesaPhoneNumber: payData.mpesaPhoneNumber,
            paymentDate: payData.paymentDate,
            recordedByUserId: payData.recordedByUserId,
            status: payData.status,
            notes: payData.notes
          },
          payData.id,
          new Date(payData.createdAt || Date.now())
        );
        await this.feeRepository.savePayment(pay);
      }
    }

    // Restore the saved academic and operational records before removing the recovery snapshot.
    const linked = archived.linkedData;
    if (this.CBCRepository) {
      for (const row of linked.formativeAssessments || [])
        await this.CBCRepository.saveFormative(FormativeAssessment.create(row, row.id, new Date(row.createdAt || Date.now())));
      for (const row of linked.summativeAssessments || [])
        await this.CBCRepository.saveSummative(SummativeAssessment.create(row, row.id, new Date(row.createdAt || Date.now())));
      for (const row of linked.reportCards || [])
        await this.CBCRepository.saveReportCard(CBCReportCard.create({ ...row,
          attendanceDaysPresent: row.attendanceDaysPresent ?? row.attendanceSummary?.present ?? 0,
          attendanceDaysTotal: row.attendanceDaysTotal ?? row.attendanceSummary?.total ?? 0,
        }, row.id, new Date(row.createdAt || Date.now())));
    }
    if (this.lunchFeeRepository) {
      for (const row of linked.lunchEnrollments || []) await this.lunchFeeRepository.save(LunchEnrollment.create({ ...row, enrolledAt: new Date(row.enrolledAt || row.createdAt || Date.now()) }, row.id, new Date(row.createdAt || Date.now())));
      for (const row of linked.lunchPayments || []) await this.lunchFeeRepository.savePayment({ ...row, createdAt: new Date(row.createdAt || Date.now()) });
    }
    if (this.attendanceRepository) {
      for (const row of linked.attendanceRecords || []) {
        const register = await this.attendanceRepository.findRegisterById(row.registerId);
        if (register && row.entry) {
          register.markEntry(row.entry);
          await this.attendanceRepository.updateRegister(register);
        } else if (row.register && row.entry) {
          await this.attendanceRepository.saveRegister(AttendanceRegister.create({ ...row.register, entries: [row.entry] }, row.registerId));
        }
      }
    }
    if (this.ediaryRepository) for (const row of linked.ediaryEntries || []) {
      // Whole-class entries remain in place; restore only learner-specific messages.
      if (row.studentId === archived.studentId) await this.ediaryRepository.save(EDiaryEntry.create(row, row.id, new Date(row.createdAt || Date.now())));
    }
    if (this.mediaRepository) for (const row of linked.progressPhotos || [])
      await this.mediaRepository.saveProgressPhoto(StudentProgressPhoto.create(row, row.id, new Date(row.createdAt || Date.now())));

    // Restore or re-link guardians & parents
    if (this.guardianRepository && archived.linkedData.guardians) {
      for (const gData of archived.linkedData.guardians) {
        // 1. Restore parent User account if missing from users table
        if (gData.parentUser && this.userRepository) {
          const existingUser = await this.userRepository.findById(gData.parentUser.id);
          if (!existingUser) {
            const restoredUser = User.create(
              {
                email: gData.parentUser.email,
                phone: gData.parentUser.phone,
                passwordHash: gData.parentUser.passwordHash,
                firstName: gData.parentUser.firstName,
                lastName: gData.parentUser.lastName,
                role: gData.parentUser.role,
                status: gData.parentUser.status,
                schoolId: gData.parentUser.schoolId,
                mustChangePassword: gData.parentUser.mustChangePassword
              },
              gData.parentUser.id
            );
            await this.userRepository.save(restoredUser);
          } else if (existingUser.status === UserStatus.SUSPENDED && [UserRole.PARENT, UserRole.GUARDIAN].includes(existingUser.role) && gData.parentUser.status === UserStatus.ACTIVE) {
            existingUser.setStatus(UserStatus.ACTIVE);
            await this.userRepository.update(existingUser);
          }
        }

        // 2. Restore Guardian entity if missing, or re-link student if existing
        const existingGuardian = await this.guardianRepository.findById(gData.id);
        if (!existingGuardian) {
          const restoredGuardian = Guardian.create(
            {
              userId: gData.userId,
              nationalId: gData.nationalId,
              occupation: gData.occupation,
              relationship: gData.relationship,
              emergencyContact: gData.emergencyContact,
              studentIds: [archived.studentId]
            },
            gData.id
          );
          await this.guardianRepository.save(restoredGuardian);
        } else {
          existingGuardian.linkStudent(archived.studentId);
          await this.guardianRepository.update(existingGuardian);
        }
      }
    }

    // Remove from archive table
    await this.deletedStudentRepository.delete(deletedStudentId);

    return student;
  }

  public async withdrawStudent(
    studentId: string,
    dto: {
      withdrawalDate: string;
      reason: string;
      destinationSchool?: string;
      notes?: string;
    },
    requestingUser?: UserContext
  ) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required to process student withdrawal.');
    }

    const allowedRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER
    ];

    if (!allowedRoles.includes(requestingUser.role)) {
      throw new ForbiddenError('Access Denied: Only Administrators and Head Teachers can withdraw students.');
    }

    if (!dto.withdrawalDate || !dto.reason || dto.reason.trim() === '') {
      throw new ValidationError('Withdrawal date and reason are required.');
    }

    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student', studentId);
    }

    // 1. Calculate outstanding balances
    const feeInvoices = this.feeRepository ? await this.feeRepository.findInvoices({ studentId }) : [];
    const outstandingFeeBalance = feeInvoices.reduce((sum, inv) => sum + (inv.balance || 0), 0);

    const lunchEnrollments = this.lunchFeeRepository ? await this.lunchFeeRepository.findEnrollments({ studentId }) : [];
    const outstandingLunchBalance = lunchEnrollments.reduce((sum, enr) => sum + (enr.balance || 0), 0);

    // 2. Withdraw student
    student.withdraw({
      withdrawalDate: dto.withdrawalDate,
      reason: dto.reason.trim(),
      destinationSchool: dto.destinationSchool?.trim(),
      staffUserId: requestingUser.userId,
      notes: dto.notes?.trim()
    });
    await this.studentRepository.update(student);

    // 3. Parent / Guardian isolation & multi-role protection
    const guardians = await this.guardianRepository.findByStudentId(studentId);
    for (const g of guardians) {
      const otherStudentIds = (g.studentIds || []).filter(id => id !== studentId);
      let hasOtherActiveStudents = false;
      for (const otherId of otherStudentIds) {
        const otherStud = await this.studentRepository.findById(otherId);
        if (otherStud && (otherStud.status === StudentStatus.ACTIVE || !otherStud.status)) {
          hasOtherActiveStudents = true;
          break;
        }
      }

      g.unlinkStudent(studentId);
      await this.guardianRepository.update(g);

      if (!hasOtherActiveStudents && g.userId) {
        const parentUser = await this.userRepository.findById(g.userId);
        if (parentUser) {
          const isStaff = [
            UserRole.SUPER_ADMIN,
            UserRole.ADMIN,
            UserRole.SCHOOL_ADMIN,
            UserRole.HEAD_TEACHER,
            UserRole.TEACHER,
            UserRole.BURSAR,
            UserRole.ACCOUNTANT
          ].includes(parentUser.role);

          if (!isStaff) {
            parentUser.setStatus(UserStatus.SUSPENDED);
            await this.userRepository.update(parentUser);
          }
        }
      }
    }

    return {
      message: `Learner ${student.fullName} has been withdrawn successfully.`,
      student: student.toJSON(),
      outstandingBalances: {
        feeBalance: outstandingFeeBalance,
        lunchBalance: outstandingLunchBalance,
        totalOutstanding: Math.round((outstandingFeeBalance + outstandingLunchBalance) * 100) / 100
      }
    };
  }

  public async suspendStudent(
    studentId: string,
    reason?: string,
    requestingUser?: UserContext
  ) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required to suspend student.');
    }

    const allowedRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER
    ];

    if (!allowedRoles.includes(requestingUser.role)) {
      throw new ForbiddenError('Access Denied: Only Administrators and Head Teachers can suspend students.');
    }

    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student', studentId);
    }

    student.suspend(reason);
    await this.studentRepository.update(student);

    return {
      message: `Learner ${student.fullName} has been suspended.`,
      student: student.toJSON()
    };
  }

  public async reactivateStudent(
    studentId: string,
    requestingUser?: UserContext
  ) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required to reactivate student.');
    }

    const allowedRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER
    ];

    if (!allowedRoles.includes(requestingUser.role)) {
      throw new ForbiddenError('Access Denied: Only Administrators and Head Teachers can reactivate students.');
    }

    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student', studentId);
    }

    student.reactivate();
    await this.studentRepository.update(student);

    // Reactivate parent account if suspended
    const guardians = await this.guardianRepository.findByStudentId(studentId);
    for (const g of guardians) {
      if (g.userId) {
        const parentUser = await this.userRepository.findById(g.userId);
        if (parentUser && parentUser.status === UserStatus.SUSPENDED) {
          parentUser.setStatus(UserStatus.ACTIVE);
          await this.userRepository.update(parentUser);
        }
      }
    }

    return {
      message: `Learner ${student.fullName} has been reactivated successfully.`,
      student: student.toJSON()
    };
  }

  public async permanentDeleteStudent(
    archivedId: string,
    requestingUser?: UserContext
  ) {
    if (!this.archiveRetention) throw new ValidationError('Archive storage is not available.');
    return this.archiveRetention.withArchiveLock(archivedId, () => this.deleteArchivedStudentPermanently(archivedId, requestingUser));
  }

  private async deleteArchivedStudentPermanently(archivedId: string, requestingUser?: UserContext) {
    if (!requestingUser) {
      throw new ForbiddenError('Authentication required for permanent deletion.');
    }

    const elevatedRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN
    ];

    if (!elevatedRoles.includes(requestingUser.role)) {
      throw new ForbiddenError('Access Denied: Permanent deletion requires elevated Administrator authority.');
    }

    if (!this.deletedStudentRepository) {
      throw new ValidationError('Deleted students repository is not available');
    }

    const archived = await this.deletedStudentRepository.findById(archivedId);
    if (!archived) {
      throw new NotFoundError('DeletedStudent', archivedId);
    }

    if (!requestingUser.schoolId || archived.schoolId !== requestingUser.schoolId) throw new ForbiddenError('School archive access denied.');
    if (await this.studentRepository.findById(archived.studentId)) throw new ConflictError('This learner has active records. Complete or resolve restoration before deleting the archive.');

    await this.deletedStudentRepository.delete(archivedId);

    return {
      message: `Archived record for '${archived.fullName}' (Adm: ${archived.admissionNumber}) permanently deleted by an administrator.`,
      purgedId: archivedId
    };
  }

  public async getArchiveCompletenessReport(archivedId: string, actor?: UserContext) {
    if (!this.deletedStudentRepository) {
      throw new ValidationError('Deleted students repository is not available');
    }

    const archived = await this.deletedStudentRepository.findById(archivedId);
    if (!archived) {
      throw new NotFoundError('DeletedStudent', archivedId);
    }

    if (actor && (!actor.schoolId || archived.schoolId !== actor.schoolId)) throw new ForbiddenError('School archive access denied.');

    const ld = archived.linkedData || {};
    const domainChecks = [
      { domain: 'profile', name: 'Learner Profile & Bio', present: Boolean(archived.studentData), count: archived.studentData ? 1 : 0 },
      { domain: 'invoices', name: 'General Fee Invoices', present: Array.isArray(ld.invoices), count: Array.isArray(ld.invoices) ? ld.invoices.length : 0 },
      { domain: 'payments', name: 'General Fee Payments', present: Array.isArray(ld.payments), count: Array.isArray(ld.payments) ? ld.payments.length : 0 },
      { domain: 'lunchEnrollments', name: 'Lunch Enrollments', present: Array.isArray(ld.lunchEnrollments), count: Array.isArray(ld.lunchEnrollments) ? ld.lunchEnrollments.length : 0 },
      { domain: 'lunchPayments', name: 'Lunch Daily Payments', present: Array.isArray(ld.lunchPayments), count: Array.isArray(ld.lunchPayments) ? ld.lunchPayments.length : 0 },
      { domain: 'formativeAssessments', name: 'CBC Formative Assessments', present: Array.isArray(ld.formativeAssessments), count: Array.isArray(ld.formativeAssessments) ? ld.formativeAssessments.length : 0 },
      { domain: 'summativeAssessments', name: 'CBC Summative Assessments', present: Array.isArray(ld.summativeAssessments), count: Array.isArray(ld.summativeAssessments) ? ld.summativeAssessments.length : 0 },
      { domain: 'reportCards', name: 'Academic Report Cards', present: Array.isArray(ld.reportCards), count: Array.isArray(ld.reportCards) ? ld.reportCards.length : 0 },
      { domain: 'attendanceRecords', name: 'Attendance Registers & Entries', present: Array.isArray(ld.attendanceRecords), count: Array.isArray(ld.attendanceRecords) ? ld.attendanceRecords.length : 0 },
      { domain: 'complaints', name: 'Incident & Complaints Log', present: Array.isArray(ld.complaints), count: Array.isArray(ld.complaints) ? ld.complaints.length : 0 },
      { domain: 'ediaryEntries', name: 'Communication & E-Diary Entries', present: Array.isArray(ld.ediaryEntries), count: Array.isArray(ld.ediaryEntries) ? ld.ediaryEntries.length : 0 },
      { domain: 'progressPhotos', name: 'Progress Photos & Media', present: Array.isArray(ld.progressPhotos), count: Array.isArray(ld.progressPhotos) ? ld.progressPhotos.length : 0 }
    ];

    const totalDomains = domainChecks.length;
    const completenessScore = Math.round((domainChecks.filter(d => d.present).length / totalDomains) * 100);

    const domains = {
      profile: Boolean(archived.studentData),
      invoices: Array.isArray(ld.invoices) ? ld.invoices.length : 0,
      payments: Array.isArray(ld.payments) ? ld.payments.length : 0,
      lunchEnrollments: Array.isArray(ld.lunchEnrollments) ? ld.lunchEnrollments.length : 0,
      lunchPayments: Array.isArray(ld.lunchPayments) ? ld.lunchPayments.length : 0,
      formativeAssessments: Array.isArray(ld.formativeAssessments) ? ld.formativeAssessments.length : 0,
      summativeAssessments: Array.isArray(ld.summativeAssessments) ? ld.summativeAssessments.length : 0,
      reportCards: Array.isArray(ld.reportCards) ? ld.reportCards.length : 0,
      attendanceRecords: Array.isArray(ld.attendanceRecords) ? ld.attendanceRecords.length : 0,
      complaints: Array.isArray(ld.complaints) ? ld.complaints.length : 0,
      ediaryEntries: Array.isArray(ld.ediaryEntries) ? ld.ediaryEntries.length : 0,
      progressPhotos: Array.isArray(ld.progressPhotos) ? ld.progressPhotos.length : 0,
      guardians: Array.isArray(ld.guardians) ? ld.guardians.length : 0
    };

    const isComplete = domains.profile && Boolean(archived.admissionNumber);

    return {
      archivedId: archived.id,
      studentId: archived.studentId,
      fullName: archived.fullName,
      admissionNumber: archived.admissionNumber,
      isComplete,
      totalDomains,
      domainChecks,
      completenessScore,
      archivedAt: archived.archivedAt,
      retentionPolicyYears: archived.retentionPolicyYears,
      retentionExpiresAt: archived.retentionExpiresAt,
      domains
    };
  }
}
