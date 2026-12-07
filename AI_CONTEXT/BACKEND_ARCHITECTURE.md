# Backend Architecture

## 1. Server Bootstrap & Express Pipeline (`src/index.ts`, `src/infrastructure/http/app.ts`)

1. **`src/index.ts`**:
   - Loads `.env` via `dotenv.config()`.
   - Calls `await AppContainer.create()` (initializes DB repositories + use cases).
   - Builds Express app via `createExpressApp(container)`.
   - Starts hourly `ArchiveRetentionService.purgeExpired()` background task (also runs immediately once on startup).
   - Listens on `process.env.PORT || 3000`.
2. **`createExpressApp(container)` Middleware Order**:
   1. `app.set('trust proxy', true)`
   2. Correlation ID header (`X-Correlation-ID`)
   3. `compression({ threshold: 1024 })`
   4. `helmet` (CSP disabled for SPA inline compatibility, `sameorigin` framing)
   5. `cors` (configurable via `CORS_ORIGIN` / `FRONTEND_URL`, `credentials: true`)
   6. `express.json({ limit: '25mb' })` & `express.urlencoded({ limit: '25mb', extended: true })`
   7. `createAccountabilityMiddleware(container.systemLogUseCases)` — attaches `res.on('finish')` listener to audit mutating HTTP methods and sensitive downloads (`/download`, `/export`, `/defaulters`, `/cashflow-ledger`) into `system_logs`.
   8. Static `/uploads` (`data/uploads/`) and `morgan('dev')` (non-test).
   9. Health & root endpoints: `/`, `/health`, `/health/ready` (runs `SELECT 1` on `academicRepository.pool`), `/api`.
   10. `/api/v1/system/database` -> `databaseOperationsRouter(container)` (mounted *before* `SwitchablePool` so outage recovery remains reachable).
   11. `container.databaseOperations.switchable.middleware` (when PostgreSQL is active).
   12. `/api/v1` -> `requestReadCache` -> `createOptionalAuthMiddleware` -> `generalApiLimiter` -> `createApiRouter(container)`.
   13. Production SPA serving (`Frontend/smartshule/dist` if present), returning real `404` for missing `/assets/*` or `*.js|css|map` chunks.
   14. Global `errorHandler`.

---

## 2. Hexagonal Layers & Dependency Injection (`src/infrastructure/container.ts`)

- **Domain Layer (`src/core/domain/`)**: Pure entity classes extending `Entity<T>` (`src/core/domain/shared/Entity.ts`), enums, domain services (e.g., `FeePaymentAllocationService.ts`), policies (`SigningPolicy.ts`, `StaffLeavePolicy.ts`), and typed `DomainError` subclasses (`Errors.ts`).
- **Ports Layer (`src/core/ports/`)**: Repository interfaces (`I*Repository.ts`) and external service interfaces (`IAuthTokenService`, `IPasswordHasher`, `IPaymentGateway`, `IKcbBuniPaymentGateway`, `INotificationService`, `IEmailService`).
- **Application Layer (`src/application/`)**: Use-case classes orchestrating business rules across multiple repositories and external service ports. Shared cross-module policies reside in `src/application/shared/` (`TeacherAssignmentAccess`, `ClassTeacherAssignmentPolicy`, `GuardianIdentityResolver`, `AdministrativeAccess`, `LoadUsersByIds`).
- **Infrastructure Layer (`src/infrastructure/`)**:
  - `DatabaseFactory.createRepositories(dbType)` wires either `postgres`, `mongodb`, or `in-memory` repository implementations into `AppContainer`.
  - Note: `AppContainer` constructor defaults any omitted repository to its `InMemory*` implementation (and currently hardcodes `clinicRepository` and `disciplineRepository` to `InMemory*` regardless of `DB_TYPE`).

---

## 3. HTTP Routing, Validation & Middlewares (`src/infrastructure/http/`)

### Router Mounting (`src/infrastructure/http/routes/index.ts`)
`createApiRouter(container)` first applies:
1. Optional auth + `createAccessBoundary(container)` (strips `req.user` on public auth/webhook endpoints before boundary evaluation).
2. `teacherAssignmentGuard(container)` on class/subject-scoped prefixes (`/curriculum`, `/curriculum-tracker`, `/curriculum-trackers`, `/syllabus-coverage`, `/students`, `/academics`, `/CBC`, `/attendance`, `/timetables`, `/broadsheets`, `/ediary`, `/clinic`, `/discipline`, `/library`, `/media`, `/occurrences`, `/occurrence-book`, `/analytics`).
3. `documentSerialization(container.documentRegistry)` for automatic document serial generation.

Mounted sub-routers under `/api/v1`:
- `/documents` (inline routes), `/staff-messages`, `/auth`, `/users`, `/academics`, `/students`, `/teachers`, `/CBC` (and `/cbc`), `/curriculum`, `/timetables`, `/attendance`, `/geofence`, `/finance`, `/media`, `/ediary`, `/whatsapp`, `/analytics`, `/system`, `/complaints` (and `/concerns`), `/system-logs`, `/lunch`, `/library`, `/announcements`, `/staff-leave`, `/payroll`, `/clinic`, `/inventory`, `/discipline`, `/broadsheets`, `/occurrences` (and `/occurrence-book`), `/curriculum-tracker` (and `/curriculum-trackers`, `/syllabus-coverage`), `/docs/postman/*`, `/enquiries`, `/sponsorships`, `/signatures`, `/parent-consents`, `/onboarding`.

### Validation & Error Handling
- **`validateRequest.ts`**: `validateBody(schema)` / `validateQuery(schema)` parses input with Zod schemas exported from controllers and forwards `ZodError` to `next(error)`.
- **`errorHandler.ts`**:
  - `DomainError` subclasses -> respective HTTP status (`400`, `401`, `403`, `404`, `409`).
  - `ZodError` -> `400 VALIDATION_ERROR`.
  - PostgreSQL `23505` -> `409 CONFLICT_ERROR`; `23503` -> `400 FOREIGN_KEY_VIOLATION`.
  - Unhandled errors -> `500 INTERNAL_SERVER_ERROR` (redacting messages containing `password`, `token`, or `DATABASE_URL`).

### Rate Limiting (`src/infrastructure/http/middlewares/rateLimiter.ts`)
Uses `express-rate-limit` with separate `MemoryStore` instances (`rateLimitStores`):
- `authLimiter`: 5 attempts / 15 min per IP + email/phone (`/auth/login`).
- `passwordResetLimiter`: 3 requests / hour per IP + target (`/auth/forgot-password`).
- `sensitiveFinanceLimiter`: 15 requests / min per authenticated user/IP (invoice generation, bulk billing, payments, reversals).
- `searchLimiter`: 60 requests / min (exported helper).
- `generalApiLimiter`: 180 requests / min across `/api/v1` (skips `OPTIONS` and `/health`).
- Inline `/enquiries` POST limiter: 5 requests / 15 min.
- Inline `/system/database` limiter: 15 failed requests / 15 min.

---

## 4. Database Operations, Recovery & Background Jobs

- **`SwitchablePool.ts` & `DatabaseOperations.ts`**:
  - Provides live database profile management (`primary`, `supabase`, `neon`, `local`, or custom profiles), schema verification (`inspect`), live pool switching (`/switch` requiring literal `'SWITCH DATABASE'`), `pg_dump` backups (`/backups`), `pg_restore` restores (`/restore` requiring literal `'RESTORE BACKUP'`), and Google Drive OAuth2 backup sync (`GoogleDriveBackups.ts`).
  - Persists configuration in AES-256-GCM encrypted `control.enc` + `control.key` inside `DATABASE_OPERATIONS_DIR` (or `data/private/database-operations/`).
- **Document Exports (`src/infrastructure/http/exports/`)**:
  - `WeeklySchemeExport.ts` and `WordDocument.ts` generate PDF/DOCX exports for `/curriculum/schemes/:id/weekly/export` (supporting standard weekly scheme and `view=monitoring` weekly monitoring register).
