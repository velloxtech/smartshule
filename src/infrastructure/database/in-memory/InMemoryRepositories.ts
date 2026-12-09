import { ArchiveRetentionPolicy } from '../../../core/domain/user/ArchiveRetentionPolicy';
import { IUserRepository } from '../../../core/ports/repositories/IUserRepository';
import { IFinancialApprovalRepository } from '../../../core/ports/repositories/IFinancialApprovalRepository';
import { FinancialApprovalRequest } from '../../../core/domain/finance/FinancialApprovalRequest';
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
  ReversalRequestFilterCriteria,
  BulkBillingBatchRecord
} from '../../../core/ports/repositories/IFeeRepository';
import {
  IMediaRepository,
  HelpRequestFilterCriteria,
  ProgressPhotoFilterCriteria
} from '../../../core/ports/repositories/IMediaRepository';
import {
  IEDiaryRepository,
  EDiaryFilterCriteria
} from '../../../core/ports/repositories/IEDiaryRepository';
import {
  IDeletedStudentRepository,
  DeletedStudentFilterCriteria
} from '../../../core/ports/repositories/IDeletedStudentRepository';

import { User } from '../../../core/domain/user/User';
import { Student, CBCGradeLevel } from '../../../core/domain/user/Student';
import { DeletedStudent } from '../../../core/domain/user/DeletedStudent';
import { Teacher } from '../../../core/domain/user/Teacher';
import { Guardian } from '../../../core/domain/user/Guardian';
import { School } from '../../../core/domain/academic/School';
import { AcademicYear, AcademicTerm } from '../../../core/domain/academic/AcademicYear';
import { ClassRoom, Stream, LearningArea } from '../../../core/domain/academic/ClassRoom';
import { GlobalSubject } from '../../../core/domain/academic/GlobalSubject';
import { ClassTeacherAssignment, SubjectTeacherAssignment } from '../../../core/domain/academic/TeacherAssignment';
import {
  Strand,
  SubStrand,
  FormativeAssessment,
  SummativeAssessment,
  CBCReportCard
} from '../../../core/domain/cbc/CbcAssessment';
import { SchemeOfWork } from '../../../core/domain/curriculum-plan/SchemeOfWork';
import { LessonPlan } from '../../../core/domain/curriculum-plan/LessonPlan';
import { Timetable, DayOfWeek } from '../../../core/domain/timetable/Timetable';
import { AttendanceRegister, AttendanceType } from '../../../core/domain/attendance/Attendance';
import {
  FeeStructure,
  StudentInvoice,
  Payment,
  Expense,
  OtherIncome,
  StudentFeeCredit,
  FeeCreditApplication
} from '../../../core/domain/finance/Fee';
import { TransactionReversalRequest } from '../../../core/domain/finance/TransactionReversalRequest';
import { FeeBannerConfig } from '../../../core/domain/finance/FeeBannerConfig';
import { ParentHelpRequest } from '../../../core/domain/media/ParentHelpRequest';
import { StudentProgressPhoto } from '../../../core/domain/media/StudentProgressPhoto';
import { EDiaryEntry } from '../../../core/domain/ediary/EDiaryEntry';
import { PhoneUtils } from '../../utils/PhoneUtils';
import { IdGenerator } from '../../../core/domain/shared/Errors';

export class InMemoryUserRepository implements IUserRepository {
  private users: Map<string, User> = new Map();

  public async findById(id: string): Promise<User | null> {
    return this.users.get(id) || null;
  }

  public async findByEmail(email: string): Promise<User | null> {
    if (!email || email.trim() === '') return null;
    const clean = email.toLowerCase().trim();
    for (const u of this.users.values()) {
      if (u.email && u.email.toLowerCase() === clean) return u;
    }
    return null;
  }

  public async findByPhone(phone: string): Promise<User | null> {
    if (!phone || phone.trim() === '') return null;
    for (const u of this.users.values()) {
      if (PhoneUtils.areMatches(u.phone, phone)) return u;
    }
    return null;
  }

  public async findAll(filters?: { schoolId?: string; role?: string }): Promise<User[]> {
    let result = Array.from(this.users.values());
    if (filters?.schoolId) result = result.filter(u => u.schoolId === filters.schoolId);
    if (filters?.role) result = result.filter(u => u.role === filters.role);
    return result;
  }

  public async save(user: User): Promise<void> {
    this.users.set(user.id, user);
  }

  public async update(user: User): Promise<void> {
    this.users.set(user.id, user);
  }

  public async delete(id: string): Promise<void> {
    this.users.delete(id);
  }
}

export class InMemoryStudentRepository implements IStudentRepository {
  async deleteParentPermissions(userId:string,studentId:string) { this.parentPermissions.get(userId)?.delete(studentId); }
  private parentPermissions = new Map<string, Map<string,{studentId:string;canViewFinances:boolean;canViewAcademics:boolean}>>();
  async findParentPermissions(userId:string) { return [...(this.parentPermissions.get(userId)?.values() || [])].map(row=>({...row})); }
  async saveParentPermissions(userId:string,studentId:string,_schoolId:string,permissions:{canViewFinances:boolean;canViewAcademics:boolean}) {
    if(!this.parentPermissions.has(userId))this.parentPermissions.set(userId,new Map());
    this.parentPermissions.get(userId)!.set(studentId,{studentId,...permissions});
  }
  private students: Map<string, Student> = new Map();

  public async findById(id: string): Promise<Student | null> {
    return this.students.get(id) || null;
  }

  public async findByAdmissionNumber(admissionNumber: string, schoolId?: string): Promise<Student | null> {
    let formatted: string | null = null;
    try {
      formatted = IdGenerator.formatAdmissionNumber(admissionNumber);
    } catch {}
    for (const s of this.students.values()) {
      if (s.admissionNumber === admissionNumber || (formatted && s.admissionNumber === formatted)) {
        if (!schoolId || s.schoolId === schoolId) return s;
      }
    }
    return null;
  }

  public async findByUpiNumber(upiNumber: string): Promise<Student | null> {
    for (const s of this.students.values()) {
      if (s.upiNumber === upiNumber) return s;
    }
    return null;
  }

  public async findByGuardianId(guardianId: string): Promise<Student[]> {
    return Array.from(this.students.values()).filter(
      s => s.guardianIds && Array.isArray(s.guardianIds) && s.guardianIds.includes(guardianId)
    );
  }

  public async findAll(filters?: StudentFilterCriteria): Promise<Student[]> {
    let result = Array.from(this.students.values());
    if (filters?.schoolId) result = result.filter(s => s.schoolId === filters.schoolId);
    if (filters?.gradeLevel) result = result.filter(s => s.gradeLevel === filters.gradeLevel);
    if (filters?.classroomId) result = result.filter(s => s.classroomId === filters.classroomId);
    if (filters?.streamId) result = result.filter(s => s.streamId === filters.streamId);
    if (filters?.academicYearId) result = result.filter(s => s.academicYearId === filters.academicYearId);
    if (filters?.guardianId) {
      result = result.filter(s => s.guardianIds && Array.isArray(s.guardianIds) && s.guardianIds.includes(filters.guardianId!));
    }
    if (filters?.search) {
      const search = filters.search.toLowerCase();
      const searchDigits = search.replace(/\D/g, '');
      const paddedSearchAdm = searchDigits ? searchDigits.padStart(4, '0') : '';
      result = result.filter(
        s =>
          s.fullName.toLowerCase().includes(search) ||
          s.admissionNumber.toLowerCase().includes(search) ||
          (paddedSearchAdm && s.admissionNumber === paddedSearchAdm) ||
          (s.upiNumber && s.upiNumber.toLowerCase().includes(search))
      );
    }
    return result;
  }

  public async findByIds(ids: string[]): Promise<Student[]> {
    return ids.map(id => this.students.get(id)).filter((s): s is Student => !!s);
  }

  public async save(student: Student): Promise<void> {
    this.students.set(student.id, student);
  }

  public async update(student: Student): Promise<void> {
    this.students.set(student.id, student);
  }

  public async delete(id: string): Promise<void> {
    this.students.delete(id);
  }
}

export class InMemoryTeacherRepository implements ITeacherRepository {
  private teachers: Map<string, Teacher> = new Map();

  public async findById(id: string): Promise<Teacher | null> {
    return this.teachers.get(id) || null;
  }

  public async findByUserId(userId: string): Promise<Teacher | null> {
    for (const t of this.teachers.values()) {
      if (t.userId === userId) return t;
    }
    return null;
  }

  public async findByEmployeeNumber(empNumber: string): Promise<Teacher | null> {
    for (const t of this.teachers.values()) {
      if (t.employeeNumber === empNumber) return t;
    }
    return null;
  }

  public async findAll(): Promise<Teacher[]> {
    return Array.from(this.teachers.values());
  }

  public async save(teacher: Teacher): Promise<void> {
    this.teachers.set(teacher.id, teacher);
  }

  public async saveWithUser(teacher: Teacher, user: User, userRepository?: any): Promise<void> {
    if (userRepository) {
      await userRepository.save(user);
      try {
        await this.save(teacher);
      } catch (err) {
        await userRepository.delete(user.id).catch(() => {});
        throw err;
      }
    } else {
      await this.save(teacher);
    }
  }

  public async update(teacher: Teacher): Promise<void> {
    this.teachers.set(teacher.id, teacher);
  }

  public async delete(id: string): Promise<void> {
    this.teachers.delete(id);
  }
}

export class InMemoryGuardianRepository implements IGuardianRepository {
  private guardians: Map<string, Guardian> = new Map();

  public async findById(id: string): Promise<Guardian | null> {
    return this.guardians.get(id) || null;
  }

  public async findByUserId(userId: string): Promise<Guardian | null> {
    for (const g of this.guardians.values()) {
      if (g.userId === userId) return g;
    }
    return null;
  }

  public async findByStudentId(studentId: string): Promise<Guardian[]> {
    return Array.from(this.guardians.values()).filter(g => g.studentIds.includes(studentId));
  }

  public async findByPhone(phone: string): Promise<Guardian | null> {
    for (const g of this.guardians.values()) {
      if (PhoneUtils.areMatches(g.emergencyContact, phone)) return g;
    }
    return null;
  }

  public async findAll(): Promise<Guardian[]> {
    return Array.from(this.guardians.values());
  }

  public async save(guardian: Guardian): Promise<void> {
    this.guardians.set(guardian.id, guardian);
  }

  public async update(guardian: Guardian): Promise<void> {
    this.guardians.set(guardian.id, guardian);
  }

  public async delete(id: string): Promise<void> {
    this.guardians.delete(id);
  }
}

export class InMemoryAcademicRepository implements IAcademicRepository {
  private school: School | null = null;
  private years: Map<string, AcademicYear> = new Map();
  private terms: Map<string, AcademicTerm> = new Map();
  private classes: Map<string, ClassRoom> = new Map();
  private streams: Map<string, Stream> = new Map();
  private globalSubjects: Map<string, GlobalSubject> = new Map();
  private learningAreas: Map<string, LearningArea> = new Map();
  private classTeacherAssignments: Map<string, ClassTeacherAssignment> = new Map();
  private subjectTeacherAssignments: Map<string, SubjectTeacherAssignment> = new Map();

  public async getSchool(id?: string): Promise<School | null> {
    return this.school;
  }

  public async saveSchool(school: School): Promise<void> {
    this.school = school;
  }

  public async updateSchool(school: School): Promise<void> {
    this.school = school;
  }

  // Academic Year
  public async findYearById(id: string): Promise<AcademicYear | null> {
    return this.years.get(id) || null;
  }

  public async findCurrentYear(schoolId?: string): Promise<AcademicYear | null> {
    for (const y of this.years.values()) {
      if (y.isCurrent && (!schoolId || y.schoolId === schoolId)) return y;
    }
    return null;
  }

  public async findAllYears(schoolId?: string): Promise<AcademicYear[]> {
    let result = Array.from(this.years.values());
    if (schoolId) result = result.filter(y => y.schoolId === schoolId);
    return result;
  }

  public async saveYear(year: AcademicYear): Promise<void> {
    this.years.set(year.id, year);
  }

  public async updateYear(year: AcademicYear): Promise<void> {
    this.years.set(year.id, year);
  }

  // Academic Term
  public async findTermById(id: string): Promise<AcademicTerm | null> {
    return this.terms.get(id) || null;
  }

  public async findCurrentTerm(yearId?: string): Promise<AcademicTerm | null> {
    for (const t of this.terms.values()) {
      if (t.isCurrent && (!yearId || t.academicYearId === yearId)) return t;
    }
    return null;
  }

  public async findTermsByYear(yearId: string): Promise<AcademicTerm[]> {
    return Array.from(this.terms.values()).filter(t => t.academicYearId === yearId);
  }

  public async saveTerm(term: AcademicTerm): Promise<void> {
    for (const existing of this.terms.values()) {
      if (existing.id !== term.id && existing.academicYearId === term.academicYearId) {
        if (existing.termNumber === term.termNumber || existing.name.trim().toLowerCase() === term.name.trim().toLowerCase()) {
          const err: any = new Error('duplicate key value violates unique constraint "uq_academic_terms_year_number"');
          err.code = '23505';
          throw err;
        }
      }
    }
    this.terms.set(term.id, term);
  }

  public async updateTerm(term: AcademicTerm): Promise<void> {
    this.terms.set(term.id, term);
  }

  // Classrooms
  public async findClassById(id: string): Promise<ClassRoom | null> {
    return this.classes.get(id) || null;
  }

  public async findAllClasses(schoolId?: string): Promise<ClassRoom[]> {
    let result = Array.from(this.classes.values());
    if (schoolId) result = result.filter(c => c.schoolId === schoolId);
    return result;
  }

  public async saveClass(classRoom: ClassRoom): Promise<void> {
    this.classes.set(classRoom.id, classRoom);
  }

  // Streams
  public async findStreamById(id: string): Promise<Stream | null> {
    return this.streams.get(id) || null;
  }

  public async findStreamsByClass(classRoomId: string): Promise<Stream[]> {
    return Array.from(this.streams.values()).filter(s => s.classRoomId === classRoomId);
  }

  public async findAllStreams(): Promise<Stream[]> {
    return Array.from(this.streams.values());
  }

  public async saveStream(stream: Stream): Promise<void> {
    this.streams.set(stream.id, stream);
  }

  public async updateStream(stream: Stream): Promise<void> {
    this.streams.set(stream.id, stream);
  }

  // Global Subjects Catalogue
  public async findGlobalSubjectById(id: string): Promise<GlobalSubject | null> {
    return this.globalSubjects.get(id) || null;
  }

  public async findAllGlobalSubjects(schoolId?: string): Promise<GlobalSubject[]> {
    let result = Array.from(this.globalSubjects.values());
    if (schoolId) result = result.filter(s => s.schoolId === schoolId);
    return result;
  }

  public async saveGlobalSubject(subject: GlobalSubject): Promise<void> {
    this.globalSubjects.set(subject.id, subject);
  }

  // Learning Areas
  public async findLearningAreaById(id: string): Promise<LearningArea | null> {
    return this.learningAreas.get(id) || null;
  }

  public async findAllLearningAreas(filters?: { gradeLevel?: CBCGradeLevel; schoolId?: string; globalSubjectId?: string }): Promise<LearningArea[]> {
    let result = Array.from(this.learningAreas.values());
    if (filters?.schoolId) result = result.filter(a => a.schoolId === filters.schoolId);
    if (filters?.gradeLevel) result = result.filter(a => a.gradeLevel === filters.gradeLevel);
    if (filters?.globalSubjectId) result = result.filter(a => a.globalSubjectId === filters.globalSubjectId);
    return result;
  }

  public async saveLearningArea(area: LearningArea): Promise<void> {
    this.learningAreas.set(area.id, area);
  }

  // Class Teacher Assignments
  public async saveClassTeacherAssignment(assignment: ClassTeacherAssignment): Promise<void> {
    this.classTeacherAssignments.set(assignment.id, assignment);
  }

  public async findClassTeacherAssignments(filters?: {
    schoolId?: string;
    academicYearId?: string;
    classRoomId?: string;
    streamId?: string;
    teacherId?: string;
    isActive?: boolean;
  }): Promise<ClassTeacherAssignment[]> {
    let result = Array.from(this.classTeacherAssignments.values());
    if (filters?.schoolId) result = result.filter(a => a.schoolId === filters.schoolId);
    if (filters?.academicYearId) result = result.filter(a => a.academicYearId === filters.academicYearId);
    if (filters?.classRoomId) result = result.filter(a => a.classRoomId === filters.classRoomId);
    if (filters?.streamId) result = result.filter(a => a.streamId === filters.streamId);
    if (filters?.teacherId) result = result.filter(a => a.teacherId === filters.teacherId);
    if (filters?.isActive !== undefined) result = result.filter(a => a.isActive === filters.isActive);
    return result.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  // Subject Teacher Assignments
  public async saveSubjectTeacherAssignment(assignment: SubjectTeacherAssignment): Promise<void> {
    this.subjectTeacherAssignments.set(assignment.id, assignment);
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
    let result = Array.from(this.subjectTeacherAssignments.values());
    if (filters?.schoolId) result = result.filter(a => a.schoolId === filters.schoolId);
    if (filters?.academicYearId) result = result.filter(a => a.academicYearId === filters.academicYearId);
    if (filters?.classRoomId) result = result.filter(a => a.classRoomId === filters.classRoomId);
    if (filters?.streamId) result = result.filter(a => a.streamId === filters.streamId);
    if (filters?.learningAreaId) result = result.filter(a => a.learningAreaId === filters.learningAreaId);
    if (filters?.teacherId) result = result.filter(a => a.teacherId === filters.teacherId);
    if (filters?.role) result = result.filter(a => a.role === filters.role);
    if (filters?.isActive !== undefined) result = result.filter(a => a.isActive === filters.isActive);
    return result.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  }

  public async deleteClass(id: string): Promise<void> {
    this.classes.delete(id);
    for (const [sId, s] of this.streams.entries()) {
      if (s.classRoomId === id) this.streams.delete(sId);
    }
  }

  public async deleteStream(id: string): Promise<void> {
    this.streams.delete(id);
  }

  public async deleteLearningArea(id: string): Promise<void> {
    this.learningAreas.delete(id);
  }
}

export class InMemoryCBCAssessmentRepository implements ICBCAssessmentRepository {
  public async findStrandsByIds(ids:string[]):Promise<Strand[]>{return [...this.strands.values()].filter(strand=>ids.includes(strand.id));}
  public async findSubStrandsByIds(ids:string[]):Promise<SubStrand[]>{return [...this.subStrands.values()].filter(sub=>ids.includes(sub.id));}

  private strands: Map<string, Strand> = new Map();
  private subStrands: Map<string, SubStrand> = new Map();
  private formatives: Map<string, FormativeAssessment> = new Map();
  private summatives: Map<string, SummativeAssessment> = new Map();
  private reportCards: Map<string, CBCReportCard> = new Map();

  // Strands
  public async findStrandById(id: string): Promise<Strand | null> {
    const direct = this.strands.get(id);
    if (direct) return direct;
    return Array.from(this.strands.values()).find(s => s.code === id) || null;
  }

  public async findStrandsByLearningArea(learningAreaId: string, gradeLevel?: CBCGradeLevel): Promise<Strand[]> {
    const seen = new Set<string>();
    return Array.from(this.strands.values()).filter(strand =>
      strand.learningAreaId === learningAreaId && (!gradeLevel || strand.gradeLevel === gradeLevel)
    ).filter(strand => {
      const title = strand.title.trim().toLowerCase();
      if (seen.has(title)) return false;
      seen.add(title);
      return true;
    });
  }

  public async saveStrand(strand: Strand): Promise<void> {
    this.strands.set(strand.id, strand);
  }

  public async deleteStrand(id: string): Promise<void> {
    this.strands.delete(id);
    for (const [subId, sub] of this.subStrands.entries()) {
      if (sub.strandId === id) this.subStrands.delete(subId);
    }
  }

  // SubStrands
  public async findSubStrandById(id: string): Promise<SubStrand | null> {
    const direct = this.subStrands.get(id);
    if (direct) return direct;
    return Array.from(this.subStrands.values()).find(s => s.code === id) || null;
  }

  public async findSubStrandsByStrand(strandId: string): Promise<SubStrand[]> {
    const allSubs = Array.from(this.subStrands.values());
    const directSubs = allSubs.filter(s => s.strandId === strandId);
    if (directSubs.length > 0) return directSubs;

    const strand = await this.findStrandById(strandId);
    if (strand) {
      return allSubs.filter(s => s.strandId === strand.id);
    }
    return [];
  }

  public async saveSubStrand(subStrand: SubStrand): Promise<void> {
    this.subStrands.set(subStrand.id, subStrand);
  }

  public async deleteSubStrand(id: string): Promise<void> {
    this.subStrands.delete(id);
  }

  // Formatives
  public async findFormativeById(id: string): Promise<FormativeAssessment | null> {
    return this.formatives.get(id) || null;
  }

  public async findFormatives(filters: FormativeFilterCriteria): Promise<FormativeAssessment[]> {
    let result = Array.from(this.formatives.values());
    if (filters.studentId) result = result.filter(f => f.studentId === filters.studentId);
    if (filters.learningAreaId) result = result.filter(f => f.learningAreaId === filters.learningAreaId);
    if (filters.termId) {
      const t = filters.termId;
      const alt = t.includes('-t') ? t.replace('-t', '-') : t.replace(/-(\d)$/, '-t$1');
      result = result.filter(f => f.termId === t || f.termId === alt);
    }
    if (filters.academicYearId) result = result.filter(f => f.academicYearId === filters.academicYearId);
    if (filters.subStrandId) result = result.filter(f => f.subStrandId === filters.subStrandId);
    return result;
  }

  public async saveFormative(assessment: FormativeAssessment): Promise<void> {
    this.formatives.set(assessment.id, assessment);
  }

  public async updateFormative(assessment: FormativeAssessment): Promise<void> {
    this.formatives.set(assessment.id, assessment);
  }

  public async deleteFormative(id: string): Promise<void> {
    this.formatives.delete(id);
  }

  public async deleteFormativesByStudent(studentId: string): Promise<void> {
    for (const [id, f] of this.formatives.entries()) {
      if (f.studentId === studentId) {
        this.formatives.delete(id);
      }
    }
  }

  // Summatives
  public async findSummativeById(id: string): Promise<SummativeAssessment | null> {
    return this.summatives.get(id) || null;
  }

  public async findSummatives(filters: SummativeFilterCriteria): Promise<SummativeAssessment[]> {
    let result = Array.from(this.summatives.values());
    if (filters.studentId) result = result.filter(s => s.studentId === filters.studentId);
    if (filters.learningAreaId) result = result.filter(s => s.learningAreaId === filters.learningAreaId);
    if (filters.termId) {
      const t = filters.termId;
      const alt = t.includes('-t') ? t.replace('-t', '-') : t.replace(/-(\d)$/, '-t$1');
      result = result.filter(s => s.termId === t || s.termId === alt);
    }
    if (filters.academicYearId) result = result.filter(s => s.academicYearId === filters.academicYearId);
    return result;
  }

  public async saveSummative(assessment: SummativeAssessment): Promise<void> {
    this.summatives.set(assessment.id, assessment);
  }

  public async updateSummative(assessment: SummativeAssessment): Promise<void> {
    this.summatives.set(assessment.id, assessment);
  }

  public async deleteSummative(id: string): Promise<void> {
    this.summatives.delete(id);
  }

  public async deleteSummativesByStudent(studentId: string): Promise<void> {
    for (const [id, s] of this.summatives.entries()) {
      if (s.studentId === studentId) {
        this.summatives.delete(id);
      }
    }
  }

  // Report Cards
  public async findReportCardById(id: string): Promise<CBCReportCard | null> {
    return this.reportCards.get(id) || null;
  }

  public async findReportCard(studentId: string, termId: string, academicYearId: string): Promise<CBCReportCard | null> {
    const termCandidates = [termId];
    if (termId.includes('-t')) termCandidates.push(termId.replace('-t', '-'));
    else if (/-\d+$/.test(termId)) termCandidates.push(termId.replace(/-(\d+)$/, '-t$1'));
    const yearMatch = termId.match(/20\d{2}/);
    const yr = yearMatch ? yearMatch[0] : new Date().getFullYear().toString();
    if (/term[_-]?3\b|3$/i.test(termId)) termCandidates.push(`term-${yr}-t3`, `term-${yr}-3`);
    if (/term[_-]?2\b|2$/i.test(termId)) termCandidates.push(`term-${yr}-t2`, `term-${yr}-2`);
    if (/term[_-]?1\b|1$/i.test(termId)) termCandidates.push(`term-${yr}-t1`, `term-${yr}-1`);

    const yearCandidates = [academicYearId];
    if (academicYearId.startsWith('year-')) yearCandidates.push(academicYearId.replace('year-', ''));
    else yearCandidates.push(`year-${academicYearId}`);

    for (const rc of this.reportCards.values()) {
      if (rc.studentId === studentId && termCandidates.includes(rc.termId) && yearCandidates.includes(rc.academicYearId)) {
        return rc;
      }
    }
    // Fallback without year check
    for (const rc of this.reportCards.values()) {
      if (rc.studentId === studentId && termCandidates.includes(rc.termId)) {
        return rc;
      }
    }
    return null;
  }

  public async findReportCardsByStudent(studentId: string): Promise<CBCReportCard[]> {
    return Array.from(this.reportCards.values()).filter(rc => rc.studentId === studentId);
  }

  public async findReportCardsByTerm(termId: string, streamId?: string): Promise<CBCReportCard[]> {
    const termCandidates = [termId];
    if (termId.includes('-t')) termCandidates.push(termId.replace('-t', '-'));
    else if (/-\d+$/.test(termId)) termCandidates.push(termId.replace(/-(\d+)$/, '-t$1'));
    const yearMatch = termId.match(/20\d{2}/);
    const yr = yearMatch ? yearMatch[0] : new Date().getFullYear().toString();
    if (/term[_-]?3\b|3$/i.test(termId)) termCandidates.push(`term-${yr}-t3`, `term-${yr}-3`);

    let result = Array.from(this.reportCards.values()).filter(rc => termCandidates.includes(rc.termId));
    if (streamId) result = result.filter(rc => rc.streamId === streamId);
    return result;
  }

  public async saveReportCard(reportCard: CBCReportCard): Promise<void> {
    this.reportCards.set(reportCard.id, reportCard);
  }

  public async updateReportCard(reportCard: CBCReportCard): Promise<void> {
    this.reportCards.set(reportCard.id, reportCard);
  }

  public async deleteReportCardsByStudent(studentId: string): Promise<void> {
    for (const [id, rc] of this.reportCards.entries()) {
      if (rc.studentId === studentId) {
        this.reportCards.delete(id);
      }
    }
  }
}

export class InMemorySchemeOfWorkRepository implements ISchemeOfWorkRepository {
  private schemes: Map<string, SchemeOfWork> = new Map();

  public async findById(id: string): Promise<SchemeOfWork | null> {
    return this.schemes.get(id) || null;
  }

  public async findAll(filters?: SchemeFilterCriteria): Promise<SchemeOfWork[]> {
    let result = Array.from(this.schemes.values());
    if (filters?.teacherId) result = result.filter(s => s.teacherId === filters.teacherId);
    if (filters?.learningAreaId) result = result.filter(s => s.learningAreaId === filters.learningAreaId);
    if (filters?.classRoomId) result = result.filter(s => s.classRoomId === filters.classRoomId);
    if (filters?.termId) result = result.filter(s => s.termId === filters.termId);
    if (filters?.academicYearId) result = result.filter(s => s.academicYearId === filters.academicYearId);
    if (filters?.status) result = result.filter(s => s.status === filters.status);
    return result;
  }

  public async save(scheme: SchemeOfWork): Promise<void> {
    this.schemes.set(scheme.id, scheme);
  }

  public async update(scheme: SchemeOfWork): Promise<void> {
    this.schemes.set(scheme.id, scheme);
  }

  public async delete(id: string): Promise<void> {
    this.schemes.delete(id);
  }
}

export class InMemoryLessonPlanRepository implements ILessonPlanRepository {
  private plans: Map<string, LessonPlan> = new Map();

  public async findById(id: string): Promise<LessonPlan | null> {
    return this.plans.get(id) || null;
  }

  public async findAll(filters?: LessonPlanFilterCriteria): Promise<LessonPlan[]> {
    let result = Array.from(this.plans.values());
    if (filters?.teacherId) result = result.filter(p => p.teacherId === filters.teacherId);
    if (filters?.learningAreaId) result = result.filter(p => p.learningAreaId === filters.learningAreaId);
    if (filters?.classRoomId) result = result.filter(p => p.classRoomId === filters.classRoomId);
    if (filters?.streamId) result = result.filter(p => p.streamId === filters.streamId);
    return result;
  }

  public async findBySchemeEntryId(schemeEntryId: string): Promise<LessonPlan[]> {
    return Array.from(this.plans.values()).filter(p => p.toJSON().schemeOfWorkEntryId === schemeEntryId);
  }

  public async save(lessonPlan: LessonPlan): Promise<void> {
    this.plans.set(lessonPlan.id, lessonPlan);
  }

  public async update(lessonPlan: LessonPlan): Promise<void> {
    this.plans.set(lessonPlan.id, lessonPlan);
  }

  public async delete(id: string): Promise<void> {
    this.plans.delete(id);
  }
}

export class InMemoryTimetableRepository implements ITimetableRepository {
  private timetables: Map<string, Timetable> = new Map();

  public async findById(id: string): Promise<Timetable | null> {
    return this.timetables.get(id) || null;
  }

  public async findByStream(streamId: string, termId?: string): Promise<Timetable | null> {
    for (const t of this.timetables.values()) {
      if (t.streamId === streamId && (!termId || t.termId === termId)) return t;
    }
    return null;
  }

  public async findByClass(classRoomId: string, termId?: string): Promise<Timetable[]> {
    return Array.from(this.timetables.values()).filter(t => t.classRoomId === classRoomId && (!termId || termId.trim() === '' || t.termId === termId));
  }

  public async findByTeacher(teacherId: string, termId?: string): Promise<any[]> {
    const slots = [];
    for (const t of this.timetables.values()) {
      if (!termId || termId.trim() === '' || t.termId === termId) {
        for (const s of t.slots) {
          if (s.teacherId === teacherId) {
            slots.push({
              id: s.id,
              timetableId: t.id,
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
    this.timetables.set(timetable.id, timetable);
  }

  public async update(timetable: Timetable): Promise<void> {
    this.timetables.set(timetable.id, timetable);
  }

  public async delete(id: string): Promise<void> {
    this.timetables.delete(id);
  }
}

export class InMemoryAttendanceRepository implements IAttendanceRepository {
  private registers: Map<string, AttendanceRegister> = new Map();

  public async findRegisterById(id: string): Promise<AttendanceRegister | null> {
    return this.registers.get(id) || null;
  }

  public async findRegister(streamId: string, date: string, type: AttendanceType, classRoomId?: string): Promise<AttendanceRegister | null> {
    const sId = (streamId || '').trim();
    const cId = (classRoomId || '').trim();
    for (const r of this.registers.values()) {
      const rStream = (r.streamId || '').trim();
      const rClass = (r.classRoomId || '').trim();
      if (r.date === date && r.type === type) {
        if (sId && rStream === sId) return r;
        if (!sId && cId && rClass === cId && !rStream) return r;
        if (sId && cId && rStream === sId && rClass === cId) return r;
      }
    }
    return null;
  }

  public async findRegisters(filters: AttendanceFilterCriteria): Promise<AttendanceRegister[]> {
    let result = Array.from(this.registers.values());
    if (filters.schoolId) result = result.filter(r => r.schoolId === filters.schoolId);
    if (filters.classRoomId) result = result.filter(r => r.classRoomId === filters.classRoomId);
    if (filters.streamId) result = result.filter(r => r.streamId === filters.streamId);
    if (filters.termId) result = result.filter(r => r.termId === filters.termId);
    if (filters.academicYearId) result = result.filter(r => r.academicYearId === filters.academicYearId);
    if (filters.date) result = result.filter(r => r.date === filters.date);
    if (filters.type) result = result.filter(r => r.type === filters.type);
    if (filters.startDate) result = result.filter(r => r.date >= filters.startDate!);
    if (filters.endDate) result = result.filter(r => r.date <= filters.endDate!);
    return result;
  }

  public async saveRegister(register: AttendanceRegister): Promise<void> {
    const sId = (register.streamId || '').trim();
    const cId = (register.classRoomId || '').trim();
    for (const [id, r] of this.registers.entries()) {
      const rStream = (r.streamId || '').trim();
      const rClass = (r.classRoomId || '').trim();
      if (
        r.schoolId === register.schoolId &&
        rClass === cId &&
        rStream === sId &&
        r.date === register.date &&
        r.type === register.type
      ) {
        this.registers.set(id, register);
        return;
      }
    }
    this.registers.set(register.id, register);
  }

  public async updateRegister(register: AttendanceRegister): Promise<void> {
    await this.saveRegister(register);
  }

  public async findRegistersByStudent(studentId: string): Promise<AttendanceRegister[]> {
    return Array.from(this.registers.values()).filter(r => r.entries.some(e => e.studentId === studentId));
  }

  public async removeStudentFromRegisters(studentId: string): Promise<void> {
    for (const [id, reg] of this.registers.entries()) {
      const hasStudent = reg.entries.some(e => e.studentId === studentId);
      if (hasStudent) {
        reg.removeEntry(studentId);
        this.registers.set(id, reg);
      }
    }
  }
}

export class InMemoryFeeRepository implements IFeeRepository {
  private feeStructures: Map<string, FeeStructure> = new Map();
  private invoices: Map<string, StudentInvoice> = new Map();
  private payments: Map<string, Payment> = new Map();
  private expenses: Map<string, Expense> = new Map();
  private otherIncomes: Map<string, OtherIncome> = new Map();
  private reversalRequests: Map<string, TransactionReversalRequest> = new Map();
  private bulkBillingBatches: Map<string, BulkBillingBatchRecord> = new Map();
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
      if (this.lockQueues.get(key) === newLock) {
        this.lockQueues.delete(key);
      }
    }
  }

  // Structures
  public async findFeeStructureById(id: string): Promise<FeeStructure | null> {
    return this.feeStructures.get(id) || null;
  }

  public async findFeeStructure(gradeLevel: CBCGradeLevel, termId: string, academicYearId: string): Promise<FeeStructure | null> {
    let exactMatch: FeeStructure | null = null;
    let annualMatch: FeeStructure | null = null;
    let yearMatch: FeeStructure | null = null;
    let gradeMatch: FeeStructure | null = null;

    for (const fs of this.feeStructures.values()) {
      if (fs.gradeLevel === gradeLevel) {
        if (!gradeMatch) gradeMatch = fs;
        if (fs.academicYearId === academicYearId) {
          if (!yearMatch) yearMatch = fs;
          if (fs.termId === termId) exactMatch = fs;
          if (fs.termId === 'ALL' || fs.termId === 'ANNUAL' || !fs.termId) annualMatch = fs;
        }
      }
    }
    return exactMatch || annualMatch || yearMatch || gradeMatch || null;
  }

  public async findAllFeeStructures(schoolId?: string): Promise<FeeStructure[]> {
    let result = Array.from(this.feeStructures.values());
    if (schoolId) result = result.filter(fs => fs.schoolId === schoolId);
    return result;
  }

  public async saveFeeStructure(feeStructure: FeeStructure): Promise<void> {
    this.feeStructures.set(feeStructure.id, feeStructure);
  }

  public async updateFeeStructure(feeStructure: FeeStructure): Promise<void> {
    this.feeStructures.set(feeStructure.id, feeStructure);
  }

  public async deleteFeeStructure(id: string): Promise<void> {
    this.feeStructures.delete(id);
  }

  // Invoices
  public async findInvoiceById(id: string): Promise<StudentInvoice | null> {
    return this.invoices.get(id) || null;
  }

  public async findInvoiceByNumber(invoiceNumber: string): Promise<StudentInvoice | null> {
    for (const inv of this.invoices.values()) {
      if (inv.invoiceNumber === invoiceNumber) return inv;
    }
    return null;
  }

  public async findInvoices(filters: InvoiceFilterCriteria): Promise<StudentInvoice[]> {
    let result = Array.from(this.invoices.values());
    if (filters.schoolId) result = result.filter(i => i.schoolId === filters.schoolId);
    if (filters.studentId) result = result.filter(i => i.studentId === filters.studentId);
    if (filters.studentIds && filters.studentIds.length > 0) {
      result = result.filter(i => filters.studentIds!.includes(i.studentId));
    }
    if (filters.termId) result = result.filter(i => i.termId === filters.termId);
    if (filters.academicYearId) result = result.filter(i => i.academicYearId === filters.academicYearId);
    if (filters.status) result = result.filter(i => i.status === filters.status);
    return result;
  }

  public async saveInvoice(invoice: StudentInvoice): Promise<void> {
    this.invoices.set(invoice.id, invoice);
  }

  public async updateInvoice(invoice: StudentInvoice): Promise<void> {
    this.invoices.set(invoice.id, invoice);
  }

  public async deleteInvoice(id: string): Promise<void> {
    this.invoices.delete(id);
  }

  public async deleteInvoicesByStudentId(studentId: string): Promise<void> {
    for (const [id, inv] of this.invoices.entries()) {
      if (inv.studentId === studentId) {
        this.invoices.delete(id);
      }
    }
  }

  // Payments
  public async findPaymentById(id: string): Promise<Payment | null> {
    return this.payments.get(id) || null;
  }

  public async findPaymentByReceiptNumber(receiptNumber: string): Promise<Payment | null> {
    for (const p of this.payments.values()) {
      if (p.receiptNumber === receiptNumber) return p;
    }
    return null;
  }

  public async findPaymentByReference(reference: string): Promise<Payment | null> {
    for (const p of this.payments.values()) {
      if (p.transactionReference === reference) return p;
    }
    return null;
  }

  public async findPayments(filters: PaymentFilterCriteria): Promise<Payment[]> {
    let result = Array.from(this.payments.values());
    if (filters.schoolId) result = result.filter(p => p.schoolId === filters.schoolId);
    if (filters.studentId) result = result.filter(p => p.studentId === filters.studentId);
    if (filters.studentIds) {
      result = result.filter(p => filters.studentIds!.includes(p.studentId));
    }
    if (filters.invoiceId) result = result.filter(p => p.invoiceId === filters.invoiceId);
    if (filters.startDate) result = result.filter(p => p.paymentDate >= filters.startDate!);
    if (filters.endDate) result = result.filter(p => p.paymentDate <= filters.endDate!);
    return result;
  }

  public async savePayment(payment: Payment): Promise<void> {
    this.payments.set(payment.id, payment);
  }

  public async updatePayment(payment: Payment): Promise<void> {
    this.payments.set(payment.id, payment);
  }

  public async deletePaymentsByStudentId(studentId: string): Promise<void> {
    for (const [id, pay] of this.payments.entries()) {
      if (pay.studentId === studentId) {
        this.payments.delete(id);
      }
    }
  }

  // Expenses (Money Out / Outflows)
  public async findExpenseById(id: string): Promise<Expense | null> {
    return this.expenses.get(id) || null;
  }

  public async findExpenseByVoucherNumber(voucherNumber: string): Promise<Expense | null> {
    for (const exp of this.expenses.values()) {
      if (exp.voucherNumber === voucherNumber) return exp;
    }
    return null;
  }

  public async findExpenses(filters: ExpenseFilterCriteria): Promise<Expense[]> {
    let result = Array.from(this.expenses.values());
    if (filters.schoolId) result = result.filter(e => e.schoolId === filters.schoolId);
    if (filters.category) result = result.filter(e => e.category === filters.category);
    if (filters.status) result = result.filter(e => e.status === filters.status);
    if (filters.startDate) result = result.filter(e => e.expenseDate >= filters.startDate!);
    if (filters.endDate) result = result.filter(e => e.expenseDate <= filters.endDate!);
    if (filters.payee) {
      const p = filters.payee.toLowerCase();
      result = result.filter(e => e.payee.toLowerCase().includes(p));
    }
    // Order newest first
    return result.sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  }

  public async saveExpense(expense: Expense): Promise<void> {
    this.expenses.set(expense.id, expense);
  }

  public async updateExpense(expense: Expense): Promise<void> {
    this.expenses.set(expense.id, expense);
  }

  public async deleteExpense(id: string): Promise<void> {
    this.expenses.delete(id);
  }

  // Other Income (Money In / Non-Fee Inflows)
  public async findOtherIncomeById(id: string): Promise<OtherIncome | null> {
    return this.otherIncomes.get(id) || null;
  }

  public async findOtherIncomeByReceiptNumber(receiptNumber: string): Promise<OtherIncome | null> {
    for (const inc of this.otherIncomes.values()) {
      if (inc.receiptNumber === receiptNumber) return inc;
    }
    return null;
  }

  public async findOtherIncome(filters: OtherIncomeFilterCriteria): Promise<OtherIncome[]> {
    let result = Array.from(this.otherIncomes.values());
    if (filters.schoolId) result = result.filter(i => i.schoolId === filters.schoolId);
    if (filters.source) result = result.filter(i => i.source === filters.source);
    if (filters.startDate) result = result.filter(i => i.incomeDate >= filters.startDate!);
    if (filters.endDate) result = result.filter(i => i.incomeDate <= filters.endDate!);
    // Order newest first
    return result.sort((a, b) => b.incomeDate.localeCompare(a.incomeDate));
  }

  public async saveOtherIncome(income: OtherIncome): Promise<void> {
    this.otherIncomes.set(income.id, income);
  }

  public async updateOtherIncome(income: OtherIncome): Promise<void> {
    this.otherIncomes.set(income.id, income);
  }

  public async deleteOtherIncome(id: string): Promise<void> {
    this.otherIncomes.delete(id);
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

  // Student Fee Credits
  private credits: Map<string, StudentFeeCredit> = new Map();
  private creditApplications: Map<string, FeeCreditApplication> = new Map();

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

  public async saveBulkBillingBatch(batch: BulkBillingBatchRecord): Promise<void> {
    this.bulkBillingBatches.set(batch.id, { ...batch });
  }

  public async findBulkBillingBatches(schoolId: string): Promise<BulkBillingBatchRecord[]> {
    return Array.from(this.bulkBillingBatches.values())
      .filter(b => b.schoolId === schoolId)
      .sort((a, b) => ((b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)));
  }
}

export class InMemoryMediaRepository implements IMediaRepository {
  private helpRequests: Map<string, ParentHelpRequest> = new Map();
  private progressPhotos: Map<string, StudentProgressPhoto> = new Map();

  public async saveHelpRequest(request: ParentHelpRequest): Promise<void> {
    this.helpRequests.set(request.id, request);
  }

  public async updateHelpRequest(request: ParentHelpRequest): Promise<void> {
    this.helpRequests.set(request.id, request);
  }

  public async findHelpRequestById(id: string): Promise<ParentHelpRequest | null> {
    return this.helpRequests.get(id) || null;
  }

  public async findHelpRequests(filters: HelpRequestFilterCriteria): Promise<ParentHelpRequest[]> {
    let list = Array.from(this.helpRequests.values());
    if (filters.schoolId) list = list.filter(r => r.schoolId === filters.schoolId);
    if (filters.guardianId) list = list.filter(r => r.guardianId === filters.guardianId);
    if (filters.studentId) list = list.filter(r => r.studentId === filters.studentId);
    if (filters.studentIds && filters.studentIds.length > 0) {
      list = list.filter(r => filters.studentIds!.includes(r.studentId));
    }
    if (filters.teacherId) list = list.filter(r => r.teacherId === filters.teacherId);
    if (filters.status) list = list.filter(r => r.status === filters.status);
    return list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public async saveProgressPhoto(photo: StudentProgressPhoto): Promise<void> {
    this.progressPhotos.set(photo.id, photo);
  }

  public async findProgressPhotoById(id: string): Promise<StudentProgressPhoto | null> {
    return this.progressPhotos.get(id) || null;
  }

  public async findProgressPhotos(filters: ProgressPhotoFilterCriteria): Promise<StudentProgressPhoto[]> {
    let list = Array.from(this.progressPhotos.values());
    if (filters.schoolId) list = list.filter(p => p.schoolId === filters.schoolId);
    if (filters.studentId) list = list.filter(p => p.studentId === filters.studentId);
    if (filters.studentIds && filters.studentIds.length > 0) {
      list = list.filter(p => filters.studentIds!.includes(p.studentId));
    }
    if (filters.teacherId) list = list.filter(p => p.teacherId === filters.teacherId);
    if (filters.learningAreaId) list = list.filter(p => p.learningAreaId === filters.learningAreaId);
    if (filters.competencyTag) list = list.filter(p => p.competencyTag === filters.competencyTag);
    return list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public async deleteProgressPhoto(id: string): Promise<void> {
    this.progressPhotos.delete(id);
  }
}

export class InMemoryEDiaryRepository implements IEDiaryRepository {
  private entries: Map<string, EDiaryEntry> = new Map();

  public async save(entry: EDiaryEntry): Promise<void> {
    this.entries.set(entry.id, entry);
  }

  public async update(entry: EDiaryEntry): Promise<void> {
    this.entries.set(entry.id, entry);
  }

  public async findById(id: string): Promise<EDiaryEntry | null> {
    return this.entries.get(id) || null;
  }

  public async findEntries(filters: EDiaryFilterCriteria): Promise<EDiaryEntry[]> {
    let list = Array.from(this.entries.values());
    if (filters.schoolId) list = list.filter(e => e.schoolId === filters.schoolId);
    if (filters.classRoomId) list = list.filter(e => e.classRoomId === filters.classRoomId);
    if (filters.streamId) list = list.filter(e => e.streamId === filters.streamId);
    if (filters.studentId) list = list.filter(e => !e.studentId || e.studentId === filters.studentId);
    if (filters.teacherId) list = list.filter(e => e.teacherId === filters.teacherId);
    if (filters.academicYearId) list = list.filter(e => e.academicYearId === filters.academicYearId);
    if (filters.termId) list = list.filter(e => e.termId === filters.termId);
    if (filters.date) list = list.filter(e => e.date === filters.date);
    if (filters.startDate) list = list.filter(e => e.date >= filters.startDate!);
    if (filters.endDate) list = list.filter(e => e.date <= filters.endDate!);
    if (filters.status) list = list.filter(e => e.status === filters.status);
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  public async findByStudent(studentId: string, streamId?: string, limit = 20): Promise<EDiaryEntry[]> {
    let list = Array.from(this.entries.values()).filter(
      e => e.studentId === studentId || (streamId && e.streamId === streamId && !e.studentId)
    );
    list.sort((a, b) => b.date.localeCompare(a.date));
    return list.slice(0, limit);
  }

  public async findByStream(streamId: string, date?: string, status?: 'DRAFT' | 'PUBLISHED'): Promise<EDiaryEntry[]> {
    let list = Array.from(this.entries.values()).filter(e => e.streamId === streamId);
    if (date) list = list.filter(e => e.date === date);
    if (status) list = list.filter(e => e.status === status);
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }

  public async findByStreams(
    streamIds: string[],
    studentIds: string[] = [],
    options?: {
      classRoomIds?: string[];
      academicYearId?: string;
      termId?: string;
      startDate?: string;
      endDate?: string;
      date?: string;
      status?: 'DRAFT' | 'PUBLISHED';
      limit?: number;
    }
  ): Promise<EDiaryEntry[]> {
    const hasStreams = Boolean(streamIds && streamIds.length > 0);
    const hasClassrooms = Boolean(options?.classRoomIds && options.classRoomIds.length > 0);
    const hasStudents = Boolean(studentIds && studentIds.length > 0);

    if (!hasStreams && !hasClassrooms && !hasStudents) {
      return [];
    }

    let list = Array.from(this.entries.values()).filter(e => {
      const matchesStream = Boolean(hasStreams && streamIds.includes(e.streamId) && (!e.studentId || (hasStudents && studentIds.includes(e.studentId))));
      const matchesClass = Boolean(hasClassrooms && e.classRoomId && options!.classRoomIds!.includes(e.classRoomId) && (!e.studentId || (hasStudents && studentIds.includes(e.studentId))));
      const matchesStudent = Boolean(hasStudents && e.studentId && studentIds.includes(e.studentId));
      return matchesStream || matchesClass || matchesStudent;
    });

    if (options?.academicYearId) list = list.filter(e => e.academicYearId === options.academicYearId);
    if (options?.termId) list = list.filter(e => e.termId === options.termId);
    if (options?.date) list = list.filter(e => e.date === options.date);
    if (options?.startDate) list = list.filter(e => e.date >= options.startDate!);
    if (options?.endDate) list = list.filter(e => e.date <= options.endDate!);
    if (options?.status) list = list.filter(e => e.status === options.status);

    list.sort((a, b) => b.date.localeCompare(a.date));
    if (options?.limit) {
      list = list.slice(0, options.limit);
    }
    return list;
  }

  public async findByStreamAndDate(streamId: string, date: string, studentId?: string): Promise<EDiaryEntry | null> {
    const list = Array.from(this.entries.values()).filter(e => {
      const streamMatch = e.streamId === streamId;
      const dateMatch = e.date === date;
      const studentMatch = studentId ? e.studentId === studentId : !e.studentId;
      return streamMatch && dateMatch && studentMatch;
    });
    return list.length ? list[0] : null;
  }

  public async delete(id: string): Promise<void> {
    this.entries.delete(id);
  }
}

export class InMemoryDeletedStudentRepository implements IDeletedStudentRepository {
  private retentionPolicies = new Map<string, ArchiveRetentionPolicy>();
  public async getRetentionPolicy(schoolId: string): Promise<ArchiveRetentionPolicy | null> {
    const policy = this.retentionPolicies.get(schoolId);
    return policy ? { ...policy } : null;
  }
  public async saveRetentionPolicy(policy: ArchiveRetentionPolicy): Promise<void> {
    this.retentionPolicies.set(policy.schoolId, { ...policy });
  }
  private deletedStudents: Map<string, DeletedStudent> = new Map();

  public async save(deletedStudent: DeletedStudent): Promise<void> {
    this.deletedStudents.set(deletedStudent.id, deletedStudent);
  }

  public async findById(id: string): Promise<DeletedStudent | null> {
    return this.deletedStudents.get(id) || null;
  }

  public async findByStudentId(studentId: string): Promise<DeletedStudent | null> {
    for (const d of this.deletedStudents.values()) {
      if (d.studentId === studentId) return d;
    }
    return null;
  }

  public async findByAdmissionNumber(admissionNumber: string, schoolId?: string): Promise<DeletedStudent | null> {
    for (const d of this.deletedStudents.values()) {
      if (d.admissionNumber === admissionNumber && (!schoolId || d.schoolId === schoolId)) {
        return d;
      }
    }
    return null;
  }

  public async findAll(filters?: DeletedStudentFilterCriteria): Promise<DeletedStudent[]> {
    let result = Array.from(this.deletedStudents.values());
    if (filters?.schoolId) {
      result = result.filter(d => d.schoolId === filters.schoolId);
    }
    if (filters?.gradeLevel) {
      result = result.filter(d => d.gradeLevel === filters.gradeLevel);
    }
    if (filters?.search) {
      const s = filters.search.toLowerCase();
      result = result.filter(d =>
        d.firstName.toLowerCase().includes(s) ||
        d.lastName.toLowerCase().includes(s) ||
        d.admissionNumber.toLowerCase().includes(s)
      );
    }
    return result.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
  }

  public async delete(id: string): Promise<void> {
    this.deletedStudents.delete(id);
  }
}

export class InMemoryFinancialApprovalRepository implements IFinancialApprovalRepository {
  private requests: Map<string, FinancialApprovalRequest> = new Map();

  public async save(request: FinancialApprovalRequest): Promise<void> {
    this.requests.set(request.id, request);
  }

  public async findById(id: string): Promise<FinancialApprovalRequest | null> {
    return this.requests.get(id) || null;
  }

  public async update(request: FinancialApprovalRequest): Promise<void> {
    this.requests.set(request.id, request);
  }

  public async findPending(schoolId?: string): Promise<FinancialApprovalRequest[]> {
    return Array.from(this.requests.values())
      .filter(r => r.status === 'PENDING' && (!schoolId || r.schoolId === schoolId))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  public async findByTargetRecord(targetRecordId: string): Promise<FinancialApprovalRequest[]> {
    return Array.from(this.requests.values())
      .filter(r => r.targetRecordId === targetRecordId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
}
