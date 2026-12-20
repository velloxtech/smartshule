from pathlib import Path
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.shared import Inches, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "documentation/user-manuals/SmartShule_Teacher_Module_User_Manual.docx"
SHOT = ROOT / "documentation/user-manuals/screenshots"

def shade(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)

def cell_text(cell, text, bold=False, color=None, size=9):
    cell.text = ""
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run(text)
    r.bold = bold
    r.font.name = "Times New Roman"
    r.font.size = Pt(size)
    if color:
        r.font.color.rgb = RGBColor.from_string(color)
    cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER

def page_number(p):
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r = p.add_run("Page ")
    r.font.name = "Times New Roman"
    r.font.size = Pt(8)
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), "PAGE")
    p._p.append(fld)

def heading(doc, text, level=1):
    p = doc.add_paragraph(style=f"Heading {level}")
    p.add_run(text)
    return p

def bullets(doc, items):
    for item in items:
        doc.add_paragraph(item, style="List Bullet")

def numbered(doc, items):
    for item in items:
        doc.add_paragraph(item, style="List Number")

def screenshot(doc, filename, caption):
    path = SHOT / filename
    if not path.exists():
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(path), width=Inches(6.55))
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(caption)
    r.italic = True
    r.font.name = "Times New Roman"
    r.font.size = Pt(9)
    r.font.color.rgb = RGBColor(80, 80, 80)

def step(doc, n, title, purpose, data, actions, image, caption, check):
    heading(doc, f"Step {n}: {title}", 1)
    p = doc.add_paragraph()
    p.add_run("Purpose: ").bold = True
    p.add_run(purpose)
    p = doc.add_paragraph()
    p.add_run("Use this data: ").bold = True
    p.add_run(data)
    numbered(doc, actions)
    p = doc.add_paragraph()
    p.add_run("Confirm before moving on: ").bold = True
    p.add_run(check)
    screenshot(doc, image, caption)

doc = Document()
sec = doc.sections[0]
sec.top_margin = Inches(0.7)
sec.bottom_margin = Inches(0.65)
sec.left_margin = Inches(0.75)
sec.right_margin = Inches(0.75)

for name in ["Normal", "Title", "Subtitle", "Heading 1", "Heading 2", "List Bullet", "List Number"]:
    st = doc.styles[name]
    st.font.name = "Times New Roman"
    st._element.rPr.rFonts.set(qn("w:eastAsia"), "Times New Roman")
doc.styles["Normal"].font.size = Pt(10.5)
doc.styles["Normal"].paragraph_format.line_spacing = 1.08
doc.styles["Normal"].paragraph_format.space_after = Pt(5)
doc.styles["Heading 1"].font.size = Pt(15)
doc.styles["Heading 1"].font.color.rgb = RGBColor(122, 28, 53)
doc.styles["Heading 2"].font.size = Pt(12)
doc.styles["Heading 2"].font.color.rgb = RGBColor(122, 28, 53)
doc.styles["Title"].font.size = Pt(21)
doc.styles["Title"].font.color.rgb = RGBColor(122, 28, 53)
doc.sections[0].footer.paragraphs[0].text = "Grace Seeds School | Teacher Module User Manual"
doc.sections[0].footer.paragraphs[0].runs[0].font.size = Pt(8)
page_number(doc.sections[0].footer.add_paragraph())

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("GRACE SEEDS SCHOOL")
r.bold = True
r.font.name = "Times New Roman"
r.font.size = Pt(14)
r.font.color.rgb = RGBColor(122, 28, 53)
p = doc.add_paragraph(style="Title")
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.add_run("Teacher Module User Manual")
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run("A complete, data-specific guide for CBC educators")
r.italic = True
r.font.size = Pt(12)
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.add_run("Building a Smarter Tomorrow").bold = True
screenshot(doc, "latest_teacher_step_01_identity.png", "Latest teacher dashboard capture with numbered callout: verify the teacher profile and active term.")

heading(doc, "How to use this manual", 1)
doc.add_paragraph("Follow the steps in order during a normal teaching day. The examples use the teacher account and learner data prepared for the teacher workflow so each field can be matched against the screen.")
bullets(doc, [
    "Teacher: Tr. dan Kiyeng",
    "Role: Teacher / CBC educator",
    "Assigned class: Grade 9 - east",
    "Example learner: lama tine, admission number 0130",
    "Academic year: 2026; active term shown in the current screen: Term 3 - 2026 (ENDED).",
])
doc.add_paragraph("Never enter a real learner password, national ID, medical detail, or parent contact into a training example. Use the school-approved account and the learner record assigned to you.")

heading(doc, "Teacher workflow at a glance", 1)
tbl = doc.add_table(rows=1, cols=3)
tbl.style = "Table Grid"
tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
for c, text in zip(tbl.rows[0].cells, ["Order", "Teacher task", "Successful result"]):
    shade(c, "7A1C35")
    cell_text(c, text, True, "FFFFFF")
for row in [
    ("1", "Sign in and verify profile", "Dashboard shows CBC Educator and TSC number."),
    ("2", "Take attendance", "Each learner status is saved."),
    ("3", "Record formative evidence", "Rating and teacher remark are saved."),
    ("4", "Enter summative marks", "Scores are committed and rubric levels are visible."),
    ("5", "Prepare schemes and lesson plans", "Plan is saved and submitted for review."),
    ("6", "Publish homefun and maintain records", "Correct class receives the communication."),
    ("7", "Review operations and acknowledgement", "Teacher records remain complete and auditable."),
]:
    cells = tbl.add_row().cells
    for c, text in zip(cells, row):
        cell_text(c, text)

step(doc, 1, "Sign in and verify the teacher identity",
     "Start each session with the correct school account and confirm that the portal has loaded the teacher role.",
     "Tr. dan Kiyeng; CBC Educator; active term: Term 3 - 2026 (ENDED).",
     [
         "Open the Grace Seeds School portal and choose School Portal Login.",
         "Enter the school-issued teacher login ID.",
         "Enter the confidential school-issued password.",
         "Select Sign In and wait for the dashboard.",
         "Check the upper-right profile badge and confirm that it is your teacher account.",
         "Confirm that the greeting identifies Tr. dan Kiyeng and that the active term reads Term 3 - 2026.",
     ], "latest_teacher_step_01_identity.png", "Figure 1. Latest teacher dashboard: identity and active-term callout.",
     "The teacher identity and active term are visible before any learner record is opened.")

step(doc, 2, "Read the dashboard and assigned teaching context",
     "Use the dashboard as the daily command centre before marking or publishing anything.",
     "Assigned class: Grade 9 - east; teacher: Tr. dan Kiyeng; active term: Term 3 - 2026.",
     [
         "Read the welcome panel and confirm your name.",
         "Review the active academic year and term in the top bar.",
         "Check the assigned class and subject. The current system shows Grade 9 · east. If it is missing or incorrect, stop and ask the Headteacher or administrator to correct it.",
         "Use only the quick actions allowed for your teacher role.",
         "Check the geofence clock-in status. If the portal reports that you are outside the school boundary, refresh GPS or contact the administrator.",
     ], "latest_teacher_step_02_dashboard.png", "Figure 2. Latest daily dashboard review with numbered callouts.",
     "Never save an attendance, mark, or plan under an incorrect class.")

step(doc, 3, "Mark the daily attendance register",
     "Record the morning register for the assigned class and preserve an accurate attendance trail.",
     "Class: Grade 9 - east; learner example: lama tine, 0130; example status: PRESENT.",
     [
         "Select Take Roll Call or open Daily Attendance.",
         "Choose Grade 9 and the east stream. Confirm Grade 9 - east is displayed.",
         "Confirm the date is the actual teaching date; the current system date is 19 December 2026.",
         "Find lama tine, admission number 0130.",
         "Choose PRESENT, ABSENT, LATE, or EXCUSED according to the actual register.",
         "Review every row so no learner has an accidental status.",
         "Select Save Attendance Register.",
         "Wait for the saved confirmation, then refresh or reopen the register to confirm persistence.",
     ], "latest_teacher_step_03_attendance.png", "Figure 3. Latest attendance register with numbered callouts.",
     "The register is not complete until the save confirmation appears and the values remain after refresh.")

step(doc, 4, "Record a formative CBC assessment",
     "Capture evidence from daily learning rather than only recording a score.",
     "lama tine; Language Activities; Listening and Speaking; Polite Language; rating EE; remark: Demonstrates outstanding vocabulary and polite conversational skills.",
     [
         "Open Formative Assessments or Formative (Continuous / CATs).",
         "Choose Grade 9 - east and lama tine.",
         "Select Language Activities.",
         "Select Listening and Speaking and Polite Language.",
         "Choose EE, ME, AE, or BE. For this example choose EE.",
         "Enter the remark: Demonstrates outstanding vocabulary and polite conversational skills.",
         "Review learner, learning area, strand, sub-strand, rating, and remark.",
         "Select Save Formative Record and confirm the success message.",
     ], "latest_teacher_step_04_formative.png", "Figure 4. Latest dashboard entry point for formative evaluation.",
     "A rating without a meaningful remark is incomplete evidence.")

step(doc, 5, "Enter and verify summative examination marks",
     "Enter marks accurately and confirm that the committed record is visible after saving.",
     "2026; Term 3; Grade 9 - east; sample scores: Language Activities 88, Mathematics 78, Environmental Activities 92, Christian Religious Education 85.",
     [
         "Open Summative Assessments or Summative (Terminal Exams).",
         "Select academic year 2026 and the active term.",
         "Choose the school-approved examination type.",
         "Choose Grade 9 - east and the relevant learning area.",
         "Enter the learner score. Use 88, 78, 92, and 85 for the worked examples.",
         "Check the maximum score is 100 and no mark is below zero or above the maximum.",
         "Select Save or Commit Marks.",
         "Confirm each row changes from DRAFT to SAVED or the equivalent committed status.",
         "Close and reopen the marksheet. The saved scores must reappear exactly as entered.",
     ], "latest_teacher_step_05_summative.png", "Figure 5. Latest dashboard entry point for summative marks.",
     "A success toast plus a saved row status is the completion evidence.")

step(doc, 6, "Create a scheme of work or lesson plan",
     "Prepare the lesson before teaching and submit it through the school review workflow.",
     "Grade 9 - east; Mathematics; Numbers; Addition with Regrouping; outcome: Learners accurately solve double-digit addition problems with regrouping.",
     [
         "Open Schemes of Work and Lesson Plans under Curriculum & Timetable.",
         "Choose 2026, the active term Term 3, Grade 9 - east, and Mathematics.",
         "Enter the week and lesson number from the school timetable.",
         "Select Numbers and Addition with Regrouping.",
         "Enter the observable learning outcome supplied above.",
         "Add learning activities, resources, and an assessment method.",
         "Save the draft and review class, subject, strand, date, and outcome.",
         "Submit the completed plan for the authorised reviewer when Submit is available.",
     ], "latest_teacher_step_06_scheme.png", "Figure 6. Latest dashboard entry points for schemes and lesson plans.",
     "A saved draft is not the same as an approved plan.")

step(doc, 7, "Record work completed and publish homefun",
     "Close the teaching loop by documenting what was taught and communicating the next learner activity.",
     "Grade 9 - east; Mathematics; title: Multiplication Tables & Word Problems; instructions: Complete Exercise 4 on Page 32 of Oxford Growing in Christ Workbook. Practice 3x and 4x tables; due date: 20 December 2026.",
     [
         "Open Records of Work and select the correct Grade 9 - east lesson.",
         "Enter the actual date taught, content covered, and learner-understanding reflection.",
         "Save the record and confirm its status.",
         "Open Daily Homefun & Communication Diary.",
         "Select Grade 9 - east and Mathematics.",
         "Enter the title and instructions above.",
         "Set the due date to 20 December 2026.",
         "Review the class and due date, then select Publish to Parents.",
     ], "latest_teacher_step_07_records.png", "Figure 7. Latest dashboard entry points for work plans and diary communication.",
     "Verify the audience before publishing; never publish a Grade 3 task to the whole school by mistake.")

step(doc, 8, "Review the timetable and daily operational records",
     "Use timetable and teacher records to prevent clashes and keep the school record current.",
     "Teacher: Tr. dan Kiyeng; assigned class: Grade 9 - east; lesson context: Mathematics.",
     [
         "Open Curriculum & Timetable and select the permitted teacher or class view.",
         "Check the day, period, room, stream, and learning area for each lesson.",
         "Compare the timetable with the lesson plan and record-of-work date.",
         "Use occurrence or welfare records only for actual incidents and enter factual notes.",
         "Save each record and confirm its status before leaving.",
     ], "latest_teacher_step_08_timetable.png", "Figure 8. Latest dashboard timetable and schedule callouts.",
     "Timetable, lesson plan, and record-of-work dates should agree.")

step(doc, 9, "Acknowledge a salary payment when instructed",
     "Complete the teacher acknowledgement trail without changing the payment itself.",
     "Teacher: Tr. dan Kiyeng; use the month, year, net amount, channel, and reference shown on the official school record.",
     [
         "Open Salary Payment Acknowledgement from the teacher menu or dashboard card.",
         "Read month, year, net amount, payment channel, and reference.",
         "Compare the details with the official school communication or payslip.",
         "Select Confirm & Acknowledge Receipt only when the details are correct.",
         "Confirm the timestamp and acknowledgement status are displayed.",
     ], "latest_teacher_step_09_salary.png", "Figure 9. Latest attendance-screen navigation callout for salary acknowledgement.",
     "Acknowledgement confirms review; it does not edit the payroll amount.")

heading(doc, "Teacher data-quality checklist", 1)
bullets(doc, [
    "The selected class is Grade 9 - east before attendance, marks, schemes, records of work, or homefun are saved.",
    "lama tine and 0130 are used only as the approved example learner.",
    "Formative evidence includes both a rating and a useful remark.",
    "Summative marks are checked against the maximum score and reopened after saving.",
    "Published homefun has the correct class, subject, instructions, and due date.",
    "A saved draft is not described as approved until the authorised reviewer approves it.",
    "Finance, user management, and administrator approvals belong to authorised staff roles.",
])

heading(doc, "Troubleshooting", 1)
tr = doc.add_table(rows=1, cols=2)
tr.style = "Table Grid"
for c, text in zip(tr.rows[0].cells, ["Problem", "Action"]):
    shade(c, "7A1C35")
    cell_text(c, text, True, "FFFFFF")
for a, b in [
    ("Wrong class or subject", "Stop the entry and ask the Headteacher or administrator to correct the assignment."),
    ("Save returns an error", "Check required fields, active term, learner, and network connection. Reopen before trying again."),
    ("Marks disappear", "Reopen the marksheet and check the row status. If it is still Draft, save and commit again."),
    ("Geofence says outside school", "Refresh GPS and check location permission. Do not bypass the boundary control."),
    ("Parents cannot see homefun", "Confirm that it was published to the correct class and has a valid due date."),
]:
    cells = tr.add_row().cells
    cell_text(cells[0], a, True)
    cell_text(cells[1], b)

heading(doc, "Completion standard", 1)
doc.add_paragraph("A teacher workflow is complete only when the correct class and learner data were used, the record was saved or submitted, and the saved status was checked. Keep the school account secure and sign out when the device is shared.")
doc.core_properties.title = "SmartShule Teacher Module User Manual"
doc.core_properties.subject = "Step-by-step teacher module instructions with workflow screenshots"
doc.core_properties.author = "Grace Seeds School"
doc.save(OUT)
print(OUT)

