# Teacher workspace implementation report

SmartShule now has a My Teaching Workspace entry in the academic navigation and a Continue Teaching entry on the teacher dashboard. It connects the existing curriculum services to a persistent teaching context and adds subsequent teaching sessions without replacing earlier evidence. Changes are local; production has not been deployed or modified.

## Audit findings

- Syllabus planning, schemes, lesson plans, teaching records and monitoring had separate entry points. Some selectors already remembered the planning scope, but the connected activities were not available within one workspace.
- The existing services already generated scheme positions from saved allocations, supplied official curriculum outcomes, supported individual scheme lesson approval and calculated coverage from unique outcomes. Replacing those services would risk changing established school governance.
- Scheme preparation already permitted sub-strands to span several weeks. The teaching-record API nevertheless rejected another record for an entry that already had a record. The after-class editor also treated submitted evidence as read-only. Together, these made recording another day of unfinished teaching difficult.
- Teaching forms initially selected Completed and preselected every outcome, increasing the chance of reporting completion unintentionally.
- Large scheme session lists lacked weekly disclosure. Local recovery of incomplete lesson, scheme and coverage edits was missing.
- Planned lessons, submitted teaching and verified outcomes were already distinct in the backend. Dates did not automatically complete lessons. This behavior is preserved.

The audit covered React routes and forms, navigation permissions, curriculum and planning controllers, assignment access, planning and record use cases, domain entities, PostgreSQL JSON serialization, MongoDB schemas, Prisma definitions, existing planning migrations, and workflow tests.

## Implemented experience

The workspace retains the selected academic year, term, assigned class, stream and learning area while switching among Teaching overview, Syllabus Coverage Plan, Schemes of Work, Lesson Plans, Records of Work and Strands and Progress. It uses the existing assignment-filtered planning options and workspace APIs. Existing routes remain available.

Teachers can view today's, upcoming, unfinished and revision lessons; preparation and approval counts; and recorded versus verified coverage. Continue Teaching selects an approved unfinished or revision lesson before an unstarted lesson. It opens teaching recording when a lesson plan exists and opens the school lesson-plan editor otherwise.

Coverage and scheme stages reuse the existing calendar allocation, editable distribution, published curriculum catalogue, draft persistence and administrative approval services. Scheme sessions are grouped into expandable weeks. Approved scheme content fills lesson-plan fields directly; no additional lesson-plan approval has been added. Learner differentiation is editable and included in the saved lesson document.

Teaching recording starts with In Progress and no outcomes selected. Teachers enter the actual date, work covered, optional learner understanding, follow-up activities, challenges and reflection. They can save a server draft or submit through the existing record review process. Rescheduling adds a follow-up date and retains the planned date and original record.

| Teaching state | Behavior |
| --- | --- |
| Not Started | Derived when no teaching evidence exists, regardless of elapsed dates. |
| In Progress | Work is ongoing; selected outcomes may be recorded without claiming completion. |
| Partially Covered | Unfinished learning can continue in another session. |
| Completed | All lesson outcomes must be included when creating the teaching report. |
| Requires Revision | Appears among attention items and supports later practice. |
| Rescheduled | Carries no covered outcomes and may include a follow-up date. |

Legacy PARTIAL, POSTPONED and CANCELLED values remain supported. Teaching status remains separate from DRAFT, SUBMITTED, APPROVED and RETURNED document review status.

A continuation links to the preceding record and creates another record on a later date against the same approved scheme entry. The preceding record must be submitted or approved. Teachers can also repeat a completed lesson for remedial practice. Duplicate continuation branches and invalid references are rejected. Later revision work also remains eligible for next-term carry-forward, even when an earlier session was verified complete. Previous notes, dates and approvals remain intact; repeating an outcome does not increase unique syllabus coverage.

Strand cards show planned, completed, remaining and revision lesson counts, recorded outcomes and verified outcomes. The monitoring register continues to use the existing reporting service. Teacher submission updates reported evidence; official coverage still requires the school's existing record approval.

Incomplete coverage, scheme, lesson-plan and teaching-record forms have session-scoped device recovery and a visible local save message. Explicit save submits records to the server. Recovery is scoped by school, user and document/context; revisioned planning drafts also include the server revision. Modal forms support keyboard focus containment, Escape and focus return. Layouts use responsive controls, text status labels, labelled fields and large primary actions.

## Data and API changes

No DDL migration, reset, deletion, production database connection or historical data rewrite was performed. Existing JSON metadata stores the additive fields:

- `records_of_work.reflection_data`: `nextTeachingDate`, `continuationOfRecordId`, additional teaching status values, learner understanding and challenges.
- `lesson_plans.lesson_details`: optional `differentiation`.
- MongoDB lesson schema: optional `differentiation`.

Existing planning links continue to identify the scheme entry, lesson plan and timetable slot. Existing API paths and response envelopes remain compatible. `POST /curriculum/planning/record-taught` accepts optional continuation and follow-up metadata. Explicit timetable selections take precedence over the original plan's suggested slot. The original class, learning area, school and approved scheme permissions still apply.

Prisma is not the runtime PostgreSQL repository used by these flows. Its historical definitions were inspected and left unchanged; the implementation uses the existing PostgreSQL JSON columns and repository serialization.

## Verification

- Backend TypeScript compilation passes.
- Frontend TypeScript check and production bundle build pass.
- Five focused backend suites pass, 34 tests total: continuation and reporting, unique-outcome coverage, reviewer boundaries, flexible progression and PostgreSQL lesson metadata serialization. PostgreSQL serialization uses an isolated query double; it is not a live database test.
- Ten frontend workspace state and teaching-progress tests, plus curriculum reviewer navigation assertions, pass. They cover overdue unstarted lessons, original versus follow-up dates, newest session selection, draft/returned evidence, remedial repetition and role restrictions.
- The existing syllabus-to-scheme workflow regression suite passes 15 service tests; 12 HTTP cases were skipped because server sockets are restricted. Together with the focused suites, 49 backend tests pass.
- `git diff --check` passes.

The new integration scenarios use a fresh in-memory repository container and invoke real controllers and application services. A teacher records partial coverage, continues with revision work, completes the lesson on a third date, and obtains administrator verification. Assertions verify all three retained records, the unchanged original planned date, duplicate prevention, invalid follow-up dates, assignment restrictions, and coverage before and after approval. Application screens continue to read real API records; test fixtures are confined to tests.

## Outstanding verification and limits

- This execution environment rejects local HTTP listeners with `listen EPERM`. The full Supertest API suites and browser end-to-end tests could not run here. Browser screenshots were not captured. Mobile, tablet and desktop visual review and keyboard/screen-reader checks remain staging tasks.
- A disposable PostgreSQL staging instance was not available. Apply the build to staging and exercise the full browser workflow against that database before production deployment.
- Automatic recovery is device/session scoped. Cross-device recovery requires explicit server saves; closing the browser session can discard locally recovered, unsubmitted edits.
- Follow-up dates are reminders for the next teaching session. They do not shift unrelated approved scheme entries or rewrite original timetable dates. Teachers can choose another available period for actual teaching and use the existing scheme continuation controls to adjust future planning.
- Follow-up teaching dates are constrained to the selected term. Existing carry-forward planning handles unfinished work in later terms.
- Production rollout and production smoke checks remain outstanding. No deployment was attempted.

## Files changed

- `Frontend/smartshule/src/App.tsx`
- `Frontend/smartshule/src/components/curriculum/LessonPlanDocument.tsx`
- `Frontend/smartshule/src/components/curriculum/MyTeachingWorkspace.tsx`
- `Frontend/smartshule/src/components/curriculum/SubStrandSchemePlanner.tsx`
- `Frontend/smartshule/src/components/curriculum/TermCoveragePlanner.tsx`
- `Frontend/smartshule/src/components/modals/CreateLessonPlanModal.tsx`
- `Frontend/smartshule/src/components/modals/RecordTeachingSessionModal.tsx`
- `Frontend/smartshule/src/components/views/TeacherDashboardView.tsx`
- `Frontend/smartshule/src/components/views/WebSyllabusCoveragePlanView.tsx`
- `Frontend/smartshule/src/hooks/useDialogFocus.ts`
- `Frontend/smartshule/src/hooks/useFormRecovery.ts`
- `Frontend/smartshule/src/hooks/useTeachingDraft.ts`
- `Frontend/smartshule/src/types.ts`
- `Frontend/smartshule/src/utils/rbac.ts`
- `Frontend/smartshule/src/utils/teachingProgress.ts`
- `Frontend/smartshule/src/utils/workspaceLessons.ts`
- `Frontend/smartshule/tests/workspace-lessons.test.ts`
- `documentation/teacher-workspace/IMPLEMENTATION_REPORT.md`
- `src/application/curriculum-plans/CurriculumPlanUseCases.ts`
- `src/application/curriculum-plans/RecordOfWorkUseCases.ts`
- `src/application/planning/LessonRubricService.ts`
- `src/application/planning/PlanningWorkflowService.ts`
- `src/application/planning/SyllabusCoverageProgress.ts`
- `src/core/domain/curriculum-plan/LessonPlan.ts`
- `src/core/domain/curriculum-plan/RecordOfWork.ts`
- `src/infrastructure/database/mongodb/MongooseRepositories.ts`
- `src/infrastructure/database/postgres/PostgresRepositories.ts`
- `src/infrastructure/http/controllers/CalendarPlanningController.ts`
- `src/infrastructure/http/controllers/CurriculumPlanController.ts`
- `src/infrastructure/http/controllers/RecordOfWorkController.ts`
- `tests/integration/lesson_plan_values_persistence.test.ts`
- `tests/integration/teaching_workspace_continuation.test.ts`
