# Formative assessment broadsheet

The previous page repeated each observation in a large card. Its rubric totals ignored the filters, it had no class or stream selectors, and failed API requests appeared as empty data. Uploaded marks did not trigger a reload of the formative list.

## Implemented display

- One learner per row; learning areas across the sheet. Selecting an area switches to its observed sub-strands.
- Sticky learner column and headings, contained horizontal scrolling, and a separate phone card layout.
- Class, stream, learning area and learner search. Academic year, term, dates and latest-rubric filters are available in an expandable section.
- Cells show the most recent observation by assessment date, then creation/update time. Earlier observations remain available in learner history, including evidence, competencies, values, author and dates.
- Counts reflect the visible latest cells. Observation totals count the underlying history and are labelled separately. No ranking or invented average is applied to formative rubrics.
- Active roster learners without results remain visible. Missing assessments are not converted into BE. Historical observations remain accessible for learners no longer active in the roster.
- Existing recording and confirmed deletion actions remain. Parents retain read-only access and the existing clearance checks.
- Explicit loading/error states with retry. Uploading marks reloads the list while retaining filters. Account/school/view scope changes reset the page and continue to use existing API authorization.
- Removed the unsupported blanket “Verified Assessment” assertion and the raw sub-strand ID previously displayed as a strand name.

## Files

- `Frontend/smartshule/src/components/views/FormativeAssessmentsView.tsx`
- `Frontend/smartshule/src/components/assessments/FormativeBroadsheet.tsx`
- `Frontend/smartshule/src/utils/formativeBroadsheet.ts`
- `Frontend/smartshule/src/types.ts` (optional assessment metadata)
- `Frontend/smartshule/src/App.tsx` (mapping, load status, retry and refresh)
- `Frontend/smartshule/tests/formative-broadsheet.test.tsx`

## Verification and limits

Seven tests cover latest-versus-history counts, missing records, class/stream/search/date/academic-period filtering, rubric filtering, distinct sub-strand IDs, archived history, same-day ordering, ECDE ordering, empty states and server-rendered responsive markup. Frontend TypeScript, build, button contrast, roster and API-session regression checks are also run.

No database migration, record mutation, seeding or deployment is involved. Columns come from recorded observations; the sheet does not infer that every official curriculum topic has been assessed. The roster reflects the currently authorized learner list, rather than reconstructing historical enrolment. Browser viewport verification/screenshots remain outstanding because browser/server socket binding is blocked in this execution environment.
