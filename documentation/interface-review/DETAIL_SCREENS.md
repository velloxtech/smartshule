# Attached curriculum screens: modern styling pass

Implemented locally. This pass covers the detail screens, editors and forms opened
from curriculum pages; it does not claim to restyle every finance, admissions or
learner-management screen.

## Changes

- Shared dialog layout: compact white header, neutral scrolling content, clear
  borders, readable fields and consistent action footers. The portal canvas stays
  grey (#DBDCDD), and sidebar colours are unchanged.
- Lesson preparation: removed the decorative hero and repeated workflow tiles.
  Each lesson stage is now a responsive card, replacing the very wide input table.
  Teacher and learner activities sit beside each other where space permits.
  Optional stage resources and learning points are expandable.
- Competencies and values use labelled checkboxes instead of desktop-only
  Ctrl/Cmd multi-select instructions. All existing selections and payload values
  are retained.
- Custom assessment rubrics use grouped criterion cards with all four descriptors,
  replacing the horizontal input matrix. Required fields remain required.
- Scheme session editor: desktop session list and selected-session form appear
  beside each other, with selected-state feedback. Fields use a two-column layout;
  small screens stack them. Approval rules and unsaved-change recovery remain.
- Scheme creation/viewing, teaching progress and after-class reports use the
  shared form styling. Teacher-confirmed statuses and history are unchanged.
- Learning-area creation, subject assignments and strand/sub-strand forms use
  modern headers, readable inputs, responsive grids and consistent buttons.
  Existing teacher delegation and leadership review requirements remain intact.
- PCI details, approved-session selection and calendar controls use the same fields
  and action styles. Weekly monitoring offers expandable cards below desktop widths;
  the complete monitoring table remains available on wider screens.
- Official document components and print/export formats are unchanged.

## Files

Shared styles: `Frontend/smartshule/src/index.css`.

Under `Frontend/smartshule/src/components/curriculum`: new `LessonStageEditor.tsx`,
plus `SubStrandSchemePlanner.tsx`, `ApprovedSchemePicker.tsx`,
`PciIntegrationEditor.tsx`, `WeeklyMonitoringRegister.tsx` and
`SchoolCalendarEditor.tsx`.

Under `components/modals`: `CreateLessonPlanModal.tsx`, `CreateSchemeModal.tsx`,
`ViewSchemeModal.tsx`, `RecordTeachingSessionModal.tsx` and
`LessonAfterClassModal.tsx`.

Under `components/views`: `LearningAreasView.tsx` and `StrandsView.tsx`.

## Validation

- Frontend TypeScript check and production build.
- Curriculum role, workspace status, teaching progress, syllabus layout and
  learner-support checks, plus three focused stage-editor tests. The new tests
  verify retained fields, isolated edits and safe development-stage removal with
  correct renumbering.
- Shared button contrast audit: no contrast or unlabelled-button issues; runtime
  colours still require browser verification.
- `git diff --check`.

A Chrome preview was attempted with a local static file and fictional content.
Chrome aborted because this environment blocks socket operations (`setsockopt:
Operation not permitted`). Responsive browser walkthroughs and screenshots therefore
remain outstanding on the local running application. No screenshot is claimed.

No backend, schema, database records or production deployment changed in this pass.

## Strands page information cleanup

The strands overview now uses the short title “Strands & Outcomes” and labelled
Grade/Learning area selectors. Removed the breadcrumb, dictionary heading,
“verified global school subjects” count and technical subject-code chips.
Strand codes and descriptions remain available under Strand details rather than
being deleted from records. Outcomes use neutral bullets rather than completion
checkmarks. Teachers no longer see disabled administrator-only delete actions.

The proposals panel is hidden when empty and collapsed when proposals exist.
Teacher submissions refresh its contents immediately. Reviewer remarks and
proposed content remain available within it, and administrative approval actions
retain their existing API and permissions.

The existing empty-database grade-selection check, five syllabus layout tests,
frontend type checking, production build and button contrast audit passed.

## Timetable slot editor fixes

- Replaced nine hard-coded period labels and time presets with the supplied
  timetable periods. Saved custom times are preserved and shown consistently;
  saved period numbers outside the current grid remain selectable. A timetable
  without a period grid allows manual period entry instead of inventing a grid.
- Reopening the editor resets every field. Creating a new slot no longer inherits
  a previous slot's teacher, subject, room or break name. Loading options does not
  silently select the first teacher/subject. Changing class clears incompatible
  selections; available learning areas are filtered by grade.
- Added explicit date/day/period/time and required-context validation. End time
  must follow start time; unsupported weekdays and fractional periods are rejected.
- Availability checks use real overlapping times, ignore the edited slot, support
  occupied destination swaps and flag other overlaps. Stale responses are ignored;
  a failed availability request is distinguished from an actual clash. The backend
  remains authoritative and validates saved moves, swaps and permissions.
- Updated the dialog to the shared responsive layout with labelled fields,
  keyboard focus handling and a persistent action footer. Removed the misleading
  “automated teacher clash revocation” text. Controls are disabled during saving.

Files: `components/modals/AddTimetableSlotModal.tsx`, new
`utils/timetableSlotEditor.ts`, and `tests/timetable-slot-editor.test.tsx` under
`Frontend/smartshule`.

Validation passed: five focused frontend tests, seven existing backend timetable
permission/move/swap tests, frontend type checking, production build and button
contrast audit. No database/schema changes. Browser verification remains subject
of the previously documented local environment restriction.

## Records of Work: pending count with an empty list

The list previously resolved a teacher's profile ID and queried only that owner.
Older/imported and local-lab work records can legitimately use the same teacher's
login ID, which the existing detail and summary authorization already recognized.
Consequently the summary showed submitted work that the list never fetched.

The list now queries both authenticated identity aliases with all existing school,
status, class, period and week filters preserved. It combines unique results in
week/date order. Teacher-supplied owner filters cannot select a colleague, and
cross-school requests or requests without teacher identity fail before reading.
Existing HTTP assignment, current-period and private-work restrictions remain.
No records or ownership values are rewritten.

The empty list now distinguishes search/week-filter misses and offers Clear
filters. It references the actual Record Work from Lesson action instead of an
obsolete New Diary Entry control.

Validation: 16 backend listing/deletion tests passed, including the exact two
submitted login-owned records, mixed identity records, forged owners, school
boundaries, supervisors and deduplication. Existing frontend record display and
independent summary failure checks passed. Frontend and backend builds passed.
Restart the local backend and reload the records page to use the API change; no
reseeding or database migration is needed.

Follow-up response-format root cause: the document-serialization middleware spread
RecordOfWork domain instances directly. Their public fields are getters/toJSON,
so the outgoing array contained internal _id/_props fields instead of the public
id/teacherId fields required by the frontend. The summary response did not take
that conversion path. This independently broke loading even after the owner-ID
lookup was fixed.

`documentSerialization.ts` now calls an entity's public toJSON before serial
issuance and response enrichment. It preserves public IDs, fields and signatures;
registry snapshots and serial identity remain stable between equivalent entity
and plain-object representations. Existing authorization continues to filter the
public records.

The HTTP regression now includes the real document serializer in the same order
as the curriculum router, in addition to the controller and assignment middleware.
It reproduced the missing-ID failure before the fix and passes after it, returning
three own records, both submitted records and matching summary counts. Additional
entity/DTO compatibility tests cover schemes, lesson plans and work records.
Existing immutable registry, school boundary and ownership tests remain passing.
The frontend keeps its strict record validation, displays one load-error banner,
uses unknown indicators instead of false zero counts, and disables export during
a failed load. No fallback to internal entity fields was added to the frontend.

The lab worker registers backend modules once at startup and does not watch source
changes. The agent's loopback health request could not reach the user's local API;
a local-backend restart is still needed to load the updated middleware. Live browser
and local-database verification have not been claimed. No records, schema,
production services or seed data were modified.

### New Lesson Plan opening failure

`CreateLessonPlanModal` returned early while closed before calling `useFormRecovery`. It remains mounted on the lesson-plan list, so clicking New Lesson Plan added hooks to the same component instance and triggered React's hook-order error. The closed-state return now follows every hook. Draft recovery remains scoped to an open editor and its selected scheme entry; creation and approval rules are unchanged.

`tests/lesson-plan-opening.test.tsx` checks that no top-level hooks follow a component return and renders the closed editor, approved-scheme picker and selected-session editor. The existing browser transition harness now also repeatedly opens/closes the new lesson-plan picker with normal and blocked storage. Its execution is blocked here by `listen EPERM` when starting its loopback server; browser transition passes are not claimed.

### Shared class and learning-area filters

Lesson plans, schemes of work, records of work and the approved-scheme picker now share labelled Class and Learning area / subject selectors. Options come from the work already returned by the authorized endpoints. Subjects narrow when a class is selected; changing class resets the previous subject. Clear actions recover the full authorized list. Selection is saved in the existing user/school-scoped planning session, preserving academic year and term. Open list and picker instances synchronize their selectors. Syllabus planning, coverage and teaching workspace retain their existing context selectors and supply the initial selection when entering these lists.

The same selections apply to administrator overviews, record search/week/status combinations and batch lesson-plan PDF exports. A saved selection remains clearable even when a different page or status tab has no matching work. Legacy records without IDs can match their recorded class/subject labels; explicit conflicting IDs are never matched by name. Record summary totals are explicitly identified as covering all classes/subjects because that existing summary endpoint does not accept these filters. Approval and backend access rules are unchanged.

New files: `src/components/curriculum/CurriculumListFilters.tsx`, `src/hooks/useCurriculumListFilters.ts`, `src/utils/curriculumListFilters.ts` and `tests/curriculum-list-filters.test.tsx` under `Frontend/smartshule`. Seven tests cover combined filters, dependent options, legacy records, accessible selectors, reset behaviour, account/school isolation, blocked storage and malformed stored values. No schema changes or database mutations are needed.

### Records totals and visible-list reconciliation

The subsequent totals fix supersedes the separate-summary behaviour above. The records page now fetches the complete authorized list once, applies class/subject/search/week filters, derives every counter from those matching records, and applies the selected status tab last. It no longer mixes a school-wide summary response with a separately fetched status list. Status changes are local and preserve selections. Errors display unknown totals rather than fabricated zeros. Zero-count status badges are visible; unexpected stored statuses remain reachable under Other status without changing the records.

The duplicate administrator overview (which initially showed only six items above the full list) was removed. Administrators retain the detailed review controls, exports and an explicit Refresh records action. The result count states how many rows are visible and how many records match across all statuses. Batch exports use those same visible rows.

The old Official Coverage metric was actually approved-records divided by logged-records. It is now labelled Approved Records, showing the count and its percentage of records; it makes no claim about curriculum completion. Total Lessons Logged is now Total Records, matching the counted unit.

`src/utils/workRecordListState.ts` and four tests in `tests/work-record-list-state.test.ts` cover the 36 total / 13 approved / 23 pending example, combined filters and status counts, unknown statuses, empty results and preservation of saved values. Existing record-display/loading and shared-filter checks remain applicable. No backend API, authorization, curriculum coverage calculation or database changes were made.

### Learner rubric record in the lesson plan

The main Open lesson plan action now opens the saved after-class snapshot when a matching teaching copy exists. Previously that copy, including its learner rubric results, was only reached through a secondary teaching-report action. Each learner now appears in a read-only assessment register below the rubric, with their saved name/admission number, selected EE/ME/AE/BE level for each criterion, original descriptor, evidence and follow-up. Phones use readable learner cards; wider screens use a labelled scrollable table. Only saved assessments are listed; no default ratings are created for unassessed children.

Individual and filtered lesson-plan PDF downloads select that same saved teaching copy and its work-record document serial. Original planning data and historical rubric descriptors are not rewritten. Selection requires matching lesson, class, stream and learning area; explicit historical copies are preserved when already open. `savedLessonPlanView.ts` and `LessonLearnerAssessmentRecord.tsx` implement this presentation change; no database migration or backend permission changes are needed.

Four new tests in `tests/saved-learner-assessment-record.test.tsx` cover snapshot selection, mismatched record scope, read-only learner presentation and default PDF exports. Existing learner rubric and PDF tests pass, alongside type checking and the production build. Live visual verification remains outstanding under the browser restrictions noted above.

### PCI display and exact document preview

Lesson documents now always include a dedicated PCI integration section. Saved free-text PCI notes appear even without structured matrix records; structured entries retain their issue, activity, outcome, competency, value, assessment and evidence. Empty historical copies explicitly say no PCIs were recorded instead of silently hiding the section. PostgreSQL lesson metadata reads now decode legacy JSON text as well as JSON objects for detail, list and scheme-entry lookups. No stored values are rewritten or inferred from the school matrix.

The viewer defaults to an exact PDF preview. Its Download this PDF link points to the same generated Blob URL shown in the viewer, eliminating the separate HTML/PDF appearance mismatch. Reading view retains the responsive lesson and learner-register display, with a clear explanation that it adapts to the screen. Opening the document resolves the registered teaching copy and school letterhead before showing it; stale requests are ignored if the account changes or another open request supersedes them. No document is uploaded to an external converter.

New `LessonPlanPreview.tsx` and `tests/lesson-pci-display.test.tsx` accompany updates to `LessonPlanDocument.tsx`, `SchemesView.tsx` and `PostgresRepositories.ts`. Four new frontend checks and existing rubric/learner/PDF regression checks pass. The backend rubric suite passes 24 tests, including object and JSON-text metadata round trips through all three read paths. Frontend type checking/build and backend build pass. The browser transition fixture also checks that PDF preview and download use the same Blob URL; live browser execution remains blocked by this environment. The local backend must reload the changed repository code for the metadata-reader fix to take effect. No database migration, reset or production deployment was performed.

### Reading format as the standard

At the user's request, Reading view now supersedes the alternate PDF preview. The viewer always renders the readable lesson document with a direct PDF download; no PDF/Reading mode switch or embedded PDF viewer remains. The PDF renderer now follows the reading format: paired identity fields with dotted writing rules, maroon section headings, prose with ruled baselines, and tables only for tabular records. The learner register uses the same Learner / Selected rubric / Evidence & follow-up columns. Saved PCIs, original rubric descriptors, evidence and document serials remain included. Long prose, tables and batches paginate onto A4 pages with serial footers.

Saved lesson-copy PDF and print actions from Records of Work also use this renderer rather than the generic report-table layout. Reading and PDF share the same saved lesson sections and field order; mobile wrapping and A4 pagination naturally differ. Three new tests in `tests/lesson-reading-pdf.test.tsx` verify the always-visible reading format, content/column parity and long-document pagination through the final learner record. Existing PCI, learner-assessment, export and button checks pass, along with type checking and the frontend production build. Live visual comparison remains outstanding under the documented browser restrictions. No database changes are required for this presentation update.

### Lesson identity display correction

Blank Name and Reg. No. fields came from resolving the currently signed-in viewer instead of the document author. Authorized lesson list/detail responses now include the author's name and TSC registration, resolving both historical profile-ID and login-ID ownership through the existing teacher/user repositories. Only the name and registration are exposed; a teacher account from another school cannot supply these fields. Owner lookups are cached within a list request. The new optional user-repository constructor argument is wired through the application container without changing endpoint compatibility or access rules.

Reading and PDF identity fields prefer saved author metadata, then a matching teacher context, and explicitly display Not recorded if unavailable. Older after-class copies may resolve missing identity from the same lesson/owner/class/stream/learning area, while existing historical names and assessment data remain intact. The reading identity grid now uses aligned label/value columns and wrapping values. Saved zero roll values are preserved; current enrolment is not substituted for historical roll counts.

Four backend author tests plus the 24-test rubric suite pass. Three frontend identity tests and existing reading/PDF and saved-assessment tests pass, together with frontend type checking/build and backend build. The local backend must reload to serve the new optional author metadata. No migration, data reset, production access or deployment was performed; browser visual verification remains outstanding.
