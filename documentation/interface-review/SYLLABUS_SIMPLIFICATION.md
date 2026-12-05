# Syllabus planning simplification

The screenshot's “Your next step / Record Work” card came from PlanningRoadmap,
which chose a general teaching action based on readiness rather than the page's
planning task. The plan editor also mounted a full teaching-progress recorder.
Both introduced unrelated actions and repeated administrative explanations.

Changes:

- Remove the general next-action card from the syllabus overview.
- Remove the teaching-progress recorder from the coverage editor. Recording
  remains available in the teaching workspace, records and monitoring pages.
- Keep previous-term carry-forward and administrator resolution functionality
  under “Previous-term planning” within the selected subject's editor. Historical
  records and approval rules are retained.
- Reduce the overview banner and context controls, remove nested page padding
  and duplicate headers in the editor. Present assigned subjects before the
  collapsed saved-plan browser.
- Consolidate allocation totals into one compact row, without implying lessons
  have been taught or completed. A missing timetable does not mean full coverage.
- Keep Save coverage visible in the editor action bar; shorten navigation to
  Scheme of Work. Existing unsaved-change protection and draft recovery remain.
- Collapse the repeated teaching sequence and plan-management controls. Existing
  strand cards and outcome editors retain their progressive disclosure.
- Add Undo for the last sequence move/removal. Another type of edit invalidates
  that snapshot, so Undo cannot discard later lesson-count or outcome changes.
- Preserve the restored sidebar colours.

Shneiderman principles applied:

| Principle | Application |
| --- | --- |
| Consistency | Planning actions stay in planning; recording stays in teaching workflows. |
| Universal usability | Existing keyboard controls, visible focus, responsive layouts and large labelled buttons remain. |
| Informative feedback | Concise save, loading, error and allocation states. |
| Closure | Explicit “Coverage saved” confirmation after a successful save. |
| Error prevention | Existing validation, disabled in-flight controls and unsaved-navigation checks remain. |
| Easy reversal | Undo sequence changes; draft recovery remains available. |
| User control | Teachers choose when to open advanced information and move to schemes. |
| Reduced memory load | Selected subject, class and period stay visible; duplicate context and explanations are removed. |

Files: `WebSyllabusCoveragePlanView.tsx`, `TermCoveragePlanner.tsx`,
`PlanningRoadmap.tsx`, new `utils/syllabusPlanning.ts` and
`tests/syllabus-planning-layout.test.tsx` under `Frontend/smartshule`.

Verification: four focused frontend test files cover the overview/editor layout,
source boundaries that keep recording components out of loaded plans, allocation
states, existing subject progress, lesson history and shared button contrast.
Frontend type checking and Vite production build also pass. Browser verification
is still unavailable in this restricted environment (local server listen EPERM),
so no new live-browser screenshot or database-backed walkthrough is claimed.
No database migration or historical-record changes were made.

## Teaching workspace lesson cards

The lesson list now uses a responsive grid with columns based on the available
content width. Cards no longer span the entire desktop workspace. Padding and
vertical gaps are reduced, status badges fit their label height, and history stays
collapsed until needed. Cards retain readable action buttons and become a single
column on narrow screens. Frontend type checking and production build passed.

## Curriculum navigation and delegated content entry

Daily Attendance now belongs to Academics & Learners. Library & Textbooks belongs
to Library & Resources. Existing route IDs and role access remain unchanged.
Curriculum & Timetable now follows this order:

1. My Teaching Workspace
2. Learning Areas
3. Strands & Outcomes
4. School Calendar Plan (authorized school leaders)
5. Class Timetable
6. Syllabus Planning
7. Schemes of Work
8. Lesson Plans
9. Records of Work
10. Coverage Tracking

Learning Areas remains available to assigned teachers and class teachers, scoped
by the existing transport assignment guard. Teachers retain delegated strand and
sub-strand proposal entry for their assigned subjects; existing lower-primary
class-teacher permissions and curriculum review requirements remain in place.
No administrative-only restriction was introduced.

Validation: frontend type checking and production build passed; all 31 existing
teacher assignment, curriculum delegation, promotion and marks-upload tests passed.
Navigation checks verified category placement, ordering, unique route links and
matching menu/route permissions for every supported role.

## Syllabus editor layout revision

The selected learning-area editor now uses a responsive planning canvas instead
of stacked full-width summary/disclosure strips. Desktop layouts place strands
and allocation cards beside a compact plan summary, visible teaching sequence and
collapsed management controls. Mobile layouts stack these sections.

New `CoverageAllocationCard.tsx` displays actual learning outcomes, planned lesson
count and sequence/shared-allocation status. A lone strand opens initially; lesson
allocation, outcome edits, combination/separation, order changes, undo, locking,
draft recovery and existing permissions retain their existing handlers. Save
status is incorporated into the web header. Green highlights the save action and
planned items. The original grey canvas and sidebar colours remain.

The reusable card fixes the old shared-allocation display of sequence number zero:
combined topics display “Shared allocation” and retain read-only shared counts.
Planning estimates never imply taught or completed coverage. Carry-forward history
and deletion remain available under Plan management, including the roadmap for
new unsaved plans.

Verification: five syllabus layout/allocation tests, frontend type checking,
production build and the button contrast audit passed. Populated-card tests check
real field bindings and shared-allocation read-only presentation using fictional
fixtures; the application still loads database records. Browser screenshots remain
unavailable because the environment blocks Chrome socket operations.
