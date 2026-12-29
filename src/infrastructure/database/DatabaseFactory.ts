import { AcademicRepository, UnavailableAcademicRepository } from '../../application/academic-features/AcademicRepository';
import { PostgresAcademicFeaturesRepository } from './postgres/PostgresAcademicFeaturesRepository';
import { IAssessmentToolRepository } from '../../core/ports/repositories/IAssessmentToolRepository';
import { InMemoryAssessmentToolRepository } from './in-memory/InMemoryAssessmentToolRepository';
import { PostgresAssessmentToolRepository, ASSESSMENT_TOOLS_SCHEMA } from './postgres/PostgresAssessmentToolRepository';
import { MongoAssessmentToolRepository } from './mongodb/MongoAssessmentToolRepository';
import {ILearnerSupportRepository} from '../../core/ports/repositories/ILearnerSupportRepository';
import {InMemoryLearnerSupportRepository} from './in-memory/InMemoryLearnerSupportRepository';
import {PostgresLearnerSupportRepository, LEARNER_SUPPORT_SCHEMA} from './postgres/PostgresLearnerSupportRepository';
import {MongoLearnerSupportRepository} from './mongodb/MongoLearnerSupportRepository';
import { IEnquiryRepository } from '../../core/ports/repositories/IEnquiryRepository';
import { InMemoryEnquiryRepository } from './in-memory/InMemoryEnquiryRepository';
import { PostgresEnquiryRepository, ENQUIRY_SCHEMA } from './postgres/PostgresEnquiryRepository';
import { MongoEnquiryRepository } from './mongodb/MongoEnquiryRepository';
import { DatabaseOperations } from './operations/DatabaseOperations';
import {DocumentRegistry} from '../../application/documents/DocumentRegistry';
import {PostgresDocumentRegistry} from './postgres/PostgresDocumentRegistry';
import {IStaffMessageRepository} from '../../core/ports/repositories/IStaffMessageRepository';
import {InMemoryStaffMessageRepository} from './in-memory/InMemoryStaffMessageRepository';
import {PostgresStaffMessageRepository, STAFF_MESSAGE_SCHEMA} from './postgres/PostgresStaffMessageRepository';
import {MongoStaffMessageRepository} from './mongodb/MongoStaffMessageRepository';
import { IBiometricCredentialRepository } from '../../core/ports/repositories/IBiometricCredentialRepository';
import { InMemoryBiometricCredentialRepository } from './in-memory/InMemoryBiometricCredentialRepository';
import { PostgresBiometricCredentialRepository } from './postgres/PostgresBiometricCredentialRepository';
import { PlanningRepository, PostgresPlanningRepository } from '../../application/planning/PlanningRepository';
import mongoose from 'mongoose';
import { startPerformanceIndexMaintenance } from './postgres/PostgresPerformanceIndexes';
import { resolveDatabaseConfig } from '../config/databaseResolver';
import { ensureSystemEnhancementSchema } from './postgres/SystemEnhancementSchema';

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
} from './in-memory/InMemoryRepositories';

import {
  MongoUserRepository,
  MongoStudentRepository,
  MongoTeacherRepository,
  MongoGuardianRepository,
  MongoAcademicRepository,
  MongoCBCAssessmentRepository,
  MongoSchemeOfWorkRepository,
  MongoLessonPlanRepository,
  MongoTimetableRepository,
  MongoAttendanceRepository,
  MongoFeeRepository,
  MongoDeletedStudentRepository,
  MongoStudentSponsorshipRepository
} from './mongodb/MongooseRepositories';

import {
  PostgresDatabaseInitializer,
  PostgresUserRepository,
  PostgresStudentRepository,
  PostgresTeacherRepository,
  PostgresGuardianRepository,
  PostgresAcademicRepository,
  PostgresCBCAssessmentRepository,
  PostgresSchemeOfWorkRepository,
  PostgresLessonPlanRepository,
  PostgresTimetableRepository,
  PostgresAttendanceRepository,
  PostgresFeeRepository,
  PostgresDeletedStudentRepository,
  PostgresStudentSponsorshipRepository,
  PostgresSignatureRepository
} from './postgres/PostgresRepositories';

import { IUserRepository } from '../../core/ports/repositories/IUserRepository';
import { IStudentRepository } from '../../core/ports/repositories/IStudentRepository';
import { IDeletedStudentRepository } from '../../core/ports/repositories/IDeletedStudentRepository';
import { ITeacherRepository, IGuardianRepository } from '../../core/ports/repositories/ITeacherRepository';
import { IAcademicRepository } from '../../core/ports/repositories/IAcademicRepository';
import { ICBCAssessmentRepository } from '../../core/ports/repositories/ICbcAssessmentRepository';
import { ISchemeOfWorkRepository, ILessonPlanRepository } from '../../core/ports/repositories/ISchemeOfWorkRepository';
import { ITimetableRepository, IAttendanceRepository } from '../../core/ports/repositories/ITimetableRepository';
import { IFeeRepository } from '../../core/ports/repositories/IFeeRepository';

import { IMediaRepository } from '../../core/ports/repositories/IMediaRepository';
import { IEDiaryRepository } from '../../core/ports/repositories/IEDiaryRepository';
import { IRecordOfWorkRepository } from '../../core/ports/repositories/IRecordOfWorkRepository';
import { IComplaintRepository } from '../../core/ports/repositories/IComplaintRepository';
import { ISystemLogRepository } from '../../core/ports/repositories/ISystemLogRepository';
import { ILunchFeeRepository } from '../../core/ports/repositories/ILunchFeeRepository';
import { ITransportFeeRepository } from '../../core/ports/repositories/ITransportFeeRepository';
import { ILibraryRepository } from '../../core/ports/repositories/ILibraryRepository';
import { IAnnouncementRepository } from '../../core/ports/repositories/IAnnouncementRepository';
import { ITeacherClockInRepository } from '../../core/ports/repositories/ITeacherClockInRepository';
import { IOccurrenceRepository } from '../../core/ports/repositories/IOccurrenceRepository';
import { ICurriculumTrackerRepository } from '../../core/ports/repositories/ICurriculumTrackerRepository';
import { IStudentSponsorshipRepository } from '../../core/ports/repositories/IStudentSponsorshipRepository';
import { InMemoryTeacherClockInRepository } from './in-memory/InMemoryTeacherClockInRepository';
import { PostgresTeacherClockInRepository } from './postgres/PostgresTeacherClockInRepository';
import { InMemoryOccurrenceRepository } from './in-memory/InMemoryOccurrenceRepository';
import { PostgresOccurrenceRepository } from './postgres/PostgresOccurrenceRepository';
import { InMemoryCurriculumTrackerRepository } from './in-memory/InMemoryCurriculumTrackerRepository';
import { PostgresCurriculumTrackerRepository } from './postgres/PostgresCurriculumTrackerRepository';
import { InMemoryStudentSponsorshipRepository } from './in-memory/InMemoryStudentSponsorshipRepository';
import {
  PostgresRecordOfWorkRepository,
  InMemoryRecordOfWorkRepository,
} from './postgres/PostgresRecordOfWorkRepository';
import { InMemoryComplaintRepository } from './in-memory/InMemoryComplaintRepository';
import { PostgresComplaintRepository } from './postgres/PostgresComplaintRepository';
import { InMemorySystemLogRepository } from './in-memory/InMemorySystemLogRepository';
import { PostgresSystemLogRepository } from './postgres/PostgresSystemLogRepository';
import { InMemoryLunchFeeRepository } from './in-memory/InMemoryLunchFeeRepository';
import { InMemoryTransportFeeRepository } from './in-memory/InMemoryTransportFeeRepository';
import { PostgresLunchFeeRepository } from './postgres/PostgresLunchFeeRepository';
import { PostgresTransportFeeRepository } from './postgres/PostgresTransportFeeRepository';
import { PostgresLibraryRepository } from './postgres/PostgresLibraryRepository';
import { InMemoryLibraryRepository } from './in-memory/InMemoryLibraryRepository';
import { InMemoryAnnouncementRepository } from './in-memory/InMemoryAnnouncementRepository';
import { IPayrollRepository } from '../../core/ports/repositories/IPayrollRepository';
import { PostgresPayrollRepository } from './postgres/PostgresPayrollRepository';
import { InMemoryPayrollRepository } from './in-memory/InMemoryPayrollRepository';
import { IInventoryRepository } from '../../core/ports/repositories/IInventoryRepository';
import { PostgresInventoryRepository } from './postgres/PostgresInventoryRepository';
import { InMemoryInventoryRepository } from './in-memory/InMemoryInventoryRepository';
import { ISignatureRepository } from '../../core/ports/repositories/ISignatureRepository';
import { InMemorySignatureRepository } from './in-memory/InMemorySignatureRepository';
import { IFinancialApprovalRepository } from '../../core/ports/repositories/IFinancialApprovalRepository';
import { PostgresFinancialApprovalRepository } from './postgres/PostgresRepositories';
import { InMemoryFinancialApprovalRepository } from './in-memory/InMemoryRepositories';
import { ITeacherCorrectionRequestRepository } from '../../core/ports/repositories/ITeacherCorrectionRequestRepository';
import { IProgressPhotoDeletionRequestRepository } from '../../core/ports/repositories/IProgressPhotoDeletionRequestRepository';
import { InMemoryTeacherCorrectionRequestRepository } from './in-memory/InMemoryTeacherCorrectionRequestRepository';
import { InMemoryProgressPhotoDeletionRequestRepository } from './in-memory/InMemoryProgressPhotoDeletionRequestRepository';
import { PostgresTeacherCorrectionRequestRepository } from './postgres/PostgresTeacherCorrectionRequestRepository';
import { PostgresProgressPhotoDeletionRequestRepository } from './postgres/PostgresProgressPhotoDeletionRequestRepository';
import { PostgresEDiaryRepository } from './postgres/PostgresEDiaryRepository';
import { IParentConsentRepository } from '../../core/ports/repositories/IParentConsentRepository';
import { InMemoryParentConsentRepository } from './in-memory/InMemoryParentConsentRepository';
import { PostgresParentConsentRepository } from './postgres/PostgresParentConsentRepository';
import { ISystemEnhancementRepository } from '../../core/ports/repositories/ISystemEnhancementRepository';
import { PostgresSystemEnhancementRepository } from './postgres/PostgresSystemEnhancementRepository';
import { InMemorySystemEnhancementRepository } from './in-memory/InMemorySystemEnhancementRepository';

export interface RepositoryBundle {
  academicFeaturesRepository?: AcademicRepository;
  assessmentToolRepository?: IAssessmentToolRepository;
  learnerSupportRepository?: ILearnerSupportRepository;
  enquiryRepository?: IEnquiryRepository;
  databaseOperations?: DatabaseOperations;
  documentRegistry?: DocumentRegistry;
  staffMessageRepository?: IStaffMessageRepository;
  planningRepository?: PlanningRepository;
  userRepository: IUserRepository;
  studentRepository: IStudentRepository;
  deletedStudentRepository?: IDeletedStudentRepository;
  teacherRepository: ITeacherRepository;
  teacherCorrectionRequestRepository?: ITeacherCorrectionRequestRepository;
  guardianRepository: IGuardianRepository;
  academicRepository: IAcademicRepository;
  CBCAssessmentRepository: ICBCAssessmentRepository;
  schemeOfWorkRepository: ISchemeOfWorkRepository;
  lessonPlanRepository: ILessonPlanRepository;
  timetableRepository: ITimetableRepository;
  attendanceRepository: IAttendanceRepository;
  feeRepository: IFeeRepository;
  mediaRepository?: IMediaRepository;
  progressPhotoDeletionRequestRepository?: IProgressPhotoDeletionRequestRepository;
  ediaryRepository?: IEDiaryRepository;
  recordOfWorkRepository?: IRecordOfWorkRepository;
  complaintRepository?: IComplaintRepository;
  systemLogRepository?: ISystemLogRepository;
  lunchFeeRepository?: ILunchFeeRepository;
  transportFeeRepository?: ITransportFeeRepository;
  libraryRepository?: ILibraryRepository;
  announcementRepository?: IAnnouncementRepository;
  teacherClockInRepository?: ITeacherClockInRepository;
  occurrenceRepository?: IOccurrenceRepository;
  curriculumTrackerRepository?: ICurriculumTrackerRepository;
  studentSponsorshipRepository?: IStudentSponsorshipRepository;
  payrollRepository?: IPayrollRepository;
  inventoryRepository?: IInventoryRepository;
  signatureRepository?: ISignatureRepository;
  financialApprovalRepository?: IFinancialApprovalRepository;
  parentConsentRepository?: IParentConsentRepository;
  biometricCredentialRepository?: IBiometricCredentialRepository;
  systemEnhancementRepository?: ISystemEnhancementRepository;
}

export class DatabaseFactory {
  public static async createRepositories(dbType: string = process.env.DB_TYPE || 'in-memory'): Promise<RepositoryBundle> {
    const normalizedType = dbType.toLowerCase().trim();

    // 1. MONGODB
    if (normalizedType === 'mongodb' || normalizedType === 'mongo') {
      const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/smartshule';
      console.log(`[Database] Connecting to MongoDB: ${mongoUri}`);
      await mongoose.connect(mongoUri);
      console.log('[Database] MongoDB connected and collections initialized successfully.');

      return {
        academicFeaturesRepository:new UnavailableAcademicRepository(),
        userRepository: new MongoUserRepository(),
        assessmentToolRepository: new MongoAssessmentToolRepository(),
        staffMessageRepository: new MongoStaffMessageRepository(),
        learnerSupportRepository: new MongoLearnerSupportRepository(),
        enquiryRepository: new MongoEnquiryRepository(),
        studentRepository: new MongoStudentRepository(),
        deletedStudentRepository: new MongoDeletedStudentRepository(),
        teacherRepository: new MongoTeacherRepository(),
        guardianRepository: new MongoGuardianRepository(),
        academicRepository: new MongoAcademicRepository(),
        CBCAssessmentRepository: new MongoCBCAssessmentRepository(),
        schemeOfWorkRepository: new MongoSchemeOfWorkRepository(),
        lessonPlanRepository: new MongoLessonPlanRepository(),
        timetableRepository: new MongoTimetableRepository(),
        attendanceRepository: new MongoAttendanceRepository(),
        feeRepository: new MongoFeeRepository(),
        systemLogRepository: new InMemorySystemLogRepository(),
        announcementRepository: new InMemoryAnnouncementRepository(),
        studentSponsorshipRepository: new MongoStudentSponsorshipRepository(),
        inventoryRepository: new InMemoryInventoryRepository(),
        signatureRepository: new InMemorySignatureRepository()
      };
    }

   // 2. POSTGRESQL
    if (normalizedType === 'postgres' || normalizedType === 'postgresql') {
      const dbConfig = resolveDatabaseConfig();
      const connectionString = dbConfig.databaseUrl;

      if (connectionString.includes('[') || connectionString.includes(']') || connectionString.includes('YOUR-PASSWORD')) {
        console.warn('[Database Warning] Your DATABASE_URL contains brackets "[" or "]" or "YOUR-PASSWORD". Ensure your real database password is substituted without brackets!');
      }

      console.log(`[Database] Target: ${dbConfig.target.toUpperCase()} | Host: ${dbConfig.host}:${dbConfig.port} | Database: ${dbConfig.databaseName}`);
      // Never log a connection URL: malformed or multi-@ passwords cannot be reliably masked.
      
      const databaseOperations = await DatabaseOperations.create(dbConfig.databaseUrl, dbConfig.directUrl);
      const pool = databaseOperations.switchable.facade;

      try {
        // Auto-create all tables on start
        await PostgresDatabaseInitializer.initializeSchema(pool);
        await ensureSystemEnhancementSchema(pool);
        await pool.query(STAFF_MESSAGE_SCHEMA);
        await pool.query(LEARNER_SUPPORT_SCHEMA);
        await pool.query(ASSESSMENT_TOOLS_SCHEMA);
        await pool.query(ENQUIRY_SCHEMA);
        startPerformanceIndexMaintenance(pool);
        console.log('[Database] PostgreSQL connected and tables initialized successfully.');
        await databaseOperations.rememberSchema();
      } catch (err: any) {
        if (err?.code === '28P01') {
          console.error('========================================================================');
          console.error('[DATABASE AUTHENTICATION FAILED - Code 28P01]');
          console.error('PostgreSQL rejected the password in DATABASE_URL.');
          console.error('Common causes:');
          console.error('1. Special characters in password: If your password has @, #, $, %, &, :, etc., they must be URL-encoded (e.g. @ -> %40, # -> %23).');
          console.error('2. Wrong password: Reset your password in Supabase Dashboard -> Project Settings -> Database -> Reset Database Password.');
          console.error('3. Make sure no placeholder brackets [ ] remain around the password.');
          console.error('========================================================================');
        }
        // Keep the recovery API available if PostgreSQL is offline at startup.
        // Schema errors still fail startup; they must not be disguised as connectivity failures.
        if (!['ECONNREFUSED','ECONNRESET','ETIMEDOUT','ENOTFOUND','EAI_AGAIN','57P01','57P03','28P01','28000','3D000','53300','53400'].includes(err?.code) && !/timeout|connection terminated/i.test(err?.message || '')) throw err;
        databaseOperations.recoveryMode = true;
        console.warn('[Database] PostgreSQL is unavailable. Database Recovery is available to the configured recovery key.');
      }

      return {
        databaseOperations,
        academicFeaturesRepository: new PostgresAcademicFeaturesRepository(pool),
        userRepository: new PostgresUserRepository(pool),
        assessmentToolRepository: new PostgresAssessmentToolRepository(pool),
        staffMessageRepository: new PostgresStaffMessageRepository(pool),
        learnerSupportRepository: new PostgresLearnerSupportRepository(pool),
        enquiryRepository: new PostgresEnquiryRepository(pool),
        studentRepository: new PostgresStudentRepository(pool),
        deletedStudentRepository: new PostgresDeletedStudentRepository(pool),
        teacherRepository: new PostgresTeacherRepository(pool),
        progressPhotoDeletionRequestRepository: new PostgresProgressPhotoDeletionRequestRepository(pool),
        guardianRepository: new PostgresGuardianRepository(pool),
        academicRepository: new PostgresAcademicRepository(pool),
        CBCAssessmentRepository: new PostgresCBCAssessmentRepository(pool),
        schemeOfWorkRepository: new PostgresSchemeOfWorkRepository(pool),
        planningRepository: new PostgresPlanningRepository(pool),
        lessonPlanRepository: new PostgresLessonPlanRepository(pool),
        timetableRepository: new PostgresTimetableRepository(pool),
        attendanceRepository: new PostgresAttendanceRepository(pool),
        feeRepository: new PostgresFeeRepository(pool),
        recordOfWorkRepository: new PostgresRecordOfWorkRepository(pool),
        complaintRepository: new PostgresComplaintRepository(pool),
        systemLogRepository: new PostgresSystemLogRepository(pool),
        lunchFeeRepository: new PostgresLunchFeeRepository(pool),
        transportFeeRepository: new PostgresTransportFeeRepository(pool),
        libraryRepository: new PostgresLibraryRepository(pool),
        announcementRepository: new InMemoryAnnouncementRepository(),
        teacherClockInRepository: new PostgresTeacherClockInRepository(pool),
        occurrenceRepository: new PostgresOccurrenceRepository(pool),
        curriculumTrackerRepository: new PostgresCurriculumTrackerRepository(pool),
        studentSponsorshipRepository: new PostgresStudentSponsorshipRepository(pool),
        payrollRepository: new PostgresPayrollRepository(pool),
        inventoryRepository: new PostgresInventoryRepository(pool),
        signatureRepository: new PostgresSignatureRepository(pool),
        documentRegistry: new PostgresDocumentRegistry(pool),
        teacherCorrectionRequestRepository: new PostgresTeacherCorrectionRequestRepository(pool),
        financialApprovalRepository: new PostgresFinancialApprovalRepository(pool),
        ediaryRepository: new PostgresEDiaryRepository(pool),
        parentConsentRepository: new PostgresParentConsentRepository(pool),
        biometricCredentialRepository: new PostgresBiometricCredentialRepository(pool),
        systemEnhancementRepository: new PostgresSystemEnhancementRepository(pool),
      };
    }

    // 3. IN-MEMORY (Default)
    console.log('[Database] Initializing In-Memory Database Adapters.');
    return {
      userRepository: new InMemoryUserRepository(),
      assessmentToolRepository: new InMemoryAssessmentToolRepository(),
      staffMessageRepository: new InMemoryStaffMessageRepository(),
      learnerSupportRepository: new InMemoryLearnerSupportRepository(),
      enquiryRepository: new InMemoryEnquiryRepository(),
      studentRepository: new InMemoryStudentRepository(),
      deletedStudentRepository: new InMemoryDeletedStudentRepository(),
      teacherRepository: new InMemoryTeacherRepository(),
      teacherCorrectionRequestRepository: new InMemoryTeacherCorrectionRequestRepository(),
      guardianRepository: new InMemoryGuardianRepository(),
      academicRepository: new InMemoryAcademicRepository(),
      CBCAssessmentRepository: new InMemoryCBCAssessmentRepository(),
      schemeOfWorkRepository: new InMemorySchemeOfWorkRepository(),
      lessonPlanRepository: new InMemoryLessonPlanRepository(),
      timetableRepository: new InMemoryTimetableRepository(),
      attendanceRepository: new InMemoryAttendanceRepository(),
      feeRepository: new InMemoryFeeRepository(),
      mediaRepository: new InMemoryMediaRepository(),
      progressPhotoDeletionRequestRepository: new InMemoryProgressPhotoDeletionRequestRepository(),
      ediaryRepository: new InMemoryEDiaryRepository(),
      recordOfWorkRepository: new InMemoryRecordOfWorkRepository(),
      complaintRepository: new InMemoryComplaintRepository(),
      systemLogRepository: new InMemorySystemLogRepository(),
      lunchFeeRepository: new InMemoryLunchFeeRepository(),
      transportFeeRepository: new InMemoryTransportFeeRepository(),
      libraryRepository: new InMemoryLibraryRepository(),
      announcementRepository: new InMemoryAnnouncementRepository(),
      teacherClockInRepository: new InMemoryTeacherClockInRepository(),
      occurrenceRepository: new InMemoryOccurrenceRepository(),
      curriculumTrackerRepository: new InMemoryCurriculumTrackerRepository(),
      studentSponsorshipRepository: new InMemoryStudentSponsorshipRepository(),
      payrollRepository: new InMemoryPayrollRepository(),
      inventoryRepository: new InMemoryInventoryRepository(),
      signatureRepository: new InMemorySignatureRepository(),
      financialApprovalRepository: new InMemoryFinancialApprovalRepository(),
      parentConsentRepository: new InMemoryParentConsentRepository(),
      systemEnhancementRepository: new InMemorySystemEnhancementRepository(),
    };
  }
}
