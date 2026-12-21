# IABMS System Enhancements

## Audit status

Audit completed against the backend, React client, database initializer/migrations, authentication boundaries, integrations and existing Jest suites on 20 December 2026.

## Architecture findings

### Existing platform

- **Backend:** TypeScript/Express 5 monorepo using a ports-and-adapters layout. The HTTP layer is under `src/infrastructure/http`, application workflows under `src/application`, domain rules under `src/core/domain`, and persistence ports under `src/core/ports`.
- **Persistence:** PostgreSQL is the production path through a parameterized `pg` repository layer and switchable pool. In-memory repositories are used by Jest. Prisma is present for schema/reference tooling but is not the runtime ORM.
- **Frontend:** React 19 + Vite SPA under `Frontend/smartshule`, with role-filtered navigation, responsive views, client-side PDF helpers and desktop/mobile packaging.
- **Security:** JWT/password and WebAuthn authentication, active-user revalidation, school-scoped access boundaries, finance boundaries, teacher assignment guards, webhook-token validation and audit/system-log support.
- **Integrations:** KCB Buni/Daraja payment adapters, M-Pesa callback handling, SMS/email/WhatsApp services, document serial registry and PDF/DOCX exports.

### Existing functionality confirmed

- Learner admission, parent/guardian linking, enquiries, promotion and archive/restore workflows.
- Fee structures, invoices, payment allocation, partial payments, credits/overpayments, manual arrears, receipts, reversals and cash-flow/expense ledgers.
- Sponsorship records, lunch enrollment/payments/expenses and transport enrollment/payments/expenses.
- M-Pesa message parsing and forwarded-payment review, with authoritative Daraja/KCB callback paths kept separate from pasted-message workflows.
- Staff leave applications, approval, balances, reports and role-sensitive leave review.
- CBC academic records, report cards, assessment access controls, dashboards and extensive regression/security tests.

### Gaps and conflicts to address

1. Sponsorship exists, but a scholarship-specific approval/balance model and a clearly separated non-cash scholarship ledger are not yet first-class.
2. Transport enrollments exist, but routes, pickup points, vehicles, drivers, capacity and configurable one-way pricing are not modeled as a cohesive route-pricing aggregate.
3. Admissions enquiries exist, but parent-submitted applications, configurable document requirements, appointments and one-step conversion to a learner/fee setup are incomplete.
4. Parent links exist, but the designated fee-payer role, verified-phone state, change reason and payer history are not first-class.
5. Existing forwarded payments provide review, but the requested immutable pasted-message submission/fraud-status/audit workflow needs explicit status semantics and duplicate constraints.
6. The document serial registry is not the same as compliance-document storage. Uploads, entity association, versions, expiry, checklist status and access audit require a separate document-management aggregate.
7. Leave approval is robust, but automatic role-specific read-only permission windows are not consistently persisted and enforced across all mutation endpoints.
8. Arrears reporting exists, but a configurable, reversible academic-access restriction policy with exception history needs a dedicated policy/audit model.
9. Existing notification adapters are available, but new feature events require deduplicated notification records, templates and delivery/retry history.
10. The frontend already has finance, transport, leave, sponsorship and admissions views; new screens should extend existing navigation and services rather than introduce a parallel application.

## Feature dependency map

```mermaid
flowchart LR
  Auth[Authentication and RBAC] --> Scope[School/entity access boundaries]
  Learner[Learner and family records] --> Admission[Parent and staff admission]
  Admission --> Checklist[Onboarding/compliance checklist]
  Checklist --> Documents[Versioned document store and audit]
  Finance[Fee structures, invoices and verified payments] --> Scholarship[Scholarships]
  Scholarship --> Balance[Net payable and arrears]
  Finance --> Payer[Designated fee payer]
  Payer --> Notify[Deduplicated SMS/email history]
  Transport[Routes, pickup points and pricing] --> Admission
  Lunch[Lunch plans and charges] --> Admission
  Admission --> Finance
  PaymentReview[Pasted M-Pesa review] --> Finance
  Daraja[Authoritative Daraja callbacks] --> PaymentReview
  Balance --> AcademicPolicy[Configurable academic access policy]
  Leave[Staff leave] --> AccountPolicy[Role-specific mutation restrictions]
  Auth --> Documents
  Auth --> Finance
  Auth --> Transport
  Auth --> Leave
  Auth --> AcademicPolicy
```

## Staged implementation plan

1. **Foundation:** add additive PostgreSQL schema, indexes and domain calculation rules; keep existing tables and APIs intact.
2. **Finance:** add scholarship applications/allocations, designated fee-payer history and pasted-payment review/audit; reuse existing invoice/payment allocation services.
3. **Transport:** add route/pickup-point/vehicle metadata and configurable one-way percentage; reuse existing enrollment/payment ledger.
4. **Admissions:** add parent applications, requirements, appointments and transactional conversion orchestration.
5. **Compliance/documents:** add versioned entity documents, checklists, expiry/status and access audit; connect to onboarding and printable packages.
6. **Policies/notifications:** add academic-access and leave-account policies plus notification templates/delivery history.
7. **UI/reporting:** add role-filtered views, filters, pagination, print/export and dashboard aggregates.
8. **QA/documentation:** add focused unit/integration tests, run regression/build checks, and record deployment/configuration requirements.

## Safety and rollout decisions

- All new tables are additive and use school-scoped foreign-key-compatible identifiers; no existing data is deleted or rewritten.
- Scholarship entries are discounts/awards, never cash payments. Backend calculations use integer minor units/decimal-safe arithmetic and verified payments only.
- Pasted M-Pesa messages remain `PENDING_REVIEW` until a finance user or authoritative callback verifies them. A parser result is never treated as proof of receipt.
- Academic restrictions are reversible policy records; administrator access and legally required/safeguarding information remain available.
- External SMS/Daraja activation depends on credentials and webhook configuration already documented in `.env.example`; no provider response is fabricated.

## Current delivery state

The foundation and first application slice are implemented in this workspace:

- `20261220_system_enhancements.sql` is applied by the existing PostgreSQL bootstrap through `ensureSystemEnhancementSchema`; it is additive and preserves existing ledgers.
- `SystemEnhancementFinancialRules` covers approved scholarship discounts, verified-payment balances and configurable transport pricing (60% one-way default).
- `/api/v1/system-enhancements` provides authenticated, school-scoped endpoints for scholarship creation/review, fee-payer history, route pricing/occupancy, pasted M-Pesa submission/review, compliance-document listing and dashboard counts.
- Pasted M-Pesa submissions are parser-assisted only. They remain pending/duplicate until a finance user reviews them; no pasted message is treated as authoritative cash receipt.
- PostgreSQL operations use parameterized SQL and a transaction when replacing the active fee payer or creating a route with pickup points. In-memory adapters keep Jest wiring deterministic.
- The frontend API client exposes the enhancement contracts for existing views to consume without introducing a parallel application.
- Authorized staff now have an `Enhancement Centre` navigation view with live dashboard metrics, parent application review, and an explicit M-Pesa manual-verification queue.

### API surface

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/system-enhancements/dashboard` | Enhancement counts and route occupancy |
| GET/POST | `/system-enhancements/scholarships` | List/create scholarship awards |
| POST | `/system-enhancements/scholarships/:id/review` | Approve/reject award; approved amount is server-calculated |
| GET/POST | `/system-enhancements/fee-payers/:studentId`, `/fee-payers` | Read history or replace designated payer |
| GET/POST | `/system-enhancements/transport/routes` | Route pricing, pickup points and occupancy |
| GET/POST | `/system-enhancements/mpesa-submissions` | Finance review queue or pasted-message submission |
| POST | `/system-enhancements/mpesa-submissions/:id/review` | Explicit finance review status |
| GET | `/system-enhancements/compliance-documents` | School-scoped compliance metadata |

### Verification results

- `npm run build` — passed.
- `npm test -- --runInBand tests/unit/system_enhancement_financial_rules.test.ts` — 6 tests passed.
- `npm run build:frontend` — passed; Vite reports the repository's existing dynamic-import warning.
- Enhancement Centre is lazy-loaded and role-filtered through the existing sidebar/RBAC system.

### Remaining implementation work

The requested programme is broader than this first slice. Next stages should add transactional parent admission conversion, compliance upload/review/version APIs, appointment availability, notification delivery/retry workers, leave-based mutation enforcement, configurable academic access restrictions, combined learner PDF packages, dashboard UI cards, and end-to-end PostgreSQL integration tests. Daraja/SMS activation still requires real credentials and callback configuration; no external verification is claimed by this slice.
