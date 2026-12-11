# Directory Structure

Responsive UI additions (2026-12-08):

- `docs/audits/RESPONSIVE_UI_AUDIT.md`, `RESPONSIVE_UI_PROGRESS.md`, `responsive-inventory.json`, `evidence/`: issue/source/route ledger, browser results, workflow traces and before/after screenshots.
- `Frontend/smartshule/src/components/common/ResponsiveData.tsx`: shared table, card collection, toolbar and status badge presentation.
- `Frontend/smartshule/src/components/common/LearnerAttendanceRow.tsx`, `FacultyAttendanceCard.tsx`: presentation over existing attendance state and callbacks.
- `Frontend/smartshule/scripts/responsive-inventory.cjs`, `write-responsive-report.cjs`: reproducible source/routing inventory and evidence-backed audit report generation.
- `Frontend/smartshule/tests/browser/responsive-system.test.cjs`, `responsive-fixtures.cjs`, `responsive-extra.fixture.tsx`: isolated full-application and additional-route browser audits. Test fixtures are never imported into production code.

> Excludes generated/vendor directories (`node_modules/`, `dist/`, `release/`, `Mobile/android/.gradle/`, `.git/`).

## 1. Root Layout

```text
smartshule/
├── AI_CONTEXT/                     # Permanent AI Knowledge Base (this directory)
├── Frontend/smartshule/            # React 19 + Vite SPA, Electron Desktop, Capacitor Android
├── Mobile/                         # Legacy/residual Gradle cache folder (active Android is in Frontend/smartshule/android)
├── src/                            # Hexagonal TypeScript/Express 5 Backend
├── database/migrations/            # 21 ordered PostgreSQL SQL migration scripts
├── prisma/                         # schema.prisma (26 core models; runtime uses pg Pool directly)
├── scripts/                        # Utility, DB switcher, screenshot, manual generator, & investigation scripts
├── tests/                          # Backend Jest unit & integration test suites + SQL fixtures
├── postman/                        # SmartShule_Postman_Collection.json & Environment JSON
├── data/                           # Local runtime uploads, WhatsApp session, and encrypted DB control store
├── documentation/                  # Historical audits, SQL proposals, and manual assets
├── .github/workflows/              # desktop-build.yml (multi-OS Electron CI)
├── package.json                    # Backend & root orchestration scripts
├── tsconfig.json                   # Backend TypeScript config (ES2022, CommonJS -> dist/)
├── jest.config.js                  # Jest config (forces DB_TYPE=in-memory, EMAIL_TEST_MODE=true)
├── Dockerfile                      # 3-stage container build (Vite frontend + TS backend + PG19 client tools)
├── docker-compose.yml              # Local full-stack + PostgreSQL 16 compose setup
├── render.yaml                     # Render.com Blueprint config
└── .env.example                    # Environment variable template (never read/expose .env)
```

---

## 2. Backend Source Tree (`src/`)

### Entry & Composition
| File Path | Responsibility | Main Functionality | Key Dependencies |
| :--- | :--- | :--- | :--- |
| `src/index.ts` | Server bootstrap | Loads `.env`, builds `AppContainer`, starts Express on `PORT`, runs hourly `ArchiveRetentionService.purgeExpired()` | `AppContainer`, `createExpressApp` |
| `src/infrastructure/container.ts` | Dependency injection root | Instantiates repositories via `DatabaseFactory`, adapters, and 28+ use-case services | `DatabaseFactory`, all services & use cases |
| `src/infrastructure/config/env.ts` | Consolidated config | Reads server, DB, JWT, KCB Buni, WhatsApp, M-Pesa, SMS, Email, Gemini, Storage env vars | `databaseResolver.ts` |
| `src/infrastructure/config/databaseResolver.ts` | DB target switcher | Resolves `local` vs `online` Postgres URLs; updates `.env` via `updateDotEnvTarget` | `fs`, `path` |

### Domain Core (`src/core/domain/`)
Pure TypeScript entities, value types, policies, and domain errors (`Entity.ts`, `Errors.ts`):
- `academic/`: `AcademicYear.ts`, `ClassRoom.ts` (classes, streams, learning areas), `GlobalSubject.ts`, `School.ts`, `TeacherAssignment.ts`, `TeachingWeek.ts`
- `admissions/`: `Enquiry.ts`
- `announcement/`: `Announcement.ts`
- `attendance/`: `Attendance.ts`, `GeofenceUtils.ts`, `TeacherClockIn.ts`
- `auth/`: `BiometricCredential.ts`
- `cbc/`: `AssessmentScore.ts`, `AssessmentTool.ts`, `CbcAssessment.ts`
- `complaint/`: `Complaint.ts`
- `consent/`: `ParentConsentRequest.ts`, `ParentConsentResponse.ts`
- `curriculum-plan/`: `LessonAssessment.ts`, `LessonPlan.ts`, `RecordOfWork.ts`, `SchemeOfWork.ts`
- `curriculum-tracker/`: `CurriculumTracker.ts`
- `discipline/`: `DisciplineIncident.ts`
- `ediary/`: `EDiaryEntry.ts`
- `finance/`: `Fee.ts`, `FeeBannerConfig.ts`, `FeePaymentAllocationService.ts`, `FinancialApprovalRequest.ts`, `LunchEnrollment.ts`, `LunchExpense.ts`, `TransactionReversalRequest.ts`
- `health/`: `ClinicVisit.ts`
- `inventory/`: `InventoryItem.ts`
- `library/`: `Book.ts`, `BookLoan.ts`
- `media/`: `ParentHelpRequest.ts`, `StudentProgressPhoto.ts`
- `messaging/`: `StaffMessage.ts`
- `occurrence/`: `OccurrenceRecord.ts`
- `payroll/`: `PayrollRecord.ts`, `StaffLeavePolicy.ts`
- `shared/`: `Entity.ts` (`Entity`, `AggregateRoot`, `Result`), `Errors.ts` (`IdGenerator`, `DomainError`, `NotFoundError`, `ValidationError`, `ConflictError`, `UnauthorizedError`, `ForbiddenError`)
- `signature/`: `DigitalSignatureProfile.ts`, `DocumentSignatureRecord.ts`, `DocumentSigningBatch.ts`, `DocumentSigningBatchItem.ts`, `DocumentSigningChallenge.ts`, `SigningPolicy.ts`
- `sponsorship/`: `StudentSponsorship.ts`
- `system-log/`: `SystemLog.ts`
- `timetable/`: `Timetable.ts`
- `user/`: `ArchiveRetentionPolicy.ts`, `DeletedStudent.ts`, `Guardian.ts`, `Student.ts`, `Teacher.ts`, `TeacherCorrectionRequest.ts`, `User.ts` (`UserRole`, role helpers)

### Ports (`src/core/ports/`)
- `repositories/`: 32 interface files (`IAcademicRepository.ts`, `IUserRepository.ts`, `IStudentRepository.ts`, `IFeeRepository.ts`, `ICbcAssessmentRepository.ts`, etc.)
- `services/`: `IExternalServices.ts` (`IAuthTokenService`, `IPasswordHasher`, `IPaymentGateway`, `IKcbBuniPaymentGateway`, `INotificationService`), `IEmailService.ts`

### Application Layer (`src/application/`)
- **Core Modules**: `academics/AcademicUseCases.ts`, `academics/BroadsheetUseCases.ts`, `analytics/AnalyticsUseCases.ts`, `analytics/wholeTermFinance.ts`, `announcements/AnnouncementUseCases.ts`, `archive/ArchiveRetentionService.ts`, `attendance/AttendanceUseCases.ts`, `attendance/GeofenceUseCases.ts`, `auth/AuthUseCases.ts`, `auth/WebAuthnUseCases.ts`, `cbc/AssessmentToolUseCases.ts`, `cbc/CbcAssessmentUseCases.ts`, `complaints/ComplaintUseCases.ts`, `consent/ParentConsentUseCases.ts`, `curriculum-plans/CurriculumPlanUseCases.ts`, `curriculum-plans/RecordOfWorkUseCases.ts`, `curriculum-tracker/CurriculumTrackerUseCases.ts`, `discipline/DisciplineUseCases.ts`, `documents/DocumentRegistry.ts`, `ediary/EDiaryUseCases.ts`, `finance/FeeUseCases.ts`, `finance/FinancialApprovalUseCases.ts`, `finance/LunchFeeUseCases.ts`, `health/ClinicUseCases.ts`, `inventory/InventoryUseCases.ts`, `library/LibraryUseCases.ts`, `media/VisualMediaUseCases.ts`, `messaging/StaffMessagingUseCases.ts`, `occurrences/OccurrenceUseCases.ts`, `payroll/PayrollUseCases.ts`, `payroll/StaffLeaveService.ts`, `signature/SignatureUseCases.ts`, `sponsorship/StudentSponsorshipUseCases.ts`, `students/AdmissionFamily.ts`, `students/StudentUseCases.ts`, `system-logs/SystemLogUseCases.ts`, `teachers/TeacherUseCases.ts`, `timetables/TimetableUseCases.ts`
- **Calendar & Guided Syllabus Planning (`src/application/planning/`)**: `CalendarPlanningService.ts`, `CurriculumProposalService.ts`, `LessonRosterContext.ts`, `LessonRubricService.ts`, `PlanningReadContext.ts`, `PlanningRepository.ts`, `PlanningWorkflowService.ts`, `SyllabusCoverageProgress.ts`, `TermAllocationService.ts`, `WeeklyMonitoringRegister.ts`, `WeeklySchemePolicy.ts`
- **Shared Policy Helpers (`src/application/shared/`)**: `AdministrativeAccess.ts`, `ClassTeacherAssignmentPolicy.ts`, `GuardianIdentityResolver.ts`, `LoadUsersByIds.ts`, `TeacherAssignmentAccess.ts`

### Infrastructure Layer (`src/infrastructure/`)
- `database/DatabaseFactory.ts`: Selects PostgreSQL, MongoDB, or In-Memory adapters.
- `database/RequestReadCache.ts`: Per-request read cache middleware.
- `database/operations/`: `ControlStore.ts`, `DatabaseOperations.ts`, `GoogleDriveBackups.ts`, `SupabaseCertificate.json`, `SwitchablePool.ts`.
- `database/postgres/`: `PostgresRepositories.ts` (schema initializer + 14 core repos) and 17 specialized `Postgres*Repository.ts` / schema / index files.
- `database/mongodb/`: `MongooseRepositories.ts`, `MongoEnquiryRepository.ts`, `MongoStaffMessageRepository.ts`.
- `database/in-memory/`: `InMemoryRepositories.ts` + 19 specialized `InMemory*Repository.ts` files.
- `http/app.ts`: Express configuration, CORS, Helmet, compression, static SPA & `/uploads` serving, `/health` & `/health/ready`.
- `http/routes/`: `index.ts` (all `/api/v1` sub-routers), `databaseOperations.ts`, `onboarding.ts`.
- `http/controllers/`: 33 Express controllers + Zod request validation schemas.
- `http/middlewares/`: `authMiddleware.ts`, `accessBoundary.ts`, `teacherAssignmentGuard.ts`, `documentSerialization.ts`, `accountabilityMiddleware.ts`, `paymentWebhookAuth.ts`, `rateLimiter.ts`, `validateRequest.ts`, `errorHandler.ts`.
- `http/exports/`: `WeeklySchemeExport.ts`, `WordDocument.ts` (PDF/DOCX weekly scheme & monitoring exports).
- `services/`: `JwtAuthTokenService.ts`, `BcryptPasswordHasher.ts`, `WebAuthnService.ts`, `WebAuthnChallengeStore.ts`, `KcbBuniPaymentAdapter.ts`, `MpesaDarajaPaymentAdapter.ts`, `SmsNotificationAdapter.ts`, `email/EmailService.ts`, `email/EmailTemplateEngine.ts`, `WhatsAppClientManager.ts`, `WhatsAppService.ts`, `GeminiService.ts`, `ImageProcessingService.ts`.
- `utils/`: `networkAccountability.ts`, `PhoneUtils.ts`.

---

## 3. Frontend & Native Client Tree (`Frontend/smartshule/`)

```text
Frontend/smartshule/
├── index.html                      # SPA HTML shell
├── package.json                    # Vite, React 19, Tailwind v4, Electron, Capacitor scripts
├── vite.config.ts                  # Dev proxy (/api, /health, /uploads -> :3000) & manualChunks
├── capacitor.config.ts             # Android Capacitor config (com.velloxtech.smartshule)
├── electron-builder.json           # NSIS/Portable, AppImage/deb, DMG/zip packaging
├── electron/
│   ├── main.cjs                    # BrowserWindow, CSP injection, IPC handlers
│   ├── preload.cjs                 # Exposes window.electronAPI via contextBridge
│   └── assets/                     # App icons (.ico, .icns, .png)
├── android/                        # Native Android Gradle project generated/synced by Capacitor
├── scripts/audit-button-contrast.cjs
├── tests/                          # TSX runtime/unit checks + tests/browser/*.test.cjs
└── src/
    ├── main.tsx                    # Root React mount, AuthProvider, chunk recovery, 127.0.0.1->localhost
    ├── App.tsx                     # Root app shell, appView/currentTab state, hash routing, global modals
    ├── types.ts                    # TabType union, UserRole enum, and all DTO interfaces (3,460 lines)
    ├── index.css                   # Tailwind v4 styles & print styles
    ├── config/schoolLocation.ts    # School coordinates, phone, email, address metadata
    ├── context/AuthContext.tsx     # Auth state, token restore, WebAuthn login, STAFF/PARENT view mode
    ├── hooks/                      # useDialogFocus.ts, useFormRecovery.ts, useTeachingDraft.ts
    ├── services/
    │   ├── api.ts                  # apiFetch, caching, deduplication, abort-on-scope-change, apiService (5,044 lines)
    │   ├── biometricService.ts     # @simplewebauthn/browser client wrapper
    │   ├── databaseOperationsApi.ts# Dedicated client for /api/v1/system/database/*
    │   ├── deviceCapabilityDetector.ts # Platform & biometric hardware capability detection
    │   └── onboardingService.ts    # Legacy localStorage admission onboarding + backend SMTP trigger
    ├── components/
    │   ├── Sidebar.tsx             # Role-filtered accordion sidebar + pending forwarded badge
    │   ├── Header.tsx              # Top bar, search, term selector, STAFF/PARENT toggle, unread msg count
    │   ├── auth/                   # LoginPage.tsx, ChangePasswordPage.tsx
    │   ├── landing/                # LandingPage.tsx, ProgrammesPage.tsx, AdmissionsPage.tsx, EnquiryPage.tsx, FindUsPage.tsx, InteractiveLearningLab.tsx, SchoolInteractiveMap.tsx, CloudSky.tsx, ClayRobotCard.tsx
    │   ├── admissions/             # EnquiryReplyComposer.tsx
    │   ├── assessments/            # FormativeBroadsheet.tsx, AssessmentToolWorkspace.tsx, AssessmentToolReports.tsx, LearnerAssessmentPortfolioPanel.tsx
    │   ├── common/                 # 12 shared UI components (AppErrorBoundary, SchoolPrintLetterhead, SchoolStamp, DocumentSigningModal, SchoolLocationMap, etc.)
    │   ├── curriculum/             # 24 guided curriculum planning & printable document components
    │   ├── teacher/                # TeacherTodaySummary.tsx
    │   ├── legal/                  # CookieBanner.tsx, LegalModal.tsx
    │   ├── modals/                 # 49 lazy/shared operational modals
    │   └── views/                  # 75+ role dashboards and domain module views
    └── utils/                      # 35+ utility modules (rbac.ts, formatters.ts, safeStorage.ts, runtime.ts, documents/*, etc.)
```
