# Parent and teacher access review — 11 December 2026

Reviewed the backend authorization boundaries for parents/guardians and teachers on `feature/admin-dashboard-ui`, including the pending portal, assessment import and receipt changes.

## Confirmed behavior

- Parent/guardian learner access resolves from the authenticated account and authoritative learner-side or normalized parent links. Cached guardian child lists, matching phone numbers and cross-school links do not grant access.
- Learner lists, direct learner IDs, fee lists, receipts, payment actions, summaries, attendance and diary access enforce the linked-child scope. Academic and finance permissions are respected separately.
- Parents receive published report snapshots. Reading a report cannot generate one or expose an unpublished draft. Parent view on staff accounts reduces authority to their own family links.
- Teachers require active assignments for the school, academic year, term, class/stream and relevant learning area. Learner dossiers require class-teacher duties; subject teachers receive a limited assessment roster. Subject grading and assignment revocation are checked on the backend.
- Shared school information, such as relevant notices and period metadata, remains available according to role. Personal staff records have their own ownership rules.

## Changes made during review

- Closed a direct announcement-ID read gap by checking the authenticated account's school before returning a notice. Added regression coverage for parent, guardian and teacher cross-school access, audience restrictions and drafts.
- Updated the report-card regression fixture to exercise the publication workflow and verify draft denial and the exact published snapshot.
- Corrected the learner-support response mock to support the boundary's cache header.

## Verification and limits

Backend and frontend production builds, frontend TypeScript checking and the three assessment-import tests passed. All 134 targeted backend tests passed across 10 suites, exercising parent finance boundaries, announcement school/audience boundaries, payroll ownership, teacher learner/subject scoping, current-term assignments, marks imports, payment child scope, parent diary filtering, assignment changes and learner-support boundaries.

HTTP integration tests were attempted but the execution sandbox rejects opening a server socket (`listen EPERM`), so full HTTP verification must run in CI or another environment that allows local listening. PostgreSQL integration suites were not run; this review uses the in-memory test repositories and source inspection. This record does not certify a deployed environment or every route in the application.
