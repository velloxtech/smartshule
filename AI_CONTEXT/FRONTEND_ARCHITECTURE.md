# Frontend Architecture

## 1. Entry Point & Shell (`src/main.tsx` & `src/App.tsx`)

- **`Frontend/smartshule/src/main.tsx`**:
  - Redirects `127.0.0.1` to `localhost` so WebAuthn RP ID (`localhost`) works in local loopback development.
  - Calls `installModuleRecovery()` (`src/utils/chunkRecovery.ts`) to recover from stale Vite chunk errors after deployments.
  - Wraps `<App />` in `<AppErrorBoundary>`, `<Suspense>`, and `<AuthProvider>`.
- **`Frontend/smartshule/src/App.tsx`**:
  - **No URL router library**: Uses `appView` (`'landing' | 'login' | 'portal' | 'archive'`) and `currentTab` (`TabType`, default `'dashboard'`).
  - **Hash & Query Route Support**:
    - `#/database-recovery` renders `<DatabaseOperationsView recovery />` even when PostgreSQL is offline.
    - `#/archive` or `?view=archive` opens `<StandaloneArchivedRecordsPage />`.
    - `#/arrears` or `#/fee-arrears` navigates to `arrears` tab.
    - `#/forwarded-payments` navigates to `forwarded-payments` tab.
    - `?token=...` or `?resetCode=...` on login pre-populates password reset in `<LoginPage />`.
  - **Mandatory Password Change Gate**: If `isAuthenticated && user?.mustChangePassword`, renders `<ChangePasswordPage />` blocking portal access until updated.
  - **Capacitor Native Hooks**: Configures Android `StatusBar` (`#7b1c35`), hides `SplashScreen`, listens for `Network` status changes, and intercepts Android hardware `backButton` to close modals/drawer or step back to dashboard before `CapApp.exitApp()`.
  - **Role-Scoped Dashboard Dispatch**: When `currentTab === 'dashboard'`, selects the dashboard view by `effectiveRole` (`ParentDashboardView` when `activeViewMode === 'PARENT'`, else `SuperAdminDashboardView`, `HeadTeacherDashboardView`, `DeputyDashboardView`, `AdmissionsDashboardView`, `BursarDashboardView`, `TeacherDashboardView`, `ParentDashboardView`, or `DashboardView`).

---

## 2. State Management & Context

- **`AuthContext` (`src/context/AuthContext.tsx`)**:
  - Persists JWT token in `safeStorage` (`smartshule_token`).
  - Exposes `user`, `token`, `isLoading`, `isAuthenticated`, `activeViewMode` (`'STAFF' | 'PARENT'`), `setActiveViewMode`, `isStaffWithChildren`, `enrolledChildrenCount`, `login`, `loginWithBiometrics`, `logout`, `refreshProfile`, `updateUser`, `error`.
  - Listens for global `'smartshule:session-expired'` window event (dispatched by `apiFetch` on 401 for active authenticated sessions).
- **Root Data Scope Protection (`App.tsx`)**:
  - Uses `dataScopeKey = "${user?.id}:${user?.schoolId}:${effectiveRole}"` and `captureApiRequestScope()` to discard stale async responses and reset `students`, `teachers`, `transactions`, `assessments`, `activities`, and `totalCollectedFee` whenever the user, school, or portal mode switches.

---

## 3. API Service Layer (`src/services/`)

- **`src/services/api.ts`** (~5,044 lines):
  - **`resolveApiBaseUrl()`**: Uses `import.meta.env.VITE_API_URL` (default `/api/v1` in Vite dev/Docker). Inside Electron (`window.electronAPI` / `file:`) or Capacitor native (`window.Capacitor?.isNativePlatform?.()`), automatically falls back to `https://smartshule-vg15.onrender.com/api/v1` if `VITE_API_URL` is relative.
  - **Standard Headers (`getHeaders()`)**: Sends `Content-Type: application/json`, `Authorization: Bearer <token>`, `X-Portal-View: STAFF | PARENT`, and `X-Device-Fingerprint`.
  - **Caching & Deduplication**:
    - 30-second TTL in-memory cache (`apiCache`, max 100 entries) for static metadata endpoints (`/academics/context`, `/academics/classes`, `/academics/streams`, `/academics/learning-areas`, `/academics/school`, `/schools`).
    - In-flight `GET` deduplication (`inFlightRequests`) collapsed by token + portal view + URL.
    - Any non-GET mutation calls `clearApiCache()` and increments `dataRevision`.
    - `resetApiRequestScope()` aborts all active `AbortController` requests on logout, token change, or portal view switch.
  - **Timeout**: 45,000ms `AbortController` timeout per request.
- **`src/services/databaseOperationsApi.ts`**: Separate `fetch` client targeting `/api/v1/system/database/*` with optional `X-Database-Recovery-Key` header for outage recovery.
- **`src/services/biometricService.ts`**: Orchestrates `@simplewebauthn/browser` (`startRegistration`, `startAuthentication`) with `deviceCapabilityDetector.ts` and `/auth/webauthn/*` endpoints.
- **`src/services/onboardingService.ts`**: Reads/writes legacy `AdmittedLearnerOnboarding` records in browser `localStorage` (`smartshule_admitted_onboardings_v3:<schoolId>`) and dispatches approval/revision emails via `apiService.sendOnboardingEmail`.

---

## 4. Layout, Navigation & RBAC (`src/utils/rbac.ts`, `Sidebar.tsx`, `Header.tsx`)

- **`Sidebar.tsx`**:
  - Collapsible desktop compact rail (`w-20` vs `w-64`, persisted in `smartshule_sidebar_compact`) and mobile slide-over drawer.
  - Accordion module groups rendered from `getFilteredNavModules(effectiveRole)` (`rbac.ts`), with `CURRICULUM_TEACHER` receiving a dedicated minimal module list (`CURRICULUM_TEACHER_TABS`).
  - Polls `/finance/payments/forwarded` every 30 seconds (when tab visible and role is finance/admin) to display the `forwarded_payments` badge.
- **`Header.tsx`**:
  - Quick search across loaded `students` and `teachers`, academic term switcher (`AcademicTermsModal`), staff-to-parent portal toggle (`activeViewMode`), unread staff messages badge, password change & biometric device modal triggers.
- **`rbac.ts`**:
  - Defines `ALL_NAV_MODULES`, `normalizeRoleAliases` (`ADMIN` <-> `SCHOOL_ADMIN`, `BURSAR` <-> `ACCOUNTANT`, `PARENT` <-> `GUARDIAN`), `getFilteredNavModules`, and `isTabPermitted`.

---

## 5. Views, Modals & Shared Utilities

- **Landing Pages (`src/components/landing/`)**: `LandingPage`, `ProgrammesPage`, `AdmissionsPage`, `EnquiryPage` (submits to `POST /api/v1/enquiries`), `FindUsPage` (`SchoolInteractiveMap` with Leaflet), `InteractiveLearningLab` (client-side CBC quiz & age milestones).
- **Portal Views (`src/components/views/`)**: 75+ lazy-loaded view components covering every module (see [MODULES_DOCUMENTATION.md](MODULES_DOCUMENTATION.md)).
- **Curriculum Components (`src/components/curriculum/`)**: 24 specialized components for the guided calendar -> syllabus allocation -> weekly scheme -> lesson plan -> record of work -> monitoring register workflow.
- **Modals (`src/components/modals/`)**: 49 operational modals (admissions, fee payment, KCB Buni STK, forward payment, reversals, credit utilization, marks upload, CBC formative, library issue/return, scheme/lesson/record creation, academic terms, biometric devices, etc.).
- **Hooks (`src/hooks/`)**: `useDialogFocus.ts`, `useFormRecovery.ts`, `useTeachingDraft.ts`.
- **Printing & Document Utilities (`src/utils/documents/`)**: `adminReports.ts`, `curriculumReports.ts`, `downloadSchoolCSV.ts`, `printSchoolDocument.ts`, `reportOutput.ts`, `schoolLetterhead.ts`, paired with `SchoolPrintLetterhead.tsx`, `SchoolStamp.tsx`, `ReportCardSignatory.tsx`, `DocumentSigningModal.tsx`.

---

## 6. Desktop (Electron) & Mobile (Capacitor) Shells

- **Electron (`Frontend/smartshule/electron/main.cjs` & `preload.cjs`)**:
  - Enforces `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, single-instance lock, and injects CSP headers (`connect-src` allows Render backends, Supabase, Gemini, localhost).
  - Redirects external links to `shell.openExternal` and exposes `window.electronAPI` (`isElectron`, `platform`, `getAppVersion`, `openExternal`, window minimize/maximize/close).
- **Capacitor (`Frontend/smartshule/capacitor.config.ts`)**:
  - `appId: 'com.velloxtech.smartshule'`, `webDir: 'dist'`, `androidScheme: 'https'`, `cleartext: false`.

## 7. Responsive Calendar

- Shared phone, tablet, drawer, dialog and touch-target rules live in `src/styles/responsive.css`.
- `TeachingMonthCalendar.tsx` keeps seven columns on phones. Its `.teaching-calendar-day` buttons use compact padding and an exception to the generic 44px minimum touch width so the final column and date numbers fit at 320px. Day buttons retain at least 80px height and their full accessible labels.
- `tests/browser/responsive-portal.test.cjs` checks the calendar, header, drawer, roster and editor at widths from 320px to 1920px, with touch emulation on phone widths. Run after the frontend build; Chrome and permission to bind a loopback fixture server are required.

## 8. Shared responsive data presentation

- `components/common/ResponsiveData.tsx` supplies `ResponsiveTable`, `ResponsiveCollection`, `ResponsiveToolbar` and `StatusBadge`. Ninety existing table regions use the table wrapper. It preserves native table semantics, provides keyboard-accessible horizontal scrolling, and supplies a readable default minimum only when the table has no explicit minimum-width utility. Print rules remove the scroll viewport and keep the desktop presentation.
- Portal text uses normal word boundaries. Emergency wrapping belongs to `.ui-long-value` and specific long identifiers; it must not be inherited by every table. Flex/grid children can shrink within their container without collapsing names into characters.
- `LearnerAttendanceRow.tsx` presents the existing register's status and remarks callbacks in a mobile-friendly grid. `AttendanceRegisterView` retains ownership of authorized class selection, saved entries, validation, counts, bulk marking, submission and the attendance-update event. Both save buttons call the same handler.
- `FacultyAttendanceCard.tsx` and the desktop roster consume the same `filteredRoster`; refresh, filters, date, auto-sync and geofence calculations remain in the existing components/services. The mobile presentation shows full subjects, assignments, contact details, status, times, distance and management links.
- `tests/browser/responsive-system.test.cjs` serves a frozen production-build snapshot against isolated test HTTP fixtures. It discovers navigation from the real app, checks rendered geometry, captures evidence and exercises attendance submission and roster refresh. It does not replace application APIs or provide evidence of native Safari behavior.
- Audit scope, evidence and explicit remaining verification boundaries: `docs/audits/RESPONSIVE_UI_AUDIT.md` and `docs/audits/RESPONSIVE_UI_PROGRESS.md`. Use the inventory and report npm scripts to refresh those ledgers after rerunning tests.
