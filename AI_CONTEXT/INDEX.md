# SmartShule AI Knowledge Base — Index

> **Central Entry Point for All AI Coding Agents**  
> Consult this index before reading source files or modifying code. Every document in `AI_CONTEXT/` is verified directly against the SmartShule codebase at the repository root.

---

## 1. Project Summary

**SmartShule** (built for **Grace Seeds School** by **Vellox Tech**) is a full-stack, multi-client School Management and Kenyan Competency-Based Curriculum (CBC / CBE) Tracking Platform.

- **Architecture Style**: Unified repository containing a **Hexagonal (Ports & Adapters) TypeScript/Express 5 Backend** (`src/`), a **React 19 / Vite 6 / Tailwind v4 Frontend** (`Frontend/smartshule/src/`), **Electron Desktop Packaging** (`Frontend/smartshule/electron/`), and **Capacitor Android Packaging** (`Frontend/smartshule/android/`).
- **Primary Database**: PostgreSQL (`pg` driver via `SwitchablePool` with Supabase/Neon/local support, `CREATE TABLE IF NOT EXISTS` runtime DDL initializer, SQL migrations in `database/migrations/`, and a parallel `prisma/schema.prisma` definition). Optional fallbacks exist for MongoDB (Mongoose, partial) and In-Memory repositories (used by Jest tests).
- **Serving Model**: In production (`Dockerfile`), Express serves both the REST API (`/api/v1/*`) and the compiled Vite SPA (`Frontend/smartshule/dist`). In local development, Vite runs on `http://localhost:5173` and proxies `/api`, `/health`, and `/uploads` to Express on `http://localhost:3000`.

---

## 2. Documentation Navigation Guide

| File | Purpose & When to Read |
| :--- | :--- |
| [INDEX.md](INDEX.md) | **Start here.** Central map, navigation guide, and module lookup. |
| [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) | System purpose, tech stack, user roles, major features, and startup instructions. |
| [AI_WORKING_RULES.md](AI_WORKING_RULES.md) | **Mandatory.** Rules every AI agent must follow before/during/after edits. |
| [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) | End-to-end architecture, request/auth/data flows, external services, Mermaid diagrams. |
| [DIRECTORY_STRUCTURE.md](DIRECTORY_STRUCTURE.md) | Complete map of directories and key source files with responsibilities and dependencies. |
| [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md) | SPA routing (`appView` & `currentTab`), AuthContext, `apiService`, views, modals, Electron/Capacitor shells. |
| [BACKEND_ARCHITECTURE.md](BACKEND_ARCHITECTURE.md) | Express app, `AppContainer` DI, middleware pipeline, hexagonal layers, error handling, background jobs. |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) | Verified PostgreSQL tables, indexes, triggers, RLS, Prisma vs runtime DDL differences, MongoDB models. |
| [API_DOCUMENTATION.md](API_DOCUMENTATION.md) | Complete `/api/v1/*` endpoint inventory, auth/roles, validation schemas, and frontend consumers. |
| [MODULES_DOCUMENTATION.md](MODULES_DOCUMENTATION.md) | Per-module deep dive: frontend files, backend files, tables, endpoints, and business logic. |
| [AUTHENTICATION_AND_ROLES.md](AUTHENTICATION_AND_ROLES.md) | JWT, WebAuthn biometrics, RBAC (`UserRole`), `accessBoundary`, `teacherAssignmentGuard`, Parent View. |
| [DEPENDENCIES.md](DEPENDENCIES.md) | Backend, frontend, and desktop/mobile dependencies with exact installed/declared versions. |
| [DEPENDENCY_MAP.md](DEPENDENCY_MAP.md) | Cross-module dependency graph, shared services/components, and change-impact analysis. |
| [CURRENT_SYSTEM_STATE.md](CURRENT_SYSTEM_STATE.md) | Verified implementation status of every module (Fully, Partially, In-Memory-only, Not Implemented). |
| [CHANGELOG.md](CHANGELOG.md) | Permanent chronological change history and maintenance protocol. |
| [KNOWN_ISSUES.md](KNOWN_ISSUES.md) | Confirmed bugs, architectural mismatches, in-memory persistence gaps, technical debt, security notes. |
| [DECISIONS.md](DECISIONS.md) | Documented and inferred architectural/technical decisions discovered in the codebase. |

---

## 3. Instructions for Understanding the Project

Follow this reading sequence to orient yourself without scanning the repository:

1. **Read [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) and [AI_WORKING_RULES.md](AI_WORKING_RULES.md)** to learn the stack, roles, and safety rules.
2. **Read [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md)** to understand how `AppContainer`, `createExpressApp`, `createAccessBoundary`, `teacherAssignmentGuard`, and `apiService` connect frontend to database.
3. **Locate your target module in the Lookup Table below** and read its entry in [MODULES_DOCUMENTATION.md](MODULES_DOCUMENTATION.md) and [CURRENT_SYSTEM_STATE.md](CURRENT_SYSTEM_STATE.md).
4. **Check [API_DOCUMENTATION.md](API_DOCUMENTATION.md) and [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)** for exact endpoint contracts, Zod schemas, and column names.
5. **Check [DEPENDENCY_MAP.md](DEPENDENCY_MAP.md) and [KNOWN_ISSUES.md](KNOWN_ISSUES.md)** before editing shared files (`AppContainer.ts`, `routes/index.ts`, `api.ts`, `rbac.ts`, `accessBoundary.ts`, `teacherAssignmentGuard.ts`).
6. **Inspect only the targeted source files** identified by the docs.

---

## 4. Module-to-Documentation Lookup Table

| Domain / Module | Backend Route Prefix | Primary Backend Files | Primary Frontend Files | Doc Sections |
| :--- | :--- | :--- | :--- | :--- |
| **Auth, Users & WebAuthn** | `/api/v1/auth`, `/api/v1/users` | `AuthController.ts`, `AuthUseCases.ts`, `WebAuthnUseCases.ts` | `AuthContext.tsx`, `LoginPage.tsx`, `UserManagementView.tsx`, `BiometricDevicesModal.tsx` | [AUTH](AUTHENTICATION_AND_ROLES.md), [MODULES §1](MODULES_DOCUMENTATION.md#1-authentication-user-management--biometrics) |
| **Academic Structure** | `/api/v1/academics` | `AcademicController.ts`, `AcademicUseCases.ts` | `ClassesView.tsx`, `LearningAreasView.tsx`, `AcademicTermsModal.tsx` | [MODULES §2](MODULES_DOCUMENTATION.md#2-academic-structure--teacher-assignments) |
| **Students, Guardians & Archive** | `/api/v1/students` | `StudentController.ts`, `StudentUseCases.ts`, `ArchiveRetentionService.ts` | `StudentsView.tsx`, `AdmitLearnerModal.tsx`, `LearnerProfilesView.tsx`, `StandaloneArchivedRecordsPage.tsx` | [MODULES §3](MODULES_DOCUMENTATION.md#3-students-guardians--archive-retention) |
| **Admissions & Enquiries** | `/api/v1/enquiries`, `/api/v1/onboarding` | `EnquiryController.ts`, `routes/onboarding.ts` | `EnquiryPage.tsx`, `AdmissionsEnquiriesView.tsx`, `AdmissionsEnrolmentHubView.tsx`, `onboardingService.ts` | [MODULES §4](MODULES_DOCUMENTATION.md#4-admissions--enquiries) |
| **Teachers & Profiles** | `/api/v1/teachers` | `TeacherController.ts`, `TeacherUseCases.ts` | `TeachersView.tsx`, `TeacherProfileView.tsx`, `OnboardTeacherModal.tsx` | [MODULES §5](MODULES_DOCUMENTATION.md#5-teachers--profile-corrections) |
| **CBC Assessments & Report Cards** | `/api/v1/CBC`, `/api/v1/cbc`, `/api/v1/broadsheets` | `CbcAssessmentController.ts`, `AssessmentToolController.ts`, `CbcAssessmentUseCases.ts`, `AssessmentToolUseCases.ts`, `BroadsheetController.ts` | `AssessmentToolsView.tsx`, `FormativeAssessmentsView.tsx`, `SummativeAssessmentsView.tsx`, `ReportCardsView.tsx`, `MasterBroadsheetView.tsx`, `StrandsView.tsx`, `CompetencyAnalyticsView.tsx` | [MODULES §6](MODULES_DOCUMENTATION.md#6-cbc-curriculum-assessments-report-cards--broadsheets) |
| **Curriculum Planning & Tracking** | `/api/v1/curriculum`, `/api/v1/curriculum-tracker` | `CurriculumPlanController.ts`, `CalendarPlanningController.ts`, `RecordOfWorkController.ts`, `CurriculumTrackerController.ts`, `src/application/planning/*` | `SchemesView.tsx`, `RecordsOfWorkView.tsx`, `SchoolCalendarPlanView.tsx`, `WebSyllabusCoveragePlanView.tsx`, `SyllabusCoveragePlanView.tsx`, `components/curriculum/*` | [MODULES §7](MODULES_DOCUMENTATION.md#7-schemes-of-work-lesson-plans-records-of-work--planning) |
| **Timetables** | `/api/v1/timetables` | `TimetableController.ts`, `TimetableUseCases.ts` | `TimetableView.tsx`, `AddTimetableSlotModal.tsx` | [MODULES §8](MODULES_DOCUMENTATION.md#8-timetables) |
| **Attendance & Geofencing** | `/api/v1/attendance`, `/api/v1/geofence` | `AttendanceController.ts`, `GeofenceController.ts` | `AttendanceRegisterView.tsx`, `GeofenceView.tsx`, `TeacherGeofenceClockInCard.tsx` | [MODULES §9](MODULES_DOCUMENTATION.md#9-daily-attendance--geofencing) |
| **Finance, Billing, KCB Buni & Reversals** | `/api/v1/finance`, `/api/v1/sponsorships` | `FinanceController.ts`, `FeeUseCases.ts`, `FinancialApprovalUseCases.ts`, `KcbBuniPaymentAdapter.ts`, `StudentSponsorshipController.ts` | `FeeStructureView.tsx`, `InvoicesMpesaView.tsx`, `StudentFeeCheckerView.tsx`, `ArrearsView.tsx`, `ForwardedPaymentsView.tsx`, `CashFlowLedgerView.tsx`, `ExpensesView.tsx`, `FinancialReportsView.tsx`, `SponsoredStudentsView.tsx` | [MODULES §10](MODULES_DOCUMENTATION.md#10-finance-fee-billing-kcb-buni--sponsorships) |
| **Lunch Fee Program** | `/api/v1/lunch` | `LunchFeeController.ts`, `LunchFeeUseCases.ts` | `LunchFeeManagementView.tsx` | [MODULES §11](MODULES_DOCUMENTATION.md#11-lunch-fee-program) |
| **Payroll & Staff Leave** | `/api/v1/payroll`, `/api/v1/staff-leave` | `PayrollController.ts`, `PayrollUseCases.ts`, `StaffLeaveService.ts` | `PayrollManagementView.tsx`, `StaffLeaveView.tsx`, `TeacherSalaryAcknowledgementView.tsx` | [MODULES §12](MODULES_DOCUMENTATION.md#12-payroll--staff-leave) |
| **E-Diary & Visual CBC Media** | `/api/v1/ediary`, `/api/v1/media` | `EDiaryController.ts`, `MediaController.ts`, `ImageProcessingService.ts` | `EDiaryView.tsx`, `VisualCBCView.tsx` | [MODULES §13](MODULES_DOCUMENTATION.md#13-e-diary--visual-cbc-media) |
| **Messaging, Announcements & WhatsApp** | `/api/v1/staff-messages`, `/api/v1/announcements`, `/api/v1/whatsapp` | `StaffMessagingController.ts`, `AnnouncementController.ts`, `WhatsAppController.ts`, `WhatsAppService.ts`, `WhatsAppClientManager.ts`, `GeminiService.ts` | `StaffMessagesView.tsx`, `AnnouncementsView.tsx`, `WhatsAppBotView.tsx` | [MODULES §14](MODULES_DOCUMENTATION.md#14-staff-messaging-announcements--whatsapp-bot) |
| **Complaints / Concerns & Parent Consent** | `/api/v1/complaints`, `/api/v1/concerns`, `/api/v1/parent-consents` | `ComplaintController.ts`, `ParentConsentController.ts` | `ConcernsView.tsx`, `ParentConsentView.tsx`, `AdminConsentManagementView.tsx` | [MODULES §15](MODULES_DOCUMENTATION.md#15-parent-concerns-complaints--parent-consents) |
| **Library, Inventory, Clinic, Discipline, Occurrences** | `/api/v1/library`, `/api/v1/inventory`, `/api/v1/clinic`, `/api/v1/discipline`, `/api/v1/occurrences` | Respective controllers & use cases | `LibraryView.tsx`, `InventoryManagementView.tsx`, `ClinicManagementView.tsx`, `DisciplineClubsView.tsx`, `OccurrenceBookView.tsx` | [MODULES §16](MODULES_DOCUMENTATION.md#16-library-inventory-clinic-discipline--occurrences) |
| **Digital Signatures & Document Serials** | `/api/v1/signatures`, `/api/v1/documents` | `SignatureController.ts`, `DocumentRegistry.ts`, `documentSerialization.ts` | `MyDigitalSignatureView.tsx`, `DocumentSigningCenterView.tsx`, `DocumentSerializationView.tsx` | [MODULES §17](MODULES_DOCUMENTATION.md#17-digital-signatures--document-serial-registry) |
| **Analytics, System Logs & Database Ops** | `/api/v1/analytics`, `/api/v1/system-logs`, `/api/v1/system`, `/api/v1/system/database` | `AnalyticsController.ts`, `SystemLogController.ts`, `routes/databaseOperations.ts`, `DatabaseOperations.ts` | `DashboardView.tsx`, `*DashboardView.tsx`, `SystemLogsView.tsx`, `DatabaseOperationsView.tsx` | [MODULES §18](MODULES_DOCUMENTATION.md#18-analytics-system-logs--database-operations) |

---

## 5. Quick Reference for Common Development Tasks

- **Add a new API endpoint**:
  1. Define domain/port changes in `src/core/` (if needed) and use case in `src/application/`.
  2. Add Zod schema + handler method in `src/infrastructure/http/controllers/*Controller.ts`.
  3. Mount route in `src/infrastructure/http/routes/index.ts` with `authMiddleware`, `requireRoles(...)`, and `validateBody(...)`.
  4. **Critical**: Update `createAccessBoundary` / `createFinanceAccessBoundary` (`src/infrastructure/http/middlewares/accessBoundary.ts`) and/or `teacherAssignmentGuard` (`src/infrastructure/http/middlewares/teacherAssignmentGuard.ts`) if parents, curriculum teachers, students, or teachers interact with it — parent/student/curriculum-teacher boundaries fail closed by default!
  5. Add client method in `Frontend/smartshule/src/services/api.ts` and types in `Frontend/smartshule/src/types.ts`.
- **Add a new Frontend portal tab/view**:
  1. Add tab ID to `TabType` in `Frontend/smartshule/src/types.ts`.
  2. Register nav item and `allowedRoles` in `ALL_NAV_MODULES` in `Frontend/smartshule/src/utils/rbac.ts`.
  3. Lazy-load the view component and render it for `currentTab === '...'` inside `Frontend/smartshule/src/App.tsx`.
- **Modify PostgreSQL schema**:
  1. Update `PostgresDatabaseInitializer.initializeSchema()` in `src/infrastructure/database/postgres/PostgresRepositories.ts` (or dedicated schema file like `PostgresPlanningSchema.ts`).
  2. Add an idempotent SQL migration in `database/migrations/` and keep `prisma/schema.prisma` aligned if the model exists there.
  3. Update the relevant `Postgres*Repository.ts` (and `InMemory*Repository.ts` so Jest unit/integration tests pass!).
- **Run tests**:
  - Backend Jest suite (runs against `in-memory` DB): `npm test`
  - Frontend typecheck: `npm --prefix Frontend/smartshule run lint`
  - Frontend runtime/page checks: `npm --prefix Frontend/smartshule run test:session`, `test:runtime`, `test:teaching-progress`
