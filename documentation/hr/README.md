# SmartShule HR implementation tracker

## Codebase audit

This is an incremental extension of the existing SmartShule application. `users` remains the identity and authentication source. `teachers` remains the teaching-profile source. Existing class-teacher and subject-teacher assignment tables remain authoritative for academic access. Existing payroll and salary acknowledgement, staff leave, teacher geofence attendance, and system audit logging remain in service.

### Current coverage and gaps

| Area | Existing | Gap / implementation direction |
| --- | --- | --- |
| Staff identity | `users`; `teachers` for pedagogical profile | Non-teaching staff lack a durable HR profile and general employee number. Add `employee_profiles` linked to `users`, optionally linked to `teachers`. |
| Onboarding | Teacher registration and a front-end onboarding modal | Progressive non-teaching and employment data are incomplete. Some modal fields are not persisted. Draft sections and validation are still needed. |
| Numbering | Teacher employee number generated from the current teacher list | Count based and not scoped by school; race-prone. A transactional, school-scoped allocator is still required before assigning new employee numbers through the HR flow. |
| Payroll | Payroll records, approvals, payment acknowledgment, and statutory deductions | Current statutory calculations are hardcoded; effective-dated configured rules, employer contributions, filing/payment ledgers, and reconciliation are missing. Preserve payment acknowledgements. |
| Leave | Application, approval, balance, policy, and history | Add pre-adoptive leave and review staff-role coverage. |
| Attendance | Teacher geofence clock-in/out | General staff shifts, schedules, absences, and overtime are missing. Reuse clock-in records where applicable. |
| Documents | Teacher document metadata and generic compliance document metadata | No complete secure employee upload, version, verification, expiry, and access-audit lifecycle. Harden storage and authorization before employee files are exposed. |
| TSC | TSC number on teacher profile | No persisted verification state/history or employment-clearance gate. A number must remain unverified until an authorized officer records evidence. |
| Academic assignments | Period-aware class and learning-area assignment workflows | Keep these as the source of truth. Do not introduce parallel assignment tables. |
| Audit and access | System logs and role guards | Add granular HR capabilities and sensitive read auditing, especially for payroll, banking, and medical records. |
| Government compliance | Some generic compliance-document metadata | No per-agency obligation, filing, payment, renewal, responsible officer, or reconciliation register. Use manual evidence workflows pending an officially supported integration. |
| Lifecycle | User status and existing employment fields | Contracts, probation, transfer/promotion, separation, clearance, and preserved employment history need workflow support. |

### Migration and security risks

- Teacher records do not carry their own `school_id`; school scope comes from the linked user. HR records must store and verify `school_id` on every query and write.
- Existing teacher numbers are globally unique. The new registry constrains employee numbers within a school while preserving existing teacher numbers during backfill. New-number generation still needs a transaction-safe allocator.
- The employee foundation backfills only teaching profiles. Non-teaching profiles must be created through an authorized onboarding/import workflow after that workflow exists; this avoids silently classifying every administrator, parent, or shared account as an employee.
- The generic compliance metadata path is not suitable for confidential HR documents until storage keys are server generated and access checks/audit events cover downloads.
- Government portal credentials must not be collected by SmartShule. Manual status, reference, filing evidence, and officer tracking are the baseline.

## Implementation status (2026-12-29)

### Implemented in the current working tree

- Additive PostgreSQL `employee_profiles` and `employee_profile_events` tables with school-scoped employee number and identity uniqueness, teacher linkage, indexes, and a backfill of existing teaching profiles.
- Runtime PostgreSQL bootstrap application of the registry migration.
- School-scoped staff directory, candidate lookup (existing school users only), employee profile detail, create-draft, and update-draft API routes.
- School-scoped government compliance register for KRA, NSSF, SHA, AHL, TSC, NITA, DOSHS, ODPC, and Immigration, with obligation/period/status/deadline/reference/officer fields and append-only change events. Confirmation statuses require references and evidence fields; submission and payment are never performed by this application.
- Compliance register form and dashboard table for manual obligations and references.
- Employee numbers for new non-teaching registry profiles are allocated while holding a school-specific transaction advisory lock. Teaching registry rows preserve the linked teacher's existing employee number.
- Employee profile JSON is AES-256-GCM encrypted. Set `HR_DATA_ENCRYPTION_KEY` to a high-entropy 32-byte key encoded as 64 hex characters or base64 before using profile details. Do not rotate this key without a documented decrypt/re-encrypt operation and backup.
- A directory and progressive profile form covering personal/identity, emergency contacts, qualification/TSC, employment, and bank details. Profile data stays behind HR/admin detail permissions. Existing class/learning-area assignment tables remain authoritative.
- `HR_ADMIN` application role added for HR route/UI access. Existing user provisioning must explicitly assign this role; it is not granted to current users automatically.
- Test expectation aligned with the existing approved lower-primary policy: an assigned PP1 class teacher can plan all learning areas in that cohort; Grade 4 class duty alone does not grant subject-planning access.

### Still outstanding; not represented as complete

- Full employee identity provisioning from the wizard; the registry currently links a user created through the existing account/onboarding flow.
- Separate normalized employee contacts, education, qualifications, employment history, contracts, declarations, benefits, leave entitlements, training, performance, and lifecycle workflows.
- Secure binary employee document upload/download, malware/type validation, versioning, document review, and expiry reminders.
- Durable TSC verification history and a clearance gate.
- Uploaded evidence files and verification workflow for the agency register; its current evidence metadata is encrypted text, not a secure binary upload repository.
- Effective-dated statutory calculation configuration, employer contributions, filing/payment receipts and payroll reconciliation.
- Payroll calculator migration from hardcoded rates; existing payroll and salary acknowledgement remain unchanged.
- General staff schedules, clock-in/out, overtime and absence workflows; existing leave and teacher geofence functionality remain unchanged.
- Assets, recruitment, separation, welfare, reporting/export, ODPC data-subject requests, and complete manuals.
- Automated API/UI authorization, isolation, and concurrent-number tests. Unit coverage currently covers profile encryption and compliance confirmation requirements.

## Government integration review

No public authorized API documentation was found in the official sources reviewed. The current application makes no government submission or payment claims. Until an agency provides approved API documentation and credentials, use manual evidence and references in a future compliance workflow. Relevant official sources: [KRA PAYE](https://www.kra.go.ke/individual/filing-paying/types-of-taxes/paye), [KRA PAYE/API rollout notice](https://www.kra.go.ke/news-center/public-notices/2230-kra-simplifies-the-paye-return-filing-process), [NSSF employer portal](https://selfservice.nssf.or.ke/employer/), [SHA employer portal](https://employers.sha.go.ke/registration/corporate), [NITA levy inspectorate](https://www.nita.go.ke/our-services/levy-inspectorate.html), [DOSHS services](https://www.labour.go.ke/index.php/occupational-safety-and-health-services), [ODPC compliance](https://odpc.go.ke/data-protection-compliance/), [TSC online services](https://teachersonline.tsc.go.ke/Login.aspx), and [Immigration work permits](https://immigration.go.ke/work-permits-and-passes/).

No government filing or payment integration is claimed as active. Agency activation requires official integration documentation and authorization.
