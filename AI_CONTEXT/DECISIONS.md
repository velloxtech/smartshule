# Architectural & Technical Decisions

This document records significant architectural and technical decisions observed directly in the SmartShule codebase. Where historical rationale is not explicitly documented in code comments, it is marked as **Inferred** or **Unknown**.

---

## 1. Hexagonal Architecture (Ports & Adapters) in Backend

- **Decision**: Organize `src/` into `core/domain` (entities, domain errors, policies), `core/ports` (repository & external service interfaces), `application` (use cases), and `infrastructure` (Express HTTP, Postgres/Mongo/In-Memory repositories, external adapters).
- **Evidence**: `package.json` description (`"hexagonal-architecture"`, `"ports-and-adapters"`), `src/core/`, `src/application/`, `src/infrastructure/`, `AppContainer.ts`.
- **Observed Benefit / Trade-off**: Enables Jest unit and integration suites (`jest.config.js`) to run fast and isolated with `DB_TYPE=in-memory`, while production runs against PostgreSQL. However, adding a feature requires maintaining parallel `Postgres*` and `InMemory*` (and optionally `Mongo*`) repository implementations; some newer or smaller modules (`Clinic`, `Discipline`, `Announcements`, `Media`) currently lack PostgreSQL adapters.

---

## 2. Raw Parameterized `pg` Pool & Runtime DDL Over Prisma Runtime Queries

- **Decision**: Although `prisma/schema.prisma` and `@prisma/client` exist in the repository, all production database operations execute parameterized SQL through `pg.Pool` (wrapped in `SwitchablePool`) and initialize/migrate schema at startup via `PostgresDatabaseInitializer.initializeSchema()` plus SQL scripts in `database/migrations/`.
- **Evidence**: `DatabaseFactory.ts`, `PostgresRepositories.ts`, `SwitchablePool.ts`, `DatabaseOperations.ts`. No `PrismaClient` instantiation exists in `src/`.
- **Inferred Rationale**: Supports live runtime database switching (`SwitchablePool`), partial/resilient schema auto-healing on startup (`CREATE TABLE IF NOT EXISTS` / `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`), and direct PostgreSQL features (RLS, PL/pgSQL immutability triggers on `document_serial_registry`, `CREATE INDEX CONCURRENTLY`, `jsonb_to_recordset`).
- **Trade-off**: `prisma/schema.prisma` is out of sync with the full ~50+ table PostgreSQL schema (contains only 26 models).

---

## 3. Fail-Closed Multi-Layer Authorization Boundaries

- **Decision**: Enforce authorization at three distinct layers rather than relying solely on controller checks or frontend hiding:
  1. `createAccessBoundary` (`accessBoundary.ts`): Locks `schoolId`, verifies student/class/year ownership, and applies strict allowlists for `STUDENT`, `CURRICULUM_TEACHER`, and `PARENT`/`GUARDIAN` roles (plus financial field redaction for `canViewFinances === false`).
  2. `createFinanceAccessBoundary` (`accessBoundary.ts`): Pre-validates every `studentId`, `invoiceId`, `paymentId`, `reversalId`, etc. in params/query/body before finance controllers run.
  3. `teacherAssignmentGuard` (`teacherAssignmentGuard.ts`): Validates `TEACHER` scope against active `ClassTeacherAssignment` and `SubjectTeacherAssignment` for the selected academic year/term, and filters/strips unauthorized records from outgoing `res.json` payloads.
- **Evidence**: Comments in `accessBoundary.ts` ("Module boundaries complement record-level checks; missing/new parent routes fail closed.") and `teacherAssignmentGuard.ts` ("client filters and repository filters are never authorization").

---

## 4. Unified Full-Stack Container & Same-Origin Serving

- **Decision**: Bundle the React/Vite frontend (`Frontend/smartshule/dist`) inside the backend Docker image and serve it directly from Express (`src/infrastructure/http/app.ts`) when `dist` is present.
- **Evidence**: `Dockerfile`, `render.yaml`, `app.ts` lines 89–210.
- **Observed Rationale**: Simplifies deployment to single-service hosts (Render free/standard web service, Docker Compose), avoids CORS complexity for web users, and allows strict chunk-404 handling for deleted deployment assets (`app.ts` line 199).

---

## 5. Single-Codebase Multi-Client Frontend (Web, Electron, Capacitor)

- **Decision**: Reuse `Frontend/smartshule/src/` across Web, Electron Desktop (`electron/main.cjs`), and Capacitor Android (`capacitor.config.ts`), switching API base URLs dynamically in `api.ts:resolveApiBaseUrl()` and adjusting presentation via `isPackagedClient()` (`utils/runtime.ts`).
- **Evidence**: `Frontend/smartshule/package.json`, `api.ts` lines 120–162, `electron/main.cjs`, `capacitor.config.ts`.
- **Inferred Rationale**: Minimizes feature drift across desktop, Android, and browser portals. Note that `api.ts` hardcodes `https://smartshule-vg15.onrender.com/api/v1` as the default fallback for Electron/Capacitor when `VITE_API_URL` is `/api/v1`.

---

## 6. Tab-Based Internal SPA State Instead of URL Path Router

- **Decision**: `Frontend/smartshule/src/App.tsx` manages navigation via `appView` (`'landing' | 'login' | 'portal' | 'archive'`) and `currentTab` (`TabType` state) plus targeted `window.location.hash` checks (`#/archive`, `#/arrears`, `#/database-recovery`, `#/forwarded-payments`), without `react-router-dom`.
- **Evidence**: `App.tsx`, `Frontend/smartshule/package.json` (no router package installed).
- **Trade-off**: Keeps packaged Electron (`file://`) and Capacitor routing simple, but deep-linking to arbitrary portal tabs via URL is limited to the explicitly handled hash/query routes.

---

## 7. KCB Buni as Active Payment Rail Replacing Safaricom Daraja

- **Decision**: Route all mobile money / Paybill (`522533`) STK push and C2B bill validation/confirmation calls through `KcbBuniPaymentAdapter.ts`. `MpesaDarajaPaymentAdapter.ts` is kept as a delegating wrapper for backward compatibility.
- **Evidence**: `.env.example` lines 55–93, `MpesaDarajaPaymentAdapter.ts` lines 9–13, `AppContainer.ts` lines 178–179.

---

## 8. Outage-Resilient Database Operations & Encrypted Control Store

- **Decision**: Mount `/api/v1/system/database` independently of `SwitchablePool` middleware, store DB connection profiles/backup metadata in AES-encrypted local state (`ControlStore.ts`), and support an independent `DATABASE_RECOVERY_KEY` so Super Admins can still recover or switch databases when PostgreSQL is offline.
- **Evidence**: `app.ts` line 183, `routes/databaseOperations.ts`, `DatabaseFactory.ts` lines 239–243, `DatabaseOperations.ts`.

---

## 9. Immutable Document Serial Registry & Short Public Aliases

- **Decision**: Automatically intercept server-generated documents (`REPORT_CARD`, `PAYMENT_RECEIPT`, `SCHEME_OF_WORK`, `LESSON_PLAN`, `RECORD_OF_WORK`, `WEEKLY_SCHEME`, `WEEKLY_MONITORING`, `WHOLE_TERM_REPORT`, `FINANCIAL_REPORT`, `MASTER_BROADSHEET`, `FEE_STATEMENT`, `STAFF_LEAVE_REPORT`, `EXECUTIVE_REPORT`) via `documentSerialization` middleware and persist SHA-256 content hashes and snapshots in append-only tables (`document_serial_registry` + `document_serial_aliases`) protected by PostgreSQL triggers blocking `UPDATE`/`DELETE`/`TRUNCATE`.
- **Evidence**: `PostgresDocumentRegistrySchema.ts`, `DocumentRegistry.ts`, `documentSerialization.ts`.

---

## 10. Dual-Mode WhatsApp Gateway (Baileys QR + Meta Cloud API)

- **Decision**: Support both zero-API-fee Multi-Device WhatsApp Web linking (`@whiskeysockets/baileys`) and official Meta Cloud API (`WHATSAPP_ACCESS_TOKEN`), paired with `GeminiService` for AI-assisted parent query replies and admin message drafting.
- **Evidence**: `WhatsAppClientManager.ts`, `WhatsAppService.ts`, `WhatsAppController.ts`.
- **Historical Context**: **Unknown** why both remain active simultaneously, though code comments emphasize Baileys for avoiding per-conversation Meta fees while Meta Cloud offers official templates and 24-hour service window tracking.
