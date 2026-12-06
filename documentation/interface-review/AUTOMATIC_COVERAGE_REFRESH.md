# Automatic coverage tracking updates

Coverage already comes from the saved teaching evidence, but the monitoring page previously fetched it only on entry or manual refresh. The monitoring subject summary and weekly register now update automatically after successful curriculum changes, while visible every 30 seconds, and on returning to the tab. A timestamp-only storage signal notifies other tabs. No learner or teaching data is placed in the signal.

Failed mutations do not emit updates. Refresh requests are debounced, overlapping background refreshes are serialized, hidden tabs skip reads, and subscriptions and timers stop when the page closes. The views retain the last loaded data on background failures and display the error. Account and selected class/term guards reject stale refresh responses.

Updating the register no longer resets the selected sub-strand or closes an open teaching record form. Incoming progress waits until the form closes, preserving typed notes and existing draft protection.

Existing calculations and approval requirements remain in place: draft evidence appears in teacher-recorded outcome progress, submitted evidence is reported, and approved official evidence is verified. Partial teaching counts only the outcomes explicitly covered and does not complete the whole lesson. Dates and repeated practice do not increase verified coverage. Returning or deleting evidence is reflected by the next automatic read. No schema migration or database operation was needed.

Files: `services/api.ts`, `utils/curriculumUpdates.ts`, `hooks/useCoverageAutoRefresh.ts`, `WebSyllabusCoveragePlanView.tsx`, `WeeklyMonitoringRegister.tsx`, and `SyllabusTeachingProgress.tsx`, plus automated tests.

Verification:

- 42 backend fixture tests passed across syllabus coverage progress, syllabus weekly workflow and Record of Work deletion. These cover partial outcomes, approvals, repeated practice, scope restrictions and deleted evidence.
- Frontend refresh subscription and subject progress checks passed, covering notification coalescing, other tabs, visibility, periodic updates, cleanup and an update arriving during an active request.
- A local headless browser with a synthetic API server verified actual frontend mutation notifications: partial draft progress moved to 33%, approval moved verified outcome progress to 33%, returning/deleting evidence returned verified progress to zero, and the incomplete lesson remained incomplete. An open form and its unsaved notes survived the automatic update.
- Frontend type checking and production build passed.

Run browser verification after building the frontend: `node Frontend/smartshule/tests/browser/coverage-auto-update.test.cjs`. No production access or user database mutation was performed. Changes remain local until deployed.
