# SmartShule TEACHER feature inventory

Prepared 20 December 2026 from `Frontend/smartshule/src/utils/rbac.ts`, teacher views/components, teacher-scoped route guards, and project-held teacher UI/audit captures.

| Module | Menu item | Teacher capability documented |
|---|---|---|
| Dashboard | Dashboard | Daily teacher dashboard, quick links, term, attendance, curriculum, schedule, clock-in, and roster access |
| Learning Support | Learner support | Learner support register and support forms |
| Learner Profiles | Profile | Scoped learner profiles |
| Learner Profiles | Portfolio | Learner assessment portfolio/evidence |
| Learner Profiles | CBC Report Cards | Permitted CBE/CBC report-card view |
| Academics & Learners | Classes & Streams | Assigned class/stream context |
| Academics & Learners | Daily Attendance | Present, Absent, Late, Excused, Sick; save; PDF register; absentee alert action where enabled |
| Academics & Learners | School Geofencing | Teacher clock-in status/action |
| Academics & Learners | Learners & Guardians | Scoped learner/guardian directory |
| Academics & Learners | Salary Payment Acknowledgement | Review, acknowledge, report discrepancy, view advice |
| Staff Management | My Teacher Profile | View profile, permitted edits, correction requests, password change |
| Staff Management | Staff Leave | Available teacher leave workflow |
| Curriculum & Timetable | My Teaching Workspace | Teacher planning workspace |
| Curriculum & Timetable | Learning Areas | Learning-area browse/view |
| Curriculum & Timetable | Strands & Outcomes | Curriculum strands/outcomes browse/view |
| Curriculum & Timetable | Class Timetable | Teaching schedule view |
| Curriculum & Timetable | Syllabus Planning | Syllabus coverage planning |
| Curriculum & Timetable | Schemes of Work | Scheme creation/management |
| Curriculum & Timetable | Lesson Plans | Lesson-plan creation/management |
| Curriculum & Timetable | Records of Work | Work-completed records |
| Curriculum & Timetable | Coverage Tracking | Planned-versus-recorded coverage |
| CBE Competencies & Grading | Assessment Tools Suite | Configured assessment tools/evidence workspace |
| CBE Competencies & Grading | Formative (Continuous / CATs) | Formative rating and teacher remark entry |
| CBE Competencies & Grading | Summative (Terminal Exams) | Summative/terminal mark entry |
| CBE Competencies & Grading | Master Broadsheets | Permitted marks-broadsheet view |
| CBE Competencies & Grading | Competency Analytics | Permitted competency analytics |
| CBE Competencies & Grading | CBE Report Cards | Permitted report-card preparation/view |
| Student Welfare | Daily Occurrence Book | Daily incident records |
| Student Welfare | Discipline & Clubs | Permitted discipline/clubs workflow |
| Digital Diary & Media | Notice Board & Circulars | School notices/circulars |
| Digital Diary & Media | Staff Messages | Staff messaging |
| Digital Diary & Media | Daily Homefun & Communication Diary | Class homefun/communication diary |
| Digital Diary & Media | Visual CBE & Help Desk | Visual CBE/help-desk workflow |
| Document Verification | Document Serial Center | Teacher-permitted serial functions |
| Administration & System | My Digital Signature | Teacher signature profile |
| Administration & System | Document Signing Centre | Teacher-permitted document signing |

## Excluded from the teacher manual

The current teacher RBAC does not expose user management, admissions administration, fee collection, payroll processing, clinic/infirmary administration, database backup/recovery, or school-calendar administration as ordinary TEACHER menu functions. These were not documented as teacher capabilities.

## Evidence and limitations

The screenshot set contains 12 project-held teacher UI/audit captures copied into `screenshots/`. A fresh authenticated live walkthrough was not completed in this run because the available browser session was not a dedicated teacher test account that could be safely reused without manual sign-in. No production records were changed.
