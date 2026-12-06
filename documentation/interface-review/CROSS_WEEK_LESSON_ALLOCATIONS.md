# Cross-week syllabus lesson allocations

Saved syllabus lesson budgets now prepare an empty draft scheme in sequence. New plans default to five lessons per week; teachers can adjust the planning grid. Saved pacing and explicit timetable reservations remain in use.

For a sub-strand allocated seven lessons, followed by one allocated three:

| Planned position | Sub-strand |
| --- | --- |
| Week 1, Lessons 1–5 | First sub-strand |
| Week 2, Lessons 1–2 | First sub-strand |
| Week 2, Lessons 3–5 | Next sub-strand |

The scheme editor displays each sub-strand's allocated count and week/lesson span. Its default editing range stops at the next sub-strand, including when two sub-strands share a week. Approved lessons and linked teaching history remain protected.

Lesson plans still require an approved scheme lesson. For schemes with a planning grid, they inherit that lesson's planned week and lesson number even when a different actual teaching date or timetable period is selected. The picker shows the lesson's position within the sub-strand, such as lesson 7 of 7. This planned allocation does not mark teaching completed or prevent continuation, repetition or remedial teaching.

The weekly preparation endpoint accepts optional validated pacing. Existing callers and dated schemes continue to work. Existing started schemes are not automatically regenerated. No database migration, data reset or production database operation is required.

Verification used in-memory backend fixtures: 105 tests across the syllabus weekly workflow, director planning workflow and planning pack passed. The new integration scenario verifies the seven-plus-three distribution, stable entry IDs on repeated preparation, scheme approval, lesson-plan creation with a changed teaching date, and no automatic coverage completion. Five frontend test files passed, including cross-week range selection and history protection. Backend compilation, frontend type checking and the frontend production build passed. PostgreSQL persistence and live browser interaction were not exercised for this change.
