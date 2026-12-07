# Project Overview

## 1. System Purpose

**SmartShule** (deployed for **Grace Seeds School**, developed by **Vellox Tech**) is a full-stack School Management and Kenyan Competency-Based Curriculum (CBC / CBE) Platform. It unifies:

- Public school marketing, programmes, interactive learning lab, location map, and online admissions enquiry intake.
- Learner admission, parent/guardian family linking, promotion, withdrawal, and retention-managed archiving.
- CBC curriculum planning (School Calendar, Syllabus Coverage Allocations, Schemes of Work, Lesson Plans, Records of Work, Curriculum Progress Tracker) with approval workflows and immutable document serial numbers.
- CBC formative and summative assessments, CSV marks import pipeline, terminal report cards, and master broadsheets.
- School finance & accounting: fee structures, bulk/individual invoicing, arrears, overpayments/credit utilization, KCB Buni (Paybill `522533`) STK push & C2B validation/confirmation, forwarded payment verification, transaction reversal approvals, scholarships/sponsorships, operating expenses, other income, and cash-flow ledgers.
- Auxiliary operations: lunch fee program, library & book loans, staff payroll & leave management, daily attendance registers, GPS geofenced teacher clock-in, digital e-diary, visual CBC media/help desk, parent concerns/complaints, parent digital consent forms, OTP-verified digital signature vault, staff messaging, notice board announcements, WhatsApp parent desk (Baileys QR & Meta Cloud API) with Gemini AI drafting, and Super Admin live database backup/restore/switching.

---

## 2. Technology Stack

### Backend (`src/` at repo root)
- **Runtime & Language**: Node.js (Docker uses `node:22-bookworm-slim`), TypeScript `^5.9.3` (`tsconfig.json`: ES2022, CommonJS).
- **Web Framework**: Express `^5.2.1` with `cors`, `helmet`, `compression`, `morgan`, `express-rate-limit`.
- **Validation**: Zod `^4.5.4`.
- **Databases & ORM/Drivers**:
  - **PostgreSQL** (`pg` `^8.23.0`) — Primary runtime database via `SwitchablePool` and manual parameterized SQL repositories (`PostgresDatabaseInitializer` + `database/migrations/*.sql`).
  - **Prisma** (`@prisma/client` `^7.10.0`) — Schema defined in `prisma/schema.prisma` and helper CLI in `scripts/prisma-cli.ts` (note: runtime queries use `pg` `Pool` directly, not `PrismaClient`).
  - **MongoDB** (`mongoose` `^9.9.4`) — Partial alternate adapter in `src/infrastructure/database/mongodb/`.
  - **In-Memory** — Full repository set in `src/infrastructure/database/in-memory/` used for `npm test` (`DB_TYPE=in-memory`).
- **Authentication & Security**: `jsonwebtoken`, `bcryptjs`, `@simplewebauthn/server` (WebAuthn/Passkeys).
- **Communications & AI**: `@whiskeysockets/baileys` (WhatsApp Multi-Device QR), Meta WhatsApp Graph API (`fetch`), `nodemailer` (SMTP), Africa's Talking / Twilio SMS (`fetch`), Google Gemini REST API (`GeminiService.ts`), `qrcode`.

### Frontend (`Frontend/smartshule/`)
- **Framework**: React `^19.0.1`, TypeScript `~5.8.2`, Vite `^6.2.3`.
- **Styling & Icons**: Tailwind CSS v4 (`@tailwindcss/vite`, `tailwindcss` `^4.1.14`), `lucide-react`, Material Symbols Outlined (via webfont/CSS), `motion` (`^12.23.24`).
- **Client Capabilities**:
  - `@simplewebauthn/browser` `^14.0.0` (Passkeys / Windows Hello / Touch ID / Face ID)
  - `jspdf` `^4.2.1` + `jspdf-autotable` `^5.0.8` (Client-side PDF generation)
  - `leaflet` `^1.9.4` + `react-leaflet` `^5.0.0` (School & geofence maps)
  - `@google/genai` `^2.4.0` (listed in `Frontend/smartshule/package.json`; verify active usage before relying on it)
- **Desktop & Mobile Packaging**:
  - **Desktop**: Electron `^34.5.8` + `electron-builder` `^25.1.8` (`Frontend/smartshule/electron/main.cjs`, `preload.cjs`).
  - **Mobile (Android)**: Capacitor `^7.6.10` (`@capacitor/app`, `@capacitor/core`, `@capacitor/network`, `@capacitor/splash-screen`, `@capacitor/status-bar`, `Frontend/smartshule/capacitor.config.ts`).

### Testing & CI/CD
- **Backend Tests**: Jest `^30.5.1`, `ts-jest`, `supertest` (`tests/unit/`, `tests/integration/`).
- **Frontend Checks/Tests**: Node `--import tsx` test scripts and CJS browser/contrast scripts (`Frontend/smartshule/tests/`).
- **Container & Cloud Deploy**: Multi-stage `Dockerfile`, `docker-compose.yml` (App + Postgres 16), `render.yaml` (Render web service + Supabase Postgres).
- **Desktop CI**: `.github/workflows/desktop-build.yml` (Linux AppImage/deb, Windows NSIS/portable, macOS DMG/ZIP).

---

## 3. User Roles (`UserRole`)

Defined in `src/core/domain/user/User.ts` and mirrored in `Frontend/smartshule/src/types.ts`:

| Role | Description & Access Scope |
| :--- | :--- |
| `SUPER_ADMIN` | Full platform access including `/api/v1/system/purge-all`, `/api/v1/system/database/*` (backups, restore, live DB switching), and `requireRoles` bypass. |
| `ADMIN` | School Director. Full school operational access (academics, finance, payroll, approvals, logs, user management). Aliased with `SCHOOL_ADMIN`. |
| `SCHOOL_ADMIN` | School Administrator. Equivalent to `ADMIN` across `requireRoles` and `rbac.ts`. |
| `HEAD_TEACHER` | Principal / Head Teacher. Academic leadership, term initialization, curriculum approvals, reversal approvals, payroll approval, leave review, complaints, lunch, library, inventory. |
| `DEPUTY_HEAD_TEACHER` | Deputy Head Teacher. Academic oversight, curriculum review, attendance, discipline, occurrences, timetable, staff leave review. |
| `CURRICULUM_TEACHER` | Dedicated curriculum reviewer role. Restricted by `createAccessBoundary` and `rbac.ts` strictly to syllabus planning, scheme/record-of-work approvals, lesson plans, document serial verification, and own staff leave. |
| `ADMISSIONS` | Admissions Officer. Enquiries, learner admission/promotion, teacher onboarding, student fee search/collection read, timetables, attendance. |
| `BURSAR` / `ACCOUNTANT` | Finance Officers (aliased together). Fee structures, invoicing, payments, KCB Buni, arrears, forwarded payments, credit utilization, expenses, other income, cash flow ledger, payroll disbursement, sponsorships, inventory payables. |
| `TEACHER` | CBC Educator. Scoped by `teacherAssignmentGuard` to assigned classes/streams/learning areas and active academic year/term. Can manage own schemes, lesson plans, records of work, marks, attendance, timetable view, e-diary, occurrences, clock-in, leave, and salary acknowledgement. |
| `PARENT` / `GUARDIAN` | Parent Portal (aliased together). Scoped by `createAccessBoundary` and `createFinanceAccessBoundary` strictly to linked children (`student_parent_links` / `guardians.studentIds`), with per-child `canViewFinances` and `canViewAcademics` redaction/gating. Staff with enrolled children can toggle to `PARENT` view via `X-Portal-View: PARENT`. |
| `STUDENT` | CBC Learner. Read-only access in `createAccessBoundary` to own profile, academic metadata, announcements, and library catalog. |

---

## 4. Application Startup Instructions

### Prerequisites
- Node.js 20+ (Docker uses Node 22)
- PostgreSQL 15/16 (local or cloud e.g. Supabase) if `DB_TYPE=postgres` (default). For zero-DB local testing, `DB_TYPE=in-memory` can be used.

### Local Development
1. **Configure Environment**:
   - Copy `.env.example` to `.env` at the repo root and fill in database, JWT, and optional integration keys.
   - Optionally configure `Frontend/smartshule/.env` from `Frontend/smartshule/.env.example` (`VITE_API_URL=/api/v1` for Vite proxy).
2. **Install Dependencies**:
   ```bash
   npm install
   npm --prefix Frontend/smartshule install
   ```
3. **Database Target Selection** (optional switcher):
   ```bash
   npm run db:status
   npm run db:local   # or npm run db:online
   ```
4. **Run Backend & Frontend Concurrently** (in two terminals):
   ```bash
   npm run dev            # Backend API on http://localhost:3000
   npm run dev:frontend   # Vite React SPA on http://localhost:5173 (proxies /api -> :3000)
   ```
5. **Production Build & Unified Server**:
   ```bash
   npm run build:all      # Compiles src/ -> dist/ and Frontend/smartshule -> Frontend/smartshule/dist/
   npm start              # Runs node dist/index.js serving API + built SPA on PORT (default 3000)
   ```
6. **Docker Compose**:
   ```bash
   npm run docker:compose # Starts Postgres 16 + unified SmartShule app container on port 3000
   ```
7. **Desktop / Android Clients**:
   - Electron dev: `npm run desktop:dev`
   - Capacitor Android sync: `npm run cap:build` / `npm run cap:open`
