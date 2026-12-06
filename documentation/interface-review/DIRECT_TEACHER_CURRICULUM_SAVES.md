# Direct teacher strand and sub-strand saves

Assigned teachers now create and edit strands, sub-strands and specific learning outcomes through the existing CBC endpoints, with immediate persistence and availability in the curriculum catalogue. The backend no longer diverts teacher mutations into curriculum proposals.

The teacher page no longer loads proposal history or displays submission-for-approval messages. Successful saves show a brief status message. Administrators can still resolve saved requests from the earlier workflow; those documents are neither deleted nor automatically published.

Authorization still checks school, grade and current subject assignments, including existing lower-primary class-teacher eligibility. Moving a strand or sub-strand checks both its source and destination. Duplicate handling and leadership-only deletion remain in place. Existing HTTP accountability logging continues to record mutations. Scheme and record-of-work approvals are unchanged.

Files changed:

- `src/application/cbc/CbcAssessmentUseCases.ts`
- `src/application/shared/TeacherAssignmentAccess.ts`
- `src/infrastructure/container.ts`
- `Frontend/smartshule/src/components/views/StrandsView.tsx`
- `Frontend/smartshule/src/components/curriculum/CurriculumProposalReview.tsx`
- Teacher-assignment, director-workflow and disposable PostgreSQL persistence regression tests.

Validation passed: 40 unit tests and 22 director-workflow integration tests cover direct saves and catalogue visibility, updates, duplicate handling, forbidden subjects/grades/schools, source/destination restrictions, revoked assignments, lower-primary class teachers, legacy request review and existing planning approvals. Backend/frontend builds and TypeScript checks passed. Two stale integration fixtures were aligned with existing behavior: continuing a saved scheme opens its builder, and the manual lesson fixture now uses a Friday rather than a Saturday.

No migration or database reset is needed. The PostgreSQL persistence test was updated but requires its explicitly provisioned disposable database; production is not used for testing. Browser visual verification and deployment remain outstanding.
