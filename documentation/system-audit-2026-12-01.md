# System audit — 1 December 2026

The audit covered available service tests for admissions, school and parent access boundaries, fees and payment allocation, curriculum planning, reports, archives, payroll and leave, messaging, attendance, database recovery, and supporting domain services.

## Findings fixed

- Long printed documents could retain nested modal/table scroll limits and lose content after the first screenful. The shared print helper now releases those height and overflow limits in the isolated print copy.
- Leave approval only checked substitute availability at application time. Approval now checks the current substitute leave records and active status of both applicant and substitute. Failed approvals leave the application pending.
- A curriculum access regression test still expected the old calendar/leadership approval requirement for syllabus estimates. It now verifies the current independent planning grid while retaining authorization and incomplete weekly submission checks.

## Validation

- 83 backend service/unit suites: 868 tests passed.
- After the leave fix, all 38 tests in the leave, payroll and payroll access suites passed, including three new regression cases.
- All 12 frontend test scripts passed.
- Backend TypeScript build, frontend TypeScript check and production build passed.
- Git whitespace checks passed.

## Limits

HTTP integration tests could not execute because this environment rejects socket listening with EPERM. Browser smoke tests and live PostgreSQL/backup/provider operations were not verified here. These checks do not establish that every application flow is defect-free.

Publishing from this session was blocked: the workspace Git metadata is read-only, and the GitHub write tool requires approval under an approval policy of never. A separate local checkout at `/tmp/smartshule-ready` contains the prepared commit based on main commit `0142e6e256151a2e914e4de28c57b37f050009bf`. No remote branch was changed.
