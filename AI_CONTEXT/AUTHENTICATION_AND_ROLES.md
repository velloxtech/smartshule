# Authentication, Roles & Security Architecture

## 1. Authentication Mechanisms

### A. Credential Login (`POST /api/v1/auth/login`)
- **Controller/UseCase**: `AuthController.login` -> `AuthUseCases.login` (`src/application/auth/AuthUseCases.ts`).
- **Rate Limit**: `authLimiter` (5 attempts / 15 minutes per IP + identifier).
- **Identifier Flexibility**: Accepts `email`, `phone`, or `identifier` (normalizes Kenyan phone numbers via `PhoneUtils`, e.g., `07xx` / `+2547xx` / `2547xx`).
- **Password Verification**: `BcryptPasswordHasher` (`bcryptjs`, 10 salt rounds).
- **Tokens Issued**:
  - `accessToken`: Signed HS256 JWT (`JwtAuthTokenService`, default expiry `24h`, secret `JWT_SECRET`). Payload: `{ userId, email, phone, role, schoolId }`.
  - `refreshToken`: Signed HS256 JWT (default expiry `7d`, secret `JWT_REFRESH_SECRET`).
- **Parent / Dual-Role Metadata**: On login and `/auth/profile`, backend resolves `hasEnrolledChildren` and `enrolledChildIds` via `GuardianIdentityResolver` so staff who also have enrolled children can switch to Parent View.

### B. Registration & First-Time Setup
- `GET /api/v1/auth/setup-status`: Reports whether an admin exists and total user count.
- `POST /api/v1/auth/register`: Blocked (`403 ForbiddenError`) for privileged roles (`SUPER_ADMIN`, `ADMIN`, `SCHOOL_ADMIN`, `HEAD_TEACHER`, `DEPUTY_HEAD_TEACHER`, `CURRICULUM_TEACHER`, `BURSAR`, `ACCOUNTANT`, `TEACHER`, `ADMISSIONS`) once any `SUPER_ADMIN`, `ADMIN`, or `SCHOOL_ADMIN` already exists in the system.

### C. Password Change & Reset
- `POST /api/v1/auth/change-password`: Requires `authMiddleware`. Clears `mustChangePassword` flag on success.
- `POST /api/v1/auth/forgot-password`: Rate-limited (`passwordResetLimiter`, 3/hour). Generates token with `PASSWORD_RESET_EXPIRY_MINUTES` (default 15) and dispatches email via `EmailService`.
- `GET /api/v1/auth/verify-reset-token` & `POST /api/v1/auth/reset-password`: Validates token/attempts and updates hash.

### D. Biometric / Passkey Authentication (WebAuthn)
- **Backend**: `WebAuthnUseCases.ts`, `WebAuthnService.ts` (`@simplewebauthn/server`), `WebAuthnChallengeStore.ts`, `biometric_credentials` table.
- **Frontend**: `BiometricService` (`Frontend/smartshule/src/services/biometricService.ts`) using `@simplewebauthn/browser` + `deviceCapabilityDetector.ts`.
- **Endpoints**:
  - `POST /api/v1/auth/webauthn/user-status` (public check if identifier has registered devices)
  - `POST /api/v1/auth/webauthn/login/options` & `POST /api/v1/auth/webauthn/login/verify` (issues JWT on passkey verification)
  - `POST /api/v1/auth/webauthn/register/options`, `POST /api/v1/auth/webauthn/register/verify`, `GET /api/v1/auth/webauthn/credentials`, `DELETE /api/v1/auth/webauthn/credentials/:credentialId` (authenticated).
- **RP Config**: Driven by `WEBAUTHN_RP_ID` (default `localhost`), `WEBAUTHN_RP_NAME` (default `Grace Seeds School`), and `WEBAUTHN_ORIGIN` / `FRONTEND_URL`.

---

## 2. Token Verification & Session Management

- **Middleware (`src/infrastructure/http/middlewares/authMiddleware.ts`)**:
  - `createAuthMiddleware(tokenService, userRepository)`:
    1. Extracts `Bearer <token>` from `Authorization` header.
    2. Verifies JWT signature & expiry.
    3. **Live DB Re-check**: Calls `users.findById(payload.userId)` and rejects with `401` if user does not exist, `status !== 'ACTIVE'`, `user.role !== payload.role`, or `user.schoolId !== payload.schoolId`.
    4. **Parent View Downgrade**: If `req.headers['x-portal-view'] === 'PARENT'` and `payload.role !== UserRole.STUDENT`, overrides `req.user.role` to `UserRole.PARENT` for that request. A header can *never* elevate privileges.
- **Frontend Session (`AuthContext.tsx` & `api.ts`)**:
  - Stores access token in `safeStorage` (`smartshule_token`).
  - Note: Frontend `apiFetch` does not automatically call `/auth/refresh` on 401; instead, a 401 on an active authenticated session clears the token and dispatches `smartshule:session-expired`, returning the user to `<LoginPage />`.

---

## 3. Role-Based Access Control (RBAC) & Multi-Layer Boundaries

### A. Role Aliases (`requireRoles` & `rbac.ts`)
- `SUPER_ADMIN` bypasses `requireRoles(...)` checks (though still subject to explicit `schoolId` checks and `databaseOperations` Super Admin checks).
- `ADMIN` <-> `SCHOOL_ADMIN` are treated as equivalent.
- `BURSAR` <-> `ACCOUNTANT` are treated as equivalent.
- `PARENT` <-> `GUARDIAN` are treated as equivalent.
- `HEAD_TEACHER` also matches legacy `'HEADTEACHER'` string.

### B. Global Access Boundary (`createAccessBoundary` in `accessBoundary.ts`)
Applied to all `/api/v1/*` requests (except public `POST /enquiries` and stripped-user login/webhook paths):
1. **Tenant Isolation**: Rejects any request whose `query.schoolId` or `body.schoolId` differs from `actor.schoolId`, and pins `req.query.schoolId = actor.schoolId`.
2. **Entity Ownership**: Pre-validates `studentId`, `studentIds`, `/students/:id`, `classRoomId`, `streamId`, `academicYearId`, and `termId` against `actor.schoolId`.
3. **`STUDENT` Allowlist**: Restricted strictly to `GET` on `/auth/profile`, `/academics/{school,context,years,terms,learning-areas}`, `/announcements`, `/library/books`, and `POST /auth/change-password`.
4. **`CURRICULUM_TEACHER` Allowlist**: Restricted strictly to `GET` on `/staff-leave`, `/curriculum/*`, `/documents/*`, `/academics/{school,context,years,terms,classes,streams,learning-areas}`, `/cbc/{strands,sub-strands}`, `/auth/profile`, and `POST` on `/staff-leave/apply`, `/curriculum/schemes/:id/(review|weekly/review)`, `/curriculum/records-of-work/:id/(approve|return)`, `/auth/change-password`, and `PATCH /staff-leave/:id/withdraw`.
5. **`PARENT` / `GUARDIAN` Fail-Closed Allowlist**:
   - Explicitly lists allowed read/write paths (`/auth/profile`, `/auth/change-password`, `/auth/webauthn/*`, `/finance/*`, `/students/guardian/me`, linked `/students/:id`, `/cbc/{formative,summative,report-cards,analytics,strands,sub-strands}`, `/attendance/student/:id`, `/timetables/stream`, `/ediary/{parent-feed,student/:id,:id/acknowledge}`, `/media/*`, `/lunch/{enrollments,my-children}`, `/announcements`, `/concerns|complaints`, `/parent-consents/{my-consents,respond}`).
   - Resolves linked children via `feeUseCases.getLinkedStudentIdsForUser(...)` and rejects any unlinked `studentId` or stream.
   - **Financial Redaction**: Checks `student_parent_links.can_view_finances`; if `false` for a child, wraps `res.json` to redact financial fields (`fee`, `feeBalance`, `creditBalance`, `totalFee`, `totalBilled`, `totalPaid`, `outstandingBalance`, `payments`, `invoices`, `sponsorship`, `isSponsored`, `isChargeExempt`, `lunch`) to `null`.

### C. Finance Access Boundary (`createFinanceAccessBoundary` in `accessBoundary.ts`)
Applied to `/api/v1/finance/*`:
- Public bank callbacks bypass user auth and instead enforce `requirePaymentWebhook` (`X-Payment-Webhook-Token` or Bearer matching `PAYMENT_WEBHOOK_TOKEN` using `timingSafeEqual`).
- Restricts `PARENT`/`GUARDIAN` to child-scoped invoice/payment/statement/receipt reads and STK push / forward-transaction / preview-allocation posts.
- Recursively scans `req.body` (up to depth 12) for `schoolId`, `studentId`, and `invoiceId` to prevent IDOR.

### D. Teacher Assignment Guard (`teacherAssignmentGuard.ts`)
Applied when `req.user.role === 'TEACHER'` on 19 academic/operational route prefixes:
- Resolves `academicYearId` and `termId` from query/body or current school defaults.
- Verifies active `ClassTeacherAssignment` or `SubjectTeacherAssignment` (`TeacherAssignmentAccess`) for the target class, stream, and learning area.
- Directory routes (`/students` excluding `/students/assessment-roster`) require `canClassTeacher`.
- Private planning routes (`/curriculum/*`, `/curriculum-tracker*`, `/syllabus-coverage`) enforce verified `teacherId` ownership.
- **Response Filtering**: Wraps `res.json` to recursively strip any records outside the teacher's school, active year/term, or assigned classes/subjects, updating `count`/`total` fields accordingly.

### E. Database Operations Auth (`routes/databaseOperations.ts`)
- Authorizes via active `SUPER_ADMIN` JWT (checked against DB and denied if `X-Portal-View: PARENT`) **or** via `X-Database-Recovery-Key` header (`timingSafeEqual` against `DATABASE_RECOVERY_KEY` >= 32 chars) when the database is offline or reading an authorized recovery job.
- Google Drive OAuth callback (`/google/callback`) uses PKCE + state verification.
