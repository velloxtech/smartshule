# Calendar-first My Teaching Workspace

The previous workspace dashboard, duplicate heading, six section tabs, summary
cards, workflow explanation, progress panel and long lesson list have been removed.
Existing Syllabus Planning, Schemes of Work, Lesson Plans, Records of Work and
Coverage Tracking remain accessible through their own navigation entries.

The workspace now contains the retained academic year/term/class/stream selectors,
a compact optional learning-area filter, a month calendar and a selected-day agenda.
All readable learning areas for the selected class can be shown together. The
calendar and agenda stack on smaller screens. Maroon remains the main school brand
for headings, actions, today and the selected date.

## Calendar meanings

- Green: actual assigned teaching periods, or submitted/approved actual teaching
  history. This indicates teaching dates, not automatic lesson completion.
- Yellow: published activities affecting the selected class or stream.
- Orange: published school-wide activities, holidays or closures.

Activity ranges, selected classes/streams, affected periods and time ranges are
respected. Full-day activities suppress regular scheduled teaching for that day;
partial-day activities preserve unaffected lessons. When teaching, class activities
and school activities overlap, labelled indicators preserve each meaning. Colours
are accompanied by text labels, a legend and accessible date-button names.
Weekends, dates outside the term, disabled weekdays, breaks and inactive timetables
cannot become normal green teaching days. Existing actual teaching history remains.

Clicking a date opens its activities, teaching times and linked lesson actions in
the side agenda. Approved scheme lessons can open or create a lesson plan and
record/continue teaching. Teaching histories remain expandable. Unfinished and
undated lessons remain in one compact disclosure. Lesson dates and submitted
records remain teacher-confirmed; scheduled dates never complete lessons.

## Data and access

Data comes from the existing school calendar, teacher/class timetable and weekly
scheme APIs. The workspace filters calendar activities to its selected cohort and
uses published events only. Missing or unpublished calendars and API failures are
reported explicitly. Failed data sources do not hide successfully loaded records.
Refresh is manual, on focus, or every five minutes while visible and no editor is
open. No mock records appear in the application.

Teachers use their existing self-only timetable API; supervisors use the authorized
class timetable API. The teacher timetable response gains backward-compatible
class/stream, enabled-day and active-timetable metadata. Existing response rows,
assignment restrictions and backend workflow approval checks remain intact.

## Files

- `components/curriculum/MyTeachingWorkspace.tsx`: calendar workspace, loading,
  agenda and lesson actions.
- New `components/curriculum/TeachingMonthCalendar.tsx`: responsive month calendar.
- New `utils/teachingCalendar.ts`: scope, date, activity and period calculations.
- `components/views/WebSyllabusCoveragePlanView.tsx`: compact workspace integration,
  class context and all-area calendar.
- `components/modals/RecordTeachingSessionModal.tsx`: selected actual date suggestion.
- `src/application/timetables/TimetableUseCases.ts`: compatible timetable metadata.
- New `tests/teaching-calendar.test.tsx` and the existing backend timetable tests.

Frontend file paths above are relative to `Frontend/smartshule/src`.

## Verification

Nine focused calendar tests passed, covering actual timetable dates, term/weekend
bounds, class/stream isolation, full/partial-day events, overlapping scopes, holidays,
disabled/inactive timetables, month/year/leap-day navigation, rescheduling/history
and accessible colour labels. Eight backend timetable permission/move/swap tests
passed, including disabled-day metadata without exposing other teachers' lessons.
Existing school-calendar, syllabus layout and workspace status regressions passed.
Frontend/backend compilation and the frontend production build passed. Button
contrast audit reported zero contrast issues and zero unlabelled controls.

A local Chrome preview was attempted against a static component fixture; Chrome
aborted with `setsockopt: Operation not permitted`. Browser interaction and live
local-database walkthroughs remain outstanding. No screenshots are claimed.

No database migrations, data reset, reseeding or production deployment were done.
