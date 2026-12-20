# SmartShule School Management System
# Teacher User Manual — Desktop Edition

**Role:** Teacher (`TEACHER` — *CBC Educator*)  
**School Portal:** SmartShule / Grace Seeds School  
**Version:** 1.2 (Desktop Edition with Callout Arrows)  
**Date of Preparation:** December 20, 2026  
**Target Audience:** Classroom Teachers, Subject Teachers, and CBC Educators  

> **Privacy & Demo Data Notice:** Screenshots of authenticated teacher screens in this manual were captured from the actual SmartShule web application using a dedicated synthetic demo teacher account (*Jane Wanjiku*, *Grade 4 Alpha*) and fictional learner records. No real student data, passwords, tokens, or confidential school records are exposed.

---

## Table of Contents

1. Cover Page
2. Table of Contents
3. Introduction to the System
4. System Requirements
5. Accessing the System
6. Teacher Login and Logout
7. Understanding the Teacher Dashboard
8. Navigating the Teacher Interface
9. Managing Assigned Classes & Learners
10. Viewing Student Profiles, Portfolios & Learning Support
11. Recording Daily Student Attendance
12. Staff Geofence Clock-In
13. Managing Homefun & Daily Assignments (E-Diary)
14. Entering Formative Assessments (Continuous / CATs)
15. Entering Summative Assessments (Terminal Exams)
16. Assessment Tools Suite & Master Broadsheets
17. Competency Analytics & CBC Report Cards
18. Viewing the Teaching Timetable & Curriculum Planning
19. Communication, Notices & Staff Messages
20. Student Welfare (Occurrence Book & Discipline / Clubs)
21. Managing Teacher Profile & Correction Requests
22. Changing Passwords & Account Security
23. Staff Leave, Salary Acknowledgement & Document Signing
24. Common Errors and Troubleshooting
25. Frequently Asked Questions
26. Support and Assistance

---

## 3. Introduction to the System

**SmartShule** is a web-based School Management and Competency-Based Curriculum (**CBC / CBE**) tracking system designed to help teachers manage their daily classroom responsibilities accurately and efficiently.

As a teacher (**CBC Educator**), you can use SmartShule to:

- View your assigned classes, streams, and learners.
- Record and download daily learner attendance registers.
- Clock in at school using location verification (School Geofencing).
- Plan and track curriculum delivery (Syllabus Planning, Schemes of Work, Lesson Plans, and Records of Work).
- Enter continuous/formative assessments (CATs) and terminal/summative examination marks.
- View Master Broadsheets, Competency Analytics, and CBC Report Cards for your permitted classes and subjects.
- Post daily homefun and communicate with parents/guardians through the E-Diary.
- Read school notices and exchange messages with fellow staff members.
- Record daily occurrences and learner discipline or club notes.
- Update your contact details, request corrections to official HR/TSC records, submit staff leave requests, acknowledge salary payments, manage your digital signature, and change your password.

> **Important Role Boundary:** SmartShule enforces strict role-based access control. Administrator-only modules — such as Admissions & Enrolment, Finance & Fee Collection, Payroll Processing, Stores & Inventory, User Management, Database Backups, System Audit Logs, Clinic & Infirmary, and WhatsApp Parent Desk — are **not** available to standard Teacher accounts.

---

## 4. System Requirements

To use SmartShule smoothly, ensure you have:

- **Device:** Desktop computer, laptop, tablet, or smartphone.
- **Browser:** Up-to-date Google Chrome, Microsoft Edge, Mozilla Firefox, or Safari.
- **Internet Connection:** Stable broadband or mobile data connection.
- **Optional Permissions:**
  - **Location (GPS):** Required only when using the **School Geofencing** clock-in feature.
  - **Passkey / Biometrics:** Optional, for faster sign-in on devices with fingerprint, Face ID, or Windows Hello support.

---

## 5. Accessing the System

1. Open your web browser.
2. Navigate to the SmartShule school web address provided by your school administrator (for local testing, `http://localhost:5173/`).
3. On the school landing page, click **Sign In** (or **Portal Login**) to open the login screen.

![SmartShule School Landing Page](screenshots/annotated/01-landing-page.png)
*Figure 5.1: SmartShule public school landing page — Arrow 1: Sign In button (top right), Arrow 2: School Portal Login button.*

---

## 6. Teacher Login and Logout

### 6.1 Signing In

1. Go to the **Sign in** screen.
2. Enter your **Phone number or email** registered with the school.
3. Enter your **Password**.
   - Click the **eye icon** inside the password field if you want to briefly view what you typed.
4. Click the maroon **Sign in** button.
5. *(Optional)* If you have previously registered a passkey or biometric device on this computer or phone, you may click **Sign in with a passkey**.

![Teacher Login Screen](screenshots/annotated/02-teacher-login.png)
*Figure 6.1: SmartShule Teacher Sign in page (1: Phone/Email, 2: Password, 3: Forgot password, 4: Sign in, 5: Passkey).*

> **Warning:** Never share your password with anyone, including learners or colleagues. Always sign out when using a shared staffroom computer.

### 6.2 Forgot Your Password?

1. On the **Sign in** screen, click **Forgot password?**.
2. Enter your registered email address and follow the on-screen instructions to request a reset code or link.
3. Enter the verification code and create a new password, then return to sign in.

![Forgot Password Screen](screenshots/03-forgot-password.png)
*Figure 6.2: Self-service password reset request screen.*

### 6.3 Signing Out

1. Click your **name/initials** in the top-right header bar to open the profile menu, OR scroll to the bottom of the left sidebar.
2. Click **Sign Out**.
3. You will be returned to the login/landing screen safely.

---

## 7. Understanding the Teacher Dashboard

Immediately after signing in, you arrive at the **Teacher Dashboard**. It gives you a quick snapshot of your day and shortcuts to your most frequent tasks.

![Teacher Dashboard](screenshots/annotated/04-teacher-dashboard.png)
*Figure 7.1: Teacher Dashboard (1: Term Switcher, 2: Profile Menu, 3: Take Roll Call, 4: Upload Marks, 5: Sidebar Menu).*

Key sections on the Dashboard:

- **Welcome Banner:** Displays your name, TSC number, current date/time, active academic term, and quick action buttons (**Edit Profile**, **Take Roll Call**, **Upload Marks**).
- **Summary Cards:**
  - **Weekly Lessons:** Total scheduled timetable slots for the week.
  - **Attendance (Today):** Shows whether today's roll call is completed or pending.
  - **CBC Assessments:** Summary count of your schemes and lesson plans.
- **My Class Overview:** Displays total learners, today's present/absent status, learners on track (**EE / ME**), and learners needing support (**AE / BE**).
- **My Teaching Schedule:** Displays your upcoming lessons for the day with a **View Full Schedule** button.
- **Quick Links:** One-click shortcuts to **Create Lesson Plan**, **Assessment Tools**, **Take Attendance**, **Syllabus Coverage**, **Scheme of Work**, and **Occurrence Book**.
- **Latest Notices:** Recent school announcements and circulars.
- **Performance Snapshot:** Term assessment summary with an **Upload Marks** shortcut.

![Teacher Dashboard Full Page](screenshots/04b-teacher-dashboard-full.png)
*Figure 7.2: Full scrollable view of the Teacher Dashboard.*

---

## 8. Navigating the Teacher Interface

### 8.1 Left Navigation Sidebar

The maroon sidebar groups all teacher tools into clear collapsible modules:

1. **Dashboard** *(standalone)*
2. **Learning Support** — Learner support
3. **Learner Profiles** — Profile, Portfolio, CBC Report Cards
4. **Academics & Learners** — Classes & Streams, Daily Attendance, School Geofencing, Learners & Guardians, Salary Payment Acknowledgement
5. **Staff Management** — My Teacher Profile, Staff Leave
6. **Curriculum & Timetable** — My Teaching Workspace, Learning Areas, Strands & Outcomes, Class Timetable, Syllabus Planning, Schemes of Work, Lesson Plans, Records of Work, Coverage Tracking
7. **CBE Competencies & Grading** — Assessment Tools Suite, Formative (Continuous / CATs), Summative (Terminal Exams), Master Broadsheets, Competency Analytics, CBE Report Cards
8. **Student Welfare** — Daily Occurrence Book, Discipline & Clubs
9. **Digital Diary & Media** — Notice Board & Circulars, Staff Messages, Daily Homefun & Communication Diary (E-Diary), Visual CBE & Help Desk
10. **Document Verification** — Document Serial Center
11. **Administration & System** — My Digital Signature, Document Signing Centre

- Click a **module title** to expand or collapse its sub-items.
- Click the **collapse arrow (`<`)** at the top of the sidebar to switch between full labels and compact icon mode on desktop screens.
- On mobile/tablet screens, tap the **menu icon** in the top-left corner to open or close the navigation drawer.

### 8.2 Top Header Bar

The header bar provides quick controls on every page:

- **Academic Term Switcher:** Shows the active term (e.g., *Term 3 - 2026*). Click to view or switch between academic sessions. *(Note: Managing term dates and transitions is restricted to administrators.)*
- **Global Search Bar:** Search learners by name, admission number, UPI, or grade.
- **Notifications Bell:** Shows Learner Support alerts requiring attention.
- **Staff Messages Icon:** Opens internal staff messages and shows your unread count.
- **Help Icon (`?`):** Quick help information.
- **User Profile Menu:** Access **My Teacher Profile**, **View Public Landing Page**, **Biometric & Passkey Devices**, **Change My Password**, and **Sign Out**.

![Academic Term Switcher Dropdown](screenshots/annotated/05-header-term-dropdown.png)
*Figure 8.1: Top header Academic Sessions dropdown — Arrow 1: Term Switcher, Arrow 2: Active Term indicator.*

![Header Profile Menu](screenshots/annotated/06-header-profile-menu.png)
*Figure 8.2: Top-right User Profile menu — Arrow 1: Profile Menu toggle, Arrow 2: My Teacher Profile, Arrow 3: Change My Password, Arrow 4: Sign Out.*

---

## 9. Managing Assigned Classes & Learners

### 9.1 Classes & Streams

**Where to find it:** Sidebar → **Academics & Learners** → **Classes & Streams**

1. Click **Classes & Streams**.
2. Review the grades and streams assigned to you.
3. Click a class or stream card to inspect details such as learner count and class-teacher assignment.

![Classes and Streams](screenshots/08-classes-streams.png)
*Figure 9.1: Classes & Streams page.*

### 9.2 Learners & Guardians Directory

**Where to find it:** Sidebar → **Academics & Learners** → **Learners & Guardians**

> **Class-Teacher vs. Subject-Teacher Access:**  
> Full learner dossiers and guardian contact details are visible **only** for streams where you hold an active **Class Teacher** assignment. Subject-only teachers use the minimal assessment roster inside Marks Entry and do not have access to guardian contacts, medical notes, or fee details.

1. Click **Learners & Guardians**.
2. Use the search box or filters to locate a learner by name, admission number, or stream.
3. Review learner details and guardian contact information for your assigned class.

![Learners and Guardians Directory](screenshots/10-learners-guardians.png)
*Figure 9.2: Learners & Guardians directory for assigned class teachers.*

---

## 10. Viewing Student Profiles, Portfolios & Learning Support

### 10.1 Learner Profiles

**Where to find it:** Sidebar → **Learner Profiles** → **Profile**

1. Open **Profile** to view structured CBC learner profiles for learners in your assigned scope.
2. Search or select a learner to inspect their profile summary.

![Learner Profiles](screenshots/13-learner-profiles.png)
*Figure 10.1: Learner Profiles view.*

### 10.2 Learner Portfolio

**Where to find it:** Sidebar → **Learner Profiles** → **Portfolio**

1. Open **Portfolio** to view compiled evidence of a learner's CBC progress and work samples.
2. Review saved portfolio items and prepare reports as needed.

![Learner Portfolio](screenshots/14-learner-portfolio.png)
*Figure 10.2: Learner Portfolio view.*

### 10.3 Learner Support

**Where to find it:** Sidebar → **Learning Support** → **Learner support**

1. Open **Learner support**.
2. Review existing support cases or create a new support record for a learner requiring targeted intervention.
3. Add progress entries, home activities, or print a support record when required.

![Learner Support](screenshots/15-learner-support.png)
*Figure 10.3: Learner Support module.*

### 10.4 Learner CBC Report Cards

**Where to find it:** Sidebar → **Learner Profiles** → **CBC Report Cards**

**Purpose:** Quickly inspect an individual learner's report cards right alongside their profile and portfolio without leaving the Learner Profiles module.

1. Type the learner's name or admission number in **Find a learner**.
2. Click the learner card to open their report card history and competency summary.

![Learner Profiles CBC Report Cards](screenshots/36-learner-report-cards.png)
*Figure 10.4: Learner Profiles — CBC Report Cards view.*

---

## 11. Recording Daily Student Attendance

**Where to find it:** Sidebar → **Academics & Learners** → **Daily Attendance** (or click **Take Roll Call** on the Dashboard).

### Step-by-Step Instructions

1. Open **Daily Attendance** (*Biometric & Teacher Roll-Call Register*).
2. Confirm your **Assigned Class / Stream** is selected.
3. Verify the **Date** field (defaults to today).
4. Review the **Auto-SMS absent guardian** checkbox if your school uses automated absence notifications.
5. For each learner listed in the **Daily Morning Roll-Call Register**, click one of the status buttons:
   - **Present**
   - **Absent**
   - **Late**
   - **Excused**
   - **Sick**
6. *Time-saving tip:* If most learners are in class, click **Mark remaining learners Present**, then adjust only the absent, late, excused, or sick learners.
7. Check the summary tiles (**ENROLLED**, **PRESENT**, **ABSENT**, **LATE ARRIVALS**) to verify your counts.
8. Save/submit the register when prompted.
9. Click **Download Register (PDF)** if you need a printable copy for your records.

![Daily Attendance Register](screenshots/annotated/09-daily-attendance.png)
*Figure 11.1: Biometric & Teacher Roll-Call Register (1: Select Date, 2: Mark All Present, 3: Save Register, 4: Status Buttons, 5: Download PDF).*

> **Important:** Always verify the selected **Date** and **Class / Stream** before saving attendance so records are posted to the correct day and cohort.

---

## 12. Staff Geofence Clock-In

**Where to find it:** Sidebar → **Academics & Learners** → **School Geofencing**

1. Open **School Geofencing**.
2. When your browser asks for **Location** permission, click **Allow**.
3. Wait for the system to verify your GPS distance relative to the school's configured boundary.
4. Once confirmed inside the school geofence, click the **Clock In** button (or **Clock Out** at the end of the day).
5. Confirm that your recorded time appears on screen.

![School Geofencing Clock-In](screenshots/annotated/11-school-geofencing.png)
*Figure 12.1: School Geofencing page — Arrow 1: Refresh GPS, Arrow 2: Clock-In Lock/Status button, Arrow 3: Today's Status card.*

> **Tip:** If location verification fails indoors, step briefly near a window or open area and retry. Ensure your device's Location Services (GPS) are turned on.

---

## 13. Managing Homefun & Daily Assignments (E-Diary)

**Where to find it:** Sidebar → **Digital Diary & Media** → **Daily Homefun & Communication Diary (E-Diary)**

1. Open **Daily Homefun & Communication Diary (E-Diary)**.
2. Select your class/stream and date.
3. Add daily homefun tasks, assignment instructions, or parent communication notes.
4. Submit/save the entry so parents and learners can view the task.

![E-Diary and Homefun](screenshots/annotated/27-ediary-assignments.png)
*Figure 13.1: Daily Homefun & Communication Diary (E-Diary) — Arrow 1: Record Daily Homefun button, Arrow 2: Active Class Stream filter.*

---

## 14. Entering Formative Assessments (Continuous / CATs)

**Where to find it:** Sidebar → **CBE Competencies & Grading** → **Formative (Continuous / CATs)**

1. Open **Formative (Continuous / CATs)**.
2. Select the **Class / Stream**, **Learning Area (Subject)**, and **Term**.
3. Enter or review continuous assessment scores / CBC competency ratings (**EE**, **ME**, **AE**, **BE**) for each learner.
   - Only subjects and streams assigned to you are selectable.
4. Click **Save** / submit to store the scores.

![Formative Assessments](screenshots/annotated/22-formative-assessments.png)
*Figure 14.1: Formative (Continuous / CATs) assessments — Arrow 1: Record assessment, Arrow 2: Class filter, Arrow 3: Stream filter, Arrow 4: Learning area filter, Arrow 5: Find learner.*

---

## 15. Entering Summative Assessments (Terminal Exams)

**Where to find it:** Sidebar → **CBE Competencies & Grading** → **Summative (Terminal Exams)** (or **Upload Marks** on the Dashboard).

### Step-by-Step Instructions

1. Open **Summative (Terminal Exams)**.
2. Select the **Academic Term**, **Grade / Class**, **Stream**, **Examination**, and **Learning Area (Subject)**.
3. Enter each learner's mark accurately (respecting the maximum score shown for the paper).
4. Review your entries carefully before saving.
5. Click **Save / Submit Marks**.
6. If bulk import is available for your examination, follow the provided template instructions to upload marks without altering column headers.

![Summative Assessments](screenshots/annotated/23-summative-assessments.png)
*Figure 15.1: Summative (Terminal Exams) marks entry page (1: Record Exam Marks, 2: Import/Export, 3: Year/Term/Class Filters).*

> **Warning:** Double-check learner admission numbers and stream selections before saving terminal exam marks. Only submit marks for subjects you are authorized to teach.

---

## 16. Assessment Tools Suite & Master Broadsheets

### 16.1 Assessment Tools Suite

**Where to find it:** Sidebar → **CBE Competencies & Grading** → **Assessment Tools Suite**

Use this section to access structured CBC assessment rubrics and evaluation instruments aligned with curriculum strands.

![Assessment Tools Suite](screenshots/21-assessment-tools.png)
*Figure 16.1: Assessment Tools Suite.*

### 16.2 Master Broadsheets

**Where to find it:** Sidebar → **CBE Competencies & Grading** → **Master Broadsheets**

1. Open **Master Broadsheets**.
2. Select your permitted **Grade**, **Stream**, **Term**, and **Assessment / Exam**.
3. Review learner scores, totals, and averages.
   - *Note:* Class teachers see all valid subjects for their class/stream. Subject-only teachers see only their assigned subject columns and derived totals. Whole-school comparisons are restricted to school leadership.

![Master Broadsheet](screenshots/annotated/24-master-broadsheet.png)
*Figure 16.2: Master Broadsheets view — Arrow 1: Download PDF, Arrow 2: Stream selector, Arrow 3: Recalculate Broadsheet.*

---

## 17. Competency Analytics & CBC Report Cards

### 17.1 Competency Analytics

**Where to find it:** Sidebar → **CBE Competencies & Grading** → **Competency Analytics**

Review charts and summaries showing learner mastery levels across learning areas and CBC competency bands (**EE / ME / AE / BE**).

![Competency Analytics](screenshots/25-competency-analytics.png)
*Figure 17.1: Competency Analytics dashboard.*

### 17.2 CBE Report Cards

**Where to find it:** Sidebar → **CBE Competencies & Grading** → **CBE Report Cards** (or **Learner Profiles** → **CBC Report Cards**).

1. Select the **Class / Stream** and **Term**.
2. Preview individual learner report cards to verify marks, attendance counts, and remarks.
3. Add or verify teacher remarks where enabled.
4. Print or export approved report cards once finalized.

![CBE Report Cards](screenshots/annotated/26-cbe-report-cards.png)
*Figure 17.2: CBE Report Cards management — Arrow 1: Download / Print PDF, Arrow 2: Sign as Class Teacher, Arrow 3: Learner selector, Arrow 4: Auto-Compile.*

---

## 18. Viewing the Teaching Timetable & Curriculum Planning

### 18.1 Class Timetable

**Where to find it:** Sidebar → **Curriculum & Timetable** → **Class Timetable**

1. Open **Class Timetable**.
2. View scheduled lessons by day and time period, including learning area, grade/stream, and room.
3. Use this schedule to plan daily preparation and attendance.

![Class Timetable](screenshots/annotated/16-class-timetable.png)
*Figure 18.1: Class Timetable view (1: Print/PDF, 2: Select Year/Term, 3: My Teaching Timetable).*

### 18.2 My Teaching Workspace

**Where to find it:** Sidebar → **Curriculum & Timetable** → **My Teaching Workspace**

Access your consolidated curriculum progress and assigned teaching syllabus in one workspace.

![My Teaching Workspace](screenshots/17-teaching-workspace.png)
*Figure 18.2: My Teaching Workspace.*

### 18.3 Schemes of Work, Lesson Plans & Records of Work

SmartShule provides integrated tools under **Curriculum & Timetable** for day-to-day CBC preparation:

- **Learning Areas & Strands / Outcomes:** Reference approved CBC learning areas, strands, and sub-strands.
- **Syllabus Planning & Coverage Tracking:** Map syllabus units against term weeks and monitor completion.
- **Learning Areas:** Browse the school's CBC learning areas catalogue by grade or search term.
- **Strands & Outcomes:** Review and manage CBC strands, sub-strands, and learning outcomes per learning area.
- **Syllabus Planning:** Allocate and save the term syllabus before building Schemes of Work.
- **Schemes of Work:** Create, edit, or import term schemes of work (CSV, DOCX, or XLSX templates where supported).
- **Lesson Plans:** Draft and organize daily lesson plans tied to curriculum outcomes.
- **Records of Work:** Log completed lessons and coverage remarks.
- **Coverage Tracking:** Review the weekly syllabus monitoring register across your subjects.

#### Learning Areas
Use **Search subject or code (1)** or the **Grade filter (2)** to locate a learning area card **(3)** and inspect its assigned subject lead.

![Learning Areas](screenshots/annotated/37-learning-areas.png)
*Figure 18.2b: Learning Areas catalogue — Arrow 1: Search subject, Arrow 2: Grade filter, Arrow 3: Subject card.*

#### Strands & Outcomes
Pick a **Grade (2)** and **Learning area (3)** to view CBC strands and sub-strands, or click **+ Add strand (1)** if your account has curriculum-editing permissions.

![Strands and Outcomes](screenshots/annotated/38-strands-outcomes.png)
*Figure 18.2c: Strands & Outcomes — Arrow 1: Add strand, Arrow 2: Grade filter, Arrow 3: Learning area selector.*

#### Syllabus Planning
Choose the **Academic Year (1)** and **Term (2)**, plus class and stream, to allocate syllabus topics across term weeks. Click **Open Coverage Tracking (3)** to review progress after recording lessons.

![Syllabus Planning](screenshots/annotated/39-syllabus-planning.png)
*Figure 18.2d: Syllabus Coverage Plan — Arrow 1: Academic Year, Arrow 2: Term, Arrow 3: Open Coverage Tracking.*

#### Schemes of Work
Click **Import Scheme of Work (1)** to upload a prepared file or **+ New Scheme of Work (2)** to create one from your saved syllabus. Use the **Class filter (3)** and subject dropdown to narrow your schemes.

![Schemes of Work](screenshots/annotated/18-schemes-of-work.png)
*Figure 18.3: Schemes of Work — Arrow 1: Import Scheme of Work, Arrow 2: New Scheme of Work, Arrow 3: Class filter.*

#### Lesson Plans
Click **New Lesson Plan (1)** to draft a daily lesson linked to an approved scheme, or filter existing plans by **Class (2)** or keyword using **Search plans (3)**.

![Lesson Plans](screenshots/annotated/19-lesson-plans.png)
*Figure 18.4: Lesson Plans — Arrow 1: New Lesson Plan, Arrow 2: Class filter, Arrow 3: Search plans.*

#### Records of Work
Use **Records of Work** to log taught lessons, track **Drafts / Pending Review / Approved / Returned for Revision** statuses, and export or print PDF summaries.

![Records of Work](screenshots/20-records-of-work.png)
*Figure 18.5: Records of Work page.*

#### Coverage Tracking
Select the **Academic Year (1)** and **Term (2)** to monitor unique curriculum outcomes covered across your class. Toggle **All subjects (3)** to compare scheduled versus all assigned subjects.

![Coverage Tracking](screenshots/annotated/40-coverage-tracking.png)
*Figure 18.6: Weekly Syllabus Monitoring Register (Coverage Tracking) — Arrow 1: Academic Year, Arrow 2: Term, Arrow 3: All subjects.*

---

## 19. Communication, Notices & Staff Messages

### 19.1 Notice Board & Circulars

**Where to find it:** Sidebar → **Digital Diary & Media** → **Notice Board & Circulars**

1. Open **Notice Board & Circulars** to read official school announcements, circulars, and deadlines posted by school leadership.
2. Check priority badges (e.g., *HIGH*) for urgent notices.

![Notice Board and Circulars](screenshots/28-announcements.png)
*Figure 19.1: Notice Board & Circulars.*

### 19.2 Staff Messages

**Where to find it:** Sidebar → **Digital Diary & Media** → **Staff Messages** (or the **chat icon** in the top header bar).

1. Select a colleague from the staff contacts list.
2. Type your message and click **Send**.
3. Unread message counts update automatically in the top header badge.

![Staff Messages](screenshots/annotated/29-staff-messages.png)
*Figure 19.2: Staff Messages internal inbox — Arrow 1: Unread count badge, Arrow 2: Search colleagues or roles.*

### 19.3 Visual CBE & Help Desk

**Where to find it:** Sidebar → **Digital Diary & Media** → **Visual CBE & Help Desk**

**Purpose:** Document learner competencies with visual photo evidence linked to CBC portfolios and respond to parent photo inquiries from a single desk.

1. Click **+ Record Student Progress Photo (1)** to upload visual CBC learning evidence.
2. Switch between **Parent Photo Q&A Desk** and **CBC Progress Gallery (2)** to answer parent questions or browse uploaded work.
3. Use the **Filter Desk (3)** controls to narrow inquiries by learner or status.

![Visual CBE and Help Desk](screenshots/annotated/41-visual-cbe.png)
*Figure 19.3: Visual Learning Evidence & Photo Q&A Desk — Arrow 1: Record Photo, Arrow 2: Q&A / Gallery tabs, Arrow 3: Filter Desk.*

---

## 20. Student Welfare (Occurrence Book & Discipline / Clubs)

### 20.1 Daily Occurrence Book

**Where to find it:** Sidebar → **Student Welfare** → **Daily Occurrence Book**

Use the Occurrence Book to record noteworthy daily events, incidents, observations, or follow-ups involving learners or school activities.

![Daily Occurrence Book](screenshots/30-occurrence-book.png)
*Figure 20.1: Daily Occurrence Book.*

### 20.2 Discipline & Clubs

**Where to find it:** Sidebar → **Student Welfare** → **Discipline & Clubs**

Record learner discipline incidents, counseling follow-ups, or co-curricular club participation notes.

![Discipline and Clubs](screenshots/31-discipline-clubs.png)
*Figure 20.2: Discipline & Clubs page.*

---

## 21. Managing Teacher Profile & Correction Requests

**Where to find it:** Sidebar → **Staff Management** → **My Teacher Profile** (or click your profile menu → **My Teacher Profile**).

Your profile is organized into three tabs:

1. **Profile Details (7 Sections):**
   - **Directly Editable Fields** (Section B & Emergency Contact): Phone number, residential address, profile photo, and emergency contact details. Click **Direct Edit** to update these immediately.
   - **Protected HR/TSC Fields** (Sections A, C, D): Name, Email, TSC Registration Number, National ID, Date of Birth, Gender, Highest Qualification, Employee Number, Employment Date, Employment Type, and Department.
2. **My Correction Requests:** If any protected field is incorrect, click **Request Edit**, enter the proposed value and reason, and submit it for School Administrator verification and approval.
3. **Account Security:** Change your portal password directly from your profile page.

![My Teacher Profile](screenshots/annotated/32-teacher-profile.png)
*Figure 21.1: My Educator Profile & Records (1: Edit Permitted Info, 2: Correction Requests, 3: Account Security).*

---

## 22. Changing Passwords & Account Security

You can change your password in two ways:

**Method A — From the Top Header Menu:**
1. Click your **name/initials** in the top-right corner.
2. Click **Change My Password**.
3. Enter your **Current Password**, your **New Password**, and **Confirm New Password**.
4. Click **Save / Update Password**.

![Change My Password Modal](screenshots/annotated/07-change-password-modal.png)
*Figure 22.1: Change My Password modal (1: Current Password, 2: New Password, 3: Confirm Password, 4: Update Password).*

**Method B — From My Teacher Profile:**
1. Go to **Staff Management** → **My Teacher Profile**.
2. Click the **Account Security** tab.
3. Complete the password update form and submit.

![Teacher Profile Account Security Tab](screenshots/32b-teacher-profile-security.png)
*Figure 22.2: Account Security tab inside My Teacher Profile.*

> **Security Best Practice:** Choose a strong password containing at least 8 characters with a mix of letters, numbers, and symbols. Do not reuse passwords from other websites.

---

## 23. Staff Leave, Salary Acknowledgement & Document Signing

### 23.1 Staff Leave

**Where to find it:** Sidebar → **Staff Management** → **Staff Leave**

Submit leave requests specifying leave type, dates, and reason, and track approval status from leadership.

![Staff Leave](screenshots/33-staff-leave.png)
*Figure 23.1: Staff Leave management page.*

### 23.2 Salary Payment Acknowledgement

**Where to find it:** Sidebar → **Academics & Learners** → **Salary Payment Acknowledgement**

Review salary payment records issued to you and submit your digital acknowledgement once received.

![Salary Payment Acknowledgement](screenshots/12-salary-acknowledgement.png)
*Figure 23.2: Salary Payment Acknowledgement page.*

### 23.3 My Digital Signature & Document Signing Centre

**Where to find them:** Sidebar → **Administration & System** → **My Digital Signature** / **Document Signing Centre**

1. Open **My Digital Signature** to draw or upload your official signature image used on authorized school documents and report cards.
2. Open **Document Signing Centre** to review and sign pending documents assigned to your role.

![My Digital Signature](screenshots/34-digital-signature.png)
*Figure 23.3: My Digital Signature setup page.*

![Document Signing Centre](screenshots/35-document-signing.png)
*Figure 23.4: Document Signing Centre.*

### 23.4 Document Serial Center

**Where to find it:** Sidebar → **Document Verification** → **Document Serial Center**

**Purpose:** Verify that printed report cards, certificates, or official school letters are genuine and unaltered. Every issued document receives an immutable serial number recorded on the school ledger.

1. Enter the official document serial code into the **Document Serial Number (1)** input box (e.g., `4G82S1S60`).
2. Click **Verify Serial (2)** to confirm authenticity against the school ledger.

![Document Serial Center](screenshots/annotated/42-document-serial-center.png)
*Figure 23.5: Document Serial Center — Arrow 1: Serial Code input, Arrow 2: Verify Serial button.*

---

## 24. Common Errors and Troubleshooting

| Issue | Possible Cause | Recommended Solution |
|---|---|---|
| **Invalid email/phone or password** | Typo or Caps Lock enabled | Check Caps Lock, re-enter credentials carefully, or use **Forgot password?**. |
| **Session expired / redirected to login** | Idle timeout or expired token | Sign in again with your credentials. Save long entries frequently. |
| **I cannot see a class or subject in Marks Entry** | Assignment not active for the selected term/year | Verify the selected **Academic Term** in the top header; contact your school administrator to confirm your class/subject assignment. |
| **I cannot see Learners & Guardians for a stream** | You are assigned as a subject teacher only, not class teacher | Subject-only teachers use the minimal assessment roster inside Marks Entry. Contact administration if you should be assigned as class teacher. |
| **Geofence Clock-In says location unavailable** | Browser location blocked or weak GPS indoors | Allow Location permission in browser settings, enable device GPS, and retry near a window or open area. |
| **Page appears blank or fails to load** | Temporary network interruption or outdated cache | Refresh the page (`F5` / `Ctrl+R`). If the problem persists, clear browser cache or try another browser. |
| **Protected profile field cannot be edited directly** | HR/TSC fields require admin verification | Use **Request Edit** inside **My Teacher Profile** to submit a correction request with a reason. |

---

## 25. Frequently Asked Questions

**Q1: Why can't I see Finance, Admissions, or User Management menus?**  
Those modules are restricted to administrators, bursars, or admissions officers. Standard Teacher accounts display only teaching, learner support, attendance, assessment, welfare, and communication tools.

**Q2: What is the difference between a Class Teacher and a Subject Teacher in SmartShule?**  
A **Class Teacher** can view full learner/guardian dossiers and all subjects for their assigned class/stream. A **Subject Teacher** can view only the minimal learner roster needed to enter marks and view broadsheets for their assigned subject(s).

**Q3: How do I change the current academic term?**  
Click the **Academic Term** dropdown in the top header bar (e.g., *Term 3 - 2026*) and select the term you wish to view. Creating or updating term dates is an administrator function.

**Q4: I forgot my password. Do I need to call the administrator?**  
Try clicking **Forgot password?** on the Sign in page first. If you do not receive a reset code or your email/phone is outdated, contact your school administrator.

**Q5: Can I use SmartShule on my mobile phone?**  
Yes. SmartShule adapts to smaller screens. Tap the menu icon in the top-left corner to open the navigation sidebar on phones and tablets.

**Q6: How do I update my TSC number or legal name?**  
Go to **My Teacher Profile**, click **Request Edit** next to the protected section, enter the corrected value and reason, and submit for administrator approval.

---

## 26. Support and Assistance

If you need help using SmartShule or experience an issue that cannot be resolved with this manual:

1. **First Contact:** Your School ICT Coordinator, Deputy Head Teacher, or School Administrator (for account access, class/subject assignments, timetable updates, and term configuration).
2. **When Reporting an Issue, Include:**
   - Your full name and registered email/phone (never send your password).
   - The menu/page name where the issue occurred.
   - The selected Class, Stream, and Academic Term.
   - A short description of what happened and any error message displayed.
   - A screenshot of the error message (if safe to share).

---

*End of SmartShule Teacher User Manual — Desktop Edition (v1.2, December 20, 2026)*
