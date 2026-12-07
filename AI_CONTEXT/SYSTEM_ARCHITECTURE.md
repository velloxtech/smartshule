# System Architecture

## 1. High-Level Architecture

SmartShule follows a **Unified Monorepo Hexagonal Architecture (Ports & Adapters)** on the backend paired with a **Single-Page React Application** on the frontend that also compiles into **Electron (Desktop)** and **Capacitor (Android)** clients.

```mermaid
flowchart TB
  subgraph Clients
    Web["Web Browser (React 19 + Vite SPA)"]
    Desktop["Electron Desktop App (electron/main.cjs)"]
    Mobile["Capacitor Android App (com.velloxtech.smartshule)"]
  end

  subgraph Edge["HTTP Transport Layer (Express 5 - src/infrastructure/http)"]
    Static["Static Assets & SPA Fallback (Frontend/smartshule/dist, /uploads)"]
    MW["Global Middleware: CorrelationID -> Compression -> Helmet -> CORS -> JSON(25mb) -> Accountability -> SwitchablePool -> RequestReadCache -> OptionalAuth -> GeneralRateLimiter"]
    Boundary["Security Boundaries: createAccessBoundary -> teacherAssignmentGuard -> createFinanceAccessBoundary -> documentSerialization"]
    Routes["API Router (/api/v1/*) + Database Ops Router (/api/v1/system/database/*)"]
  end

  subgraph Core["Hexagonal Application & Domain Core"]
    Controllers["HTTP Controllers (33 controllers + Zod schemas)"]
    UseCases["Application Use Cases & Planning Services (src/application/*)"]
    Domain["Domain Entities, Policies & Errors (src/core/domain/*)"]
    Ports["Repository & Service Ports (src/core/ports/*)"]
  end

  subgraph Adapters["Infrastructure Adapters (src/infrastructure/*)"]
    DBFactory["DatabaseFactory & SwitchablePool"]
    PG[("PostgreSQL / Supabase / Neon")]
    Mongo[("MongoDB (Partial Fallback)")]
    Mem[("In-Memory Maps (Tests & Unmigrated Modules)")]
    Ext["External Services: KCB Buni, Baileys/Meta WhatsApp, Nodemailer SMTP, Africa's Talking/Twilio SMS, Google Gemini, Google Drive OAuth, WebAuthn"]
  end

  Web --> MW
  Desktop --> MW
  Mobile --> MW
  Web -.-> Static
  MW --> Boundary --> Routes --> Controllers --> UseCases
  UseCases --> Domain
  UseCases --> Ports
  Ports --> DBFactory
  Ports --> Ext
  DBFactory --> PG
  DBFactory --> Mongo
  DBFactory --> Mem
```

---

## 2. Frontend-Backend Relationship & Client Targets

1. **Web (Production / Docker / Render)**:
   - Express (`src/infrastructure/http/app.ts`) resolves `Frontend/smartshule/dist` and serves it as static files with immutable caching on `/assets/*` and `no-store` on `index.html`.
   - Frontend uses `VITE_API_URL=/api/v1` (relative same-origin).
2. **Web (Local Development)**:
   - Vite dev server (`localhost:5173`) proxies `/api`, `/health`, and `/uploads` to Express (`localhost:3000`) per `Frontend/smartshule/vite.config.ts`.
3. **Desktop (Electron)** & **Mobile (Capacitor Android)**:
   - Bundled assets load from local `file://` (Electron) or `capacitor://` / `https://localhost` (Capacitor).
   - `resolveApiBaseUrl()` in `Frontend/smartshule/src/services/api.ts` detects Electron or Capacitor and defaults relative `/api/v1` to `https://smartshule-vg15.onrender.com/api/v1` unless overridden at build time by an explicit `VITE_API_URL`.

---

## 3. Request, Middleware & Data Flow

Every API request under `/api/v1` flows through a strict, layered middleware chain configured in `src/infrastructure/http/app.ts` and `src/infrastructure/http/routes/index.ts`:

```mermaid
sequenceDiagram
  autonumber
  participant C as Frontend (apiFetch)
  participant A as Express Global MW
  participant DB as SwitchablePool MW
  participant Auth as Auth & Boundary MW
  participant Guard as teacherAssignmentGuard
  participant Ctrl as Controller (Zod)
  participant UC as UseCase + Domain
  participant Repo as Postgres Repository

  C->>A: HTTP Request + Bearer JWT + X-Portal-View + X-Device-Fingerprint
  A->>A: CorrelationID, Helmet, CORS, JSON(25mb), Accountability(on finish)
  A->>DB: Attach SwitchablePool request context
  DB->>Auth: requestReadCache -> optionalAuthMiddleware -> generalApiLimiter
  Auth->>Auth: createAccessBoundary (schoolId lock, student/class/year check, PARENT/STUDENT/CURRICULUM_TEACHER allowlist)
  Auth->>Guard: teacherAssignmentGuard (for TEACHER on scoped routes: year/term, class/subject assignment, response filtering)
  Guard->>Ctrl: authMiddleware (JWT + active DB user check) -> requireRoles -> validateBody(Zod)
  Ctrl->>UC: Execute business rules & domain invariants
  UC->>Repo: Parameterized SQL via SwitchablePool
  Repo-->>UC: Domain Entities
  UC-->>Ctrl: Result DTO
  Ctrl-->>A: res.json({ success: true, data })
  Note over A: documentSerialization intercepts eligible GET/POST to issue/attach documentSerial & documentHash
  A-->>C: JSON Response + X-Correlation-ID
```

### Special Bypass & Outage Paths
- **Database Operations (`/api/v1/system/database/*`)**: Mounted *before* `createApiRouter` and `SwitchablePool` middleware (`app.ts` line 183) so Super Admins (or `X-Database-Recovery-Key` during a primary DB outage) can inspect status, switch profiles, or restore backups even when the working database is offline.
- **Payment Webhooks (`/api/v1/finance/kcb-buni/{callback,validate,confirm}`, `/api/v1/finance/mpesa/callback`)**: Explicitly strip any `req.user` and authenticate via `requirePaymentWebhook` (`X-Payment-Webhook-Token` or Bearer matching `PAYMENT_WEBHOOK_TOKEN`).
- **Public Endpoints**: `/health`, `/health/ready`, `/api`, `/api/v1/auth/login`, `/register`, `/refresh`, `/setup-status`, `/forgot-password`, `/reset-password`, `/verify-reset-token`, `/webauthn/login/*`, `/enquiries` (`POST`), `/announcements` (`GET`), `/whatsapp/webhook` (`GET`/`POST`), `/finance/kcb-buni/config` (`GET`), `/docs/postman/*`.

---

## 4. Database Communication & Switching

1. **Startup Resolution (`databaseResolver.ts`)**: Reads `DB_TARGET` (`local` or `online`) to select between `LOCAL_DATABASE_URL` and `ONLINE_DATABASE_URL` (falling back to `DATABASE_URL`). Sets `process.env.DATABASE_URL` and `DIRECT_URL`.
2. **Connection Pool (`DatabaseOperations.ts` & `SwitchablePool.ts`)**:
   - Configures `pg.Pool` with SSL verification for cloud hosts, embedding Supabase's private CA (`SupabaseCertificate.json`) when hostname ends with `.pooler.supabase.com` or `.supabase.co`.
   - `SwitchablePool` wraps the active `pg.Pool` behind a facade so repositories hold a stable `pool` reference while Super Admins can hot-switch the underlying `pg.Pool` at runtime via `/api/v1/system/database/switch`.
3. **Schema Initialization**:
   - On startup in `postgres` mode, `PostgresDatabaseInitializer.initializeSchema(pool)` executes `CREATE TABLE IF NOT EXISTS` and `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` for core tables, followed by `ensurePlanningSchema()`, `ensureDocumentRegistrySchema()`, `STAFF_MESSAGE_SCHEMA`, `ENQUIRY_SCHEMA`, and non-blocking `startPerformanceIndexMaintenance(pool)`.
   - If PostgreSQL is unreachable at startup with connectivity errors, `DatabaseFactory` activates `databaseOperations.recoveryMode = true` rather than crashing, keeping recovery UI accessible at `#/database-recovery`.
4. **Read Caching (`RequestReadCache.ts`)**: Request-scoped read caching middleware attached at `/api/v1` to deduplicate repeated repository queries within a single HTTP request.

---

## 5. Authentication & Dual-Role Portal Flow

- **Password & Phone Login**: Supports email, phone number (normalized via `PhoneUtils`), or role-alias lookup (`AuthUseCases.login`). Passwords hashed with `bcryptjs` (10 rounds).
- **JWT Tokens**: Access token (24h default in `JwtAuthTokenService`) + Refresh token (7d default). Every authenticated request (`createAuthMiddleware`) re-verifies against `userRepository.findById()` to ensure the user is still `ACTIVE` and role/schoolId have not changed.
- **Biometric / Passkeys (WebAuthn)**: Uses `@simplewebauthn/server` + `@simplewebauthn/browser` with challenges stored in `WebAuthnChallengeStore` and credentials in `biometric_credentials`.
- **Staff-with-Children Dual Portal**: Staff users whose phone/email matches a guardian with active enrolled children receive `hasEnrolledChildren: true`. On the frontend, `AuthContext` allows toggling `activeViewMode` (`STAFF` <-> `PARENT`), sending `X-Portal-View: PARENT` header, which `authMiddleware` honors by downgrading `req.user.role` to `UserRole.PARENT` for that request.

---

## 6. External Services & Integrations

| Service | Adapter / Location | Transport / Purpose |
| :--- | :--- | :--- |
| **KCB Buni (Paybill 522533)** | `KcbBuniPaymentAdapter.ts` (`MpesaDarajaPaymentAdapter` delegates to it) | OAuth2 client credentials + STK Push + C2B Validation/Confirmation webhooks |
| **WhatsApp** | `WhatsAppClientManager.ts`, `WhatsAppService.ts` | Dual mode: Baileys Multi-Device QR (`./data/whatsapp_session`) OR Meta Cloud Graph API v21.0 |
| **Email (SMTP)** | `EmailService.ts`, `EmailTemplateEngine.ts` | `nodemailer` (Zoho/Gmail/custom SMTP) for password resets, receipts, invoices, OTPs, enquiry replies |
| **SMS** | `SmsNotificationAdapter.ts` | Africa's Talking REST API, Twilio REST API, or `simulator` console mode |
| **Google Gemini AI** | `GeminiService.ts` | `generativelanguage.googleapis.com/v1beta` (`gemini-2.5-flash` default) for WhatsApp AI parent query responses & admin drafting |
| **Google Drive** | `GoogleDriveBackups.ts` | OAuth2 + PKCE backup upload/storage for `pg_dump` `.dump` files |
| **Media Storage** | `ImageProcessingService.ts` | Local disk storage (`data/uploads/`, served at `/uploads`) with base64 Data URI fallback |

---

## 7. Background Processes

1. **Hourly Expired Archive Purge** (`src/index.ts` lines 14–26): Runs at startup and every 60 minutes via `setInterval(...).unref()`, calling `ArchiveRetentionService.purgeExpired()` inside `switchable.background(...)` and auditing deletions in `system_logs`.
2. **Startup Performance Index Maintenance** (`PostgresPerformanceIndexes.ts`): Asynchronously runs `CREATE INDEX CONCURRENTLY IF NOT EXISTS` after startup without blocking `/health/ready`.
3. **WhatsApp Baileys Socket** (`WhatsAppClientManager.ts`): Maintains persistent WebSocket session when paired via QR code.
4. **Database Operations Async Jobs** (`DatabaseOperations.ts`): Background `pg_dump`, `pg_restore`, Drive upload, and live pool-switch jobs tracked in an in-memory `jobs` Map.
