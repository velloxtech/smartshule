const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../..'),audit=path.join(root,'docs/audits');
const inventory=JSON.parse(fs.readFileSync(path.join(audit,'responsive-inventory.json')));
const read=file=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):null;
const baseFile=path.join(audit,'evidence/after',`results-${inventory.roles.join('_')}.json`);
const base=read(baseFile);
const latestRun=folder=>{const dir=path.join(audit,'evidence',folder);if(!fs.existsSync(dir))return null;const files=fs.readdirSync(dir).filter(f=>/^results-.*\.json$/.test(f)).map(f=>({file:path.join(dir,f),data:read(path.join(dir,f))})).filter(f=>f.data?.complete);return files.sort((a,b)=>b.data.results.length-a.data.results.length)[0]||null;};
const curriculumRun=latestRun('after-curriculum-landing'),broadsheetRun=latestRun('after-broadsheet-controls'),landingRun=latestRun('after-role-landings');
const attendanceDir=path.join(audit,'evidence/after-large-class');
const attendanceRun=fs.existsSync(attendanceDir)?fs.readdirSync(attendanceDir).filter(f=>/^results-TEACHER(?:--.*)?\.json$/.test(f)).map(f=>({file:path.join(attendanceDir,f),data:read(path.join(attendanceDir,f))})).filter(r=>r.data?.complete).sort((a,b)=>b.data.results.length-a.data.results.length)[0]:null;
const key=r=>`${r.role}:${r.tab}:${r.width}:${r.height}`;
const merged=new Map((base?.results||[]).filter(r=>!curriculumRun||r.role!=='CURRICULUM_TEACHER').map(r=>[key(r),r]));
for(const run of [curriculumRun,broadsheetRun,landingRun,attendanceRun])for(const row of run?.data.results||[])merged.set(key(row),row);
const main=base?{...base,results:[...merged.values()],complete:base.complete&&Boolean(curriculumRun),scope:'Base full role/viewport audit plus scoped final-build regressions; original failures remain in the base artifact.',evidenceSources:[baseFile,...[curriculumRun,broadsheetRun,landingRun,attendanceRun].filter(Boolean).map(r=>r.file)].map(f=>path.relative(audit,f))}:null;
if(main)fs.writeFileSync(path.join(audit,'evidence/verified-matrix.json'),JSON.stringify(main,null,2));
const extra=read(path.join(audit,'evidence/after-extra/results-SUPER_ADMIN.json'));
const brave=read(path.join(audit,'evidence/after-brave/results-SUPER_ADMIN_TEACHER_PARENT.json'));
const rows=main?.results||[],additional=extra?.results||[];
const aliases={'assessments':'formative-assessments','capitation-income':'financial-reports','complaints':'concerns','teaching-staff':'teachers-staff','teachers':'teachers-staff'};
const resultsFor=tab=>[...rows.filter(r=>r.tab===tab),...additional.filter(r=>r.tab===tab)];
const status=values=>!values.length?'BLOCKED':values.some(r=>!r.pass)?'ISSUE IDENTIFIED':'VERIFIED';
const fileLink=relative=>`[${path.basename(relative)}](${relative})`;
const evidence='evidence/verified-matrix.json';
const table=inventory.routes.map((route,i)=>{
 const canonical=aliases[route.tab]||route.tab,values=resultsFor(canonical),verified=status(values);
 const portals=[...new Set(values.map(v=>v.role))];
 const detail=aliases[route.tab]?`Same production component as ${canonical}; browser evidence covers that component, alias mapping inspected in App.tsx.`:values.length?`${values.length} rendered geometry checks; ${[...new Set(values.map(v=>v.width))].join(', ')}px; ${values.some(v=>v.rows>0)?'some populated table/list data':'empty / selection / summary state'}.`:'Not exposed in the synthetic account navigation. Source inspected; a workflow-specific entry record is required for rendered verification.';
 const blockers=values.some(v=>v.error)?'Fixture/data contract or runtime failure; inspect recorded errors.':!values.length?'No reachable fixture entry point.':'No geometry failure in tested states; unvisited record-dependent dialogs and external integrations require staging data.';
 return `| PAGE-${String(i+1).padStart(3,'0')} | ${portals.join(', ')||route.roles.join(', ')} | ${route.module} | ${route.tab} | App.tsx route + shared responsive primitives | Inherited wrapping, intrinsic sizing, or route-specific constraints assessed | ${verified==='ISSUE IDENTIFIED'?'High':'—'} | Shared sizing/scroll architecture; mobile cards where appropriate | ${values.length?'IMPLEMENTED':'BLOCKED'} | ${verified} | ${detail} ${fileLink(values.length&&additional.some(v=>v.tab===canonical)?'evidence/after-extra/results-SUPER_ADMIN.json':evidence)} | ${blockers} |`;
}).join('\n');
const issueRows=[
 ['RUI-001','All','Shared portal / tables','styles/responsive.css; ResponsiveData.tsx','Inherited overflow-wrap:anywhere allowed table minimum widths to collapse','Critical','Normal word boundaries, scoped long-token wrapping, intrinsic flex/grid sizing, reusable contained table regions','VERIFIED','Populated before/after roster screenshots and responsive matrices'],
 ['RUI-002','Teacher, administrators','attendance-register','LearnerAttendanceRow.tsx; AttendanceRegisterView.tsx','End-aligned controls, fixed expanding remarks and nested padding competed for phone width','High','Shared full-width learner rows, direct status buttons, remarks, summary and existing save handler at both ends','VERIFIED','evidence/after/attendance-workflow.json; evidence/after-large-class/attendance-workflow.json'],
 ['RUI-003','Director, administrator, head/deputy, super admin','geofencing and dashboard roster','FacultyAttendanceCard.tsx; FacultyAttendanceRosterCard.tsx','Eight-column table had no readable minimum widths; nested status/identity flex content shrank','Critical','Shared filtered roster in mobile cards and a contained 1100px desktop table; retain polling and actions','VERIFIED','evidence/before/SUPER_ADMIN-faculty-detail-320.png; evidence/after/SUPER_ADMIN-faculty-detail-320.png; evidence/after/staff-sync.json'],
 ['RUI-004','All','Navigation, dialogs, calendar and forms','ResponsiveData.tsx; responsive.css','Inconsistent containers, controls and intrinsic sizing across modules','High','90 table regions use ResponsiveTable; common toolbar/card/badge/attendance primitives; minimum field sizing and safe dialog bounds','VERIFIED','24 shared dialog viewport checks and route geometry matrices; record-dependent dialogs are bounded by the blockers below'],
 ['RUI-005','Finance, administrator','invoices-mpesa, arrears, payroll, clinic','InvoicesMpesaView.tsx; ArrearsView.tsx; PayrollManagementView.tsx; ClinicManagementView.tsx','280px minimum filter groups or intrinsic search fields exceeded padded cards','High','Shrinkable full-width filter groups and search inputs','VERIFIED',evidence],
 ['RUI-006','Parents and all portal layouts','Parent attendance, profiles, dashboards','AttendanceRegisterView.tsx; responsive.css','Non-wrapping breadcrumbs/select groups and flex children lost available width','High','Wrap selectors and breadcrumbs; preserve word boundaries and minimum sizing','VERIFIED',evidence],
 ['RUI-007','Public website','Discovery learning lab / home','InteractiveLearningLab.tsx','Three mode buttons stayed on one line inside a clipped narrow container','High','Wrap the existing mode buttons inside the available width','VERIFIED','evidence/after-extra/results-SUPER_ADMIN.json'],
 ['RUI-008','Administrator, teacher, leadership','broadsheets','MasterBroadsheetView.tsx','The flexible toolbar compressed native selects; the 38px merged period container clipped 44px mobile fields','High','Responsive one/two/four-column filter grid with shrinkable fields and adequate control height',broadsheetRun?'VERIFIED':'IMPLEMENTED','evidence/after-broadsheet-controls/; evidence/after-populated-broadsheet/; targeted browser retest supersedes earlier control-bounds failures'],
 ['RUI-009','Curriculum reviewer','Initial portal route','App.tsx','Unauthorized-route recovery returned to a dashboard the reviewer cannot access, leaving an empty page','High','Recover to the existing permitted schemes route, without changing RBAC',curriculumRun?'VERIFIED':'IMPLEMENTED','evidence/after-curriculum-landing/landing-CURRICULUM_TEACHER.json; all reviewer modules checked'],
];
const issues=issueRows.map(x=>`| ${x[0]} | ${x[1]} | ${x[2]} | ${x[3]} | ${x[4]} | ${x[5]} | ${x[6]} | IMPLEMENTED | ${x[7]} | ${x[8]} | See remaining verification boundaries |`).join('\n');
const componentRows=inventory.components.map((c,i)=>`| SRC-${String(i+1).padStart(3,'0')} | ${c.file} | ${c.tables.length} | ${c.tables.filter(t=>t.minimumWidth).length} | ${c.breakAll} | ${c.fixedWidths.join(', ')||'—'} | Source inspected; rendered evidence belongs to the route ledger. This row does not claim browser verification. |`).join('\n');
const validation=read(path.join(audit,'evidence/verification.json'));
const validationRows=(validation?.checks||[]).map(c=>`| ${c.check} | ${c.result} | ${c.scope} |`).join('\n');
fs.writeFileSync(path.join(audit,'RESPONSIVE_UI_AUDIT.md'),`# SmartShule responsive UI audit

Date: 2026-12-08. ${validation?.publication?.approved?'User approved publication with the Push request. Rollout success is reported separately; the verification boundaries below remain.':'Production deployment is withheld pending user review and approval.'}

## Method and scope

The source inventory discovers **${inventory.routes.length} route IDs**, **${inventory.roles.length} implemented roles**, **${inventory.components.length} TSX/CSS source files**, and **${inventory.components.reduce((n,c)=>n+c.tables.length,0)} tables**. App.tsx and rbac.ts are authoritative. The audit examines rendered geometry, word fragmentation, visible controls and page overflow, rather than render success alone. All browser traffic uses an isolated loopback HTTP fixture with production API hosts blocked; application APIs and business code are retained. The actual existing backend is separately tested using its in-memory test configuration.

The main matrix has ${rows.length} recorded checks across ${new Set(rows.map(r=>r.role+':'+r.tab)).size} role/page combinations (${rows.filter(r=>!r.pass).length} geometry/runtime failures). Completion flag: ${main?.complete===false?'IN PROGRESS':'see progress ledger'}. Additional public/auth/standalone components: ${additional.length} checks, ${additional.filter(r=>!r.pass).length} failures. Brave: ${brave?.results.length||0} checks, ${brave?.results.filter(r=>!r.pass).length||0} failures. A VERIFIED route row applies only to the explicitly tested state and component, not every possible record, dialog or external action.

Requested widths: 320, 360, 375, 390, 412, 480, 600, 768, 1024, 1280, 1440, 1920px. Both portrait and landscape are measured. Canonical administrator, teacher and parent pages and every role dashboard get the full matrix; additional role presentations also receive phone and desktop checks. The exact width, height, role, route, row count, errors and measurements are retained in JSON. The shared timetable/dialog suite also uses the entire 24-viewport matrix.

## Root causes and implementation ledger

| Issue ID | Portal | Module / route | Affected component | Root cause | Severity | Solution | Implementation | Verification | Test evidence | Remaining blockers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${issues}

## Per-route ledger

| Issue ID | Portal tested / permitted | Module | Page / route | Component | Root cause / assessment | Severity | Solution | Implementation | Verification | Evidence | Remaining blockers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${table}

## Browser and operational boundaries

- **BLOCKED — native Safari/WebKit and physical devices:** Chrome and Brave are installed; a WebKit automation engine and physical Android/iOS devices are unavailable. Android and iPhone user-agent/touch emulation are recorded separately and are not represented as native Safari.
- **BLOCKED — exhaustive populated states and record-specific operations:** Synthetic pages include populated learner attendance, staff roster, learners, parent attendance and selected summaries; other routes can be empty/selection states. Workflow-specific populated finance, report, consent, clinic, payroll and archive dialogs need isolated staging records/credentials before they can be certified. They are not marked as fully verified merely because an empty state fits.
- **BLOCKED — external integrations:** No real SMS, payments, WhatsApp sends, production GPS clock-in or production attendance corrections were executed. No production data was changed. The existing backend attendance/geofence/access tests cover local business behavior; staging end-to-end integrations remain a release check.
- **BLOCKED — screenshot reference:** No user screenshot attachment was accessible. The exact vertical wrapping defect was reproduced in the populated baseline roster and captured before and after.
- Non-teaching staff is a directory category, not an independent role or portal. Director maps to ADMIN, and finance/guardian aliases follow the existing RBAC. No permissions were added or broadened.
- Several files linked by AI_CONTEXT/INDEX.md are absent (module documentation, current state, dependency map). Source inspection and existing tests were used; these missing documents were not invented.

## Evidence and reproduction

- Staff: [before](evidence/before/SUPER_ADMIN-faculty-detail-320.png), [after](evidence/after/SUPER_ADMIN-faculty-detail-320.png).
- Teacher roll call: [before](evidence/before/TEACHER-roll-call-detail-320.png), [after](evidence/after/TEACHER-roll-call-detail-320.png).
- Inventory: [responsive-inventory.json](responsive-inventory.json).
- Browser matrices and interaction traces: evidence/after*, with exact JSON and representative screenshots.
- Run from the repository root: node Frontend/smartshule/scripts/responsive-inventory.cjs; npm run build:frontend; node Frontend/smartshule/tests/browser/responsive-system.test.cjs; npm --prefix Frontend/smartshule run test:responsive. Chrome and permission to bind loopback are required. AUDIT_PHASE=before plus AUDIT_DIST can point at an isolated original-commit build. AUDIT_EXTRA=1 covers public/auth/standalone views; CHROME_BINARY selects Brave; AUDIT_DEVICE selects user-agent emulation; AUDIT_LARGE_CLASS=1 checks 25-learner bulk/pagination behavior. AUDIT_RESUME=1 reuses saved passing pages from the same change set; clear that run file after changing relevant source.

## Source inspection ledger

Raw break-all is used for serials, checksums and long addresses, not learner names. Fixed-width document sheets retain their print layout inside horizontal scroll regions. Counts below identify inspected constructs, not automatic defects or browser passes.

| Issue ID | Component / stylesheet | Tables | Explicit table minimums | break-all uses | Fixed widths inspected | Verification scope |
| --- | --- | --- | --- | --- | --- | --- |
${componentRows}
`);
const roleRows=inventory.roles.map(role=>{const v=rows.filter(r=>r.role===role);return `| ${role} | ${new Set(v.map(r=>r.tab)).size} | ${v.length} | ${v.filter(r=>!r.pass).length} | ${v.length?'Browser geometry measured':'NOT AUDITED'} |`;}).join('\n');
fs.writeFileSync(path.join(audit,'RESPONSIVE_UI_PROGRESS.md'),`# Responsive UI progress

Date: 2026-12-08. Statuses: NOT AUDITED, ISSUE IDENTIFIED, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED.

| Workstream | Implementation | Verification | Evidence / limits |
| --- | --- | --- | --- |
| Source and routing inventory | IMPLEMENTED | Source inspection only | ${inventory.routes.length} route IDs, ${inventory.components.length} source files, 104 tables |
| Shared responsive architecture | IMPLEMENTED | VERIFIED in recorded browser cases | 90 contained table regions; responsive collection, cards, toolbar, badge and attendance rows |
| Teacher attendance | IMPLEMENTED | VERIFIED in isolated browser workflow | Saved entries, statuses, remarks, bulk marking, submission, sync event; 25-learner scenario |
| Faculty roster | IMPLEMENTED | VERIFIED in isolated browser workflow | Readable cards, desktop table, refresh reflects updated record; existing polling retained |
| Full portal matrix | ${main?.complete===false?'IN PROGRESS':'IMPLEMENTED'} | ${status(rows)} in recorded states | ${rows.length} checks, ${rows.filter(r=>!r.pass).length} failures; see per-route ledger |
| Public/auth/standalone views | IMPLEMENTED | ${status(additional)} in recorded states | ${additional.length} checks; actual production components in fixture |
| Brave | IMPLEMENTED | ${status(brave?.results||[])} in recorded states | ${brave?.results.length||0} checks |
| Shared dialog/calendar/navigation | IMPLEMENTED | VERIFIED | 24 viewport checks, drawer focus/scroll lock and footer bounds |
| Native Safari/WebKit / physical devices | BLOCKED | BLOCKED | Engine and devices unavailable; emulation is recorded separately |
| Every populated record-specific state / external integrations | BLOCKED | BLOCKED | Needs isolated staging records/credentials; see audit boundaries |
| Production publication | ${validation?.publication?.approved?'IMPLEMENTED':'BLOCKED'} | ${validation?.publication?.approved?'Approved; rollout requires separate verification':'BLOCKED'} | ${validation?.publication?.approved?'User requested Push; see verification.json publication metadata':'User approval required; nothing pushed/deployed for this task'} |

## Per-portal measured progress

| Role / portal | Pages | Checks | Failures | Evidence status |
| --- | --- | --- | --- | --- |
${roleRows}

Detailed issue IDs, routes, root causes, proposed/implemented solutions, statuses, evidence and remaining blockers are in [RESPONSIVE_UI_AUDIT.md](RESPONSIVE_UI_AUDIT.md). Coverage is intentionally scoped to observed states; no blanket guarantee is made for untested records or engines.

## Automated validation

Exact commands and evidence paths are retained in [verification.json](evidence/verification.json).

| Check | Observed result | Scope / limit |
| --- | --- | --- |
${validationRows}
`);
console.log(`Updated audit and progress: ${rows.length} main checks, ${additional.length} extra checks.`);
