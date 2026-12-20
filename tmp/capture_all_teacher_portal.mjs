import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const ROOT = process.cwd();
const SHOT_DIR = path.join(ROOT, 'documentation', 'teacher-manual', 'screenshots');
const MOBILE_DIR = path.join(SHOT_DIR, 'mobile');
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(MOBILE_DIR, { recursive: true });

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9223;
const APP_URL = 'http://localhost:5173';

const SCHOOL_ID = 'school-demo-01';
const USER = {
  id: 'usr-teacher-demo',
  firstName: 'Jane',
  lastName: 'Wanjiku',
  fullName: 'Jane Wanjiku',
  name: 'Jane Wanjiku',
  email: 'jane.wanjiku@graceseeds.demo',
  phone: '+254712345678',
  role: 'TEACHER',
  additionalRoles: [],
  schoolId: SCHOOL_ID,
  employeeNumber: 'EMP-014',
  tscNumber: 'TSC-584920',
  status: 'ACTIVE',
  isActive: true,
  isStaffWithChildren: false,
  school: {
    id: SCHOOL_ID,
    name: 'Grace Seeds School',
    motto: 'The future begins here.',
    logoUrl: '/logo.png',
    email: 'schoolgraceseeds@gmail.com',
    phone: '0745436312',
    address: 'P.O Box 12-40123',
  },
};

const TERMS = [
  { id: 'term-2026-1', name: 'Term 1 - 2026', termNumber: 1, academicYearId: 'ay-2026', year: 2026, status: 'ENDED', isActive: false, startDate: '2026-01-05', endDate: '2026-04-03' },
  { id: 'term-2026-2', name: 'Term 2 - 2026', termNumber: 2, academicYearId: 'ay-2026', year: 2026, status: 'ENDED', isActive: false, startDate: '2026-05-04', endDate: '2026-08-07' },
  { id: 'term-2026-3', name: 'Term 3 - 2026', termNumber: 3, academicYearId: 'ay-2026', year: 2026, status: 'ACTIVE', isActive: true, startDate: '2026-08-24', endDate: '2026-10-23' },
];

const STUDENTS = [
  { id: 'stu-1', admissionNumber: 'GSS-101', firstName: 'Amina', lastName: 'Ochieng', fullName: 'Amina Ochieng', grade: 'GRADE_4', gradeName: 'Grade 4', streamName: 'Alpha', classId: 'cls-g4', streamId: 'str-alpha', gender: 'FEMALE', status: 'ACTIVE', guardianName: 'Mary Ochieng', guardianPhone: '+254700111222', upi: 'UPI-2026-001' },
  { id: 'stu-2', admissionNumber: 'GSS-102', firstName: 'Brian', lastName: 'Kiprop', fullName: 'Brian Kiprop', grade: 'GRADE_4', gradeName: 'Grade 4', streamName: 'Alpha', classId: 'cls-g4', streamId: 'str-alpha', gender: 'MALE', status: 'ACTIVE', guardianName: 'Peter Kiprop', guardianPhone: '+254700222333', upi: 'UPI-2026-002' },
  { id: 'stu-3', admissionNumber: 'GSS-103', firstName: 'Faith', lastName: 'Mutua', fullName: 'Faith Mutua', grade: 'GRADE_4', gradeName: 'Grade 4', streamName: 'Alpha', classId: 'cls-g4', streamId: 'str-alpha', gender: 'FEMALE', status: 'ACTIVE', guardianName: 'Grace Mutua', guardianPhone: '+254700333444', upi: 'UPI-2026-003' },
  { id: 'stu-4', admissionNumber: 'GSS-104', firstName: 'David', lastName: 'Kamau', fullName: 'David Kamau', grade: 'GRADE_4', gradeName: 'Grade 4', streamName: 'Alpha', classId: 'cls-g4', streamId: 'str-alpha', gender: 'MALE', status: 'ACTIVE', guardianName: 'John Kamau', guardianPhone: '+254700444555', upi: 'UPI-2026-004' },
  { id: 'stu-5', admissionNumber: 'GSS-105', firstName: 'Chloe', lastName: 'Nyambura', fullName: 'Chloe Nyambura', grade: 'GRADE_4', gradeName: 'Grade 4', streamName: 'Alpha', classId: 'cls-g4', streamId: 'str-alpha', gender: 'FEMALE', status: 'ACTIVE', guardianName: 'Ruth Nyambura', guardianPhone: '+254700555666', upi: 'UPI-2026-005' },
];

const CLASSES = [
  {
    id: 'cls-g4',
    name: 'Grade 4',
    gradeLevel: 'GRADE_4',
    level: 'GRADE_4',
    capacity: 40,
    streams: [{ id: 'str-alpha', name: 'Alpha', capacity: 40, classTeacherId: USER.id, classTeacher: { id: USER.id, firstName: 'Jane', lastName: 'Wanjiku' } }],
  },
];

const LEARNING_AREAS = [
  { id: 'la-math', name: 'Mathematics', code: 'MATH', gradeLevel: 'GRADE_4', description: 'Numbers, measurement, geometry, and data handling.' },
  { id: 'la-eng', name: 'English', code: 'ENG', gradeLevel: 'GRADE_4', description: 'Listening, speaking, reading, and writing.' },
  { id: 'la-kis', name: 'Kiswahili', code: 'KIS', gradeLevel: 'GRADE_4', description: 'Kusikiliza, kuzungumza, kusoma, na kuandika.' },
  { id: 'la-sci', name: 'Science & Technology', code: 'SCI', gradeLevel: 'GRADE_4', description: 'Living things, matter, energy, and digital literacy.' },
];

function mockResponse(urlStr) {
  const u = new URL(urlStr);
  const p = u.pathname;
  const wrap = (data) => ({ success: true, data });

  if (p.includes('/auth/me') || p.includes('/auth/profile')) return wrap(USER);
  if (p.includes('/auth/refresh')) return wrap({ token: 'demo-token', user: USER });
  if (p.includes('/school-info') || p.includes('/public/school') || p.includes('/schools/current')) return wrap(USER.school);
  if (p.includes('/academic-years')) return wrap([{ id: 'ay-2026', year: 2026, name: '2026', isActive: true, status: 'ACTIVE', terms: TERMS }]);
  if (p.includes('/terms')) return wrap(TERMS);
  if (p.includes('/classes') || p.includes('/grades')) return wrap(CLASSES);
  if (p.includes('/streams')) return wrap(CLASSES[0].streams);
  if (p.includes('/students') || p.includes('/learners')) return wrap(STUDENTS);
  if (p.includes('/learning-areas') || p.includes('/subjects')) return wrap(LEARNING_AREAS);
  if (p.includes('/staff-messages/unread')) return wrap({ unreadCount: 0, count: 0 });
  if (p.includes('/announcements')) return wrap([
    { id: 'ann-1', title: 'End-of-Term 3 Assessment Schedule', body: 'All summative papers run Week 9.', audience: 'ALL', priority: 'HIGH', createdAt: '2026-10-01T08:00:00Z' },
    { id: 'ann-2', title: 'CBC Portfolio Moderation Workshop', body: 'Friday 3:00 PM in Staffroom.', audience: 'STAFF', priority: 'NORMAL', createdAt: '2026-10-05T08:00:00Z' },
  ]);
  if (p.includes('/teacher-profile') || p.includes('/staff/me')) return wrap({ ...USER, subjects: ['Mathematics', 'English'], assignedClassStream: 'Grade 4 Alpha' });
  if (p.includes('/geofence') || p.includes('/geofencing')) return wrap({ latitude: -0.06123, longitude: 34.72123, radiusMeters: 250, clockedIn: false, records: [] });
  if (p.includes('/leave') || p.includes('/staff-leave')) return wrap({ requests: [], balances: { annual: 21, sick: 10, compassionate: 5 }, types: ['ANNUAL', 'SICK', 'COMPASSIONATE', 'MATERNITY'] });
  if (p.includes('/summary') || p.includes('/stats') || p.includes('/dashboard')) return wrap({ totalStudents: 5, totalLearners: 5, presentToday: 0, absentToday: 0, weeklyLessons: 0, totalLessons: 0, schemesCount: 0, lessonPlansCount: 0 });
  if (p.includes('/signature')) return wrap({ configured: false, hasSignature: false, email: USER.email });
  return wrap([]);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url) {
  const res = await fetch(url);
  return res.json();
}

async function run() {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartshule-cdp-'));
  const chrome = spawn(CHROME, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--window-size=1440,900',
    'about:blank',
  ], { stdio: 'ignore' });

  let ws;
  try {
    let target;
    for (let i = 0; i < 40; i++) {
      try {
        const list = await fetchJson(`http://127.0.0.1:${PORT}/json/list`);
        target = list.find((t) => t.type === 'page');
        if (target?.webSocketDebuggerUrl) break;
      } catch {}
      await wait(250);
    }
    if (!target) throw new Error('Could not connect to Chrome CDP');

    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 1;
    const pending = new Map();
    const listeners = [];
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method) {
        for (const fn of listeners) fn(msg);
      }
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const mid = id++;
      pending.set(mid, { res, rej });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Fetch.enable', { patterns: [{ urlPattern: '*/api/v1/*', requestStage: 'Request' }] });

    listeners.push(async (msg) => {
      if (msg.method === 'Fetch.requestPaused') {
        const { requestId, request } = msg.params;
        if (request.method === 'OPTIONS') {
          await send('Fetch.fulfillRequest', {
            requestId,
            responseCode: 204,
            responseHeaders: [
              { name: 'Access-Control-Allow-Origin', value: '*' },
              { name: 'Access-Control-Allow-Headers', value: '*' },
              { name: 'Access-Control-Allow-Methods', value: '*' },
            ],
            body: '',
          }).catch(() => {});
          return;
        }
        const payload = JSON.stringify(mockResponse(request.url));
        await send('Fetch.fulfillRequest', {
          requestId,
          responseCode: 200,
          responseHeaders: [
            { name: 'Content-Type', value: 'application/json' },
            { name: 'Access-Control-Allow-Origin', value: '*' },
          ],
          body: Buffer.from(payload, 'utf8').toString('base64'),
        }).catch(() => {});
      }
    });

    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: `
        localStorage.setItem('smartshule_token', 'demo-jwt-token');
        localStorage.setItem('smartshule_user', ${JSON.stringify(JSON.stringify(USER))});
        localStorage.setItem('user', ${JSON.stringify(JSON.stringify(USER))});
        localStorage.setItem('smartshule_active_term_id', 'term-2026-3');
      `,
    });

    const evalJs = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      return r?.result?.value;
    };

    const waitForReady = async (maxMs = 6000) => {
      const start = Date.now();
      while (Date.now() - start < maxMs) {
        const busy = await evalJs(`document.body.innerText.includes('Loading Module...') || document.fonts.status !== 'loaded'`);
        if (!busy) break;
        await wait(250);
      }
      await wait(450);
    };

    const dismissCookieBanner = async () => {
      await evalJs(`(() => {
        const btns = [...document.querySelectorAll('button')];
        const b = btns.find(x => x.innerText.trim() === 'Accept All' || x.innerText.trim() === 'Essential Only');
        if (b) b.click();
      })()`);
      await wait(250);
    };

    const shot = async (outPath) => {
      await waitForReady(6000);
      await dismissCookieBanner();
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
      console.log('CAPTURED:', path.relative(ROOT, outPath));
    };

    const clickSidebarItem = async (moduleTitle, itemLabel, isMobile = false) => {
      if (isMobile) {
        await evalJs(`(() => {
          const headerBtns = [...document.querySelectorAll('header button')];
          const menuBtn = headerBtns.find(b => b.getAttribute('aria-label')?.toLowerCase().includes('menu') || b.getAttribute('aria-label')?.toLowerCase().includes('sidebar') || b.innerText.trim() === 'menu') || headerBtns[0];
          if (menuBtn) menuBtn.click();
        })()`);
        await wait(350);
      }
      // Always try expanding module accordion if item not visible
      await evalJs(`(() => {
        const getBtns = () => [...document.querySelectorAll('aside button, nav button')];
        const item = getBtns().find(b => b.innerText.toLowerCase().includes(${JSON.stringify(itemLabel.toLowerCase())}));
        if (!item && ${JSON.stringify(moduleTitle)}) {
          const mod = getBtns().find(b => b.innerText.toLowerCase().includes(${JSON.stringify(moduleTitle.toLowerCase())}));
          if (mod) mod.click();
        }
      })()`);
      await wait(350);
      const ok = await evalJs(`(() => {
        const btns = [...document.querySelectorAll('aside button, nav button')];
        const exact = btns.find(b => b.innerText.toLowerCase().replace(/^\\w+\\s+/, '').trim() === ${JSON.stringify(itemLabel.toLowerCase())});
        const partial = btns.find(b => b.innerText.toLowerCase().includes(${JSON.stringify(itemLabel.toLowerCase())}));
        const target = exact || partial;
        if (target) { target.scrollIntoView({ block: 'center' }); target.click(); return target.innerText.replace(/\\n/g, ' ').trim(); }
        return null;
      })()`);
      await waitForReady(6000);
      const bodyTxt = await evalJs(`document.body.innerText.slice(0, 300)`);
      return { ok, isError: (bodyTxt || '').includes('This page could not load') };
    };

    // 1. DESKTOP: Missing & previously-errored screens (1440x900)
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: APP_URL + '/?tab=dashboard' });
    await wait(2500);
    await waitForReady(6000);
    await dismissCookieBanner();

    const DESKTOP_TARGETS = [
      ['18-schemes-of-work.png', 'Curriculum & Timetable', 'Schemes of Work'],
      ['19-lesson-plans.png', 'Curriculum & Timetable', 'Lesson Plans'],
      ['33-staff-leave.png', 'Staff Management', 'Staff Leave'],
      ['36-learner-report-cards.png', 'Learner Profiles', 'CBC Report Cards'],
      ['37-learning-areas.png', 'Curriculum & Timetable', 'Learning Areas'],
      ['38-strands-outcomes.png', 'Curriculum & Timetable', 'Strands & Outcomes'],
      ['39-syllabus-planning.png', 'Curriculum & Timetable', 'Syllabus Planning'],
      ['40-coverage-tracking.png', 'Curriculum & Timetable', 'Coverage Tracking'],
      ['41-visual-cbe.png', 'Digital Diary & Media', 'Visual CBE & Help Desk'],
      ['42-document-serial-center.png', 'Document Verification', 'Document Serial Center'],
    ];

    for (const [fname, mod, label] of DESKTOP_TARGETS) {
      const res = await clickSidebarItem(mod, label, false);
      console.log(`DESKTOP ${fname}: clicked=${res.ok}, err=${res.isError}`);
      await shot(path.join(SHOT_DIR, fname));
    }

    // 2. MOBILE: All remaining teacher portal tabs (390x844 @ 2x)
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await send('Page.navigate', { url: APP_URL + '/?tab=dashboard' });
    await wait(2500);
    await waitForReady(6000);
    await dismissCookieBanner();

    const MOBILE_TARGETS = [
      ['m11-mobile-learner-support.png', 'Learning Support', 'Learner support'],
      ['m12-mobile-learner-profiles.png', 'Learner Profiles', 'Profile'],
      ['m13-mobile-learner-portfolio.png', 'Learner Profiles', 'Portfolio'],
      ['m14-mobile-classes-streams.png', 'Academics & Learners', 'Classes & Streams'],
      ['m15-mobile-geofencing.png', 'Academics & Learners', 'School Geofencing'],
      ['m16-mobile-learners-guardians.png', 'Academics & Learners', 'Learners & Guardians'],
      ['m17-mobile-salary-ack.png', 'Academics & Learners', 'Salary Payment Acknowledgement'],
      ['m18-mobile-staff-leave.png', 'Staff Management', 'Staff Leave'],
      ['m19-mobile-teaching-workspace.png', 'Curriculum & Timetable', 'My Teaching Workspace'],
      ['m20-mobile-learning-areas.png', 'Curriculum & Timetable', 'Learning Areas'],
      ['m21-mobile-strands-outcomes.png', 'Curriculum & Timetable', 'Strands & Outcomes'],
      ['m22-mobile-syllabus-planning.png', 'Curriculum & Timetable', 'Syllabus Planning'],
      ['m23-mobile-schemes-of-work.png', 'Curriculum & Timetable', 'Schemes of Work'],
      ['m24-mobile-lesson-plans.png', 'Curriculum & Timetable', 'Lesson Plans'],
      ['m25-mobile-records-of-work.png', 'Curriculum & Timetable', 'Records of Work'],
      ['m26-mobile-coverage-tracking.png', 'Curriculum & Timetable', 'Coverage Tracking'],
      ['m27-mobile-assessment-tools.png', 'CBE Competencies & Grading', 'Assessment Tools Suite'],
      ['m28-mobile-formative.png', 'CBE Competencies & Grading', 'Formative'],
      ['m29-mobile-broadsheets.png', 'CBE Competencies & Grading', 'Master Broadsheets'],
      ['m30-mobile-analytics.png', 'CBE Competencies & Grading', 'Competency Analytics'],
      ['m31-mobile-report-cards.png', 'CBE Competencies & Grading', 'CBE Report Cards'],
      ['m32-mobile-occurrence-book.png', 'Student Welfare', 'Daily Occurrence Book'],
      ['m33-mobile-discipline-clubs.png', 'Student Welfare', 'Discipline & Clubs'],
      ['m34-mobile-announcements.png', 'Digital Diary & Media', 'Notice Board & Circulars'],
      ['m35-mobile-visual-cbe.png', 'Digital Diary & Media', 'Visual CBE & Help Desk'],
      ['m36-mobile-document-serial.png', 'Document Verification', 'Document Serial Center'],
      ['m37-mobile-digital-signature.png', 'Administration & System', 'My Digital Signature'],
      ['m38-mobile-document-signing.png', 'Administration & System', 'Document Signing Centre'],
    ];

    for (const [fname, mod, label] of MOBILE_TARGETS) {
      const res = await clickSidebarItem(mod, label, true);
      // Ensure drawer closes if still open
      await evalJs(`const close = document.querySelector('aside button[aria-label*="close" i]'); if (close) close.click();`);
      await wait(350);
      console.log(`MOBILE ${fname}: clicked=${res.ok}, err=${res.isError}`);
      await shot(path.join(MOBILE_DIR, fname));
    }

  } finally {
    try { ws?.close(); } catch {}
    chrome.kill();
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

run().catch((err) => { console.error(err); process.exit(1); });
