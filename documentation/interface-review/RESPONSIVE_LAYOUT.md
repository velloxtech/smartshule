# Responsive portal layout

The authenticated portal now uses shared device-aware styles. Maroon remains the primary colour, green remains an accent, and the gray canvas and salmon sidebar are preserved. No backend, database or permission changes are required for this work.

## Behaviour

- Below 1280px, navigation is a drawer so tablets retain their content width. Opening it locks background scrolling, moves keyboard focus into navigation and supports Escape. Closing it restores focus. Closed navigation is inert.
- At 1280px and above, the sidebar is docked and retains its existing compact mode. Main content and archive routes use the same breakpoint.
- Below 768px, the header is compact. Search and CBE help remain available from the account menu. Open menus stay within the viewport and scroll internally. Search supports an explicit close action and Escape.
- Below 640px, form and dialog grids stack into one column. Calendar grids keep their seven-day structure. Form controls use readable text; touch controls have a 44px minimum height on coarse pointer devices.
- Shared dialogs use the visible viewport height, scrolling bodies and wrapping action footers. Safe-area insets accommodate mobile displays. Desktop dialog width limits remain intact.
- Wide tables scroll within their panels. Twenty previously unwrapped tables in eleven components received keyboard-focusable scroll containers, including fee, invoice, assessment, occurrence and curriculum detail screens. An AST audit found all 96 non-document component tables inside horizontal scroll containers.
- Scroll containers become `display: contents` when printing. Document, letterhead, print and landing components were excluded from the automatic table changes. Financial data and export behaviour are unchanged.

### Class roster follow-up

The teacher dashboard roster needed its own responsive presentation: a scroll container alone allowed the seven-column table to shrink until text wrapped one character per line. `TeacherLearnerRoster.tsx` now renders compact learner rows below 768px with Grade and Profile actions and expandable guardian/identifier details. At wider sizes it renders a table with a 960px minimum width inside a horizontal scroll region. Contact numbers and identifiers remain on one line in the table; names retain usable space. The dashboard continues to supply the same authorized students and existing action callbacks. The PDF export remains unchanged. Two rendering tests cover data, accessible actions, optional values and escaping; the viewport harness also checks mobile learner-name width.

### Timetable follow-up

Below 768px, `TimetableView` defaults to `TimetableDayAgenda`: choose an enabled teaching day and read each lesson's full learning area, actual start/end time, teacher and room. Class view also shows free periods and breaks. Personal teacher view shows assigned sessions. Disabled days are excluded, additional scheduled days remain reachable, and multiple lessons sharing a period number are retained. Existing permission checks control Add/Edit actions; the existing slot editor and backend authorization remain in use. A Day/Week toggle allows mobile users to open the full weekly grid when needed. Tablets and laptops keep the weekly grid in a labelled scroll region. The large letterhead is hidden on phones and retained for larger screens and printing. Print and PDF code paths are unchanged, and the weekly grid is explicitly visible in print regardless of the mobile selection.

`tests/timetable-agenda.test.tsx` adds five checks covering day selection data, actual session times, multiple sessions, extra periods, free periods/breaks, read-only parent behaviour, edit restrictions and loading. Type checking, production build and the button contrast audit are also required. Visual verification remains subject to the browser restriction described below.

## Main files

- `Frontend/smartshule/src/styles/responsive.css` and its import in `src/index.css`.
- `src/App.tsx`, `src/components/Header.tsx`, `src/components/Sidebar.tsx`, `src/hooks/useNavigationDrawer.ts`.
- `src/components/views/StandaloneArchivedRecordsPage.tsx`.
- Table wrappers in CreateFeeStructureModal, FeeCreditReceiptModal, FeeStatementModal, FinancialSegmentReportModal, GenerateInvoicesModal, InvoiceDetailsModal, StationeryRequirementsModal, UploadMarksModal, ViewCurriculumTrackerModal, OccurrenceBookView and StudentFeeCheckerView.
- `tests/browser/responsive-portal.fixture.tsx`, `tests/browser/responsive-portal.test.cjs` and the `test:responsive` package command.

## Verification

Type checking, production build, the button accessibility/contrast audit, grade selector checks, five learner support checks and four school letterhead/export checks passed. The table containment audit passed for 96 tables.

The new browser harness bundles the real header, sidebar and timetable editor with synthetic presentation fixtures. It checks 320×640, 390×844, 768×1024, 1024×768, 1366×768 and 1920×1080 for page overflow, header bounds, drawer focus/scroll locking and dialog bounds. It uses a loopback server only and blocks known production hosts. It does not seed or connect to a database.

Browser assertions could not execute in this restricted environment: opening the loopback test server failed with `listen EPERM: operation not permitted 127.0.0.1`. Full visual verification across every page and real touch devices remains outstanding. No screenshots or viewport passes are claimed.

Run locally from `Frontend/smartshule`:

```sh
npm run build
npm run test:responsive
```

Set `CHROME_BINARY` to the installed Chromium/Chrome executable if needed. Set `RESPONSIVE_SCREENSHOT_DIR` to a local directory to save timetable editor screenshots at each test size. Also inspect populated teacher, parent, finance and administration pages on actual devices, including landscape orientation, long names, large font settings and print previews.
