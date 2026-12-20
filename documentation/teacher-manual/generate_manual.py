from pathlib import Path
import shutil
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'documentation' / 'teacher-manual'
SHOTS = OUT / 'screenshots'
SHOTS.mkdir(parents=True, exist_ok=True)

SOURCE_SHOTS = {
    'teacher-login.png': ROOT / 'documentation/teacher-manual/screenshots/02-teacher-login.png',
    'teacher-dashboard.png': ROOT / 'documentation/teacher-manual/screenshots/04b-teacher-dashboard-full.png',
    'attendance-page.png': ROOT / 'documentation/teacher-manual/screenshots/09-daily-attendance.png',
    'attendance-mobile.png': ROOT / 'docs/audits/evidence/after-brave/TEACHER-roll-call-detail-320.png',
    'dashboard-detail.png': ROOT / 'documentation/user-manuals/screenshots/latest_teacher_step_02_dashboard.png',
    'profile.png': ROOT / 'documentation/teacher-manual/screenshots/06-header-profile-menu.png',
    'curriculum.png': ROOT / 'documentation/user-manuals/screenshots/latest_teacher_step_06_scheme.png',
    'records.png': ROOT / 'documentation/user-manuals/screenshots/latest_teacher_step_07_records.png',
    'timetable.png': ROOT / 'documentation/user-manuals/screenshots/latest_teacher_step_08_timetable.png',
    'salary.png': ROOT / 'documentation/user-manuals/screenshots/latest_teacher_step_09_salary.png',
    'formative.png': ROOT / 'documentation/user-manuals/screenshots/latest_teacher_step_04_formative.png',
    'summative.png': ROOT / 'documentation/user-manuals/screenshots/latest_teacher_step_05_summative.png',
}
for name, src in SOURCE_SHOTS.items():
    if src.exists():
        shutil.copy2(src, SHOTS / name)

FEATURES = [
    ('Dashboard', 'Dashboard', 'Teacher dashboard, quick links, current term, roll-call status, curriculum work-plan status, clock-in card, timetable summary, and roster PDF link.'),
    ('Learner Profiles', 'Profile', 'Scoped learner profile view for assigned class/stream.'),
    ('Learner Profiles', 'Portfolio', 'Learner assessment portfolio and evidence view.'),
    ('Learner Profiles', 'CBC Report Cards', 'CBE/CBC report-card view for permitted learners.'),
    ('Learning Support', 'Learner support', 'Learner support register and support forms.'),
    ('Academics & Learners', 'Classes & Streams', 'View assigned class and stream context.'),
    ('Academics & Learners', 'Daily Attendance', 'Mark Present, Absent, Late, Excused, or Sick; save register; download PDF; trigger absentee SMS alerts.'),
    ('Academics & Learners', 'School Geofencing', 'Teacher school-boundary clock-in status and clock-in action.'),
    ('Academics & Learners', 'Learners & Guardians', 'Scoped learner/guardian directory.'),
    ('Academics & Learners', 'Salary Payment Acknowledgement', 'Review salary records, acknowledge receipt, report discrepancy, and view acknowledgement advice.'),
    ('Staff Management', 'My Teacher Profile', 'View profile, permitted self-service edits, submit profile correction requests, and change password.'),
    ('Staff Management', 'Staff Leave', 'View and submit teacher leave information through the available leave workflow.'),
    ('Curriculum & Timetable', 'My Teaching Workspace', 'Teacher workspace for curriculum planning and lesson preparation.'),
    ('Curriculum & Timetable', 'Learning Areas', 'Browse permitted learning areas.'),
    ('Curriculum & Timetable', 'Strands & Outcomes', 'Browse curriculum strands, sub-strands, and outcomes.'),
    ('Curriculum & Timetable', 'Class Timetable', 'View teaching/class timetable and schedule details.'),
    ('Curriculum & Timetable', 'Syllabus Planning', 'Plan syllabus coverage.'),
    ('Curriculum & Timetable', 'Schemes of Work', 'Create and manage schemes of work.'),
    ('Curriculum & Timetable', 'Lesson Plans', 'Create and manage lesson plans.'),
    ('Curriculum & Timetable', 'Records of Work', 'Record and review work completed.'),
    ('Curriculum & Timetable', 'Coverage Tracking', 'Track curriculum/syllabus coverage.'),
    ('CBE Competencies & Grading', 'Assessment Tools Suite', 'Use configured assessment tools and evidence workspace.'),
    ('CBE Competencies & Grading', 'Formative (Continuous / CATs)', 'Enter formative evidence, ratings, and remarks.'),
    ('CBE Competencies & Grading', 'Summative (Terminal Exams)', 'Enter summative/terminal examination marks.'),
    ('CBE Competencies & Grading', 'Master Broadsheets', 'View permitted marks broadsheets.'),
    ('CBE Competencies & Grading', 'Competency Analytics', 'View competency analytics for permitted scope.'),
    ('CBE Competencies & Grading', 'CBE Report Cards', 'View/prepare permitted CBE report-card information.'),
    ('Student Welfare', 'Daily Occurrence Book', 'Record and review daily incidents.'),
    ('Student Welfare', 'Discipline & Clubs', 'Access permitted discipline and clubs workflows.'),
    ('Digital Diary & Media', 'Notice Board & Circulars', 'Read school announcements and circulars.'),
    ('Digital Diary & Media', 'Staff Messages', 'Read and send staff messages through the available messaging interface.'),
    ('Digital Diary & Media', 'Daily Homefun & Communication Diary', 'Create and manage class homefun/communication diary entries.'),
    ('Digital Diary & Media', 'Visual CBE & Help Desk', 'Access visual CBE/help-desk workflow.'),
    ('Document Verification', 'Document Serial Center', 'Use teacher-permitted document serial functions.'),
    ('Administration & System', 'My Digital Signature', 'Manage the teacher digital-signature profile.'),
    ('Administration & System', 'Document Signing Centre', 'Review/sign teacher-permitted documents.'),
]

def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd'); shd.set(qn('w:fill'), fill); tcPr.append(shd)

def set_cell(cell, text, bold=False, color='1F2937', size=9):
    cell.text = ''
    p = cell.paragraphs[0]; p.paragraph_format.space_after = Pt(0)
    r = p.add_run(text); r.bold = bold; r.font.name = 'Aptos'; r.font.size = Pt(size); r.font.color.rgb = RGBColor.from_string(color)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER

def add_page_field(paragraph):
    paragraph.add_run('Page ')
    fld = OxmlElement('w:fldSimple'); fld.set(qn('w:instr'), 'PAGE'); paragraph._p.append(fld)

def image(doc, name, caption, width=6.45):
    path = SHOTS / name
    if not path.exists():
        return
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(path), width=Inches(width))
    p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(caption); r.italic = True; r.font.size = Pt(8); r.font.color.rgb = RGBColor(90,90,90)

def bullets(doc, items):
    for item in items: doc.add_paragraph(item, style='List Bullet')

def steps(doc, items):
    for item in items: doc.add_paragraph(item, style='List Number')

def h(doc, text, level=1):
    doc.add_heading(text, level=level)

def build_docx():
    doc = Document(); sec = doc.sections[0]
    sec.top_margin = Inches(.7); sec.bottom_margin = Inches(.65); sec.left_margin = Inches(.75); sec.right_margin = Inches(.75)
    for s in ['Normal','Title','Heading 1','Heading 2','List Bullet','List Number']:
        st=doc.styles[s]; st.font.name='Aptos'; st._element.rPr.rFonts.set(qn('w:eastAsia'),'Aptos')
    doc.styles['Normal'].font.size=Pt(10); doc.styles['Normal'].paragraph_format.space_after=Pt(5)
    doc.styles['Heading 1'].font.color.rgb=RGBColor(122,28,53); doc.styles['Heading 1'].font.size=Pt(15)
    doc.styles['Heading 2'].font.color.rgb=RGBColor(122,28,53); doc.styles['Heading 2'].font.size=Pt(12)
    doc.styles['Title'].font.color.rgb=RGBColor(122,28,53); doc.styles['Title'].font.size=Pt(24)
    footer=sec.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.RIGHT; footer.add_run('SmartShule Teacher User Manual | '); add_page_field(footer)

    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run('SMARTSHULE'); r.bold=True; r.font.size=Pt(16); r.font.color.rgb=RGBColor(122,28,53)
    p=doc.add_paragraph(style='Title'); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run('Teacher User Manual')
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run('School Management and CBC Performance Tracking System').italic=True
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run('Version 1.0  |  Prepared 20 December 2026').bold=True
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.add_run('Role scope: TEACHER').font.color.rgb=RGBColor(122,28,53)
    image(doc,'teacher-dashboard.png','Figure 1. Teacher dashboard captured from the role-scoped application review.',6.2)
    doc.add_page_break()

    h(doc,'Contents',1)
    contents=['Introduction and scope','System requirements','Accessing SmartShule','Teacher login, logout, and security','Understanding the teacher dashboard','Navigation and role permissions','Assigned classes and learner information','Daily attendance','CBC assessment and marks','Curriculum planning and records of work','Timetable and school calendar access','Communication and welfare records','Teacher profile, leave, and salary acknowledgement','Documents and digital signature','Errors, troubleshooting, and FAQs','Support and assistance']
    for i,x in enumerate(contents,1): doc.add_paragraph(f'{i}. {x}')

    h(doc,'1. Introduction and scope',1)
    doc.add_paragraph('This manual explains the functions exposed to the TEACHER role in the SmartShule web application. It is based on the frontend role definitions, teacher-scoped backend routes, teacher components, and the role-scoped application captures stored with this project. A teacher sees only records permitted by the account, school, current academic year/term, and class or learning-area assignment.')
    doc.add_paragraph('The manual does not describe administrator, bursar, admissions, clinic, or school-leadership actions. Labels can vary slightly by school configuration and active term. Use the exact class, stream, learning area, and date shown on your screen before saving any record.')

    h(doc,'2. System requirements',1)
    bullets(doc,['A supported modern browser such as Google Chrome, Microsoft Edge, or Firefox.','A reliable school network connection to the SmartShule server.','The school-issued teacher username/email and password.','Location permission when using the school geofencing/clock-in function.','A PDF viewer or printer when downloading the attendance register or other permitted documents.'])

    h(doc,'3. Accessing SmartShule',1)
    doc.add_paragraph('For local development, the project currently uses a Vite frontend at http://localhost:5173 and a Node/TypeScript backend at http://localhost:3000. In a deployed school environment, use the URL supplied by the school administrator. Do not use the local address unless you are working in the school development environment.')
    steps(doc,['Open the SmartShule URL in the browser.','Wait for the login page to load completely.','Check that the address is the approved school address before entering credentials.','If the page is blank, refresh once and check the network connection.'])
    image(doc,'teacher-login.png','Figure 2. SmartShule login page from the application capture set.')

    h(doc,'4. Teacher login, logout, and security',1)
    h(doc,'4.1 Sign in',2)
    steps(doc,['Enter your school login identifier in the login field.','Enter your password in the password field.','Select Sign in. The application validates the credentials and loads the role-scoped portal.','Confirm that the dashboard identifies you as a CBC Educator/teacher and that the displayed school and active term are correct.'])
    doc.add_paragraph('The login implementation also exposes a biometric/passkey option when the device and account support it. Use it only on a trusted device that is managed according to school policy.')
    h(doc,'4.2 Sign out',2)
    steps(doc,['Open the account/profile control in the top-right area.','Select Sign Out.','Close the browser or lock the device if it is shared.'])
    h(doc,'4.3 Change password',2)
    steps(doc,['Open My Teacher Profile or the account security/password area.','Enter the current password.','Enter the new password and re-enter it for confirmation.','Submit the change and sign in again if the application requests it.'])
    doc.add_paragraph('Never share passwords, one-time codes, tokens, or screenshots that reveal them. If a password is forgotten, use the school-approved password recovery process or contact the administrator.')
    image(doc,'profile.png','Figure 3. Teacher identity/profile area used to verify the logged-in role.')

    h(doc,'5. Understanding the teacher dashboard',1)
    doc.add_paragraph('The dashboard is the teacher’s daily starting point. The reviewed screen contains a welcome area, active term indicator, quick links, clock-in status, today’s roll-call status, CBC marks summary, curriculum work-plan summary, teaching schedule, and links to the timetable and curriculum workspace.')
    bullets(doc,['Take Roll Call opens the daily attendance workflow.','Upload Marks opens the marks/assessment entry route.','Syllabus Coverage Plan opens curriculum planning.','Work Plan / Lesson Plan opens lesson preparation.','Scheme of Work opens scheme management.','My Timetable opens the teaching schedule.','Occurrence Book opens the daily occurrence workflow.','Edit Profile opens teacher profile actions.'])
    doc.add_paragraph('The dashboard may show “Not marked”, “Partially marked”, “No active plans”, or similar statuses. Treat these as prompts to review the underlying page; do not assume that a dashboard count is saved until the destination page confirms it.')
    image(doc,'teacher-dashboard.png','Figure 4. Teacher dashboard with quick actions and work-area summaries.')

    h(doc,'6. Navigation and role permissions',1)
    doc.add_paragraph('The teacher sidebar is grouped into modules. The exact items discovered for TEACHER are listed below. Items such as User Management, fee collection, payroll processing, admissions, database recovery, and clinic management are not teacher functions and are intentionally excluded.')
    table=doc.add_table(rows=1,cols=3); table.style='Table Grid'; table.alignment=WD_TABLE_ALIGNMENT.CENTER
    for c,t in zip(table.rows[0].cells,['Module','Menu item','Documented teacher use']): shade(c,'7A1C35'); set_cell(c,t,True,'FFFFFF')
    for mod,item,desc in FEATURES:
        cells=table.add_row().cells; set_cell(cells[0],mod); set_cell(cells[1],item,True); set_cell(cells[2],desc)

    h(doc,'7. Assigned classes and learner information',1)
    doc.add_paragraph('Teacher access is assignment-scoped. Use Classes & Streams, Learners & Guardians, Profile, Portfolio, and CBC Report Cards to work with learners available to your account. If a class or stream is missing or wrong, stop and request an assignment correction; do not select another class to work around the issue.')
    steps(doc,['Open Learner Profiles or Academics & Learners from the sidebar.','Select the assigned class/stream when the page provides a selector.','Search or select a learner.','Review the learner profile, portfolio, attendance or report-card information available to the role.','Return to the list before opening another learner so the class context is not lost.'])
    doc.add_paragraph('Actions that change learner data are deliberately limited by the teacher-assignment guard. A 403/forbidden response normally means that the selected learner, class, term, or learning area is outside the current assignment scope.')

    h(doc,'8. Daily attendance',1)
    doc.add_paragraph('Daily Attendance records the roll call for the assigned class/stream. The reviewed interface provides an assigned class/stream control, date field, optional auto-SMS checkbox, summary counts, learner rows, status buttons, and Save marked attendance. It also provides Download Register (PDF) and Trigger Absentee SMS Alerts where enabled.')
    steps(doc,['Open Academics & Learners, then Daily Attendance.','Confirm the assigned class/stream and choose the correct date.','For each learner, select Present, Absent, Late, Excused, or Sick.','Use Mark remaining learners Present only when that is factually correct.','Review the enrolled, present, absent, late, excused, sick, and not-recorded counts.','Select Save marked attendance.','Wait for the success message, then confirm the row status remains after refresh or reopening the date.'])
    doc.add_paragraph('Unmarked learners remain unrecorded. Saving a partially marked register does not make the register complete. Use the date displayed by the school system, not a date copied from an old register.')
    image(doc,'attendance-page.png','Figure 5. Daily attendance register showing the assigned class, date, statuses, counts, and save action.')
    image(doc,'attendance-mobile.png','Figure 6. Responsive attendance rows with the available learner-status buttons.')

    h(doc,'9. CBC assessment and marks',1)
    h(doc,'9.1 Formative assessment',2)
    doc.add_paragraph('Formative (Continuous / CATs) records ongoing evidence. The teacher workflow supports selecting the permitted learner and learning-area context, entering a competency rating, and recording a teacher remark. Assessment Tools Suite and the learner portfolio may provide additional evidence views depending on configuration.')
    steps(doc,['Open CBE Competencies & Grading, then Formative (Continuous / CATs).','Select the permitted class, stream, learner, learning area, strand, and sub-strand where shown.','Choose the rating offered by the school configuration.','Enter a clear, factual teacher remark supported by the learner’s work or observation.','Review the learner and curriculum context.','Select the page’s Save/Submit action and confirm the success message.'])
    image(doc,'formative.png','Figure 7. Formative assessment entry point from the teacher workflow capture set.')
    h(doc,'9.2 Summative/terminal examination marks',2)
    steps(doc,['Open CBE Competencies & Grading, then Summative (Terminal Exams).','Select the academic year, term, examination context, class/stream, and learning area.','Enter each learner mark within the displayed maximum.','Check that the learner, subject, and mark are correct before saving.','Select Save/Commit Marks as provided by the page.','Reopen the marksheet and confirm that the committed values remain.'])
    doc.add_paragraph('Do not document a mark as final merely because it appears in an input field. The completion evidence is the saved/committed status or success message shown by the application.')
    image(doc,'summative.png','Figure 8. Summative assessment route from the teacher workflow capture set.')
    h(doc,'9.3 Broadsheets, analytics, and report cards',2)
    doc.add_paragraph('Master Broadsheets, Competency Analytics, and CBE Report Cards are read/prepare views available to TEACHER, but their data is assignment- and term-scoped. Use the selectors provided, review filters before exporting/printing, and do not assume that a leadership-only class summary is available to a teacher account.')

    h(doc,'10. Curriculum planning and records of work',1)
    doc.add_paragraph('Curriculum & Timetable contains My Teaching Workspace, Learning Areas, Strands & Outcomes, Class Timetable, Syllabus Planning, Schemes of Work, Lesson Plans, Records of Work, and Coverage Tracking. These pages support preparation, lesson documentation, and monitoring of planned versus recorded coverage.')
    steps(doc,['Open My Teaching Workspace to see the teacher’s planning context.','Choose the current year, term, assigned class/stream, and learning area.','Use Syllabus Planning or Schemes of Work to plan coverage.','Use Lesson Plans to create or review a lesson plan.','After teaching, use Records of Work to record what was completed.','Use Coverage Tracking to compare recorded work with planned coverage.','Save each record and verify its status before leaving the page.'])
    doc.add_paragraph('A saved draft, a submitted plan, and an approved plan are different states when the workflow exposes them. Follow the state shown by the page and do not describe a draft as approved.')
    image(doc,'curriculum.png','Figure 9. Curriculum and scheme/lesson-plan entry point from the teacher capture set.')
    image(doc,'records.png','Figure 10. Records-of-work and communication workflow entry point.')

    h(doc,'11. Timetable and school calendar access',1)
    doc.add_paragraph('Class Timetable shows the teaching schedule available to the account. The teacher can use the dashboard timetable card or Curriculum & Timetable > Class Timetable. School Calendar Plan is not included in the ordinary TEACHER menu in the current RBAC definition, so calendar administration is not documented as a teacher action.')
    steps(doc,['Open My Timetable or Class Timetable.','Confirm the day, period, class/stream, room, and learning area.','Compare the timetable with the lesson plan and record-of-work date.','If the timetable is missing or incorrect, report it to the authorised administrator rather than editing an unrelated record.'])
    image(doc,'timetable.png','Figure 11. Timetable entry point and schedule review capture.')

    h(doc,'12. Communication and welfare records',1)
    h(doc,'12.1 Notice Board and staff messages',2)
    steps(doc,['Open Digital Diary & Media.','Use Notice Board & Circulars to read school notices.','Use Staff Messages to review or send staff messages through the available interface.','Check recipients and message content before sending.'])
    h(doc,'12.2 Daily Homefun and Communication Diary',2)
    steps(doc,['Open Daily Homefun & Communication Diary (E-Diary).','Select the permitted class/stream and learning-area context.','Enter the homefun/communication title, instructions or remark, and due date when provided.','Review the audience and date.','Select Save/Publish as offered by the page and confirm the success message.'])
    h(doc,'12.3 Occurrence Book and Discipline & Clubs',2)
    steps(doc,['Open Student Welfare, then Daily Occurrence Book or Discipline & Clubs.','Record only a factual incident or approved activity.','Complete the required date, location, people involved, description, and status fields shown on the form.','Save the entry and retain the displayed reference/status.'])
    doc.add_paragraph('Clinic & Infirmary is not listed as a TEACHER menu item in the current RBAC definition. Do not use or document medical-profile administration as a teacher function.')

    h(doc,'13. Teacher profile, leave, and salary acknowledgement',1)
    h(doc,'13.1 My Teacher Profile',2)
    doc.add_paragraph('My Teacher Profile shows personal, contact, professional, employment, teaching assignment, and emergency-contact sections. The page also exposes permitted profile edits and a profile-correction request workflow.')
    steps(doc,['Open Staff Management > My Teacher Profile.','Review the recorded information.','Use the permitted edit action only for fields the page allows you to change.','For a protected or incorrect field, open Submit Profile Correction Request, enter the accurate value, reason, and supporting document link when required, then submit the request.','Check the request status shown on the page.'])
    h(doc,'13.2 Staff Leave',2)
    steps(doc,['Open Staff Management > Staff Leave.','Review the available leave records or request form.','Enter the required leave type, dates, reason, and supporting information shown by the form.','Submit the request and confirm its status.'])
    h(doc,'13.3 Salary Payment Acknowledgement',2)
    steps(doc,['Open Academics & Learners > Salary Payment Acknowledgement.','Review the month, gross pay, deductions, amount paid, payment method, and payment reference.','Select Acknowledge only when the official payment details are correct.','If there is a discrepancy, open Report Salary Discrepancy, enter the factual reason, and submit it for review.','Open the acknowledgement advice when you need a printable/viewable record.'])
    image(doc,'salary.png','Figure 12. Salary acknowledgement route from the teacher capture set.')

    h(doc,'14. Documents and digital signature',1)
    doc.add_paragraph('Teacher accounts can access Document Serial Center, My Digital Signature, and Document Signing Centre. These are document-control functions, not general administrator functions.')
    steps(doc,['Open Document Verification > Document Serial Center to use the teacher-permitted serial action.','Open Administration & System > My Digital Signature to create or review the signature profile where enabled.','Open Document Signing Centre to review documents awaiting the teacher’s permitted signature.','Read the document context carefully before signing and complete only documents assigned to you.'])

    h(doc,'15. Errors, troubleshooting, and FAQs',1)
    table=doc.add_table(rows=1,cols=2); table.style='Table Grid'
    for c,t in zip(table.rows[0].cells,['Message or problem','What to do']): shade(c,'7A1C35'); set_cell(c,t,True,'FFFFFF')
    for a,b in [('Wrong class/stream or learner','Stop. Ask the administrator to correct the assignment; do not save under another class.'),('403 / Forbidden','Check class, stream, learner, learning area, year, and term. The teacher scope guard may be working correctly.'),('Required field error','Read the field labels, complete every required field, and submit again.'),('Attendance remains unrecorded','Select a status for each learner and use Save marked attendance. Reopen the date to verify.'),('Marks do not appear after saving','Check the row/record status, reopen the marksheet, and contact the authorised reviewer if still missing.'),('Geofence says outside school','Confirm location permission and GPS. Do not bypass the boundary control.'),('No timetable or class shown','Report the missing assignment or timetable configuration to the administrator.'),('Network or server error','Refresh once, check the network, and retry. If repeated, record the time and page name for support.')]:
        cells=table.add_row().cells; set_cell(cells[0],a,True); set_cell(cells[1],b)
    h(doc,'Frequently asked questions',2)
    doc.add_paragraph('Can I change another teacher’s class? No. Teacher access is assignment-scoped. Can I manage fees or users? No; those menus are not part of the TEACHER role. Can I use the parent portal? Only if the account has an additional staff/parent mode and the application exposes it; this manual covers TEACHER mode. Can I delete a saved record? Only when the page explicitly provides a permitted delete action; otherwise contact the authorised reviewer.')

    h(doc,'16. Support and assistance',1)
    doc.add_paragraph('When reporting a problem, provide the page name, class/stream, academic year and term, approximate time, and the exact error message. Do not send passwords, access tokens, learner medical information, or unredacted screenshots. The school administrator or authorised technical support team should investigate role assignments, timetable configuration, and server/API errors.')
    doc.add_paragraph('Inspection note: the repository includes role-scoped teacher captures and audit evidence. A fresh authenticated live walkthrough was not completed in this run because the available browser session was not a teacher test account that could be safely reused without manual sign-in. No production records were changed.')
    doc.core_properties.title='SmartShule Teacher User Manual'; doc.core_properties.subject='Teacher role guide'; doc.core_properties.author='SmartShule documentation'
    path=OUT/'SmartShule_Teacher_User_Manual.docx'; doc.save(path); return path

def build_markdown():
    lines=['# SmartShule Teacher User Manual','', '**Version:** 1.0  \\ **Prepared:** 20 December 2026  \\ **Role:** `TEACHER`','', '> This manual documents the teacher-scoped functionality found in the project source, role definitions, teacher components, routes, and captured teacher UI evidence. It excludes administrator-only features.','', '## Contents','']
    for i,x in enumerate(['Introduction and scope','System requirements','Accessing SmartShule','Teacher login, logout, and security','Understanding the teacher dashboard','Navigation and role permissions','Assigned classes and learner information','Daily attendance','CBC assessment and marks','Curriculum planning and records of work','Timetable and school calendar access','Communication and welfare records','Teacher profile, leave, and salary acknowledgement','Documents and digital signature','Errors, troubleshooting, and FAQs','Support and assistance'],1): lines.append(f'{i}. {x}')
    sections=[
      ('Introduction and scope','Use this guide for the `TEACHER` role. Access is scoped by school, current year/term, class or stream, learner assignment, and learning area.'),
      ('System requirements','Use a current Chrome, Edge, or Firefox browser, a reliable network, school credentials, location permission for geofencing, and a PDF viewer for downloads.'),
      ('Accessing SmartShule','Local development currently uses `http://localhost:5173` for the frontend and `http://localhost:3000` for the backend. Deployed users should use the school URL.'),
      ('Teacher login, logout, and security','Enter the school identifier and password, select Sign in, and verify the teacher role and active term. Use the account control to sign out. My Teacher Profile exposes password change fields for current password, new password, and confirmation. Biometric/passkey login is available when configured.'),
      ('Understanding the teacher dashboard','The dashboard exposes quick actions for roll call, marks, syllabus coverage, work/lesson plans, schemes, timetable, occurrence book, and profile. It also shows clock-in status, attendance status, CBC marks, curriculum work plans, and schedule summaries.'),
      ('Navigation and role permissions','The teacher menu includes learner support; learner profile, portfolio, and CBC report cards; classes/streams, daily attendance, geofencing, learners/guardians, salary acknowledgement; teacher profile and staff leave; teaching workspace, learning areas, strands/outcomes, timetable, syllabus planning, schemes, lesson plans, records of work, coverage tracking; assessment tools, formative, summative, broadsheets, analytics, report cards; daily occurrence book, discipline/clubs; notices, staff messages, E-Diary, Visual CBE/help desk; document serial center, digital signature, and document signing center.'),
      ('Assigned classes and learner information','Open the permitted class/stream, select a learner, and review the profile, portfolio, attendance, or report-card information shown. Stop if the assignment is wrong or missing.'),
      ('Daily attendance','Open Daily Attendance, confirm assigned class/stream and date, select Present/Absent/Late/Excused/Sick for each learner, review counts, select Save marked attendance, and verify the saved state after reopening. Download Register (PDF) and Trigger Absentee SMS Alerts appear where enabled.'),
      ('CBC assessment and marks','Formative assessment records learner, learning area, strand/sub-strand, rating, and teacher remark. Summative assessment records marks for the selected year, term, examination, class, and learning area. Broadsheets, Competency Analytics, and CBE Report Cards are scoped views.'),
      ('Curriculum planning and records of work','Use My Teaching Workspace, Syllabus Planning, Schemes of Work, Lesson Plans, Records of Work, and Coverage Tracking with the correct year, term, class/stream, and learning area. A saved draft is not the same as an approved plan.'),
      ('Timetable and school calendar access','Class Timetable shows day, period, room, class/stream, and learning area. School Calendar Plan is not a normal TEACHER menu item in the current RBAC definition.'),
      ('Communication and welfare records','Notice Board & Circulars, Staff Messages, E-Diary, Daily Occurrence Book, and Discipline & Clubs are teacher-accessible. Clinic & Infirmary is not a TEACHER menu item.'),
      ('Teacher profile, leave, and salary acknowledgement','My Teacher Profile contains personal/contact/professional/employment/assignment/emergency sections, permitted edits, correction requests, and password change. Staff Leave exposes the available leave workflow. Salary acknowledgement supports review, acknowledgement, discrepancy report, and advice view.'),
      ('Documents and digital signature','Teacher-permitted functions include Document Serial Center, My Digital Signature, and Document Signing Centre.'),
      ('Errors, troubleshooting, and FAQs','Wrong class/stream, 403, required-field errors, unrecorded attendance, missing marks, geofence errors, missing timetable, and server/network errors should be handled by checking scope and required fields, retrying once, and contacting authorised support. Never bypass controls.'),
      ('Support and assistance','Report page, class/stream, year/term, time, and exact error. Do not send passwords, tokens, medical information, or unredacted screenshots.')]
    for title,body in sections:
        lines += ['', f'## {title}', '', body]
    lines += ['', '## Screenshot index', '']
    for name in sorted(p.name for p in SHOTS.glob('*.png')): lines.append(f'- [{name}](screenshots/{name})')
    lines += ['', '## Inspection limitations', '', 'A fresh authenticated live walkthrough was not completed in this run because the available browser session was not a dedicated teacher test account that could be safely reused without manual sign-in. The screenshots in this directory are project-held teacher UI/audit captures; no production records were changed.']
    path=OUT/'SmartShule_Teacher_User_Manual.md'; path.write_text('\n'.join(lines),encoding='utf-8'); return path

if __name__=='__main__':
    docx=build_docx(); md=build_markdown(); print(docx); print(md); print(f'Screenshots: {len(list(SHOTS.glob("*.png")))}')
