import { SchemeImportService } from '../application/academic-features/SchemeImportService';
import { AcademicFileService } from '../application/academic-features/AcademicFileService';
import { AcademicAccessService } from '../application/academic-features/AcademicAccessService';
import { AcademicPortfolioService } from '../application/academic-features/AcademicPortfolioService';
import { AcademicRepository, MemoryAcademicRepository } from '../application/academic-features/AcademicRepository';
import { IAssessmentToolRepository } from '../core/ports/repositories/IAssessmentToolRepository';
import { InMemoryAssessmentToolRepository } from './database/in-memory/InMemoryAssessmentToolRepository';
import { AssessmentToolUseCases } from '../application/cbc/AssessmentToolUseCases';
import {ILearnerSupportRepository} from '../core/ports/repositories/ILearnerSupportRepository';
import {InMemoryLearnerSupportRepository} from './database/in-memory/InMemoryLearnerSupportRepository';
import {LearnerSupportUseCases} from '../application/learner-support/LearnerSupportUseCases';
import { IEnquiryRepository } from '../core/ports/repositories/IEnquiryRepository';
import { InMemoryEnquiryRepository } from './database/in-memory/InMemoryEnquiryRepository';
import { DatabaseOperations } from './database/operations/DatabaseOperations';
import {DocumentRegistry, MemoryDocumentRegistry} from '../application/documents/DocumentRegistry';
import {IStaffMessageRepository} from '../core/ports/repositories/IStaffMessageRepository';
import {InMemoryStaffMessageRepository} from './database/in-memory/InMemoryStaffMessageRepository';
import {StaffMessagingUseCases} from '../application/messaging/StaffMessagingUseCases';
import {CurriculumProposalService} from '../application/planning/CurriculumProposalService';
import { PlanningWorkflowService } from '../application/planning/PlanningWorkflowService';
import { IBiometricCredentialRepository } from '../core/ports/repositories/IBiometricCredentialRepository';
import { InMemoryBiometricCredentialRepository } from './database/in-memory/InMemoryBiometricCredentialRepository';
import { WebAuthnUseCases } from '../application/auth/WebAuthnUseCases';
import { WebAuthnService } from './services/WebAuthnService';
import { TermAllocationService } from '../application/planning/TermAllocationService';
import { TeacherAssignmentAccess } from '../application/shared/TeacherAssignmentAccess';
import { CalendarPlanningService } from '../application/planning/CalendarPlanningService';
import { PlanningRepository, MemoryPlanningRepository } from '../application/planning/PlanningRepository';
import { IUserRepository } from '../core/ports/repositories/IUserRepository';
import { IStudentRepository } from '../core/ports/repositories/IStudentRepository';
import { ITeacherRepository, IGuardianRepository } from '../core/ports/repositories/ITeacherRepository';
import { IAcademicRepository } from '../core/ports/repositories/IAcademicRepository';
import { ICBCAssessmentRepository } from '../core/ports/repositories/ICbcAssessmentRepository';
import { ISchemeOfWorkRepository, ILessonPlanRepository } from '../core/ports/repositories/ISchemeOfWorkRepository';
import { ITimetableRepository, IAttendanceRepository } from '../core/ports/repositories/ITimetableRepository';
import { IFeeRepository } from '../core/ports/repositories/IFeeRepository';
import { IDeletedStudentRepository } from '../core/ports/repositories/IDeletedStudentRepository';
import { IMediaRepository } from '../core/ports/repositories/IMediaRepository';
import { IProgressPhotoDeletionRequestRepository } from '../core/ports/repositories/IProgressPhotoDeletionRequestRepository';
import { InMemoryProgressPhotoDeletionRequestRepository } from './database/in-memory/InMemoryProgressPhotoDeletionRequestRepository';
import { IEDiaryRepository } from '../core/ports/repositories/IEDiaryRepository';
import { IRecordOfWorkRepository } from '../core/ports/repositories/IRecordOfWorkRepository';
import { IComplaintRepository } from '../core/ports/repositories/IComplaintRepository';
import { ISystemLogRepository } from '../core/ports/repositories/ISystemLogRepository';
import { ILunchFeeRepository } from '../core/ports/repositories/ILunchFeeRepository';
import { ITransportFeeRepository } from '../core/ports/repositories/ITransportFeeRepository';
import { ILibraryRepository } from '../core/ports/repositories/ILibraryRepository';
import { IAnnouncementRepository } from '../core/ports/repositories/IAnnouncementRepository';
import { ITeacherClockInRepository } from '../core/ports/repositories/ITeacherClockInRepository';
import { InMemoryLunchFeeRepository } from './database/in-memory/InMemoryLunchFeeRepository';
import { InMemoryTransportFeeRepository } from './database/in-memory/InMemoryTransportFeeRepository';
import { InMemoryLibraryRepository } from './database/in-memory/InMemoryLibraryRepository';
import { InMemoryAnnouncementRepository } from './database/in-memory/InMemoryAnnouncementRepository';
import { InMemoryTeacherClockInRepository } from './database/in-memory/InMemoryTeacherClockInRepository';
import { LunchFeeUseCases } from '../application/finance/LunchFeeUseCases';
import { TransportFeeUseCases } from '../application/finance/TransportFeeUseCases';
import { LibraryUseCases } from '../application/library/LibraryUseCases';
import { AnnouncementUseCases } from '../application/announcements/AnnouncementUseCases';
import { GeofenceUseCases } from '../application/attendance/GeofenceUseCases';
import { InMemoryRecordOfWorkRepository } from './database/postgres/PostgresRecordOfWorkRepository';
import { InMemoryComplaintRepository } from './database/in-memory/InMemoryComplaintRepository';
import { InMemorySystemLogRepository } from './database/in-memory/InMemorySystemLogRepository';
import { IPayrollRepository } from '../core/ports/repositories/IPayrollRepository';
import { IClinicRepository } from '../core/ports/repositories/IClinicRepository';
import { IInventoryRepository } from '../core/ports/repositories/IInventoryRepository';
import { IDisciplineRepository } from '../core/ports/repositories/IDisciplineRepository';
import { InMemoryPayrollRepository } from './database/in-memory/InMemoryPayrollRepository';
import { InMemoryClinicRepository } from './database/in-memory/InMemoryClinicRepository';
import { InMemoryInventoryRepository } from './database/in-memory/InMemoryInventoryRepository';
import { InMemoryDisciplineRepository } from './database/in-memory/InMemoryDisciplineRepository';
import { PayrollUseCases } from '../application/payroll/PayrollUseCases';
import { ClinicUseCases } from '../application/health/ClinicUseCases';
import { InventoryUseCases } from '../application/inventory/InventoryUseCases';
import { DisciplineUseCases } from '../application/discipline/DisciplineUseCases';
import { BroadsheetUseCases } from '../application/academics/BroadsheetUseCases';
import { RecordOfWorkUseCases } from '../application/curriculum-plans/RecordOfWorkUseCases';
import { ComplaintUseCases } from '../application/complaints/ComplaintUseCases';
import { SystemLogUseCases } from '../application/system-logs/SystemLogUseCases';
import { OccurrenceUseCases } from '../application/occurrences/OccurrenceUseCases';
import { IOccurrenceRepository } from '../core/ports/repositories/IOccurrenceRepository';
import { InMemoryOccurrenceRepository } from './database/in-memory/InMemoryOccurrenceRepository';
import { CurriculumTrackerUseCases } from '../application/curriculum-tracker/CurriculumTrackerUseCases';
import { ICurriculumTrackerRepository } from '../core/ports/repositories/ICurriculumTrackerRepository';
import { InMemoryCurriculumTrackerRepository } from './database/in-memory/InMemoryCurriculumTrackerRepository';
import { StudentSponsorshipUseCases } from '../application/sponsorship/StudentSponsorshipUseCases';
import { IStudentSponsorshipRepository } from '../core/ports/repositories/IStudentSponsorshipRepository';
import { InMemoryStudentSponsorshipRepository } from './database/in-memory/InMemoryStudentSponsorshipRepository';
import { ISignatureRepository } from '../core/ports/repositories/ISignatureRepository';
import { InMemorySignatureRepository } from './database/in-memory/InMemorySignatureRepository';
import { SignatureUseCases } from '../application/signature/SignatureUseCases';
import { ITeacherCorrectionRequestRepository } from '../core/ports/repositories/ITeacherCorrectionRequestRepository';
import { InMemoryTeacherCorrectionRequestRepository } from './database/in-memory/InMemoryTeacherCorrectionRequestRepository';
import { IFinancialApprovalRepository } from '../core/ports/repositories/IFinancialApprovalRepository';
import { InMemoryFinancialApprovalRepository } from './database/in-memory/InMemoryRepositories';
import { FinancialApprovalUseCases } from '../application/finance/FinancialApprovalUseCases';
import { IParentConsentRepository } from '../core/ports/repositories/IParentConsentRepository';
import { ISystemEnhancementRepository } from '../core/ports/repositories/ISystemEnhancementRepository';
import { InMemorySystemEnhancementRepository } from './database/in-memory/InMemorySystemEnhancementRepository';
import { SystemEnhancementUseCases } from '../application/system-enhancements/SystemEnhancementUseCases';
import { InMemoryParentConsentRepository } from './database/in-memory/InMemoryParentConsentRepository';
import { ParentConsentUseCases } from '../application/consent/ParentConsentUseCases';
import { EmployeeRegistryService } from '../application/hr/EmployeeRegistryService';

import {
  InMemoryUserRepository,
  InMemoryStudentRepository,
  InMemoryTeacherRepository,
  InMemoryGuardianRepository,
  InMemoryAcademicRepository,
  InMemoryCBCAssessmentRepository,
  InMemorySchemeOfWorkRepository,
  InMemoryLessonPlanRepository,
  InMemoryTimetableRepository,
  InMemoryAttendanceRepository,
  InMemoryFeeRepository,
  InMemoryMediaRepository,
  InMemoryEDiaryRepository,
  InMemoryDeletedStudentRepository
} from './database/in-memory/InMemoryRepositories';

import { DatabaseFactory, RepositoryBundle } from './database/DatabaseFactory';
import { JwtAuthTokenService } from './services/JwtAuthTokenService';
import { BcryptPasswordHasher } from './services/BcryptPasswordHasher';
import { KcbBuniPaymentAdapter } from './services/KcbBuniPaymentAdapter';
import { SmsNotificationAdapter } from './services/SmsNotificationAdapter';
import { EmailService } from './services/email/EmailService';
import { ImageProcessingService } from './services/ImageProcessingService';
import { WhatsAppService } from './services/WhatsAppService';
import { WhatsAppClientManager } from './services/WhatsAppClientManager';

import { AuthUseCases } from '../application/auth/AuthUseCases';
import { StudentUseCases } from '../application/students/StudentUseCases';
import { TeacherUseCases } from '../application/teachers/TeacherUseCases';
import { AcademicUseCases } from '../application/academics/AcademicUseCases';
import { CBCAssessmentUseCases } from '../application/cbc/CbcAssessmentUseCases';
import { CurriculumPlanUseCases } from '../application/curriculum-plans/CurriculumPlanUseCases';
import { TimetableUseCases } from '../application/timetables/TimetableUseCases';
import { AttendanceUseCases } from '../application/attendance/AttendanceUseCases';
import { FeeUseCases } from '../application/finance/FeeUseCases';
import { AnalyticsUseCases } from '../application/analytics/AnalyticsUseCases';
import { VisualMediaUseCases } from '../application/media/VisualMediaUseCases';
import { EDiaryUseCases } from '../application/ediary/EDiaryUseCases';

import { User, UserRole, UserStatus } from '../core/domain/user/User';
import { Teacher } from '../core/domain/user/Teacher';
import { Guardian, GuardianRelationship } from '../core/domain/user/Guardian';

export class AppContainer {
  public databaseOperations?: DatabaseOperations;
  public enquiryRepository: IEnquiryRepository;
  public staffMessageRepository: IStaffMessageRepository;
  public staffMessagingUseCases!: StaffMessagingUseCases;
  // Repositories
  public assignmentAccess!: TeacherAssignmentAccess;
  public termAllocations!: TermAllocationService;
  public curriculumProposals!: CurriculumProposalService;
  public planningWorkflow!: PlanningWorkflowService;
  public calendarPlanning!: CalendarPlanningService;
  public planningRepository: PlanningRepository;
  public userRepository: IUserRepository;
  public studentRepository: IStudentRepository;
  public deletedStudentRepository: IDeletedStudentRepository;
  public teacherRepository: ITeacherRepository;
  public guardianRepository: IGuardianRepository;
  public academicRepository: IAcademicRepository;
  public CBCAssessmentRepository: ICBCAssessmentRepository;
  public schemeOfWorkRepository: ISchemeOfWorkRepository;
  public lessonPlanRepository: ILessonPlanRepository;
  public timetableRepository: ITimetableRepository;
  public attendanceRepository: IAttendanceRepository;
  public feeRepository: IFeeRepository;
  public mediaRepository: IMediaRepository;
  public progressPhotoDeletionRequestRepository: IProgressPhotoDeletionRequestRepository;
  public ediaryRepository: IEDiaryRepository;
  public recordOfWorkRepository: IRecordOfWorkRepository; // <-- Added Property
  public complaintRepository: IComplaintRepository;
  public systemLogRepository: ISystemLogRepository;
  public lunchFeeRepository: ILunchFeeRepository;
  public transportFeeRepository: ITransportFeeRepository;
  public libraryRepository: ILibraryRepository;
  public announcementRepository: IAnnouncementRepository;
  public teacherClockInRepository: ITeacherClockInRepository;
  public payrollRepository: IPayrollRepository;
  public clinicRepository: IClinicRepository;
  public inventoryRepository: IInventoryRepository;
  public disciplineRepository: IDisciplineRepository;
  public occurrenceRepository: IOccurrenceRepository;
  public curriculumTrackerRepository: ICurriculumTrackerRepository;
  public studentSponsorshipRepository: IStudentSponsorshipRepository;
  public documentRegistry: DocumentRegistry;
  public signatureRepository: ISignatureRepository;
  public teacherCorrectionRequestRepository: ITeacherCorrectionRequestRepository;
  public financialApprovalRepository: IFinancialApprovalRepository;
  public parentConsentRepository: IParentConsentRepository;
  public biometricCredentialRepository: IBiometricCredentialRepository;
  public systemEnhancementRepository: ISystemEnhancementRepository;

  public assessmentToolRepository: IAssessmentToolRepository;
  public assessmentToolUseCases!: AssessmentToolUseCases;
  public learnerSupportRepository: ILearnerSupportRepository;
  public learnerSupportUseCases!: LearnerSupportUseCases;
  public employeeRegistryService?: EmployeeRegistryService;

  // Services
  public readonly tokenService = new JwtAuthTokenService();
  public readonly passwordHasher = new BcryptPasswordHasher();
  public readonly kcbBuniGateway = new KcbBuniPaymentAdapter();
  public readonly paymentGateway = this.kcbBuniGateway; // KCB Buni API platform integration
  public readonly emailService = new EmailService();
  public readonly notificationService = new SmsNotificationAdapter(this.emailService);
  public readonly imageProcessingService = new ImageProcessingService();
  public readonly whatsAppClientManager = new WhatsAppClientManager();
  public whatsAppService!: WhatsAppService;

  // Use Cases
  public authUseCases!: AuthUseCases;
  public webAuthnUseCases!: WebAuthnUseCases;
  public studentUseCases!: StudentUseCases;
  public teacherUseCases!: TeacherUseCases;
  public academicUseCases!: AcademicUseCases;
  public CBCUseCases!: CBCAssessmentUseCases;
  public curriculumUseCases!: CurriculumPlanUseCases;
  public timetableUseCases!: TimetableUseCases;
  public attendanceUseCases!: AttendanceUseCases;
  public geofenceUseCases!: GeofenceUseCases;
  public feeUseCases!: FeeUseCases;
  public lunchFeeUseCases!: LunchFeeUseCases;
  public transportFeeUseCases!: TransportFeeUseCases;
  public libraryUseCases!: LibraryUseCases;
  public announcementUseCases!: AnnouncementUseCases;
  public analyticsUseCases!: AnalyticsUseCases;
  public visualMediaUseCases!: VisualMediaUseCases;
  public ediaryUseCases!: EDiaryUseCases;
  public schemeImports!: SchemeImportService;
  public academicFiles!: AcademicFileService;
  public academicAccess!: AcademicAccessService;
  public academicPortfolio!: AcademicPortfolioService;
  public academicFeaturesRepository: AcademicRepository;
  public recordOfWorkUseCases!: RecordOfWorkUseCases; // <-- Added Property
  public complaintUseCases!: ComplaintUseCases;
  public systemLogUseCases!: SystemLogUseCases;
  public payrollUseCases!: PayrollUseCases;
  public clinicUseCases!: ClinicUseCases;
  public inventoryUseCases!: InventoryUseCases;
  public disciplineUseCases!: DisciplineUseCases;
  public broadsheetUseCases!: BroadsheetUseCases;
  public occurrenceUseCases!: OccurrenceUseCases;
  public curriculumTrackerUseCases!: CurriculumTrackerUseCases;
  public studentSponsorshipUseCases!: StudentSponsorshipUseCases;
  public signatureUseCases!: SignatureUseCases;
  public financialApprovalUseCases!: FinancialApprovalUseCases;
  public parentConsentUseCases!: ParentConsentUseCases;
  public systemEnhancementUseCases!: SystemEnhancementUseCases;

  constructor(customRepositories?: Partial<RepositoryBundle>) {
    this.assessmentToolRepository = customRepositories?.assessmentToolRepository || new InMemoryAssessmentToolRepository();
    this.learnerSupportRepository = customRepositories?.learnerSupportRepository || new InMemoryLearnerSupportRepository();
    this.enquiryRepository = customRepositories?.enquiryRepository || new InMemoryEnquiryRepository();
    this.staffMessageRepository = customRepositories?.staffMessageRepository || new InMemoryStaffMessageRepository();
    this.planningRepository = customRepositories?.planningRepository || new MemoryPlanningRepository();
    this.userRepository = customRepositories?.userRepository || new InMemoryUserRepository();
    this.studentRepository = customRepositories?.studentRepository || new InMemoryStudentRepository();
    this.deletedStudentRepository = customRepositories?.deletedStudentRepository || new InMemoryDeletedStudentRepository();
    this.teacherRepository = customRepositories?.teacherRepository || new InMemoryTeacherRepository();
    this.guardianRepository = customRepositories?.guardianRepository || new InMemoryGuardianRepository();
    this.academicRepository = customRepositories?.academicRepository || new InMemoryAcademicRepository();
    this.CBCAssessmentRepository = customRepositories?.CBCAssessmentRepository || new InMemoryCBCAssessmentRepository();
    this.schemeOfWorkRepository = customRepositories?.schemeOfWorkRepository || new InMemorySchemeOfWorkRepository();
    this.academicFeaturesRepository = customRepositories?.academicFeaturesRepository || new MemoryAcademicRepository(this.schemeOfWorkRepository);
    this.lessonPlanRepository = customRepositories?.lessonPlanRepository || new InMemoryLessonPlanRepository();
    this.timetableRepository = customRepositories?.timetableRepository || new InMemoryTimetableRepository();
    this.attendanceRepository = customRepositories?.attendanceRepository || new InMemoryAttendanceRepository();
    this.feeRepository = customRepositories?.feeRepository || new InMemoryFeeRepository();
    this.mediaRepository = customRepositories?.mediaRepository || new InMemoryMediaRepository();
    this.progressPhotoDeletionRequestRepository = customRepositories?.progressPhotoDeletionRequestRepository || new InMemoryProgressPhotoDeletionRequestRepository();
    this.ediaryRepository = customRepositories?.ediaryRepository || new InMemoryEDiaryRepository();
    
    // Prefer DatabaseFactory wiring; fall back to in-memory for non-postgres bundles
    this.recordOfWorkRepository =
      customRepositories?.recordOfWorkRepository || new InMemoryRecordOfWorkRepository();
    this.complaintRepository =
      customRepositories?.complaintRepository || new InMemoryComplaintRepository();
    this.systemLogRepository =
      customRepositories?.systemLogRepository || new InMemorySystemLogRepository();
    this.transportFeeRepository = customRepositories?.transportFeeRepository || new InMemoryTransportFeeRepository();
    this.lunchFeeRepository =
      customRepositories?.lunchFeeRepository || new InMemoryLunchFeeRepository();
    this.libraryRepository =
      customRepositories?.libraryRepository || new InMemoryLibraryRepository();
    this.announcementRepository =
      customRepositories?.announcementRepository || new InMemoryAnnouncementRepository();
    this.teacherClockInRepository =
      customRepositories?.teacherClockInRepository || new InMemoryTeacherClockInRepository();
    this.payrollRepository =
      customRepositories?.payrollRepository || new InMemoryPayrollRepository();
    this.clinicRepository = new InMemoryClinicRepository();
    this.inventoryRepository =
      customRepositories?.inventoryRepository || new InMemoryInventoryRepository();
    this.disciplineRepository = new InMemoryDisciplineRepository();
    this.occurrenceRepository =
      customRepositories?.occurrenceRepository || new InMemoryOccurrenceRepository();
    this.curriculumTrackerRepository =
      customRepositories?.curriculumTrackerRepository || new InMemoryCurriculumTrackerRepository();
    this.studentSponsorshipRepository =
      customRepositories?.studentSponsorshipRepository || new InMemoryStudentSponsorshipRepository();
    this.documentRegistry = customRepositories?.documentRegistry || new MemoryDocumentRegistry();
    this.signatureRepository =
      customRepositories?.signatureRepository || new InMemorySignatureRepository();
    this.biometricCredentialRepository = customRepositories?.biometricCredentialRepository || new InMemoryBiometricCredentialRepository();
    this.teacherCorrectionRequestRepository =
      customRepositories?.teacherCorrectionRequestRepository || new InMemoryTeacherCorrectionRequestRepository();
    this.financialApprovalRepository =
      customRepositories?.financialApprovalRepository || new InMemoryFinancialApprovalRepository();
    this.parentConsentRepository =
      customRepositories?.parentConsentRepository || new InMemoryParentConsentRepository();
    this.systemEnhancementRepository = customRepositories?.systemEnhancementRepository || new InMemorySystemEnhancementRepository();

    this.databaseOperations = customRepositories?.databaseOperations;
    if (this.databaseOperations) this.employeeRegistryService = new EmployeeRegistryService(this.databaseOperations.switchable.current);
    this.initUseCases();
  }

  public static async create(): Promise<AppContainer> {
    const bundle = await DatabaseFactory.createRepositories(process.env.DB_TYPE);
    return new AppContainer(bundle);
  }

  private initUseCases() {
    this.authUseCases = new AuthUseCases(
      this.userRepository,
      this.passwordHasher,
      this.tokenService,
      this.notificationService,
      this.guardianRepository,
      this.studentRepository,
      this.systemLogRepository,
      this.teacherRepository
    );
    const webAuthnService = new WebAuthnService({
      // Leave rpId unset unless explicitly configured. WebAuthnService derives it
      // from WEBAUTHN_ORIGIN / FRONTEND_URL, so production passkeys use the live
      // portal host instead of being scoped to the developer's localhost.
      rpId: process.env.WEBAUTHN_RP_ID,
      rpName: process.env.WEBAUTHN_RP_NAME || 'Grace Seeds School',
      expectedOrigin: process.env.WEBAUTHN_ORIGIN || process.env.FRONTEND_URL
    });
    this.webAuthnUseCases = new WebAuthnUseCases(
      this.biometricCredentialRepository,
      this.userRepository,
      this.tokenService,
      webAuthnService
    );
    this.studentUseCases = new StudentUseCases(
      this.studentRepository,
      this.guardianRepository,
      this.userRepository,
      this.passwordHasher,
      this.academicRepository,
      this.feeRepository,
      this.CBCAssessmentRepository,
      this.attendanceRepository,
      this.lunchFeeRepository,
      this.deletedStudentRepository,
      this.complaintRepository,
      this.ediaryRepository,
      this.mediaRepository,
      this.studentSponsorshipRepository,
      this.teacherRepository
    );
    this.teacherUseCases = new TeacherUseCases(
      this.teacherRepository,
      this.userRepository,
      this.passwordHasher,
      this.teacherCorrectionRequestRepository,
      this.systemLogRepository,
      this.academicRepository,
      this.timetableRepository,
      this.guardianRepository
    );
    this.academicUseCases = new AcademicUseCases(
      this.academicRepository,
      this.teacherRepository,
      this.userRepository,
      this.systemLogRepository
    );
    this.CBCUseCases = new CBCAssessmentUseCases(
      this.CBCAssessmentRepository,
      this.studentRepository,
      this.academicRepository,
      this.attendanceRepository,
      this.guardianRepository,
      this.userRepository,
      this.teacherRepository,
      this.feeRepository
    );
    this.assessmentToolUseCases = new AssessmentToolUseCases(
      this.assessmentToolRepository,
      this.CBCAssessmentRepository,
      this.studentRepository,
      this.academicRepository,
      this.teacherRepository,
      this.userRepository,
      this.guardianRepository
    );
    this.assignmentAccess = new TeacherAssignmentAccess(this.academicRepository,this.teacherRepository);
    this.calendarPlanning = new CalendarPlanningService(this.planningRepository,this.academicRepository,this.timetableRepository,this.schemeOfWorkRepository,this.assignmentAccess);
    this.academicAccess = new AcademicAccessService(this.academicFeaturesRepository,this.studentRepository,this.academicRepository,this.CBCAssessmentRepository,this.assignmentAccess,userId=>this.CBCUseCases.getLinkedStudentIdsForUser(userId),this.lessonPlanRepository);
    this.academicFiles = new AcademicFileService(this.academicAccess);
    this.schemeImports = new SchemeImportService(this.academicAccess,this.calendarPlanning,this.academicRepository,this.CBCAssessmentRepository,this.schemeOfWorkRepository,this.lessonPlanRepository);
    this.academicPortfolio = new AcademicPortfolioService(this.academicAccess,this.CBCAssessmentRepository,this.academicRepository,this.assignmentAccess,this.attendanceRepository);
    this.CBCUseCases.academicAccess = this.academicAccess;
    this.studentUseCases.academicAccess = this.academicAccess;
    this.curriculumUseCases = new CurriculumPlanUseCases(
      this.schemeOfWorkRepository,
      this.lessonPlanRepository,
      this.teacherRepository,
      this.assignmentAccess,
      this.calendarPlanning,
      this.recordOfWorkRepository,
      this.userRepository
    );
    this.curriculumUseCases.setImportedDraftAutoAligner(async(schemeId,actor)=>{
      const scheme=await this.schemeOfWorkRepository.findById(schemeId);
      if(!scheme)return;
      return this.schemeImports.alignDraft(actor,schemeId,scheme.planningState?.revision||0);
    });
    this.termAllocations = new TermAllocationService(this);
    this.planningWorkflow = new PlanningWorkflowService(this);
    this.curriculumProposals = new CurriculumProposalService(this);
    
    this.recordOfWorkUseCases = new RecordOfWorkUseCases(
      this.recordOfWorkRepository,
      this.curriculumTrackerRepository,
      this.academicRepository,
      this.teacherRepository,
      this.userRepository,
      this.systemLogRepository
    ); 
    this.complaintUseCases = new ComplaintUseCases(
      this.complaintRepository,
      this.userRepository,
      this.guardianRepository,
      this.studentRepository,
      this.notificationService
    );
    this.libraryUseCases = new LibraryUseCases(
      this.libraryRepository,
      this.studentRepository,
      this.guardianRepository,
      this.userRepository
    );
    this.staffMessagingUseCases = new StaffMessagingUseCases(this.staffMessageRepository,this.userRepository);
    this.systemLogUseCases = new SystemLogUseCases(this.systemLogRepository);
    this.announcementUseCases = new AnnouncementUseCases(
      this.announcementRepository,
      this.notificationService,
      this.whatsAppService
    );
    
    this.timetableUseCases = new TimetableUseCases(this.timetableRepository, this.academicRepository, this.teacherRepository);
    this.attendanceUseCases = new AttendanceUseCases(
      this.attendanceRepository,
      this.studentRepository,
      this.guardianRepository,
      this.userRepository,
      this.notificationService,
      this.teacherRepository,
      this.academicRepository
    );
    this.geofenceUseCases = new GeofenceUseCases(
      this.academicRepository,
      this.teacherRepository,
      this.userRepository,
      this.teacherClockInRepository
    );
    this.feeUseCases = new FeeUseCases(
      this.feeRepository,
      this.studentRepository,
      this.guardianRepository,
      this.userRepository,
      this.paymentGateway,
      this.notificationService,
      this.academicRepository,
      this.kcbBuniGateway,
      this.studentSponsorshipRepository,
      this.whatsAppClientManager
    );
    this.lunchFeeUseCases = new LunchFeeUseCases(
      this.lunchFeeRepository,
      this.studentRepository,
      this.userRepository,
      this.guardianRepository
    );
    this.transportFeeUseCases = new TransportFeeUseCases(
      this.transportFeeRepository,
      this.studentRepository,
      this.userRepository,
      this.guardianRepository
    );
    this.analyticsUseCases = new AnalyticsUseCases(
      this.studentRepository,
      this.teacherRepository,
      this.academicRepository,
      this.CBCAssessmentRepository,
      this.attendanceRepository,
      this.feeRepository,
      this.userRepository,
      this.signatureRepository,
      this.teacherCorrectionRequestRepository,
      this.systemLogRepository,
      this.curriculumTrackerRepository,
      this.occurrenceRepository
    );
    this.visualMediaUseCases = new VisualMediaUseCases(
      this.mediaRepository,
      this.studentRepository,
      this.guardianRepository,
      this.teacherRepository,
      this.imageProcessingService,
      this.userRepository,
      this.progressPhotoDeletionRequestRepository
    );
    this.ediaryUseCases = new EDiaryUseCases(
      this.ediaryRepository,
      this.studentRepository,
      this.guardianRepository,
      this.userRepository,
      this.academicRepository
    );
    this.whatsAppService = new WhatsAppService(
      this.userRepository,
      this.guardianRepository,
      this.studentRepository,
      this.feeRepository,
      this.ediaryRepository,
      this.attendanceRepository,
      this.CBCAssessmentRepository,
      this.academicRepository,
      this.timetableRepository
    );

    this.whatsAppClientManager.setInboundHandler(async (fromPhone, text) => {
      const reply = await this.whatsAppService.handleInboundMessage(fromPhone, text, { useAI: true });
      return { replyText: reply.replyText, intent: reply.intent, ignored: reply.ignored };
    });

    this.payrollUseCases = new PayrollUseCases(
      this.payrollRepository,
      this.teacherRepository,
      this.userRepository,
      this.teacherClockInRepository,
      this.feeRepository,
      this.systemLogRepository,
      this.notificationService
    );
    this.clinicUseCases = new ClinicUseCases(
      this.clinicRepository,
      this.studentRepository,
      this.guardianRepository,
      this.notificationService
    );
    this.inventoryUseCases = new InventoryUseCases(
      this.inventoryRepository,
      this.feeRepository,
      this.systemLogRepository
    );
    this.disciplineUseCases = new DisciplineUseCases(
      this.disciplineRepository,
      this.studentRepository,
      this.guardianRepository,
      this.notificationService
    );
    this.broadsheetUseCases = new BroadsheetUseCases(
      this.academicRepository,
      this.studentRepository,
      this.CBCAssessmentRepository,
      this.teacherRepository
    );
    this.occurrenceUseCases = new OccurrenceUseCases(
      this.occurrenceRepository,
      this.studentRepository,
      this.guardianRepository,
      this.notificationService
    );
    this.curriculumTrackerUseCases = new CurriculumTrackerUseCases(
      this.curriculumTrackerRepository,
      this.teacherRepository
    );
    this.studentSponsorshipUseCases = new StudentSponsorshipUseCases(
      this.studentSponsorshipRepository,
      this.studentRepository,
      this.feeRepository
    );
    this.signatureUseCases = new SignatureUseCases(
      this.signatureRepository,
      this.userRepository,
      this.emailService
    );
    this.financialApprovalUseCases = new FinancialApprovalUseCases(
      this.financialApprovalRepository,
      this.userRepository,
      this.feeRepository,
      this.notificationService,
      this.payrollRepository,
      this.systemLogRepository
    );
    this.parentConsentUseCases = new ParentConsentUseCases(
      this.parentConsentRepository,
      this.studentRepository,
      this.guardianRepository,
      this.userRepository,
      this.systemLogRepository
    );
    this.systemEnhancementUseCases = new SystemEnhancementUseCases(this.systemEnhancementRepository);
    this.learnerSupportUseCases = new LearnerSupportUseCases({
      cases: this.learnerSupportRepository, students: this.studentRepository, archivedStudents: this.deletedStudentRepository,
      academic: this.academicRepository, teachers: this.teacherRepository,
      assessments: this.CBCAssessmentRepository, records: this.recordOfWorkRepository,
      users: this.userRepository, logs: this.systemLogRepository,
      linkedStudents: userId => this.feeUseCases.getLinkedStudentIdsForUser(userId, 'academics'),
    });

  }

  public async ensureAdminAccounts(): Promise<void> {
    // Data is fed via the UI, no accounts are injected via code/files
  }

  public async ensureSuperAdmin(): Promise<void> {
    // Data is fed via the UI, no accounts are injected via code/files
  }

  public async ensureRoleAccounts(): Promise<void> {
    // Data is fed via the UI, no accounts are injected via code/files
  }
}
