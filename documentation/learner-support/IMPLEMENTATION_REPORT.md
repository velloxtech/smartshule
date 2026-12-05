# Learning support and early intervention

Implemented locally for teacher review, school monitoring and teacher-guided home
practice. No production deployment or production database access was performed.

## Use it in the existing local lab

Stop the lab backend with Ctrl+C and restart it from `lab-seed`:

```sh
node cli.cjs start
```

Keep the lab frontend running (`node cli.cjs frontend`). Open **Learning Support
→ Learner support**, or the support card on a teacher, leadership or parent
dashboard. No reseed or database reset is needed. The guarded launcher adds only
the new feature table to an already authorized local lab database.

## Detection and teacher control

The system calculates suggestions from actual saved formative assessments,
verified summative score records and learner-level rubrics in submitted or
approved records of work. Draft teaching records, invalid/conflicting summative
marks, missing assessments, future dates and stale evidence do not trigger flags.

Initial rules use the last 42 days within the selected academic period:

- A recent BE result prompts review while the latest result remains below or
  approaching expectations.
- AE on at least two distinct dates among the most recent three observations
  prompts review. Multiple criteria on one date do not count as repeated days.
- A more recent ME/EE result clears the computed suggestion and interrupts an
  old low-performance streak. It does not close an existing support case.

Grouping is by learner, learning area and curriculum strand/sub-strand (or the
whole area for a subject assessment). These are learning needs for review, not
learner rankings, diagnoses or permanent labels. Teachers can also add a manual
classroom observation when no automated suggestion exists. Detection is computed
on reading the dashboard/register and refreshed every minute while visible; it
is not an external messaging or scheduled-notification service.

A case is persisted only when authorized staff confirm an observation. Repeated
requests cannot create duplicate cases for the same learner/topic/period. Fresh
low evidence after a completed/dismissed case suggests reviewing that same case;
its history is retained and its status changes only after a teacher records a new
session. Parent feedback and leadership notes do not reset the academic review
comparison.

Teachers record the supplied form's seven columns:

1. Actual date.
2. Observed learning need.
3. Baseline evidence.
4. Intervention provided.
5. Progress evidence.
6. Next action.
7. Teacher (filled from the authenticated account).

Initial evidence and the learner/class/area/topic context are prefilled where
available. Optional progress and follow-up fields are disclosed progressively.
Follow-up sessions append to history; there is no API for deleting or rewriting
old entries. Resolution requires progress evidence. A no-intervention decision
requires a reason. Review dates identify follow-ups due and never complete work
or penalize a learner/teacher.

## School monitoring and parent home practice

Supervisors can review new flags, current support, follow-ups due and completed
cases for a selected year/term. Monitoring notes append to a separate history;
there is no additional administrative approval gate. Curriculum reviewers can
monitor and add notes, while classroom sessions and home instructions remain the
responsibility of teaching staff.

Teachers explicitly share a separate home activity: a goal, simple steps,
optional resources, 1–30 minutes of practice, and a way to check understanding.
Home activity versions remain in history. Parents/guardians see only shared
activities for currently linked learners with academic access enabled. They do
not receive raw flags, baseline assessments, internal classroom notes or
leadership monitoring notes. Parents can report whether they tried an activity
and send feedback; they cannot alter assessments, teaching evidence or case
status. Academic home support is independent of financial viewing permissions.

The printable A4 landscape register follows the seven-column format in the
provided image, with learner/class/learning-area/topic identity and the school
letterhead. It receives a permanent document serial. Registry snapshots contain
only the register's context and entries; unrelated family feedback and staff
monitoring notes are not copied into the export. Financial, admissions, student
and parent accounts cannot retrieve these private staff documents through the
print or document-verification routes.

## Permissions

| Account | Access |
| --- | --- |
| Subject teacher | Flag review and classroom/home support in assigned cohort and learning area. |
| Class teacher | Existing class oversight access; writing follows the existing subject/lower-primary teaching rules. |
| School administrators, head and deputy | School-scoped oversight, support records and monitoring. |
| Curriculum reviewer | School-scoped monitoring and review notes; no classroom/home-plan writing. |
| Parent/guardian | Teacher-shared guidance and feedback for academically authorized linked children only. |
| Finance, admissions and student roles | No learner-support access. |

School, class, stream, subject and period are checked on the server. Teachers
cannot supply another teacher's identity. Strict request schemas reject injected
history, actor or sharing fields. Stale revisions return 409 instead of silently
overwriting another person's changes. Private responses use `Cache-Control:
private, no-store` and the existing authenticated API scope mechanism.

## Storage, migration and preservation

`database/migrations/20261204_learner_support.sql` creates
`learner_support_cases` with school/period/area references, JSON history and an
optimistic revision. It adds indexes and enables row-level security without a
public database API policy. Normal backend table-owner access is retained. No
existing tables or school records are reset or rewritten.

Learner IDs intentionally survive the application's existing transfer of active
learners into `deleted_students`. The new table therefore does not introduce a
student foreign key that would block archiving or cascade away support history.
Only supervisors can read a case for an archived learner, after verifying its
school-owned archive. Archived cases are excluded from current active/due counts;
classroom editing is disabled until the learner is restored.

PostgreSQL and MongoDB persist cases with atomic compare-and-swap updates.
In-memory storage supports isolated tests. Both the normal repository factory and
the guarded local-lab launcher explicitly wire the persistent repository. The lab
schema snapshot now contains 75 recognized tables; intervention fixtures start at
zero and existing fictional assessments drive the actual suggestions.

The case's session/sharing/feedback/review histories contain actor and timestamp
provenance. Normal system audit entries record the action and revision without
copying learner evidence into general logs.

## API

All routes are under `/api/v1/learner-support` and require authentication.

| Method and path | Purpose |
| --- | --- |
| GET `/` | Scoped suggestions, case summaries, eligible learner/area options and counts. |
| GET `/summary` | Current-period dashboard counts; parents receive shared-plan counts only. |
| GET `/:id` | Authorized full staff case or restricted parent projection. |
| POST `/` | Confirm a suggestion or record an observation. |
| POST `/:id/entries` | Append a support session with an expected revision. |
| POST `/:id/home-activities` | Explicitly share teacher-written home guidance. |
| POST `/:id/parent-feedback` | Append linked-parent feedback to a shared activity. |
| POST `/:id/reviews` | Append a supervisory monitoring note. |
| GET `/:id/print` | Authorized, serialized staff intervention register. |

## Files

Backend additions: `core/domain/learner-support/LearnerSupport.ts`,
`core/ports/repositories/ILearnerSupportRepository.ts`,
`application/learner-support/LearnerSupportUseCases.ts`,
`infrastructure/http/controllers/LearnerSupportController.ts`, and the PostgreSQL,
MongoDB and in-memory `LearnerSupportRepository` implementations under
`src/infrastructure/database`.

Backend wiring: `src/infrastructure/container.ts`, `DatabaseFactory.ts`,
`http/routes/index.ts`, `http/middlewares/accessBoundary.ts`, and the migration.

Frontend additions: `types/learnerSupport.ts`, `views/LearnerSupportView.tsx`,
`common/LearnerSupportNotifications.tsx`, `curriculum/LearnerSupportForms.tsx` and
`curriculum/LearnerSupportRegister.tsx` under `Frontend/smartshule/src`.
Wiring updates: `App.tsx`, `types.ts`, `services/api.ts`, `utils/rbac.ts`, and the
teacher, parent, director, super-administrator, head and deputy dashboards.
The restored sidebar colours are unchanged.

Lab updates: `lib/runtime.cjs`, `build-schema.cjs`, `schema.sql`, `README.md`,
`MODULE_COUNTS.md` and the isolated PostgreSQL test. Prior local seeder safety fixes
and interface work remain intact.

## Verification and outstanding checks

Backend tests under `tests/unit/learner-support` cover the complete teacher,
parent and supervisor workflow; distinct-date BE/AE detection; positive progress;
manual observations; evidence-required closure; case/session deduplication;
concurrent revisions; academic relationship revocation; subject/stream/school
boundaries; archived history; strict request fields; private printing and document
access; and SQL parameterization. Existing parent/finance boundary tests also run.

Frontend tests cover the exact seven-column register, mobile representation,
progressive record forms, explicit sharing, parent feedback, disabled save controls,
print escaping and role navigation. The shared contrast audit checks all resolvable
button states. Completed checks: 66 backend tests across five suites, five
frontend tests, 25 lab checks, one isolated PostgreSQL integration test, and
1,871 button contrast checks passed. Frontend type checking, the frontend
production build and backend compilation also passed.

The actual PostgreSQL test uses a fresh, disposable single-user cluster. It checks
the full lab schema/data round trip, idempotent inserts, permanent document history,
support sessions across process restarts and rejection of stale SQL revisions.
It verifies the new table has RLS enabled and zero public policies. Stand-alone
PostgreSQL bypasses RLS even after SET ROLE, so enforcement by a normal-server
public/anonymous database role remains a separate local/staging check.

This execution environment rejects normal local database connections and browser
test-server listening with EPERM. A browser walkthrough with real seeded accounts,
normal-server Prisma execution and MongoDB server integration therefore remain to
be verified locally/staging. No production data was accessed and no new browser
screenshots are claimed. All executable scenario data is fictional test data;
application pages always read the configured repositories.

## Notification placement update

Learner-support summaries now live inside the existing header notification bell.
The dashboard banners were removed from teacher, parent and administrator views.
The bell indicates flagged needs, overdue follow-ups or shared parent activities,
and its panel links directly to learner support. Counts refresh on focus, support
changes and every minute; role/school/view changes discard stale summaries.
The panel supports Escape and clicking outside to close.
The My Teaching Workspace dashboard banner is also removed. A compact workspace
shortcut now appears in the notification panel for authorized staff; it closes
the panel and opens the workspace without creating a false unread alert.
The original grey canvas and sidebar colours are preserved.
