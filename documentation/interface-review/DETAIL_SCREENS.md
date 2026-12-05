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
