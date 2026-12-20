# SmartShule — Teacher Feature Inventory

**Prepared:** December 20, 2026  
**Role Audited:** `TEACHER` (displayed in UI as **CBC Educator**)  
**Source of Truth:** `Frontend/smartshule/src/utils/rbac.ts`, `Frontend/smartshule/src/App.tsx`, `Frontend/smartshule/src/components/Sidebar.tsx`, `Frontend/smartshule/src/components/Header.tsx`, and `src/infrastructure/http/routes/`

This inventory lists **only** modules and actions verified as accessible to the standard `TEACHER` role. Administrator-only modules (Admissions & Enrolment, Finance & Billing, Stores & Fixed Assets, User Management, System Audit Logs, Database Backups, Archived Data Vault, Staff Directory, Staff Onboarding, Staff Verification, Payroll, Clinic & Infirmary, Parent Concerns, WhatsApp Parent Desk, Library & Textbooks, School Calendar Plan) are explicitly excluded.

---

## 1. Navigation Modules & Tabs Accessible to Teachers

| # | Sidebar Module | Tab ID | Menu Label | Access Notes / Permissions |
|---|---|---|---|---|
| 1 | Dashboard *(standalone)* | `dashboard` | Dashboard | Teacher overview: assigned class summary, quick actions, geofence clock-in card, today's schedule, attendance status, curriculum snapshot, school notices |
| 2 | Learning Support | `learner-support` | Learner support | View/create learner support records, add entries, home activities, print support record |
| 3 | Learner Profiles | `learner-profiles` | Profile | View assigned learners' profiles |
| 4 | Learner Profiles | `learner-portfolio` | Portfolio | View/manage learner academic portfolios |
| 5 | Learner Profiles | `learner-report-cards` | CBC Report Cards | View/prepare learner CBC report cards |
| 6 | Academics & Learners | `classes-streams` | Classes & Streams | View assigned classes and streams |
| 7 | Academics & Learners | `attendance-register` | Daily Attendance | Mark, review, and submit daily learner attendance for assigned class/stream |
| 8 | Academics & Learners | `geofencing` | School Geofencing | GPS-based staff clock-in / clock-out within school geofence |
| 9 | Academics & Learners | `students-guardians` | Learners & Guardians | **Class-teacher scope only**: directory and dossiers for streams where the teacher holds an active class-teacher assignment (subject-only teachers do not see guardian/medical/fee dossiers) |
| 10 | Academics & Learners | `salary-acknowledgement` | Salary Payment Acknowledgement | View salary payment records and submit acknowledgement |
| 11 | Staff Management | `teacher-profile` | My Teacher Profile | View personal details, directly edit contact/photo/emergency info, submit correction requests for restricted HR/TSC fields, and change password |
| 12 | Staff Management | `staff-leave` | Staff Leave | Submit leave applications and track leave status |
| 13 | Curriculum & Timetable | `teaching-workspace` | My Teaching Workspace | Consolidated workspace for assigned syllabus coverage and teaching progress |
| 14 | Curriculum & Timetable | `learning-areas` | Learning Areas | View curriculum learning areas assigned to the school/grade |
| 15 | Curriculum & Timetable | `competencies-strands` | Strands & Outcomes | View CBC strands, sub-strands, and learning outcomes |
| 16 | Curriculum & Timetable | `timetable` | Class Timetable | View class and teaching timetable slots |
| 17 | Curriculum & Timetable | `syllabus-coverage-plan` | Syllabus Planning | Plan syllabus coverage against term weeks |
| 18 | Curriculum & Timetable | `schemes-lesson-plans` | Schemes of Work | Create, import, edit, and view schemes of work (including Scheme of Work Builder) |
| 19 | Curriculum & Timetable | `lesson-plans` | Lesson Plans | Create, edit, and view CBC lesson plans |
| 20 | Curriculum & Timetable | `records-of-work` | Records of Work | Record and track completed lessons and coverage remarks |
| 21 | Curriculum & Timetable | `curriculum-tracker` | Coverage Tracking | Track overall syllabus coverage progress |
| 22 | CBE Competencies & Grading | `assessment-tools` | Assessment Tools Suite | Access CBC assessment rubrics and tools |
| 23 | CBE Competencies & Grading | `formative-assessments` | Formative (Continuous / CATs) | Record continuous assessment / CAT scores for assigned classes & subjects |
| 24 | CBE Competencies & Grading | `summative-assessments` | Summative (Terminal Exams) | Enter and review summative / terminal exam marks (scoped by class-teacher or subject assignment) |
| 25 | CBE Competencies & Grading | `broadsheets` | Master Broadsheets | View class/subject broadsheets (scoped to permitted subjects/streams; school-wide comparisons hidden from teachers) |
| 26 | CBE Competencies & Grading | `CBC-analytics` | Competency Analytics | View CBC competency performance analytics |
| 27 | CBE Competencies & Grading | `report-cards` | CBE Report Cards | Generate, preview, and sign/review CBC report cards |
| 28 | Student Welfare *(renamed from Student Welfare & Infirmary for Teacher)* | `occurrence-records` | Daily Occurrence Book | Log and view daily school occurrence entries |
| 29 | Student Welfare | `discipline` | Discipline & Clubs | Log and view learner discipline cases and clubs |
| 30 | Digital Diary & Media | `announcements` | Notice Board & Circulars | View school announcements and circulars |
| 31 | Digital Diary & Media | `staff-messages` | Staff Messages | Direct internal messaging with staff contacts, unread badge, mark as read |
| 32 | Digital Diary & Media | `ediary` | Daily Homefun & Communication Diary (E-Diary) | Post daily homefun/assignments and communicate via E-Diary |
| 33 | Digital Diary & Media | `visual-CBC` | Visual CBE & Help Desk | Visual CBE evidence gallery and help desk |
| 34 | Document Verification *(standalone)* | `document-serialization` | Document Serial Center | Verify serialised official documents |
| 35 | Administration & System | `digital-signature` | My Digital Signature | Upload/draw and manage personal digital signature for report cards and official documents |
| 36 | Administration & System | `document-signing` | Document Signing Centre | Review and sign authorized documents (navigates to report cards when needed) |

**Total Teacher Sidebar Items:** 36 tabs across 11 sidebar modules (including 2 standalone items: `Dashboard` and `Document Serial Center`).

---

## 2. Global Header, Profile Menu & Authentication Features

- **Login (`LoginPage.tsx`):** Email & password sign-in, show/hide password toggle, optional Biometric / WebAuthn sign-in (when device supports it and registered), Forgot Password request & verification/reset code flow.
- **Top Header (`Header.tsx`):**
  - Mobile sidebar menu toggle (`Open sidebar`)
  - Academic Term Session switcher dropdown (read-only selection for teachers; *Manage Term Dates & Transitions* is admin-only)
  - Global search bar for learners (and staff where permitted)
  - Learner Support notifications bell
  - Staff Messages quick icon with unread badge
  - Help popover
  - User Profile menu with **Change Password**, **Biometric / Passkey setup**, role switch to Parent view *(only if the teacher also has enrolled children at the school)*, **Curriculum Teacher** view *(only if granted the additional `CURRICULUM_TEACHER` role)*, and **Logout**.
- **Sidebar (`Sidebar.tsx`):**
  - School logo and motto header
  - Compact / Expand sidebar toggle on desktop
  - Accordion module expansion (one expanded at a time)
  - Mobile slide-out drawer
- **Password Management:**
  - Change Password modal (accessible from top-right user menu)
  - Change Password tab inside **My Teacher Profile → Security**
  - Self-service Forgot Password / Reset flow from the Login page

---

## 3. Additional Dual-Role / Conditional Access (Not Standard Teacher)

- **Curriculum Teacher Mode (`CURRICULUM_TEACHER`):** Only visible if a teacher has been explicitly assigned `CURRICULUM_TEACHER` in `additionalRoles`. Grants Scheme Approvals and Record Approvals workflows.
- **Parent View Mode (`PARENT`):** Only visible if a staff member also has enrolled children linked to their account (`isStaffWithChildren`).
- **Class Teacher vs Subject Teacher:**
  - **Class Teacher:** Sees full Learners & Guardians directory, dossiers, and all subjects for their assigned class/stream.
  - **Subject Teacher (non-class teacher):** Sees minimal assessment roster only for their assigned stream/subject; guardian links, medical conditions, and fee details are excluded.

---

## 4. Excluded Administrator-Only Modules (NOT Documented as Teacher Features)

- Admissions & Enrolment (`admissions-dashboard`, `admissions-enquiries`, `application-review`, `admit-learner`, `admission-reports`)
- Finance & Billing (`student-fee-search`, `fee-structure`, `sponsored-students`, `transport-management`, `lunch-fee-management`, `fee-deadline-banner`, `forwarded-payments`, `invoices-mpesa`, `arrears`, `expenses-management`, `payroll`, `financial-reports`)
- Stores & Fixed Assets (`inventory`)
- Library & Resources (`library`)
- Staff Management admin pages (`staff-directory`, `onboard-staff`, `staff-verifications`, `teachers-staff`, `non-teaching-staff`)
- School Calendar Plan (`school-calendar-plan`)
- Clinic & Infirmary (`clinic`)
- WhatsApp Parent Desk (`whatsapp-bot`)
- Parent Concerns (`concerns`)
- Administration & System admin pages (`user-management`, `consent-management`, `database-backups`, `archived-records`, `system-logs`)
