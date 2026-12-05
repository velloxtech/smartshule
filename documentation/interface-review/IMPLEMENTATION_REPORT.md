# Teacher and administration interface review — 4 December 2026

## Scope and findings

This first pass covers the shared shell, learner register, director dashboard,
super-administrator school overview and My Teaching Workspace. Specific additional
pages and examples of missing data have been requested from the user.

Confirmed source-level problems:

- The school overview read nonexistent top-level analytics totals instead of
  `counts.totalStudents`, `counts.totalTeachers` and `finance.totalCollected`.
  Real API results consequently appeared as zero learners, staff and collections.
- The overview claimed eight active accounts, displayed illustrative account
  handles, and asserted zero downtime without querying account or uptime data.
- Failed learner fetches cleared the displayed register, suggesting an empty
  school. Parent learner loading had two inconsistent mappings, including a
  fabricated fallback phone, class and perfect attendance.
- Same-scope refreshes and dashboard filter changes could resolve out of order.
  Dashboard selectors also triggered duplicate requests; attendance events from
  another date could overwrite the currently selected date.
- The teaching workspace's manual Retry bypassed loading/error state handling.
  A successful response could leave the error displayed, and refresh responses
  were not guarded against scope changes.
- The interface used a dark gray canvas, salmon sidebar and uniformly burgundy
  emphasis. Shared small buttons and invisible keyboard focus hurt usability.
  The previous styling migration could also replace deliberate green accents.

## Changes

- Use the actual analytics response for overview counts and collected fees, with
  a compatibility fallback for older response shapes. Unknown values stay
  unavailable; genuine zeros remain zeros.
- Replace invented account/activity claims with a collapsed role guide. Turn
  quick navigation cards into keyboard-accessible buttons and simplify overview
  headings and descriptions.
- Add a shared loading/error notice with Retry, including an explicit distinction
  between unavailable records and an empty database. Retain previously loaded
  learner rows after failed refreshes, and show a loading/unavailable state in
  an empty register instead of prompting teachers to create replacement records.
- Use one parent learner mapping and remove fabricated class/contact/attendance
  defaults from that path. API and school/role restrictions remain in place.
- Guard roster, dashboard and teaching-workspace requests against obsolete
  responses. Remove duplicate selector fetches and ignore attendance events for
  another displayed date. Failed attendance requests no longer show a chart of
  apparently unmarked registers. Keep reporting period selectors available while
  refreshing dashboard data.
- Use the same workspace loader for initial load, refresh and Retry; reset lesson
  dialogs on scope changes. Lesson plan creation retains the chosen lesson date.
- Add forest green positive actions/progress,
  white cards, a lighter canvas and 44px shared buttons with readable text.
  Following user feedback, restore the original salmon sidebar and burgundy
  navigation states; keep sidebar keyboard focus burgundy. Retain distinct
  warning/error states.
- Add visible keyboard focus and reduced-motion support. Preserve intentional
  green/emerald/teal styles in the old optional styling migration.

## Files

Frontend implementation:

- `src/App.tsx`
- `src/index.css`
- `src/components/common/DataLoadNotice.tsx`
- `src/components/views/StudentsView.tsx`
- `src/components/views/DashboardView.tsx`
- `src/components/views/SuperAdminDashboardView.tsx`
- `src/components/curriculum/MyTeachingWorkspace.tsx`
- `src/utils/pageData.ts`
- `src/utils/dashboardMetrics.ts`

Tests: `page-data.test.tsx`, `dashboard-metrics.test.ts`,
`school-overview.test.tsx`, `learner-directory.test.tsx`,
`button-visibility.test.ts` under `Frontend/smartshule/tests`.
Tooling: `scripts/interface/standardize-web-theme.cjs`.

## Validation and limits

Seven focused frontend test files pass: analytics response compatibility, missing
versus zero metrics, response order and invalidation, actual empty versus failed
lists, accessible loading/error notices, learner filtering/pagination/rendering,
shared button foreground/background contrast (including normal, hover, focus,
active and disabled green actions), overview navigation, teaching progress and
attendance interpretation. Frontend TypeScript validation and Vite build pass.

The existing portal browser suite could not start: this execution environment
rejects `listen 127.0.0.1` with EPERM. No successful browser walkthrough,
authenticated database verification or screenshots are claimed. Those checks
must run on the user's local installation, using the seeded database and the
actual roles. Test fixtures exercise contracts only and are not installed as
substitutes for database records.

A remaining local-lab issue found during review is that the browser network fence
blocks the externally hosted Google icon/type fonts referenced by index.html.
Offline font assets should be bundled before claiming full offline visual parity.
Unreviewed modules and any user-specific missing-data examples remain outside
this first pass.

## Data and release status

No database/schema migration or record modification is required. Existing local
seeder fixes and its package lock were left intact. These interface changes are
local; this review did not push or deploy them or access production school data.
