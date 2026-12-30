export type TabType =
  | 'document-serialization'
  | 'dashboard'
  | 'database-backups'
  | 'students-guardians'
  | 'teachers-staff'
  | 'geofencing'
  | 'classes-streams'
  | 'learning-areas'
  | 'assessments'
  | 'formative-assessments'
  | 'learner-academic-portfolio'
  | 'summative-assessments'
  | 'competencies-strands'
  | 'report-cards'
  | 'assessment-tools'
  | 'learner-profiles'
  | 'learner-portfolio'
  | 'learner-report-cards'
  | 'learner-support'
  | 'CBC-analytics'
  | 'schemes-lesson-plans'
  | 'lesson-plans'
  | 'records-of-work'
  | 'school-calendar-plan'
  | 'timetable'
  | 'attendance-register'
  | 'fee-structure'
  | 'invoices-mpesa'
  | 'arrears'
  | 'forwarded-payments'
  | 'defaulters-receipts'
  | 'cashflow-ledger'
  | 'expenses-management'
  | 'capitation-income'
  | 'financial-reports'
  | 'ediary'
  | 'visual-CBC'
  | 'whatsapp-bot'
  | 'user-management'
  | 'system-logs'
  | 'complaints'
  | 'concerns'
  | 'lunch-fee-management'
  | 'transport-management'
  | 'parent-profile'
  | 'student-fee-search'
  | 'archived-records'
  | 'library'
  | 'announcements'
  | 'staff-messages'
  | 'payroll'
  | 'staff-leave'
  | 'employee-registry'
  | 'clinic'
  | 'inventory'
  | 'discipline'
  | 'broadsheets'
  | 'occurrence-records'
  | 'syllabus-coverage-plan'
  | 'curriculum-tracker'
  | 'teaching-workspace'
  | 'scheme-of-work-builder'
  | 'fee-deadline-banner'
  | 'sponsored-students'
  | 'digital-signature'
  | 'document-signing'
  | 'teacher-profile'
  // Admissions & Enrolment tabs
  | 'admissions-enquiries'
  | 'admissions-dashboard'
  | 'application-review'
  | 'admission-reports'
  | 'admit-learner'
  // Staff Management tabs
  | 'staff-directory'
  | 'onboard-staff'
  | 'teaching-staff'
  | 'non-teaching-staff'
  | 'staff-verifications'
  // Consents & Salary Acknowledgement
  | 'parent-consent'
  | 'consent-management'
  | 'salary-acknowledgement'
  | 'enhancement-center';

export interface FeeBannerConfig {
  id: string;
  schoolId: string;
  deadlineDate: string;
  bannerTitle: string;
  customMessage?: string;
  paybillNumber?: string;
  bankAccountNumber?: string;
  bankName?: string;
  isEnabled: boolean;
  showOnlyToDefaulters: boolean;
  academicTermId?: string;
  academicYearId?: string;
  updatedByUserId?: string;
  updatedByUserName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type SponsorshipType =
  | 'DIRECTOR_BENEVOLENCE'
  | 'ACADEMIC_MERIT'
  | 'NEEDY_VULNERABLE'
  | 'STAFF_CHILD_WAIVER'
  | 'ORPHAN_ASSISTANCE'
  | 'BOARD_TRUSTEE'
  | 'SPECIAL_TALENT';

export type SponsorshipStatus = 'ACTIVE' | 'SUSPENDED' | 'COMPLETED' | 'REVOKED';

export interface SponsorshipCoverage {
  tuitionCovered: boolean;
  lunchCovered: boolean;
  materialsCovered: boolean;
  uniformCovered: boolean;
  activitiesCovered: boolean;
  percentageCovered: number;
}

export interface StudentSponsorship {
  id: string;
  schoolId: string;
  studentId: string;
  admissionNumber: string;
  studentName: string;
  gradeLevel: string;
  streamName?: string;
  gender?: string;
  sponsorshipType: SponsorshipType;
  sponsorshipStatus: SponsorshipStatus;
  coverage: SponsorshipCoverage;
  sponsorName: string;
  benefactorName?: string;
  sponsorContact?: string;
  termlySubsidyAmount: number;
  annualSubsidyAmount: number;
  startDate: string;
  endDate?: string;
  academicYearId: string;
  approvalReference: string;
  approvedByUserId: string;
  approvedByUserName: string;
  reasonNotes: string;
  confidentialNotes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SponsorshipStats {
  totalSponsoredStudents: number;
  activeCount: number;
  suspendedCount: number;
  completedCount: number;
  totalTermlySubsidy: number;
  totalAnnualSubsidy: number;
  byType: Record<string, number>;
  byGrade: Record<string, number>;
  lunchCoveredCount: number;
  tuitionCoveredCount: number;
}

export type SystemLogLevel = 'INFO' | 'WARN' | 'ERROR' | 'AUDIT';
export type SystemLogCategory =
  | 'AUTH'
  | 'FINANCE'
  | 'STUDENTS'
  | 'ACADEMICS'
  | 'SYSTEM'
  | 'COMPLAINTS'
  | 'CONCERNS'
  | 'COMMUNICATION';
export type SystemLogStatus = 'SUCCESS' | 'FAILED';

export interface SystemAuditLog {
  id: string;
  schoolId: string;
  timestamp: string;
  level: SystemLogLevel;
  category: SystemLogCategory;
  action: string;
  actorUserId?: string;
  actorEmail?: string;
  actorRole?: string;
  ipAddress?: string;
  macAddress?: string;
  status: SystemLogStatus;
  details: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface SystemLogStats {
  total: number;
  byLevel: Record<string, number>;
  byCategory: Record<string, number>;
  byStatus: Record<string, number>;
  recentFailures: number;
}

export interface TeacherProfileSummary {
  id?: string;
  employeeNumber?: string;
  tscNumber?: string;
  qualification?: string;
  specialization?: string[];
  department?: string;
  employmentType?: string;
  employmentStatus?: string;
}

export interface ManageableUser {
  id: string;
  email?: string;
  firstName: string;
  lastName: string;
  fullName: string;
  role: UserRole;
  additionalRoles?: UserRole[];
  phone?: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  schoolId?: string;
  schoolName?: string;
  createdAt?: string;
  updatedAt?: string;
  teacherProfile?: TeacherProfileSummary;
}

export type CBCRubric = 'EE' | 'ME' | 'AE' | 'BE';

export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  SCHOOL_ADMIN = 'SCHOOL_ADMIN',
  HR_ADMIN = 'HR_ADMIN',
  HEAD_TEACHER = 'HEAD_TEACHER',
  DEPUTY_HEAD_TEACHER = 'DEPUTY_HEAD_TEACHER',
  ADMISSIONS = 'ADMISSIONS',
  BURSAR = 'BURSAR',
  ACCOUNTANT = 'ACCOUNTANT',
  LIBRARIAN = 'LIBRARIAN',
  INFIRMARY_NURSE = 'INFIRMARY_NURSE',
  TEACHER = 'TEACHER',
  CURRICULUM_TEACHER = 'CURRICULUM_TEACHER',
  PARENT = 'PARENT',
  GUARDIAN = 'GUARDIAN',
  STUDENT = 'STUDENT',
}

export function isTermInitializationAuthorized(role?: string | UserRole): boolean {
  if (!role) return false;
  const normalized = String(role).toUpperCase().replace(/\s+/g, '_');
  return (
    normalized === UserRole.SUPER_ADMIN ||
    normalized === UserRole.ADMIN ||
    normalized === UserRole.SCHOOL_ADMIN ||
    normalized === UserRole.HEAD_TEACHER ||
    normalized === 'HEADTEACHER'
  );
}

export interface AuthUser {
  id: string;
  userId?: string;
  email?: string;
  firstName: string;
  lastName: string;
  fullName: string;
  name?: string;
  schoolName?: string;
  profilePhotoUrl?: string;
  role: UserRole;
  additionalRoles?: UserRole[];
  phone?: string;
  schoolId?: string;
  status?: string;
  mustChangePassword?: boolean;
  hasEnrolledChildren?: boolean;
  enrolledChildIds?: string[];
  guardianId?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  count?: number;
  data: T;
  error?: {
    message?: string;
    details?: any;
    [key: string]: any;
  };
  resultCode?: string;
  resultDesc?: string;
  studentName?: string;
  currentBalance?: number;
  [key: string]: any;
}

export interface Student {
  emergencyContacts?: { fullName: string; relationship: string; phone: string }[];
  id: string;
  admNo: string;
  admissionNumber?: string;
  upi: string;
  nemis: string;
  name: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  gender: 'Boy' | 'Girl' | 'MALE' | 'FEMALE';
  grade: string;
  stream: string;
  guardianName: string;
  guardianPhone: string;
  feeBalance: number;
  totalFee: number;
  attendanceRate: number;
  CBCRating: CBCRubric;
  status: 'Active' | 'Transferred' | 'Suspended' | 'ACTIVE' | 'INACTIVE' | 'WITHDRAWN' | 'GRADUATED' | string;
  dateOfBirth?: string;
  medicalConditions?: string;
  specialNeeds?: string;
  profilePhotoUrl?: string;
  classroomId?: string;
  streamId?: string;
  gradeLevel?: string;
  isSponsored?: boolean;
  sponsorship?: StudentSponsorship | null;
  isChargeExempt?: boolean;
  fee?: any;
  priorArrears?: number;
  totalPaid?: number;
  creditBalance?: number;
  totalDue?: number;
  arrearsDue?: number;
  hasInvoices?: boolean;
  isUnbilled?: boolean;
  schoolId?: string;
  totalBalance?: number;
}

export interface ArchivedGuardianInfo {
  id: string;
  userId: string;
  nationalId?: string;
  occupation?: string;
  relationship: string;
  emergencyContact: string;
  studentIds: string[];
  hasOtherActiveStudents?: boolean;
  willArchiveParentAccount?: boolean;
  parentUser?: {
    id: string;
    firstName: string;
    lastName: string;
    fullName: string;
    email?: string;
    phone?: string;
    role: string;
    status: string;
    schoolId?: string;
  } | null;
}

export interface DeletedStudentLinkedData {
  invoicesCount?: number;
  invoices: any[];
  paymentsCount?: number;
  payments: any[];
  lunchEnrollmentsCount?: number;
  lunchEnrollments: any[];
  lunchPaymentsCount?: number;
  lunchPayments: any[];
  formativeAssessmentsCount?: number;
  formativeAssessments?: any[];
  summativeAssessmentsCount?: number;
  summativeAssessments?: any[];
  reportCardsCount?: number;
  reportCards: any[];
  attendanceRecordsCount?: number;
  attendanceRecords: any[];
  attendance?: any;
  complaintsCount?: number;
  complaints: any[];
  ediaryEntriesCount?: number;
  ediaryEntries: any[];
  ediary?: any;
  progressPhotosCount?: number;
  progressPhotos: any[];
  helpRequestsCount?: number;
  helpRequests: any[];
  guardiansUnlinkedCount?: number;
  guardians: ArchivedGuardianInfo[];
}

export interface ClearedPendingWork {
  clearedInvoicesCount: number;
  clearedInvoiceBalances: number;
  clearedInvoices: Array<{ id: string; invoiceNumber: string; balance: number; status: string }>;
  clearedLunchBalances: number;
  clearedLunchEnrollments: Array<{ id: string; planName: string; balance: number; paymentStatus: string }>;
  resolvedComplaintsCount: number;
  clearedComplaintsCount?: number;
  resolvedComplaints: Array<{ id: string; title: string }>;
  clearedEdiaryItemsCount: number;
  unlinkedGuardiansCount: number;
  clearedParentAccountsCount?: number;
  archivedParentsCount?: number;
  summaryText: string;
}

export interface ArchiveRetentionPolicy {
  schoolId: string;
  retentionDays: number;
  autoDeleteEnabled: boolean;
  updatedAt?: string;
  updatedByUserId?: string;
}

export interface DeletedStudentRecord {
  id: string;
  studentId: string;
  admissionNumber: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  fullName: string;
  upiNumber?: string;
  schoolId: string;
  gradeLevel: string;
  streamName?: string;
  classroomId?: string;
  streamId?: string;
  academicYearId?: string;
  studentData: any;
  linkedData: DeletedStudentLinkedData;
  pendingWorkCleared: ClearedPendingWork;
  deletedAt: string;
  deletedByUserId?: string;
  deletedBy?: string;
  reason?: string;
  retentionDays?: number;
  retentionPolicyYears?: number;
  retentionExpiresAt?: string;
  archivedAt?: string;
}

export interface TeacherEmergencyContact {
  name: string;
  phone: string;
  relationship: string;
}

export interface TeacherDocument {
  id: string;
  title: string;
  type: string;
  url: string;
  uploadedAt: string;
}

export interface TeacherCorrectionRequest {
  id: string;
  teacherId: string;
  userId: string;
  schoolId: string;
  fieldName: string;
  fieldLabel: string;
  currentValue?: string;
  proposedValue: string;
  reason: string;
  evidenceUrl?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewRemarks?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt?: string;
  teacher?: {
    teacherId: string;
    employeeNumber?: string;
    tscNumber?: string;
    name: string;
    email?: string;
    phone?: string;
  };
}

export interface TeacherProfileData {
  id: string;
  userId: string;
  tscNumber?: string;
  employeeNumber?: string;
  specialization?: string[];
  assignedClassStreamIds?: string[];
  qualification?: string;
  dateOfBirth?: string;
  gender?: string;
  nationalId?: string;
  residentialAddress?: string;
  profilePhotoUrl?: string;
  employmentDate?: string;
  employmentType?: string;
  employmentStatus?: string;
  department?: string;
  emergencyContact?: TeacherEmergencyContact;
  documents?: TeacherDocument[];
  user?: {
    id: string;
    email?: string;
    firstName: string;
    lastName: string;
    fullName: string;
    role: string;
    phone?: string;
    status: string;
    schoolId?: string;
    schoolName?: string;
    mustChangePassword?: boolean;
    createdAt?: string;
  };
  assignedStreamInfo?: {
    streamId: string;
    streamName: string;
    classRoomId: string;
    className: string;
  } | null;
  teachingAssignments?: {
    id?: string;
    classRoomId?: string;
    streamId?: string;
    dayOfWeek: string;
    periodNumber: number;
    learningAreaName?: string;
    roomName?: string;
    startTime: string;
    endTime: string;
    label?: string;
  }[];
  pendingCorrectionRequests?: TeacherCorrectionRequest[];
  classTeacherAssignments?: any[];
  subjectAssignments?: any[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Teacher {
  id: string;
  userId?: string;
  tscNumber: string;
  name: string;
  role: string;
  specialization?: string | string[];
  learningAreas: string[];
  assignedClass: string;
  phone: string;
  email?: string;
  qualification?: string;
  employeeNumber?: string;
  status: 'Clocked In' | 'Absent (Permit)' | 'Absent' | 'On Leave';
  clockInTime?: string;
  dateOfBirth?: string;
  gender?: string;
  nationalId?: string;
  residentialAddress?: string;
  profilePhotoUrl?: string;
  employmentDate?: string;
  employmentType?: string;
  employmentStatus?: string;
  department?: string;
  emergencyContact?: TeacherEmergencyContact;
  documents?: TeacherDocument[];
  schoolId?: string;
  assignedClassStreamIds?: string[];
}

export interface ClassStream {
  grade: string;
  stream: string;
  boys: number;
  girls: number;
  total: number;
  classTeacher: string;
  roomNumber: string;
  avgAttendance: number;
  proficientRate: number;
}

export interface LearningArea {
  id: string;
  code: string;
  name: string;
  category?: 'Core' | 'Optional';
  grades?: string[];
  gradeLevels?: string[];
  strands?: any[];
  strandsCount?: number;
  subStrandsCount?: number;
  leadTeacher?: string;
  assessmentsCount?: number;
}

export interface AssessmentRecord {
  assessmentDate?:string; assessmentMethod?:string; specificOutcomeTested?:string;
  learningDetails?:{assessmentActivity?:string;areasForImprovement?:string;recommendations?:string;evidenceIds?:string[];rawScore?:number;maxScore?:number};
  id: string;
  createdAt?: string;
  updatedAt?: string;
  learningAreaId?: string;
  subStrandId?: string;
  termId?: string;
  academicYearId?: string;
  studentId: string;
  studentName: string;
  admNo: string;
  grade: string;
  learningArea: string;
  strand: string;
  subStrand: string;
  rating: CBCRubric;
  evidence: string;
  recordedBy?: string;
  date: string;
  targetedCompetencies?: string[];
  valuesObserved?: string[];
}

export interface FeeTransaction {
  id: string;
  ref: string;
  studentName: string;
  admNo: string;
  grade: string;
  amount: number;
  channel: 'M-Pesa Express' | 'Bank Wire' | 'Cheque' | 'CASH';
  phone?: string;
  timestamp: string;
  status: 'Completed' | 'Processing' | 'Failed';
}

export interface ForwardedPaymentTransaction {
  id: string;
  schoolId?: string;
  invoiceId?: string;
  studentId: string;
  receiptNumber: string;
  amount: number;
  paymentMethod: 'MPESA' | 'BANK_DEPOSIT' | 'BANK_TRANSFER' | 'CHEQUE' | 'CASH' | string;
  transactionReference: string;
  mpesaPhoneNumber?: string;
  paymentDate: string;
  recordedByUserId?: string;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  studentName?: string;
  admissionNumber?: string;
  gradeLevel?: string;
}

export interface SystemActivity {
  id: string;
  type: 'mpesa' | 'attendance' | 'report' | 'nemis' | 'alert';
  title: string;
  description: string;
  timestamp: string;
  ref?: string;
  badgeColor?: string;
  icon: string;
}

// Backend Core Domain Types
export interface SchoolInfo {
  id: string;
  name: string;
  code: string;
  knecCode?: string;
  registrationNumber?: string;
  centerCode?: string;
  motto?: string;
  email: string;
  phone: string;
  address: string;
  logoUrl?: string;
  currency: string;
  latitude?: number | null;
  longitude?: number | null;
  geofenceRadius?: number;
  geofenceEnabled?: boolean;
  schoolType?: string;
}

export type School = SchoolInfo;

export interface GeofenceConfig {
  latitude: number;
  longitude: number;
  geofenceRadius: number;
  geofenceEnabled: boolean;
  schoolName?: string;
  address?: string;
  updatedAt?: string;
}

export interface TeacherClockInRecord {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName?: string;
  date: string;
  clockInTime?: string;
  clockOutTime?: string;
  status: 'CLOCKED_IN' | 'CLOCKED_OUT';
  latitude?: number | null;
  longitude?: number | null;
  distanceMeters?: number | null;
  inCompound: boolean;
  accuracyMeters?: number | null;
  verifiedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FacultyRosterItem {
  teacherId: string;
  userId: string;
  name: string;
  email: string;
  phoneNumber: string;
  tscNumber?: string;
  employeeNumber: string;
  specialization: string[];
  assignedClassStreamIds: string[];
  qualification?: string;
  date: string;
  status: 'CLOCKED_IN' | 'CLOCKED_OUT' | 'NOT_CLOCKED_IN';
  clockInTime: string | null;
  clockOutTime: string | null;
  distanceMeters: number | null;
  inCompound: boolean;
  accuracyMeters: number | null;
  latitude?: number | null;
  longitude?: number | null;
  verifiedBy?: string | null;
}

export interface FacultyDailyRoster {
  date: string;
  summary: {
    totalTeachers: number;
    clockedIn: number;
    clockedOut: number;
    notClockedIn: number;
    attendancePercentage: number;
  };
  roster: FacultyRosterItem[];
}

export interface AcademicYear {
  id: string;
  name: string;
  year?: number | string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  schoolId?: string;
  terms?: AcademicTerm[];
}

export interface AcademicTerm {
  id: string;
  academicYearId: string;
  termNumber: number;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status?: 'ACTIVE' | 'UPCOMING' | 'ENDED';
  daysRemaining?: number;
  currentWeek?: number;
  totalWeeks?: number;
  isEndingSoon?: boolean;
}

export interface AcademicContext {
  schoolId?: string;
  currentYear: AcademicYear | null;
  currentTerm: AcademicTerm | null;
  allTerms?: AcademicTerm[];
  termNotice?: {
    type: 'ACTIVE' | 'ENDING_SOON' | 'TERM_ENDED' | 'RECESS';
    message: string;
    daysRemaining?: number;
  } | null;
}


export interface ClassRoom {
  id: string;
  name: string;
  gradeLevel: string;
  educationLevel: string;
  schoolId: string;
  streams?: StreamItem[];
}

export interface StreamItem {
  id: string;
  classRoomId: string;
  name: string;
  capacity: number;
  classTeacherId?: string;
}

export interface GlobalSubject {
  id: string;
  schoolId: string;
  code: string;
  name: string;
  department?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface BackendLearningArea {
  id: string;
  name: string;
  code: string;
  gradeLevel: string;
  educationLevel: string;
  isElective: boolean;
  schoolId: string;
  teacherId?: string;
  globalSubjectId?: string;
  globalSubject?: GlobalSubject;
  canonicalSubjectName?: string;
  canonicalSubjectCode?: string;
}


export interface BackendStrand {
  id: string;
  learningAreaId: string;
  gradeLevel: string;
  code: string;
  title: string;
  description?: string;
}

export interface BackendSubStrand {
  id: string;
  strandId: string;
  code: string;
  title: string;
  specificLearningOutcomes: string[];
  suggestedExperiences?: string[];
}

export interface BackendFormativeAssessment {
  id: string;
  studentId: string;
  teacherId: string;
  learningAreaId: string;
  subStrandId: string;
  termId: string;
  academicYearId: string;
  assessmentDate: string;
  assessmentMethod: string;
  performanceLevel: string;
  specificOutcomeTested: string;
  teacherRemarks?: string;
  evidenceNotes?: string;
  targetedCompetencies?: string[];
  valuesObserved?: string[];
}

export interface BackendSummativeAssessment {
  percentageScore?: number;
  scoreIssue?: string;
  id: string;
  studentId: string;
  teacherId: string;
  learningAreaId: string;
  termId: string;
  academicYearId: string;
  strandScores: Array<{
    strandId: string;
    strandTitle?: string;
    performanceLevel: string;
    rawScore?: number;
    maxScore?: number;
  }>;
  overallPerformanceLevel: string;
  teacherRemarks: string;
  evaluationDate: string;
}

export interface LearnerReportCardHistory extends Omit<CBCReportCardData, 'generatedDate'> {
  academicYearName: string;
  termName: string;
  termNumber: number;
  yearStartDate: string;
  createdAt: string;
  attendanceSummary?: { present: number; total: number; percentage: number };
  coreCompetencyAssessments?: Array<{ competency: string; performanceLevel: string; remarks?: string }>;
  valueAssessments?: Array<{ value: string; performanceLevel: string; remarks?: string }>;
}

export type AssessmentToolType =
  | 'FORMATIVE'
  | 'SUMMATIVE'
  | 'COMPETENCY_CHECKLIST'
  | 'LEARNER_OBSERVATION'
  | 'READING'
  | 'MATHEMATICS'
  | 'SOCIAL_EMOTIONAL';

export type AssessmentWorkflowStatus =
  | 'DRAFT'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'RETURNED_FOR_REVISION';

export interface AssessmentToolIndicator {
  id: string;
  title: string;
  description?: string;
  category?: string;
  outcomeRef?: string;
}

export interface AssessmentToolLearnerEntry {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  profilePhotoUrl?: string;
  indicatorRatings: Record<string, CBCRubric>;
  overallLevel?: CBCRubric;
  generalObservations?: string;
  strengths?: string;
  areasRequiringSupport?: string;
  recommendedIntervention?: string;
  evidenceOfLearning?: string;
  teacherRemarks?: string;
  observationCategory?: string;
  readingActivity?: string;
  targetedCompetencies?: string[];
  valuesObserved?: string[];
  assessedAt?: string;
}

export interface AssessmentToolSession {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName?: string;
  toolType: AssessmentToolType;
  title: string;
  isCustom?: boolean;
  academicYearId: string;
  termId: string;
  classRoomId: string;
  className?: string;
  streamId?: string;
  streamName?: string;
  learningAreaId?: string;
  learningAreaName?: string;
  strandId?: string;
  strandTitle?: string;
  subStrandId?: string;
  subStrandTitle?: string;
  specificLearningOutcome?: string;
  assessmentDate: string;
  activityDescription?: string;
  instructions?: string;
  indicators: AssessmentToolIndicator[];
  entries: AssessmentToolLearnerEntry[];
  status: AssessmentWorkflowStatus;
  parentVisible: boolean;
  submittedAt?: string;
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewComments?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentReportRecord extends Omit<AssessmentToolSession, 'status'> {
  source: 'TOOL_SESSION' | 'CBC_FORMATATIVE' | 'CBC_SUMMATIVE';
  sourceRecordId: string;
  status: AssessmentWorkflowStatus | 'RECORDED';
  scorePercentage?: number | null;
  scoreIssue?: string;
  duplicateIds?: string[];
}

export interface AssessmentToolsSummaryData {
  academicYearId: string;
  academicYearName: string;
  termId: string;
  termName: string;
  totalLearners: number;
  assessedLearners: number;
  assessmentsConducted: number;
  toolSessionsConducted: number;
  formativeRecords: number;
  summativeRecords: number;
  assessmentsPending: number;
  completionPercentage: number | null;
  competencyProgressPercentage: number | null;
  distribution: Record<CBCRubric, number>;
  classMonitoring: Array<{
    classRoomId: string;
    className: string;
    gradeLevel: string;
    totalLearners: number;
    assessedLearners: number;
    completionPercentage: number | null;
    sessionsCount: number;
    approvedCount: number;
    pendingCount: number;
  }>;
  teacherActivity: Array<{
    teacherId: string;
    teacherName: string;
    totalSessions: number;
    assessmentCount: number;
    submittedOrApproved: number;
    pendingApproval: number;
    drafts: number;
  }>;
  pendingApprovalSessions: AssessmentToolSession[];
}

export interface LearnerAssessmentPortfolio {
  student: {
    id: string;
    fullName: string;
    admissionNumber: string;
    gradeLevel: string;
    classroomId?: string;
    streamId?: string;
    profilePhotoUrl?: string;
  };
  toolAssessments: Array<{
    sessionId: string;
    toolType: AssessmentToolType;
    title: string;
    assessmentDate: string;
    academicYearId: string;
    academicYearName: string;
    termId: string;
    termName: string;
    learningAreaId?: string;
    learningAreaName?: string;
    strandTitle?: string;
    subStrandTitle?: string;
    specificLearningOutcome?: string;
    teacherName: string;
    status: AssessmentWorkflowStatus;
    parentVisible: boolean;
    indicators: AssessmentToolIndicator[];
    entry: AssessmentToolLearnerEntry;
  }>;
  formativeAssessments: any[];
  summativeAssessments: any[];
  reportCards: LearnerReportCardHistory[];
}

export interface CBCReportCardData {
  documentSerial?: string;
  documentHash?: string;
  id: string;
  studentId: string;
  studentName?: string;
  admissionNumber?: string;
  gradeLevel?: string;
  termId: string;
  academicYearId: string;
  learningAreaAssessments: Array<{
    learningAreaId: string;
    learningAreaName: string;
    code?: string;
    levelLabel?: string;
    rawScore?: number;
    performanceLevel: string;
    score?: number;
    rubricScore?: number;
    term1Score?: number;
    term2Score?: number;
    term3Score?: number;
    teacherRemarks?: string;
  }>;
  overallAverageScore?: number;
  overallPerformanceLevel?: string;
  termTrends?: Array<{
    term: string;
    termNumber: number;
    averageScore: number;
    performanceLevel: string;
    status: string;
  }>;
  coreCompetenciesAssessment?: Record<string, string>;
  coreValuesAssessment?: Record<string, string>;
  attendanceStats?: {
    daysPresent: number;
    daysAbsent: number;
    totalDays: number;
    attendancePercentage: number;
  };
  classTeacherRemarks: string;
  headTeacherRemarks: string;
  closingDate?: string;
  nextTermOpeningDate?: string;
  classPosition?: number;
  classPopulation?: number;
  streamPosition?: number;
  streamPopulation?: number;
  overallPosition?: number;
  overallPopulation?: number;
  totalMarks?: number;
  meanPoints?: number;
  meanGrade?: string;
  generatedDate: string;
}

export interface SchemeEntry {
  sourceExtras?:Record<string,string>;
  id?: string;
  archivedAt?: string;
  weekNumber: number;
  lessonNumber: number;
  strandId?: string;
  strandTitle: string;
  subStrandId?: string;
  subStrandTitle: string;
  specificLearningOutcomes: string[];
  keyInquiryQuestions: string[];
  learningExperiences: string[];
  learningResources: string[];
  assessmentMethods: string[];
  reflection?: string;
}

export interface SchemeOfWork {
  documentSerial?: string;
  documentHash?: string;
  id: string;
  teacherId: string;
  learningAreaId: string;
  classRoomId: string;
  streamId?: string;
  academicYearId: string;
  termId: string;
  title: string;
  entries: SchemeEntry[];
  totalLessons: number;
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'REVISED';
  reviewedByUserId?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  createdAt?: string;
  planningState?: {
    sourceImportId?:string;sourceFileId?:string;sourceFileName?:string;calendarAligned?:boolean;
    pacing?: {weeks:number;lessonsPerWeek:number};
    revision?: number;
    coverageReviewStatus?: 'SAVED' | 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
    submittedEntryIds?: string[];
    approvedEntryIds?: string[];
    allocations?: Array<{ lessons: number }>;
    locked?: boolean;
  };
}

export interface LessonPlanSourceEntry {
  strandTitle?: string;
  subStrandTitle?: string;
  strandId?: string;
  subStrandId?: string;
  specificLearningOutcomes?: string[];
  keyInquiryQuestions?: string[];
  learningResources?: string[];
  learningExperiences?: string[];
  assessmentMethods?: string[];
  academicYearId?: string;
  termId?: string;
  schemeOfWorkEntryId: string;
  classRoomId: string;
  streamId?: string;
  learningAreaId: string;
  lessonDate: string;
  lessonTime: string;
  weekNumber: number;
  lessonNumber: number;
  className?: string;
  streamName?: string;
  learningAreaName?: string;
  schemeTitle?: string;
}

export interface LessonPlanStep {
  stepNumber: number;
  stepTitle: string;
  durationMinutes: number;
  teacherActivities: string;
  learnerActivities: string;
  learningPoints?: string;
  resources?: string;
  assessmentCriterion?: string;
}

export interface PciIntegration {
  categoryCode:string;reference:'GRACE_SEEDS_PCI_2027';specificIssue:string;learningOutcome:string;
  learningActivity:string;coreCompetency:string;valuePromoted:string;assessmentMethod:string;evidence:string;
}
export interface LearnerRubricAssessment {
  studentId:string;studentName:string;admissionNumber:string;
  ratings:Array<{criterionIndex:number;criterion:string;level:number;performanceLevel?:'EE'|'ME'|'AE'|'BE';descriptor:string}>;
  evidence:string;followUp?:string;assessedByUserId:string;assessedAt:string;
}
export interface LearnerRubricInput {
  studentId:string;ratings:Array<{criterionIndex:number;level:number}>;evidence:string;followUp?:string;
}
export interface LessonPlan {
  teacherName?: string;
  teacherRegistrationNumber?: string;
  pciIntegrations?: PciIntegration[];
  documentSerial?: string;
  documentHash?: string;
  afterClassReport?: {learnerRubricAssessments?:LearnerRubricAssessment[];className?:string;learningAreaName?:string;teachingStatus:string;outcomesCovered:string[];remainingWork?:string;notes:string;actualDate:string;submittedAt:string};
  differentiation?: string;
  otherLearningAreas?: string[];
  communityServiceActivities?: string;
  nonFormalActivity?: string;
  assessmentRubric?: {criterion:string; exceeds:string; meets:string; approaching:string; below:string}[];

  weekNumber?: number;
  lessonNumber?: number;
  lessonTime?: string;
  pcis?: string[];

  id: string;
  teacherId: string;
  schemeOfWorkEntryId?: string;
  learningAreaId: string;
  classRoomId: string;
  streamId?: string;
  lessonDate: string;
  durationMinutes: number;
  rollBoys?: number;
  rollGirls?: number;
  strand: string;
  subStrand: string;
  specificLearningOutcomes: string[];
  keyInquiryQuestions: string[];
  coreCompetenciesAddressed: string[];
  valuesAddressed: string[];
  learningExperiences?: string[];
  assessmentMethods?: string[];
  learningResources: string[];
  steps: LessonPlanStep[];
  extendedActivity?: string;
  teacherSelfReflection?: string;
  status?: 'RECORDED' | 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  submittedAt?: string;
  reviewedByUserId?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  createdAt?: string;
}

export type RecordOfWorkStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'RETURNED';

export type LearnerComprehension = 'EXCELLENT' | 'GOOD' | 'AVERAGE' | 'BELOW_AVERAGE' | 'POOR' | 'NEEDS_REMEDIATION';

export interface RecordOfWorkReflection {
  learnerRubricAssessments?: LearnerRubricAssessment[];
  teachingStatus?: 'COMPLETED'|'PARTIAL'|'POSTPONED'|'CANCELLED'|'IN_PROGRESS'|'REQUIRES_REVISION'|'RESCHEDULED';
  nextTeachingDate?: string;
  continuationOfRecordId?: string;
  outcomesCovered?: string[];
  remainingWork?: string;
  lessonPlanSnapshot?: LessonPlan;
  lessonPlanSnapshotHistory?: LessonPlan[];
  comprehensionLevel?: LearnerComprehension;
  whatWentWell?: string;
  challengesFaced?: string;
  remedialPlan?: string;
  nextSteps?: string;
  generalRemarks?: string;
  homeworkGiven?: string;
  absentLearnersCount?: number;
  totalLearnersPresent?: number;
}

export interface RecordOfWork {
  documentSerial?: string;
  documentHash?: string;
  planningLink?: {lessonPlanId?:string;schemeId:string;schemeEntryId:string;slotId:string};
  id: string;
  schoolId?: string;
  teacherId?: string;
  teacherName?: string;
  academicYear?: string;
  academicYearId?: string;
  term?: string;
  termId?: string;
  classRoomId?: string;
  className?: string;
  streamId?: string;
  streamName?: string;
  learningAreaId?: string;
  subjectName?: string;
  strandId?: string;
  strand?: string;
  subStrandId?: string;
  subStrand?: string;
  week: number;
  weekNumber?: number;
  day: string;
  period?: string;
  lessonPeriod?: string;
  lessonDate?: string;
  lessonTopic?: string;
  learningObjectives?: string;
  learningActivities?: string;
  resources?: string;
  subjectAndGrade: string;
  strandAndWorkCovered: string;
  reference: string;
  status: RecordOfWorkStatus;
  reflection?: string;
  reflectionData?: RecordOfWorkReflection;
  comments?: string;
  submittedAt?: string;
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewRemarks?: string;
  returnReason?: string;
  trackerId?: string;
  isOfficialCoverage?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface RecordOfWorkSummary {
  totalLessons: number;
  draftsCount: number;
  submittedCount: number;
  approvedCount: number;
  returnedCount: number;
  reflectionsCount: number;
  officialCoveragePercentage: number;
}

export interface PeriodDefinition {
  periodNumber: number;
  name: string;
  startTime: string;
  endTime: string;
  isBreak: boolean;
  isLunch: boolean;
}

export interface DayDefinition {
  dayOfWeek: string;
  label: string;
  isEnabled: boolean;
}

export interface TimetableSlot {
  id: string;
  timetableId?: string;
  classRoomId?: string;
  streamId?: string;
  dayOfWeek: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  learningAreaId?: string;
  learningAreaName?: string;
  teacherId?: string;
  teacherName?: string;
  roomName?: string;
  isBreak?: boolean;
  isLunch?: boolean;
  label?: string;
}

export interface TimetableData {
  id: string;
  schoolId: string;
  academicYearId: string;
  termId: string;
  classRoomId: string;
  streamId: string;
  periods?: PeriodDefinition[];
  days?: DayDefinition[];
  slots: TimetableSlot[];
  isActive: boolean;
}

export interface AttendanceEntry {
  studentId: string;
  studentName?: string;
  admissionNumber?: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' | 'SICK';
  parentNotified?: boolean;
  remarks?: string;
}

export interface AttendanceRegister {
  id: string;
  schoolId: string;
  classRoomId: string;
  streamId: string;
  academicYearId: string;
  termId: string;
  date: string;
  type: 'DAILY_MORNING' | 'DAILY_AFTERNOON' | 'LESSON';
  markedByTeacherId: string;
  entries: AttendanceEntry[];
}

export interface FeeItemTermDivision {
  termId?: string;
  termNumber: number; // 1, 2, 3
  termName: string;   // "Term 1", "Term 2", "Term 3"
  amount: number;
  percentage?: number;
}

export interface FeeItemTermBreakdown {
  term1?: number;
  term2?: number;
  term3?: number;
  [key: string]: number | undefined;
}

export interface FeeItem {
  id?: string;
  name: string;
  amount: number; // Total annual or line total amount
  quantity?: number;
  unitAmount?: number;
  category: 'TUITION' | 'ASSESSMENT' | 'ACTIVITY' | 'BOARDING' | 'MEALS' | 'TRANSPORT' | 'ADMISSION' | 'OTHER' | string;
  isOptional: boolean;
  termBreakdown?: FeeItemTermBreakdown;
  termDivisions?: FeeItemTermDivision[];
  termPercentages?: {
    term1?: number;
    term2?: number;
    term3?: number;
  };
}

export interface FeeStructure {
  id: string;
  schoolId: string;
  academicYearId: string;
  termId?: string;
  gradeLevel: string;
  title: string;
  items: FeeItem[];
  totalAmount: number;
  term1Total?: number;
  term2Total?: number;
  term3Total?: number;
  termBreakdown?: {
    term1: number;
    term2: number;
    term3: number;
  };
  termPercentages?: {
    term1?: number;
    term2?: number;
    term3?: number;
  };
  mandatoryAmount: number;
  dueDate: string;
  createdAt?: string;
  updatedAt?: string;
}

export type InvoiceStatus = 'DRAFT' | 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED' | 'VOIDED' | 'CARRIED_FORWARD' | 'OVERDUE' | 'PENDING';

export interface StudentInvoice {
  id: string;
  schoolId: string;
  studentId: string;
  feeStructureId?: string;
  academicYearId: string;
  termId: string;
  invoiceNumber: string;
  title?: string;
  description?: string;
  issueDate?: string;
  items: FeeItem[];
  amountBilled: number;
  discountAmount: number;
  amountPayable: number;
  amountPaid: number;
  balance: number;
  status: InvoiceStatus | string;
  dueDate: string;
  studentName?: string;
  admissionNumber?: string;
  gradeLevel?: string;
  classroomName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DefaulterItem {
  invoiceId: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  gradeLevel: string;
  amountPayable: number;
  amountPaid: number;
  balance: number;
  dueDate: string;
  guardianContact?: {
    name: string;
    phone: string;
  } | null;
}

export interface DefaultersReport {
  totalDefaulters: number;
  totalOutstandingBalance: number;
  defaulters: DefaulterItem[];
}

export interface DashboardSummary {
  documentSerial?: string;
  academicPeriod: {
    year: string;
    term: string;
    academicYearId?: string;
    termId?: string;
  };
  totalStudents?: number;
  totalTeachers?: number;
  totalCollectedFees?: number;
  counts: {
    totalStudents: number;
    activeStudents: number;
    inactiveStudents?: number;
    boysCount?: number;
    girlsCount?: number;
    totalTeachers: number;
    activeTeachers?: number;
    totalNonTeachingStaff?: number;
  };
  finance: {
    totalInvoiced: number;
    totalCollected: number;
    totalArrears: number;
    collectionRatePercentage: number;
    totalExpenses?: number;
    netOperatingCash?: number;
    pendingExpensesCount?: number;
    defaultersCount?: number;
    paymentMethods?: {
      mpesa: number;
      bank: number;
      cash: number;
      other: number;
    };
    unverifiedPaymentsCount?: number;
    unverifiedPaymentsAmount?: number;
    collectionSummary?: {
      daily: number;
      weekly: number;
      monthly: number;
      termly: number;
      byClass: Array<{
        classRoomId: string;
        className: string;
        estimated: number;
        collected: number;
        balance: number;
        daily: number;
        weekly: number;
        monthly: number;
        termly: number;
        collectionRatePercentage: number;
      }>;
    };
    income?: Array<{ category?: string; amount?: number }>;
    expenditure?: Array<{ category?: string; amount?: number }>;
  };
  CBCProficiency: {
    exceeding: number;
    meeting: number;
    approaching: number;
    below: number;
    totalAssessments: number;
    proficiencyRate?: number;
  };
  academicOverview?: {
    formativeCount: number;
    summativeCount: number;
    reportCardsCount: number;
    gradeAverages: Array<{
      gradeLevel: string;
      averagePercentage: number | null;
      totalAssessments: number;
      scoredAssessments?: number;
    }>;
    learningAreaPerformance: Array<{
      learningAreaId: string;
      name: string;
      averagePercentage: number | null;
      totalAssessments: number;
      scoredAssessments?: number;
    }>;
    classPerformance?: Array<{
      classRoomId: string;
      className: string;
      averagePercentage: number;
      totalAssessments: number;
      scoredAssessments: number;
    }>;
    classSubjectPerformance?: Array<{
      classRoomId: string;
      className: string;
      learningAreaId: string;
      learningAreaName: string;
      averagePercentage: number;
      totalAssessments: number;
      scoredAssessments: number;
    }>;
    termComparison: {
      comparisonAvailable: boolean;
      currentTermMean: number | null;
      previousTermName?: string;
      previousTermMean: number | null;
      growthDelta: number | null;
    };
    attentionAreas: Array<{
      name: string;
      type: 'GRADE' | 'LEARNING_AREA';
      belowPercentage: number;
      reason: string;
    }>;
  };
  attendanceSummary?: {
    hasData: boolean;
    isToday: boolean;
    date: string;
    totalMarked: number;
    present: number;
    absent: number;
    late: number;
    excused: number;
    sick?: number;
    presentPercentage: number | null;
  };
  enrolmentOverview?: {
    totalEnrolled: number;
    activeCount: number;
    inactiveCount: number;
    boysCount: number;
    girlsCount: number;
    classes: Array<{
      id: string;
      name: string;
      streamCount: number;
      boys: number;
      girls: number;
      total: number;
      teacherName?: string;
    }>;
  };
  pendingApprovals?: {
    totalActionable: number;
    pendingSignaturesCount: number;
    pendingCorrectionRequestsCount: number;
    unverifiedPaymentsCount: number;
    correctionRequests?: Array<{
      id: string;
      teacherName: string;
      fieldName: string;
      requestedValue: string;
      submittedAt: string;
    }>;
    unverifiedPayments?: Array<{
      id: string;
      receiptNumber: string;
      studentName?: string;
      amount: number;
      reference: string;
      paymentDate: string;
    }>;
  };
  recentActivities?: Array<{
    id: string;
    timestamp: string;
    level: string;
    category: string;
    action: string;
    actorEmail?: string;
    actorRole?: string;
    status: string;
    details: string;
  }>;
  availablePeriods?: {
    years: Array<{ id: string; name: string; isCurrent: boolean }>;
    terms: Array<{ id: string; name: string; isCurrent: boolean; academicYearId: string }>;
  };
}

export interface KcbBuniConfig {
  gateway: string;
  bankName: string;
  paybillNumber: string;
  accountNumberFormat: string;
  supportedChannels: string[];
  instructions: {
    mpesaPaybill: {
      paybill: string;
      accountPrompt: string;
      description: string;
    };
    kcbApp: {
      description: string;
    };
    stkPush: {
      description: string;
    };
  };
}

export interface KcbBuniStkPushResponse {
  checkoutRequestId: string;
  merchantRequestId: string;
  responseCode: string;
  responseDescription: string;
  customerMessage: string;
  invoiceId: string;
  invoiceNumber: string;
  studentAdmission: string;
  studentName: string;
  amount: number;
}

export interface FeePaymentReceipt {
  id: string;
  schoolId: string;
  studentId: string;
  invoiceId?: string;
  receiptNumber: string;
  amount: number;
  method: 'CASH' | 'BANK_DEPOSIT' | 'MPESA' | 'KCB_BUNI' | 'CARD';
  transactionReference: string;
  paidBy: string;
  paidAt: string;
  recordedBy: string;
  notes?: string;
  isVerified: boolean;
}

export interface FinanceSummaryData {
  schoolId: string;
  totalInvoiced: number;
  totalCollected: number;
  totalOutstanding: number;
  totalBilled?: number;
  collectionRatePercentage: number;
  invoiceCount: number;
  paymentCount: number;
  recentPayments: FeePaymentReceipt[];
  isGuardian?: boolean;
}

export interface ManualArrearEntry {
  id?: string;
  studentId: string;
  admissionNumber?: string;
  studentName?: string;
  gradeLevel?: string;
  stream?: string;
  amount: number;
  reason?: string;
  academicYearId?: string;
  termId?: string;
  dueDate?: string;
  notes?: string;
  mode?: 'SET' | 'ADD';
  createdAt?: string;
  recordedBy?: string;
}

export interface ArrearsSummaryLearner {
  id: string;
  admNo: string;
  name: string;
  gradeLevel: string;
  streamId?: string;
  feeBalance: number;
  totalFee: number;
  totalPaid: number;
  arrearsAmount: number;
  arrearsItems: any[];
  hasArrears: boolean;
  invoicesCount: number;
}

export interface ArrearsSummaryData {
  totalOutstandingArrears: number;
  totalLearnersWithArrears: number;
  totalLearners: number;
  averageArrear: number;
  maxSingleArrear: number;
  learners: ArrearsSummaryLearner[];
}

export type ExpenseCategoryType =
  | 'SALARIES_WAGES'
  | 'CBC_LEARNING_MATERIALS'
  | 'UTILITIES_BILLS'
  | 'MEALS_FEEDING'
  | 'REPAIRS_MAINTENANCE'
  | 'TRANSPORT_FUEL'
  | 'ADMIN_OFFICE'
  | 'KNEC_EXAMS'
  | 'CO_CURRICULAR'
  | 'CAPITAL_DEVELOPMENT'
  | 'OTHER_EXPENSES';

export type ExpenseStatusType = 'PAID' | 'APPROVED' | 'PENDING' | 'REJECTED' | 'DISBURSED';

export interface ExpenseRecord {
  id: string;
  schoolId: string;
  voucherNumber: string;
  category: ExpenseCategoryType;
  title: string;
  amount: number;
  paymentMethod: 'MPESA' | 'BANK_TRANSFER' | 'BANK_DEPOSIT' | 'CHEQUE' | 'CASH' | 'CARD' | 'KCB_BUNI';
  paymentReference: string;
  payee: string;
  expenseDate: string;
  status: ExpenseStatusType;
  notes?: string;
  recordedByUserId: string;
  approvedByUserId?: string;
  receiptUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type IncomeSourceType =
  | 'FEES_COLLECTION'
  | 'GOVERNMENT_CAPITATION_FPE'
  | 'GOVERNMENT_CAPITATION_JSS'
  | 'UNIFORM_SALES'
  | 'BUS_FACILITY_HIRE'
  | 'DONATIONS_GRANTS'
  | 'EXAM_REVISION_BOOKS'
  | 'OTHER_INCOME';

export interface OtherIncomeRecord {
  id: string;
  schoolId: string;
  receiptNumber: string;
  source: IncomeSourceType;
  title: string;
  amount: number;
  paymentMethod: 'MPESA' | 'BANK_TRANSFER' | 'BANK_DEPOSIT' | 'CHEQUE' | 'CASH' | 'CARD' | 'KCB_BUNI';
  paymentReference: string;
  receivedFrom: string;
  incomeDate: string;
  notes?: string;
  recordedByUserId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AccountBalanceDetail {
  balance: number;
  opening: number;
  inflows: number;
  outflows: number;
}

export interface VoteHeadSummary {
  category: ExpenseCategoryType;
  totalSpent: number;
  transactionCount: number;
  percentage: number;
}

export interface IncomeSourceSummary {
  source: string;
  totalAmount: number;
  count: number;
  percentage: number;
}

export interface LedgerEntry {
  id: string;
  date: string;
  type: 'INFLOW' | 'OUTFLOW';
  category: string;
  title: string;
  party: string;
  amount: number;
  paymentMethod: string;
  reference: string;
  status: string;
}

export interface CashFlowLedgerData {
  documentSerial?: string;
  totalMoneyIn: number;
  totalMoneyOut: number;
  netCashFlow: number;
  isSurplus: boolean;
  feeInflow: number;
  otherInflow: number;
  summary?: {
    totalExpensesOut?: number;
    totalOtherIncome?: number;
    netCashPosition?: number;
  };
  accountBalances: {
    bank: AccountBalanceDetail;
    mpesa: AccountBalanceDetail;
    pettyCash: AccountBalanceDetail;
    totalLiquidCash: number;
  };
  voteHeadBreakdown: VoteHeadSummary[];
  incomeBreakdown: IncomeSourceSummary[];
  recentLedger: LedgerEntry[];
  totalLedgerCount: number;
}

export interface ParentHelpRequest {
  id: string;
  schoolId: string;
  studentId: string;
  guardianUserId: string;
  learningAreaId?: string;
  title: string;
  subject?: string;
  description: string;
  photoUrl: string;
  thumbnailUrl?: string;
  photoMetadata?: {
    fileSize: number;
    mimeType: string;
    width: number;
    height: number;
  };
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED';
  respondedAt?: string;
  teacherResponse?: {
    teacherUserId: string;
    teacherName: string;
    responseMessage: string;
    responsePhotoUrl?: string;
    respondedAt: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ConcernAttachment {
  id: string;
  name: string;
  url: string;
  type: string;
  size?: number;
}

export interface ConcernMessage {
  id: string;
  senderUserId: string;
  senderName: string;
  senderRole: string;
  message: string;
  visibility: 'PARENT_VISIBLE' | 'INTERNAL_ONLY';
  attachments?: ConcernAttachment[];
  createdAt: string;
}

export interface ConcernAuditEntry {
  id: string;
  action: string;
  performedByUserId: string;
  performedByName: string;
  performedByRole: string;
  timestamp: string;
  details: string;
  notes?: string;
}

export interface ConcernRecord {
  id: string;
  schoolId?: string;
  referenceNumber?: string;
  title?: string;
  subject: string;
  description?: string;
  details: string;
  category: string;
  priority: string;
  status: string;

  parentUserId?: string;
  parentName?: string;
  complainantName?: string;
  parentPhone?: string;
  complainantPhone?: string;
  parentEmail?: string;
  complainantEmail?: string;
  complainantRole?: string;

  studentId?: string;
  studentName?: string;
  admissionNumber?: string;
  gradeLevel?: string;

  assignedToUserId?: string;
  assignedToName?: string;
  assignedToRole?: string;
  assignedAt?: string;
  reassignmentReason?: string;

  acknowledgedAt?: string;
  acknowledgedByName?: string;

  escalatedAt?: string;
  escalatedToName?: string;
  escalationReason?: string;

  actionTaken?: string;
  resolutionDetails?: string;
  resolutionNotes?: string;
  resolvedByName?: string;
  resolvedByUserId?: string;
  resolvedAt?: string;

  closedAt?: string;
  closedByName?: string;
  closureNotes?: string;
  reopenedAt?: string;
  reopenedByName?: string;
  reopeningReason?: string;

  acknowledgementDeadline?: string;
  resolutionDeadline?: string;
  isOverdue?: boolean;

  adminResponse?: string;
  respondedBy?: string;
  respondedAt?: string;

  messages?: ConcernMessage[];
  auditTrail?: ConcernAuditEntry[];
  attachments?: ConcernAttachment[];

  createdAt: string;
  updatedAt?: string;
}

export type ComplaintRecord = ConcernRecord;

export interface StudentProgressPhoto {
  id: string;
  schoolId: string;
  studentId: string;
  teacherUserId: string;
  teacherId?: string;
  learningAreaId?: string;
  competencyDomain?: string;
  title: string;
  description: string;
  photoUrl: string;
  thumbnailUrl?: string;
  photoMetadata?: {
    fileSize: number;
    mimeType: string;
    width: number;
    height: number;
  };
  tags: string[];
  rating?: CBCRubric;
  recordedDate: string;
  createdAt: string;
}

export interface ProgressPhotoDeletionRequest {
  id: string;
  schoolId: string;
  photoId: string;
  studentId: string;
  photoTitle: string;
  requesterUserId: string;
  requesterName?: string;
  studentName?: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewComment?: string;
  reviewedByUserId?: string;
  requestedAt: string;
  reviewedAt?: string;
}

export interface EDiaryEntry {
  id: string;
  schoolId: string;
  studentId?: string;
  classRoomId: string;
  streamId: string;
  teacherUserId: string;
  teacherName?: string;
  date: string;
  title?: string;
  homework?: string;
  status?: 'DRAFT' | 'PUBLISHED';
  homeworkTasks: Array<{
    learningArea: string;
    description: string;
    dueDate: string;
  }>;
  teacherRemarks?: string;
  tomorrowRequirements?: string[];
  applicableStudents?: Array<{
    id: string;
    name: string;
    admissionNumber: string;
    grade: string;
    streamId?: string;
  }>;
  studentName?: string;
  admissionNumber?: string;
  grade?: string;
  isAcknowledgedByParent?: boolean;
  parentAcknowledgement?: any;
  parentAcknowledgements?: Array<{
    guardianUserId: string;
    guardianName: string;
    studentId?: string;
    signedAt: string;
    parentNote?: string;
  }>;
  createdAt: string;
}

export interface WhatsAppSimulateRequest {
  phoneNumber: string;
  message: string;
}

export interface WhatsAppSimulateResponse {
  to: string;
  replyText: string;
  intent: string;
}

export interface ActiveServiceWindow {
  phone: string;
  contactName?: string;
  startedAt: string;
  expiresAt: string;
  remainingMinutes: number;
}

export interface MetaFreeTierUsage {
  monthlyLimit: number;
  usedConversations: number;
  remainingFree: number;
  billingMonth: string;
  resetDate: string;
  active24hWindowsCount: number;
  activeWindows?: ActiveServiceWindow[];
}

export interface WhatsAppConnectionState {
  status: 'DISCONNECTED' | 'SCAN_QR' | 'CONNECTING' | 'CONNECTED';
  qrCodeDataUrl: string | null;
  connectedPhone: string | null;
  connectedName: string | null;
  lastConnectedAt: string | null;
  totalSent: number;
  totalReceived: number;
  mode: 'REAL_WHATSAPP_ACCOUNT' | 'META_CLOUD_API';
  isOfficialMeta?: boolean;
  banProtection?: {
    isSafe: boolean;
    level: 'BAN_IMMUNE' | 'HIGH_RISK';
    message: string;
    warning?: string;
  };
  freeTier?: MetaFreeTierUsage;
  metaProfile?: {
    verifiedName?: string;
    displayPhoneNumber?: string;
    qualityRating?: string;
    codeVerificationStatus?: string;
    phoneNumberId?: string;
    businessAccountId?: string;
  };
}

export interface WhatsAppMessageLog {
  id: string;
  direction: 'INBOUND' | 'OUTBOUND';
  from: string;
  to: string;
  text: string;
  status: 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | 'RECEIVED';
  timestamp: string;
  intent?: string;
  conversationId?: string;
  type?: 'TEXT' | 'TEMPLATE';
  templateName?: string;
}

export interface WhatsAppTemplateSendRequest {
  to: string;
  templateName: string;
  languageCode?: string;
  components?: any[];
}

export interface WhatsAppSendActualRequest {
  to: string;
  message: string;
}

export interface WhatsAppAIDraftRequest {
  command: string;
  studentId?: string;
  tone?: 'professional' | 'urgent' | 'friendly' | 'concise';
}

export interface WhatsAppAIDraftResponse {
  matchedPerson: {
    studentId: string;
    studentName: string;
    admissionNumber: string;
    gradeLevel: string;
    streamId?: string;
    recipientName: string;
    recipientPhone: string;
    relationship?: string;
    feeBalance: number;
    attendancePercentage: number;
    status: string;
  };
  command: string;
  draftedMessage: string;
  intent: string;
  verifiedInDatabase: boolean;
}

export interface WhatsAppAIDispatchRequest {
  command?: string;
  studentId?: string;
  customMessage?: string;
  tone?: 'professional' | 'urgent' | 'friendly' | 'concise';
}

export interface WhatsAppAIDispatchResponse {
  messageId: string;
  to: string;
  recipientName: string;
  sentAt: string;
  message: string;
  matchedPerson: WhatsAppAIDraftResponse['matchedPerson'];
}

export interface LunchPaymentItem {
  id: string;
  lunchEnrollmentId: string;
  studentId: string;
  schoolId: string;
  amount: number;
  receiptNumber: string;
  paymentMethod: string;
  transactionReference: string;
  paymentDate: string;
  notes?: string;
  isReversed?: boolean;
  reversedAt?: string;
  reversedByUserId?: string;
  reversalReason?: string;
  idempotencyKey?: string;
  createdAt: string;
}

export interface LunchEnrollmentItem {
  id: string;
  schoolId: string;
  studentId: string;
  studentName?: string;
  admissionNumber?: string;
  gradeLevel?: string;
  streamId?: string;
  streamName?: string;
  studentStatus?: string;
  academicYearId?: string;
  termId?: string;
  planName: string;
  paymentFrequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'TERMLY';
  dailyRate?: number;
  amount: number;
  amountPaid: number;
  balance: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'UNPAID';
  dietaryNotes?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  notes?: string;
  enrolledByUserId?: string;
  enrolledAt: string;
  payments?: LunchPaymentItem[];
  createdAt: string;
  updatedAt: string;
}

export interface LunchWeeklyReportDay {
  date: string;
  dayOfWeek: string;
  totalCollected: number;
  learnersPaidCount: number;
  transactionCount: number;
  methods: Record<string, number>;
  transactions: any[];
}

export interface LunchWeeklyCollectionReport {
  startDate: string;
  endDate: string;
  totalLearnersEnrolled: number;
  uniqueLearnersPaid: number;
  totalCollected: number;
  unpaidLearnersCount: number;
  byPaymentMethod: Record<string, number>;
  dailyBreakdown: LunchWeeklyReportDay[];
}

export interface LunchMonthlyCollectionReport {
  year: number;
  month: number;
  monthName: string;
  startDate: string;
  endDate: string;
  totalEnrolled: number;
  uniqueLearnersPaid: number;
  unpaidLearnersCount: number;
  totalCollected: number;
  totalReversed: number;
  netCollected: number;
  byPaymentMethod: Record<string, number>;
  dailyTotals: Record<string, number>;
  weeklyBreakdown: Array<{
    weekLabel: string;
    startDate: string;
    endDate: string;
    totalCollected: number;
    transactionCount: number;
  }>;
}

export interface LunchDashboardMetrics {
  todayCollected: number;
  todayLearnersPaid: number;
  thisWeekCollected: number;
  thisMonthCollected: number;
  totalEnrolled: number;
  totalOutstandingBalance: number;
  frequencyBreakdown: Record<string, number>;
}

export interface LunchSummaryStats {
  totalEnrolled: number;
  totalBilled: number;
  totalPaid: number;
  totalBalance: number;
  paidCount: number;
  partialCount: number;
  unpaidCount: number;
  dietaryBreakdown: Record<string, number>;
  totalExpenses?: number;
  netBalance?: number;
  expenseCount?: number;
  categoryExpenses?: Record<string, number>;
}

export type LunchExpenseCategory =
  | 'FOOD_CEREALS'
  | 'FRESH_PRODUCE'
  | 'MEAT_DAIRY'
  | 'COOKING_FUEL'
  | 'KITCHEN_STAFF_WAGES'
  | 'EQUIPMENT_UTENSILS'
  | 'TRANSPORT_DELIVERY'
  | 'WATER_SANITATION'
  | 'OTHER_EXPENSES';

export interface LunchExpenseItem {
  id: string;
  schoolId: string;
  title: string;
  category: LunchExpenseCategory;
  amount: number;
  expenseDate: string;
  paymentMethod: string;
  paymentReference?: string;
  vendorPayee: string;
  receiptVoucherNumber?: string;
  termId?: string;
  academicYearId?: string;
  recordedByUserId?: string;
  recordedByUserName?: string;
  notes?: string;
  receiptUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LunchCategoryBreakdown {
  category: string;
  amount: number;
  percentage: number;
}

export interface LunchFinancialSummary {
  totalEnrolled: number;
  totalBilled: number;
  totalCollected: number;
  totalOutstanding: number;
  totalExpenses: number;
  netBalance: number;
  utilizationRate: number;
  expenseCount: number;
  categoryBreakdown: LunchCategoryBreakdown[];
  recentExpenses: LunchExpenseItem[];
}

// ==========================================
// LIBRARY MANAGEMENT TYPES
// ==========================================

export type BookCondition = 'NEW' | 'GOOD' | 'FAIR' | 'POOR' | 'DAMAGED';
export type BookLoanStatus = 'ISSUED' | 'RETURNED' | 'OVERDUE' | 'LOST' | 'DAMAGED';
export type BorrowerType = 'STUDENT' | 'TEACHER' | 'STAFF';

export interface Book {
  id: string;
  schoolId: string;
  title: string;
  author: string;
  isbn?: string;
  category: string;
  publisher?: string;
  publicationYear?: number;
  copiesTotal: number;
  copiesAvailable: number;
  shelfLocation?: string;
  condition: BookCondition;
  gradeLevel?: string;
  coverImageUrl?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookLoan {
  id: string;
  schoolId: string;
  bookId: string;
  bookTitle: string;
  borrowerType: BorrowerType;
  borrowerId: string;
  borrowerName: string;
  borrowerAdmissionOrNumber?: string;
  borrowerGradeOrClass?: string;
  issueDate: string;
  dueDate: string;
  returnDate?: string;
  status: BookLoanStatus;
  fineAmount: number;
  finePaid: boolean;
  remarks?: string;
  issuedByUserId?: string;
  receivedByUserId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LibraryStats {
  totalTitles: number;
  totalCopies: number;
  availableCopies: number;
  issuedCopies: number;
  overdueCount: number;
  lostDamagedCount: number;
  categoriesCount: Record<string, number>;
}

export type AnnouncementCategory =
  | 'GENERAL'
  | 'ACADEMIC'
  | 'FEES'
  | 'EVENT'
  | 'HOLIDAY'
  | 'EMERGENCY'
  | 'SPORTS'
  | 'EXAM';

export type AnnouncementPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export type AnnouncementAudience =
  | 'ALL'
  | 'PARENTS'
  | 'TEACHERS'
  | 'STUDENTS'
  | 'SPECIFIC_GRADE';

export type AnnouncementStatus = 'PUBLISHED' | 'DRAFT' | 'ARCHIVED';

export interface Announcement {
  id: string;
  schoolId: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  targetAudience: AnnouncementAudience;
  targetGradeLevel?: string;
  authorName: string;
  authorRole: string;
  authorUserId?: string;
  publishDate: string;
  expiryDate?: string;
  isPinned: boolean;
  status: AnnouncementStatus;
  attachmentName?: string;
  attachmentUrl?: string;
  sendSmsBroadcast?: boolean;
  sendWhatsAppBroadcast?: boolean;
  acknowledgements?: string[];
  acknowledgementCount?: number;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// PAYROLL & LEAVE MANAGEMENT
// ==========================================
export interface PayrollRecord {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName: string;
  month: string;
  basicSalary: number;
  houseAllowance: number;
  commuterAllowance: number;
  responsibilityAllowance: number;
  grossSalary: number;
  nssf: number;
  shif: number;
  housingLevy: number;
  paye: number;
  otherDeductions: number;
  totalDeductions: number;
  netSalary: number;
  status: 'DRAFT' | 'APPROVED' | 'PARTIALLY_PAID' | 'PAID' | 'REVERSED';
  amountPaid?: number;
  balance?: number;
  paymentMethod?: 'BANK_TRANSFER' | 'MPESA' | 'CHEQUE' | 'CASH';
  paymentReference?: string;
  fundingAccount?: string;
  expenseId?: string;
  voucherNumber?: string;
  paidAt?: string;
  approvedByUserId?: string;
  approvedAt?: string;
  paidByUserId?: string;
  reversedByUserId?: string;
  reversedAt?: string;
  reversalReason?: string;
  notes?: string;
  acknowledgedAt?: string;
  acknowledgedByUserId?: string;
  acknowledgementStatement?: string;
  acknowledgementMethod?: string;
  acknowledgementSignature?: string;
  acknowledgementStatus?: 'UNACKNOWLEDGED' | 'AWAITING_ACKNOWLEDGEMENT' | 'ACKNOWLEDGED' | 'UNDER_REVIEW' | 'DISPUTED';
  disputedAt?: string;
  disputeReason?: string;
  disputedByUserId?: string;
  isPaid?: boolean;
  canAcknowledge?: boolean;
  canDispute?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ParentConsentRequest {
  id: string;
  schoolId: string;
  title: string;
  category: 'TRIP' | 'MEDICAL' | 'MEDIA' | 'SPORTS' | 'TRANSPORT' | 'GENERAL' | string;
  description?: string;
  termsAndConditions: string;
  version: number;
  targetType: 'WHOLE_SCHOOL' | 'GRADE' | 'STREAM' | 'INDIVIDUAL';
  targetClassIds?: string[];
  targetStudentIds?: string[];
  isMandatory: boolean;
  deadline?: string;
  status: 'DRAFT' | 'PUBLISHED' | 'EXPIRED' | 'ARCHIVED';
  createdByUserId?: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
  metrics?: {
    totalEligible: number;
    totalResponded: number;
    consentedCount: number;
    declinedCount: number;
    pendingCount: number;
    responseRatePercentage: number;
  };
}

export interface ParentConsentResponse {
  id: string;
  schoolId: string;
  consentRequestId: string;
  consentVersion: number;
  studentId: string;
  parentUserId: string;
  parentGuardianId?: string;
  parentName: string;
  parentRelationship?: string;
  parentNationalId?: string;
  parentPhone?: string;
  decision: 'CONSENTED' | 'DECLINED';
  notes?: string;
  signatureType: 'DRAWN' | 'TYPED' | 'UPLOADED' | 'SAVED_PROFILE';
  signatureData?: string;
  signatureHash?: string;
  ipAddress?: string;
  userAgent?: string;
  submittedAt: string;
  previousResponseId?: string;
  isLatest: boolean;
}

export interface ParentConsentItem {
  consentRequestId: string;
  title: string;
  category: string;
  description?: string;
  termsAndConditions: string;
  version: number;
  targetType: string;
  isMandatory: boolean;
  deadline?: string;
  student: {
    id: string;
    firstName: string;
    lastName: string;
    admissionNumber: string;
    gradeLevel: string;
    streamId?: string;
  };
  responseStatus: 'PENDING' | 'CONSENTED' | 'DECLINED' | 'OUTDATED_VERSION';
  requiresResubmission: boolean;
  latestResponse?: ParentConsentResponse | null;
}

export interface StaffLeave {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName: string;
  leaveType: 'ANNUAL' | 'SICK' | 'MATERNITY' | 'PATERNITY' | 'COMPASSIONATE' | 'STUDY' | 'UNPAID';
  startDate: string;
  endDate: string;
  daysCount: number;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN';
  isOwn?:boolean;
  countWeekends?:boolean;
  isPaid?:boolean;
  handoverNotes?:string;
  reviewedByUserId?:string;
  decidedAt?:string;
  withdrawnAt?:string;
  substituteTeacherId?:string;
  approvedBy?: string;
  approvalRemarks?: string;
  substituteTeacherName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeavePolicy {schoolId:string;countWeekends:boolean;allowances:Record<StaffLeave['leaveType'],number|null>;updatedAt?:string}
export interface StaffLeaveOverview {documentSerial?:string;rows:StaffLeave[];policy:LeavePolicy;year:number;staff:Array<{id:string;name:string;role:string}>;balances:Array<{type:StaffLeave['leaveType'];entitlement:number|null;used:number;pending:number;remaining:number|null}>;permissions:{canReview:boolean;canCoordinate:boolean;canManagePolicy:boolean}}
export interface LeavePayrollImpact {id:string;teacherName:string;startDate:string;endDate:string;daysCount:number;monthDays:number;approvedBy?:string}

// ==========================================
// CLINIC & INFIRMARY
// ==========================================
export interface StudentMedicalProfile {
  id: string;
  studentId: string;
  studentName?: string;
  admissionNumber?: string;
  bloodGroup?: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'UNKNOWN';
  allergies: string[];
  chronicConditions: string[];
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  insurancePolicyNumber?: string;
  immunizationUpToDate: boolean;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClinicVisit {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  gradeLevel?: string;
  visitDate: string;
  visitTime: string;
  symptoms: string[];
  temperatureCelsius?: number;
  treatmentAdministered: string;
  medicationDispensed?: string;
  nurseRemarks: string;
  parentNotified: boolean;
  status: 'RESOLVED' | 'UNDER_OBSERVATION' | 'REFERRED_TO_HOSPITAL';
  referredHospitalName?: string;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// INVENTORY & ASSETS
// ==========================================
export type InventoryCategory =
  | 'STATIONERY'
  | 'TEXTBOOKS'
  | 'LAB_EQUIPMENT'
  | 'KITCHEN_FOOD'
  | 'CLEANING'
  | 'UNIFORMS'
  | 'GENERAL_SUPPLIES';

export interface InventoryItem {
  id: string;
  schoolId: string;
  itemName: string;
  category: InventoryCategory;
  unit: string;
  quantityInStock: number;
  reorderLevel: number;
  unitCost: number;
  supplier?: string;
  notes?: string;
  isLowStock?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PurchaseRequestStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'REJECTED'
  | 'ORDERED'
  | 'PARTIALLY_DELIVERED'
  | 'DELIVERED'
  | 'CANCELLED';

export interface InventoryPurchaseRequest {
  id: string;
  schoolId: string;
  requestNumber: string;
  itemId: string;
  itemName: string;
  category: string;
  quantityRequested: number;
  estimatedUnitCost: number;
  totalEstimatedCost: number;
  requestedByUserId: string;
  requestedByName: string;
  requestedByEmail?: string;
  reason: string;
  supportingDocumentUrl?: string;
  status: PurchaseRequestStatus;
  approvedByUserId?: string;
  approvedByName?: string;
  approvedAt?: string;
  approvalNotes?: string;
  rejectionReason?: string;
  deliveredQuantity: number;
  outstandingQuantity: number;
  supplierName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GoodsReceivedNote {
  id: string;
  schoolId: string;
  grnNumber: string;
  purchaseRequestId: string;
  itemId: string;
  itemName: string;
  deliveryNoteRef?: string;
  quantityOrdered: number;
  quantityDelivered: number;
  quantityAccepted: number;
  quantityRejected: number;
  rejectionReason?: string;
  receivedByUserId: string;
  receivedByName: string;
  receivedDate: string;
  deliveryStatus: 'FULL' | 'PARTIAL' | 'REJECTED';
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type SupplierInvoiceStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'REVERSED';

export interface SupplierInvoice {
  id: string;
  schoolId: string;
  supplierName: string;
  invoiceNumber: string;
  purchaseRequestId?: string;
  invoiceDate: string;
  dueDate?: string;
  totalAmount: number;
  taxAmount: number;
  amountPaid: number;
  balance: number;
  paymentStatus: SupplierInvoiceStatus;
  fundingAccount?: 'BANK' | 'MPESA' | 'CASH' | 'CHEQUE';
  expenseId?: string;
  voucherNumber?: string;
  paymentMethod?: string;
  paymentReference?: string;
  paidByUserId?: string;
  paidAt?: string;
  verifiedByUserId?: string;
  verifiedAt?: string;
  documentUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type StockMovementType =
  | 'GOODS_RECEIVED'
  | 'STOCK_ISSUE'
  | 'STOCK_ADJUSTMENT'
  | 'DAMAGED_LOST'
  | 'DISPOSAL';

export interface StockMovement {
  id: string;
  schoolId: string;
  itemId: string;
  itemName: string;
  movementType: StockMovementType;
  quantity: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceId?: string;
  referenceType?: string;
  issuedTo?: string;
  purpose?: string;
  reason: string;
  recordedByUserId: string;
  recordedByName: string;
  authorizedByUserId: string;
  authorizedByName: string;
  date: string;
  createdAt: string;
}

export interface InventoryStats {
  totalItemsCount: number;
  lowStockCount: number;
  totalSuppliesValue: number;
  totalAssetsCount: number;
  totalAssetsValue: number;
  pendingRequestsCount: number;
  activeApprovedRequestsCount: number;
  unpaidInvoicesCount: number;
  totalPayableBalance: number;
}

export interface StockTransaction {
  id: string;
  schoolId: string;
  itemId: string;
  itemName: string;
  type: 'STOCK_IN' | 'STOCK_OUT';
  quantity: number;
  issuedTo?: string;
  authorizedBy: string;
  date: string;
  notes?: string;
  createdAt: string;
}

export interface FixedAsset {
  id: string;
  schoolId: string;
  assetName: string;
  assetTag: string;
  category: 'FURNITURE_DESKS' | 'COMPUTERS_IT' | 'LAB_APPARATUS' | 'SPORTS_EQUIPMENT' | 'AUDIO_VISUAL';
  purchaseDate: string;
  purchaseCost: number;
  location: string;
  condition: 'EXCELLENT' | 'GOOD' | 'NEEDS_REPAIR' | 'DAMAGED';
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// DISCIPLINE & CO-CURRICULAR CLUBS
// ==========================================
export interface CoCurricularClub {
  id: string;
  schoolId: string;
  clubName: string;
  category: 'SCOUTS_GIRLGUIDES' | 'RED_CROSS' | 'DEBATE_DRAMA' | 'STEM_ROBOTICS' | 'SPORTS_ATHLETICS' | 'MUSIC_BAND' | 'ENVIRONMENTAL';
  patronTeacherId: string;
  patronTeacherName: string;
  meetingDay: string;
  memberStudentIds: string[];
  memberCount?: number;
  members?: Array<{ id: string; name: string; admissionNumber: string; gradeLevel: string }>;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DisciplineIncident {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  gradeLevel?: string;
  date: string;
  incidentType: 'MERIT_COMMENDATION' | 'INFRACTION_WARNING' | 'COUNSELING_REFERRAL';
  CBCCoreValue: 'LOVE' | 'RESPECT' | 'RESPONSIBILITY' | 'INTEGRITY' | 'PEACE' | 'PATRIOTISM' | 'UNITY';
  title: string;
  description: string;
  actionTaken: string;
  points: number;
  loggedByTeacherName: string;
  parentInformed: boolean;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// MASTER BROADSHEETS
// ==========================================
export interface BroadsheetSubjectScore {
  learningAreaId: string;
  learningAreaName: string;
  performanceLevel: string;
  numericScore: number;
  levelLabel: string;
  points?: number; // 4, 3, 2, 1
  subjectRank?: number;
}

export interface BroadsheetRow {
  studentId: string;
  admissionNumber: string;
  studentName: string;
  gender: string;
  streamId?: string;
  streamName?: string;
  subjects: Record<string, BroadsheetSubjectScore>;
  totalScore: number;
  averageScore: number;
  totalPoints?: number;
  meanPoints?: number;
  overallPerformanceLevel: string;
  rank: number;
  streamRank?: number;
  classRank?: number;
  evaluatedCount?: number;
  remarks?: string;
}

export interface BroadsheetSubjectSummary {
  learningAreaId: string;
  learningAreaName: string;
  averageScore: number;
  meanPoints?: number;
  highestScore?: number;
  lowestScore?: number;
  highestScorerName?: string;
  passRate?: number;
  counts: {
    EE: number;
    ME: number;
    AE: number;
    BE: number;
  };
}

export interface GenderStats {
  boysCount: number;
  girlsCount: number;
  totalCount: number;
  boysMeanScore: number;
  girlsMeanScore: number;
  boysMeanPoints: number;
  girlsMeanPoints: number;
  boysEE: number;
  boysME: number;
  boysAE: number;
  boysBE: number;
  girlsEE: number;
  girlsME: number;
  girlsAE: number;
  girlsBE: number;
  topBoyName?: string;
  topBoyScore?: number;
  topGirlName?: string;
  topGirlScore?: number;
}

export interface ClassRankingItem {
  rank: number;
  classId?: string;
  className: string;
  streamId?: string;
  streamName: string;
  totalStudents: number;
  meanScore: number;
  overallPerformanceLevel: string;
  topStudentName?: string;
  topStudentScore?: number;
  topStudentAdmissionNumber?: string;
  qualityPassRate?: number; // percentage of students with EE or ME
  counts?: {
    EE: number;
    ME: number;
    AE: number;
    BE: number;
  };
}

export interface BestClassPerSubjectItem {
  learningAreaId: string;
  learningAreaName: string;
  bestStreamId?: string;
  bestStreamName: string;
  bestClassName: string;
  meanScore: number;
  performanceLevel: string;
  totalStudents: number;
  runnerUpStreamName?: string;
  runnerUpClassName?: string;
  runnerUpMeanScore?: number;
}

export interface BestStudentPerSubjectItem {
  learningAreaId: string;
  learningAreaName: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  streamName: string;
  gender: string;
  score: number;
  performanceLevel: string;
  scope?: 'SCHOOL' | 'CLASS' | string;
}

export interface StreamSection {
  streamId: string;
  streamName: string;
  className: string;
  rows: BroadsheetRow[];
  subjectSummaries: BroadsheetSubjectSummary[];
  streamMeanScore: number;
  streamMeanPoints: number;
  totalStudents: number;
}

export interface BroadsheetResult {
  documentSerial?: string;
  streamId: string;
  streamName: string;
  classId?: string;
  className: string;
  gradeLevel: string;
  termName: string;
  yearName: string;
  examType?: string;
  learningAreas: Array<{ id: string; name: string; code?: string }>;
  rows: BroadsheetRow[];
  streamSections?: StreamSection[];
  subjectSummaries: BroadsheetSubjectSummary[];
  streamMeanScore: number;
  streamMeanPoints?: number;
  totalStudents: number;
  totalClassStudents?: number;
  genderStats?: GenderStats;
  classRankings?: ClassRankingItem[];
  schoolClassRankings?: ClassRankingItem[];
  bestClassesPerSubject?: BestClassPerSubjectItem[];
  bestStudentsPerSubject?: BestStudentPerSubjectItem[];
  schoolBestStudentsPerSubject?: BestStudentPerSubjectItem[];
}

// ==========================================
// DAILY OCCURRENCE BOOK (OB) / INCIDENT RECORDS
// ==========================================
export type OccurrenceCategory =
  | 'DISCIPLINARY'
  | 'ACCIDENT_INJURY'
  | 'MEDICAL_ILLNESS'
  | 'PROPERTY_DAMAGE_LOSS'
  | 'SECURITY_SAFETY'
  | 'ACADEMIC_CLASSROOM'
  | 'COMMENDATION_GOOD_DEED'
  | 'GENERAL';

export type OccurrenceSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type OccurrenceStatus = 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'ESCALATED';

export interface OccurrenceRecord {
  id: string;
  schoolId: string;
  occurrenceNumber: string;
  title: string;
  description: string;
  category: OccurrenceCategory;
  severity: OccurrenceSeverity;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "10:30 AM"
  location: string;
  reportedByTeacherId: string;
  reportedByTeacherName: string;
  reportedByRole?: string;
  studentIds: string[];
  studentNames: string[];
  witnesses?: string;
  immediateActionTaken?: string;
  status: OccurrenceStatus;
  resolutionNotes?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  parentNotified: boolean;
  parentNotificationMethod?: 'SMS' | 'PHONE_CALL' | 'IN_PERSON' | 'NONE';
  createdAt: string;
  updatedAt: string;
}

export interface OccurrenceDailySummary {
  date: string;
  totalIncidents: number;
  openCount: number;
  investigatingCount: number;
  resolvedCount: number;
  escalatedCount: number;
  bySeverity: {
    low: number;
    medium: number;
    high: number;
    critical: number;
  };
  byCategory: Record<string, number>;
  incidents: OccurrenceRecord[];
}

// ==========================================
// CURRICULUM PROGRESS TRACKER TYPES
// ==========================================

export type WeekCoverageStatus = 'PENDING' | 'IN_PROGRESS' | 'COVERED' | 'DELAYED' | 'EXEMPTED' | 'RESCHEDULED' | 'APPROVED' | 'SUBMITTED' | 'RETURNED';
export type DailyLessonStatus = 'TAUGHT' | 'PARTIALLY_TAUGHT' | 'POSTPONED' | 'REMEDIAL';

export interface DailyReflection {
  comprehensionLevel: LearnerComprehension;
  whatWentWell: string;
  challengesFaced?: string;
  challenges?: string;
  remedialPlan?: string;
  nextSteps?: string;
}

export interface AdministrativeEndorsement {
  endorsedByUserId: string;
  endorsedByName: string;
  endorsedByRole: string;
  role?: string;
  remarks: string;
  endorsedAt: string;
}

export interface CurriculumTrackerDailyLog {
  id: string;
  date: string; // YYYY-MM-DD
  dayOfWeek?: string;
  weekNumber?: number;
  lessonPeriod?: string;
  strand: string;
  subStrand: string;
  learningOutcomesTaught: string;
  activitiesConducted?: string;
  resourcesUsed?: string;
  status: DailyLessonStatus;
  reflection: DailyReflection;
  endorsement?: AdministrativeEndorsement;
  loggedByTeacherId: string;
  loggedByTeacherName: string;
  createdAt: string;
  updatedAt: string;
}

export interface EnrichedDailyLog extends CurriculumTrackerDailyLog {
  trackerId: string;
  subjectName: string;
  className: string;
  streamName?: string;
  academicYear: string;
  term: string;
}

export interface CurriculumTrackerWeekItem {
  id: string;
  weekNumber: number;
  strand: string;
  subStrand: string;
  learningOutcomes: string;
  plannedLessons: number;
  targetDate?: string;
  suggestedActivities?: string;
  resources?: string;
  isCovered: boolean;
  status: WeekCoverageStatus;
  coveredAt?: string;
  lessonsTaught?: number;
  teacherComment?: string;
  confirmedByTeacherId?: string;
  confirmedByTeacherName?: string;
  hodRemarks?: string;
}

export interface CurriculumTrackerStats {
  totalWeeks: number;
  coveredWeeks: number;
  inProgressWeeks: number;
  pendingWeeks: number;
  delayedWeeks: number;
  completionPercentage: number;
  commentsCount: number;
  totalDailyLogs?: number;
  totalReflections?: number;
  totalEndorsements?: number;
}

export interface CurriculumTracker {
  id: string;
  schoolId: string;
  teacherId: string;
  teacherName: string;
  learningAreaId: string;
  subjectName: string;
  classRoomId: string;
  className: string;
  streamId?: string;
  streamName?: string;
  academicYear: string;
  term: string;
  totalWeeks: number;
  items: CurriculumTrackerWeekItem[];
  dailyLogs?: CurriculumTrackerDailyLog[];
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  stats: CurriculumTrackerStats;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCurriculumTrackerDTO {
  schoolId?: string;
  teacherId?: string;
  teacherName?: string;
  learningAreaId: string;
  subjectName: string;
  classRoomId: string;
  className: string;
  streamId?: string;
  streamName?: string;
  academicYear?: string;
  term?: string;
  totalWeeks?: number;
  items?: Partial<CurriculumTrackerWeekItem>[];
}

export interface ConfirmWeekCoveredDTO {
  covered?: boolean;
  coveredAt?: string;
  comment?: string;
  lessonsTaught?: number;
  status?: WeekCoverageStatus;
}

export interface CurriculumSummarySubject {
  subjectName: string;
  totalTrackers: number;
  coveredWeeks: number;
  totalWeeks: number;
  completionRate: number;
}

export interface CurriculumSchoolSummary {
  totalTrackers: number;
  totalWeeksAll: number;
  coveredWeeksAll: number;
  inProgressWeeksAll: number;
  pendingWeeksAll: number;
  commentsCountAll: number;
  overallPercentage: number;
  subjects: CurriculumSummarySubject[];
}

export interface AddDailyLogDTO {
  date: string;
  dayOfWeek?: string;
  weekNumber?: number;
  lessonPeriod?: string;
  strand: string;
  subStrand: string;
  learningOutcomesTaught: string;
  activitiesConducted?: string;
  resourcesUsed?: string;
  status?: DailyLessonStatus;
  reflection: {
    comprehensionLevel: LearnerComprehension;
    whatWentWell: string;
    challengesFaced?: string;
    remedialPlan?: string;
    nextSteps?: string;
  };
}

export interface UpdateDailyLogDTO {
  date?: string;
  dayOfWeek?: string;
  weekNumber?: number;
  lessonPeriod?: string;
  strand?: string;
  subStrand?: string;
  learningOutcomesTaught?: string;
  activitiesConducted?: string;
  resourcesUsed?: string;
  status?: DailyLessonStatus;
  reflection?: {
    comprehensionLevel?: LearnerComprehension;
    whatWentWell?: string;
    challengesFaced?: string;
    remedialPlan?: string;
    nextSteps?: string;
  };
}

export interface EndorseDailyLogDTO {
  remarks: string;
}

export interface FeeCreditUtilizationReceiptPayload {
  receiptNumber: string;
  receiptTitle?: string;
  transactionReference: string;
  applicationId?: string;
  amountUtilized?: number;
  timestamp: string;
  formattedDate: string;
  transactionType: 'AUTOMATIC' | 'ADMIN-INITIATED';
  transactionMode?: 'AUTOMATIC' | 'ADMINISTRATOR-INITIATED';
  status: 'COMPLETED' | 'REVERSED';
  academicYear: string;
  academicTerm: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  gradeLevel: string;
  streamName?: string;
  parentName?: string;
  originatingPaymentReferences?: string[];
  previousTermArrearsBefore: number;
  currentTermFeesBefore: number;
  availableCreditBefore: number;
  outstandingBalanceBefore?: number;
  amountAppliedToArrears: number;
  amountAppliedToCurrentFees: number;
  totalCreditUtilized: number;
  remainingOutstanding: number;
  outstandingBalanceAfter?: number;
  remainingCredit: number;
  invoiceAllocations?: Array<{
    invoiceId: string;
    invoiceNumber: string;
    amountApplied: number;
    remainingBalance: number;
    category?: string;
  }>;
  isSystemGenerated: boolean;
  triggerSource?: string;
  initiatedByAdminName?: string;
  initiatedByAdminId?: string;
  mandatoryReason?: string;
  statement: string;
  schoolName: string;
  schoolAddress: string;
  schoolPhone: string;
  schoolEmail: string;
  reversalReference?: string;
  reversalDate?: string;
  reversalReason?: string;
  reversedByAdminName?: string;
}

export interface FeeCreditUtilizationReversalPayload {
  reversalNumber: string;
  originalReceiptNumber: string;
  transactionReference: string;
  timestamp: string;
  formattedDate: string;
  status: 'REVERSED';
  studentId: string;
  studentName: string;
  admissionNumber: string;
  gradeLevel: string;
  streamName?: string;
  amountReversed: number;
  creditRestored: number;
  reason: string;
  reversedByAdminId: string;
  reversedByAdminName: string;
  statement: string;
  schoolName: string;
  schoolLogoUrl?: string;
  schoolPhone: string;
  schoolEmail: string;
  schoolAddress: string;
  originalReceipt?: FeeCreditUtilizationReceiptPayload;
}

export interface FeeCreditUtilizationPreview {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  gradeLevel: string;
  availableCredit: number;
  totalOutstanding: number;
  previousTermArrears: number;
  currentTermBilledFees: number;
  maxApplicableAmount: number;
  proposedAmount: number;
  amountToArrears: number;
  amountToCurrentFees: number;
  projectedRemainingArrears: number;
  projectedRemainingCurrentFees: number;
  projectedRemainingOutstanding: number;
  projectedRemainingCredit: number;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    isArrears: boolean;
    balanceBefore: number;
    amountToApply: number;
    balanceAfter: number;
  }>;
}

export type TransactionReversalStatus =
  | 'PENDING_ADMIN_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'FAILED';

export type ReversibleTransactionType =
  | 'PAYMENT'
  | 'CREDIT_UTILIZATION'
  | 'FEE_ALLOCATION'
  | 'MANUAL_ARREAR'
  | 'OTHER';

export interface TransactionReversalAuditEntry {
  action: 'REQUESTED' | 'REVIEWED' | 'APPROVED' | 'REJECTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'RETRIED';
  performedByUserId: string;
  performedByName: string;
  performedByRole: string;
  timestamp: string;
  notes?: string;
  metadata?: Record<string, any>;
}

export interface DependentFinancialTransaction {
  type: string;
  reference: string;
  description: string;
  amount: number;
  date?: string;
  invoiceId?: string;
  creditId?: string;
  status: string;
  impactOnReversal: string;
}

export interface FinancialImpactPreview {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  gradeLevel?: string;
  transactionType: ReversibleTransactionType | string;
  transactionReference: string;
  originalReceiptNumber?: string;
  originalAmount: number;
  transactionDate: string;
  currentOutstandingBalance: number;
  currentArrears: number;
  currentFeesThisTerm: number;
  currentAvailableCredit: number;
  currentCreditUtilized: number;
  dependentTransactions: DependentFinancialTransaction[];
  hasBlockingDependencies: boolean;
  blockingReason?: string;
  projectedOutstandingBalance: number;
  projectedCreditBalance: number;
  projectedArrears: number;
  impactSummary: string;
}

export interface ReversalReceiptPayload {
  reversalReceiptNumber: string;
  requestReference: string;
  originalTransactionReference: string;
  originalReceiptNumber?: string;
  transactionType: string;
  schoolId: string;
  schoolName: string;
  schoolPhone: string;
  schoolEmail: string;
  schoolAddress: string;
  schoolLogoUrl?: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  gradeLevel?: string;
  parentName?: string;
  originalAmount: number;
  amountReversed: number;
  requestedByName: string;
  requestedByRole: string;
  requestDate: string;
  bursarReason: string;
  additionalExplanation?: string;
  approvedByName: string;
  approvedByRole: string;
  approvalDate: string;
  approvalComment?: string;
  executionDate: string;
  status: 'COMPLETED';
  resultingBalances: {
    outstandingBalance: number;
    availableCredit: number;
    arrears: number;
  };
  relatedAllocations?: Array<{
    invoiceId: string;
    invoiceNumber: string;
    amountReversed: number;
    resultingBalance: number;
  }>;
  mandatoryNoticeStatement: string;
}

export interface TransactionReversalRequest {
  id: string;
  schoolId: string;
  requestReference: string;
  transactionType: ReversibleTransactionType;
  transactionId: string;
  transactionReference: string;
  originalReceiptNumber?: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  originalAmount: number;
  requestedReversalAmount: number;
  transactionDate: string;
  reason: string;
  explanation?: string;
  supportingAttachmentUrl?: string;
  status: TransactionReversalStatus;
  requestedByUserId: string;
  requestedByName: string;
  requestedByRole: string;
  requestedAt: string;
  reviewedByUserId?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  approvalComment?: string;
  rejectionReason?: string;
  reversalReceiptNumber?: string;
  reversalReceiptPayload?: ReversalReceiptPayload;
  financialImpactPreview?: FinancialImpactPreview;
  errorMessage?: string;
  auditTrail: TransactionReversalAuditEntry[];
  createdAt: string;
  updatedAt: string;
}


export interface RegisteredWebAuthnCredential {
  id: string;
  userId: string;
  credentialId: string;
  deviceLabel: string;
  deviceType: 'windows_hello' | 'apple_biometrics' | 'android_biometrics' | 'fido2_key' | 'platform_generic';
  transports: string[];
  aaguid?: string;
  backupEligible?: boolean;
  backupState?: boolean;
  createdAt: string;
  lastUsedAt?: string | null;
}

export interface WebAuthnUserStatus {
  hasCredentials: boolean;
  credentialCount: number;
  deviceLabels: string[];
  deviceTypes: string[];
}

export interface StaffContact { id: string; name: string; role: UserRole; isActive: boolean }
export interface StaffMessage { id: string; schoolId: string; senderId: string; recipientId: string; body: string; createdAt: string; readAt: string | null }
export interface StaffConversation { peerId: string; peer: StaffContact; lastMessage: StaffMessage; unreadCount: number }
export interface StaffInbox { conversations: StaffConversation[]; unreadCount: number }
export interface StaffMessagePage { messages: StaffMessage[]; hasMore: boolean; nextCursor: string | null }

export type AdmissionEnquiryStatus = 'NEW' | 'IN_PROGRESS' | 'AWAITING_PARENT' | 'RESOLVED' | 'CLOSED';
export type EnquiryReplyDelivery = 'SENDING' | 'SENT' | 'FAILED' | 'UNKNOWN';
export interface AdmissionEnquiryNote {
  id: string; authorId: string; author: string; body: string; createdAt: string; status?: AdmissionEnquiryStatus;
  kind?: 'EMAIL_REPLY'; requestId?: string; to?: string; subject?: string; deliveryStatus?: EnquiryReplyDelivery;
  completedAt?: string; providerMessageId?: string; statusAfterReply?: 'AWAITING_PARENT' | 'RESOLVED';
}
export interface EnquiryReplyResponse { enquiry: AdmissionEnquiry; replyId: string; deliveryStatus: Exclude<EnquiryReplyDelivery, 'SENDING'>; }
export interface AdmissionEnquiry {
  id: string; schoolId: string; name: string; email: string; phone?: string; message: string;
  status: AdmissionEnquiryStatus; version: number; notificationStatus: 'PENDING' | 'SENT' | 'FAILED' | 'NOT_CONFIGURED';
  notes: AdmissionEnquiryNote[];
  createdAt: string; updatedAt: string;
}
export interface EnquiryInbox { items: AdmissionEnquiry[]; total: number; counts: Record<AdmissionEnquiryStatus, number>; page: number; limit: number; }
