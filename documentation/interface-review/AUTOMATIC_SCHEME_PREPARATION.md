# Automatic scheme preparation

The normal scheme editor no longer asks teachers to click an Allocate button for each week. Opening an empty draft prepares its saved syllabus lesson distribution. Activities, resources, inquiry questions and assessment details then save automatically after a short pause in typing to the selected sub-strand's editable lessons across all allocated weeks. For seven lessons at five per week, this covers Week 1 lessons 1–5 and Week 2 lessons 1–2.

The editor now groups allocation totals by sub-strand. Week selection, lesson range controls, manual allocation buttons and per-week review selection have been removed. Ready lessons are automatically included when the teacher chooses **Submit ready lessons for review**. A **Next sub-strand** action moves preparation to the following syllabus item. Scheme submission and leadership review remain explicit. Existing started schemes retain their saved allocations; approved lessons and teaching history are not regenerated.

The new `PUT /api/v1/curriculum/schemes/:id/weekly/content` endpoint updates the selected draft lessons in one revision-checked operation, retaining their IDs. It uses the existing assignment and school restrictions and rejects approved, archived, cancelled or teaching-linked lessons. The existing single-lesson endpoint delegates to the same protected operation. No schema changes or data resets are required.

The editor shows pending and saving states, retains typed content after a save failure, provides a retry action, prevents submitting unsaved content, and warns before discarding unsaved edits. Class, syllabus and sub-strand changes wait for the pending save.

Verification:

- 29 in-memory syllabus workflow tests passed, including atomic updates across seven lessons, unchanged IDs and subsequent sub-strand, stale revision rejection, no partial save on an invalid entry, approved-entry protection and cross-school access rejection.
- Three frontend test files passed, including cross-week selection and exclusion of approved or taught lessons.
- Headless Chrome verified automatic initial preparation, one debounced save to all seven lessons without a manual allocation click, no repeated save without edits, preservation and successful retry after a simulated save failure, correct 7/7 and 3/3 sub-strand counts, automatic inclusion of seven ready lessons for review, and moving to the next sub-strand without carrying over the previous content.
- Backend compilation, frontend type checking and the frontend production build passed.

Re-run the UI fixture from the repository root with `node Frontend/smartshule/tests/browser/scheme-auto-allocation.test.cjs`. It uses synthetic records and a local HTTP fixture, without connecting to a database or production services. PostgreSQL persistence was not exercised for this change. Changes remain local until deployed.
