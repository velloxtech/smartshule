import { TabType, UserRole } from '../types';

export interface NavItemDef {
  id: TabType;
  label: string;
  icon: string;
  allowedRoles: UserRole[];
  badgeKey?: 'forwarded_payments';
}

export interface NavModuleDef {
  id: string;
  title: string;
  icon: string;
  isStandalone?: boolean;
  items: NavItemDef[];
  allowedRoles: UserRole[];
}

export interface NavGroupDef {
  group?: string;
  items: NavItemDef[];
}

export const CURRICULUM_TEACHER_TABS: TabType[] = ['syllabus-coverage-plan','schemes-lesson-plans','scheme-of-work-builder','lesson-plans','records-of-work','document-serialization','staff-leave','learner-support','timetable','school-calendar-plan'];

export const ALL_NAV_MODULES: NavModuleDef[] = [
  {id:'learner-support-module',title:'Learning Support',icon:'volunteer_activism',
    allowedRoles:[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER,UserRole.CURRICULUM_TEACHER,UserRole.TEACHER,UserRole.PARENT,UserRole.GUARDIAN],
    items:[{id:'learner-support',label:'Learner support',icon:'volunteer_activism',allowedRoles:[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER,UserRole.CURRICULUM_TEACHER,UserRole.TEACHER,UserRole.PARENT,UserRole.GUARDIAN]}]},

  {
    id: 'dashboard-module',
    title: 'Dashboard',
    icon: 'dashboard',
    isStandalone: true,
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.ADMISSIONS,
      UserRole.BURSAR,
      UserRole.ACCOUNTANT,
      UserRole.LIBRARIAN,
      UserRole.INFIRMARY_NURSE,
      UserRole.TEACHER,
      UserRole.PARENT,
      UserRole.GUARDIAN,
      UserRole.STUDENT,
    ],
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        icon: 'dashboard',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
          UserRole.LIBRARIAN,
          UserRole.INFIRMARY_NURSE,
          UserRole.TEACHER,
          UserRole.PARENT,
          UserRole.GUARDIAN,
          UserRole.STUDENT,
        ],
      },
    ],
  },

  {
    id: 'learner-profiles-module', title: 'Learner Profiles', icon: 'account_box',
    allowedRoles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER, UserRole.TEACHER],
    items: [
      { id: 'learner-profiles', label: 'Profile', icon: 'account_box', allowedRoles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER, UserRole.TEACHER] },
      { id: 'learner-portfolio', label: 'Portfolio', icon: 'folder_open', allowedRoles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER, UserRole.TEACHER] },
      { id: 'learner-report-cards', label: 'CBC Report Cards', icon: 'description', allowedRoles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER, UserRole.TEACHER] },
    ],
  },

  {
    id: 'academics-learners',
    title: 'Academics & Learners',
    icon: 'school',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.ADMISSIONS,
      UserRole.TEACHER,
      UserRole.PARENT,
      UserRole.GUARDIAN,
    ],
    items: [
      {
        id: 'classes-streams',
        label: 'Classes & Streams',
        icon: 'meeting_room',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'attendance-register',
        label: 'Daily Attendance',
        icon: 'checklist',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
          UserRole.TEACHER,
          UserRole.PARENT,
          UserRole.GUARDIAN,
        ],
      },
      {
        id: 'geofencing',
        label: 'School Geofencing',
        icon: 'share_location',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'students-guardians',
        label: 'Learners & Guardians',
        icon: 'group',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'parent-profile',
        label: 'My Profile & Children',
        icon: 'manage_accounts',
        allowedRoles: [
          UserRole.PARENT,
          UserRole.GUARDIAN,
        ],
      },
      {
        id: 'parent-consent',
        label: 'Parent Consent',
        icon: 'draw',
        allowedRoles: [
          UserRole.PARENT,
          UserRole.GUARDIAN,
        ],
      },
      {
        id: 'salary-acknowledgement',
        label: 'Salary Payment Acknowledgement',
        icon: 'payments',
        allowedRoles: [
          UserRole.TEACHER,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
        ],
      },

    ],
  },

  {
    id: 'staff-management',
    title: 'Staff Management',
    icon: 'badge',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.ADMISSIONS,UserRole.TEACHER,UserRole.CURRICULUM_TEACHER,UserRole.BURSAR,UserRole.ACCOUNTANT,
    ],
    items: [
      {
        id: 'teacher-profile',
        label: 'My Teacher Profile',
        icon: 'account_circle',
        allowedRoles: [
          UserRole.TEACHER,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
        ],
      },
      {
        id: 'staff-directory',
        label: 'Staff Directory',
        icon: 'groups',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
        ],
      },
      {
        id: 'onboard-staff',
        label: 'Onboard Staff',
        icon: 'person_add',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
        ],
      },
      {
        id: 'staff-verifications',
        label: 'Staff Verification / Approval',
        icon: 'rule',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
        ],
      },
      {
        id: 'teachers-staff',
        label: 'Teaching Staff',
        icon: 'school',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
        ],
      },
      {
        id: 'non-teaching-staff',
        label: 'Non-Teaching Staff',
        icon: 'work',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
        ],
      },
      {id:'staff-leave',label:'Staff Leave',icon:'event_available',allowedRoles:[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER,UserRole.ADMISSIONS,UserRole.BURSAR,UserRole.ACCOUNTANT,UserRole.TEACHER,UserRole.CURRICULUM_TEACHER]},
      {id:'employee-registry',label:'Employee Registry',icon:'badge',allowedRoles:[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HR_ADMIN]},
    ],
  },

  {
    id: 'admissions-enrolment',
    title: 'Admissions & Enrolment',
    icon: 'how_to_reg',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.ADMISSIONS,
    ],
    items: [
      {
        id: 'admissions-dashboard',
        label: 'Admissions Dashboard',
        icon: 'dashboard',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
        ],
      },
      { id: 'admissions-enquiries', label: 'Enquiries', icon: 'forum', allowedRoles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER, UserRole.ADMISSIONS] },
      {
        id: 'application-review',
        label: 'Application Review',
        icon: 'rate_review',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
        ],
      },
      {
        id: 'admit-learner',
        label: 'Admit New Learner',
        icon: 'person_add',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
        ],
      },
      {
        id: 'admission-reports',
        label: 'Admission Reports',
        icon: 'analytics',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
        ],
      },
    ],
  },

  {
    id: 'curriculum-timetable',
    title: 'Curriculum & Timetable',
    icon: 'calendar_month',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.ADMISSIONS,
      UserRole.TEACHER,
      UserRole.PARENT,
      UserRole.GUARDIAN,
      UserRole.STUDENT,
    ],
    items: [
      {id:'teaching-workspace',label:'My Teaching Workspace',icon:'school',allowedRoles:[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER,UserRole.TEACHER]},
      {
        id: 'learning-areas',
        label: 'Learning Areas',
        icon: 'menu_book',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
          UserRole.STUDENT,
        ],
      },
      {
        id: 'competencies-strands',
        label: 'Strands & Outcomes',
        icon: 'account_tree',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {id:'school-calendar-plan',label:'School Calendar Plan',icon:'calendar_month',allowedRoles:[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER]},
      {
        id: 'timetable',
        label: 'Class Timetable',
        icon: 'calendar_view_week',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
          UserRole.TEACHER,
          UserRole.PARENT,
          UserRole.GUARDIAN,
          UserRole.STUDENT,
        ],
      },
      {
        id: 'syllabus-coverage-plan',
        label: 'Syllabus Planning',
        icon: 'calendar_add_on',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'schemes-lesson-plans',
        label: 'Schemes of Work',
        icon: 'edit_calendar',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'lesson-plans',
        label: 'Lesson Plans',
        icon: 'menu_book',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'records-of-work',
        label: 'Records of Work',
        icon: 'auto_stories',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'curriculum-tracker',
        label: 'Coverage Tracking',
        icon: 'fact_check',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
    ],
  },

  {
    id: 'library-resources',
    title: 'Library & Resources',
    icon: 'local_library',
    isStandalone: true,
    allowedRoles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER, UserRole.STUDENT, UserRole.LIBRARIAN],
    items: [
      {
        id: 'library',
        label: 'Library & Textbooks',
        icon: 'local_library',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.STUDENT,
          UserRole.LIBRARIAN,
        ],
      },
    ],
  },

  {
    id: 'cbe-grading',
    title: 'CBE Competencies & Grading',
    icon: 'fact_check',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.TEACHER,
      UserRole.PARENT,
      UserRole.GUARDIAN,
      UserRole.STUDENT,
    ],
    items: [
      {
        id: 'assessment-tools',
        label: 'Assessment Tools Suite',
        icon: 'assignment_turned_in',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'formative-assessments',
        label: 'Formative (Continuous / CATs)',
        icon: 'fact_check',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
          UserRole.PARENT,
          UserRole.GUARDIAN,
        ],
      },
      {id:'learner-academic-portfolio',label:'Academic Portfolio',icon:'folder_open',allowedRoles:[UserRole.PARENT,UserRole.GUARDIAN]},
      {
        id: 'summative-assessments',
        label: 'Summative (Terminal Exams)',
        icon: 'military_tech',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'broadsheets',
        label: 'Master Broadsheets',
        icon: 'table_chart',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'CBC-analytics',
        label: 'Competency Analytics',
        icon: 'monitoring',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'report-cards',
        label: 'CBE Report Cards',
        icon: 'article',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
          UserRole.PARENT,
          UserRole.GUARDIAN,
          UserRole.STUDENT,
        ],
      },
    ],
  },

  {
    id: 'finance-billing',
    title: 'Finance & Billing',
    icon: 'payments',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.BURSAR,
      UserRole.ACCOUNTANT,
      UserRole.ADMISSIONS,
      UserRole.PARENT,
      UserRole.GUARDIAN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
    ],
    items: [
      {
        id: 'student-fee-search',
        label: 'Fee Collection & Accounts',
        icon: 'point_of_sale',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
          UserRole.ADMISSIONS,
        ],
      },
      {
        id: 'fee-structure',
        label: 'Fee Structures',
        icon: 'table_chart',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
          UserRole.PARENT,
          UserRole.GUARDIAN,
        ],
      },
      {
        id: 'sponsored-students',
        label: 'Scholarships & Waivers',
        icon: 'volunteer_activism',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
        ],
      },
      {
        id: 'enhancement-center',
        label: 'Enhancement Centre',
        icon: 'hub',
        allowedRoles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.HEAD_TEACHER, UserRole.BURSAR, UserRole.ACCOUNTANT, UserRole.ADMISSIONS],
      },
      {
        id: 'transport-management',
        label: 'Transport',
        icon: 'directions_bus',
        allowedRoles: [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.BURSAR],
      },
      {
        id: 'lunch-fee-management',
        label: 'Lunch Fee Program',
        icon: 'lunch_dining',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
        ],
      },
      {
        id: 'fee-deadline-banner',
        label: 'Finance Settings & Notices',
        icon: 'settings_suggest',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
        ],
      },

      {
        id: 'forwarded-payments',
        label: 'Forwarded Payments Queue',
        icon: 'forward_to_inbox',
        badgeKey: 'forwarded_payments',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
        ],
      },
      {
        id: 'invoices-mpesa',
        label: 'Payments & Receipts',
        icon: 'payments',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
          UserRole.PARENT,
          UserRole.GUARDIAN,
        ],
      },
      {
        id: 'arrears',
        label: 'Fee Arrears & Defaulters',
        icon: 'assignment_late',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
        ],
      },
      {
        id: 'expenses-management',
        label: 'Operating Expenses',
        icon: 'receipt_long',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
        ],
      },
      {
        id: 'payroll',
        label: 'Staff Payroll',
        icon: 'badge',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
        ],
      },
      {
        id: 'financial-reports',
        label: 'Financial Reports & Statements',
        icon: 'analytics',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
        ],
      },
    ],
  },

  {
    id: 'welfare-infirmary',
    title: 'Student Welfare & Infirmary',
    icon: 'medical_services',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.INFIRMARY_NURSE,
      UserRole.TEACHER,
    ],
    items: [
      {
        id: 'occurrence-records',
        label: 'Daily Occurrence Book',
        icon: 'event_note',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
      {
        id: 'clinic',
        label: 'Clinic & Infirmary',
        icon: 'medical_services',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.INFIRMARY_NURSE,
        ],
      },
      {
        id: 'discipline',
        label: 'Discipline & Clubs',
        icon: 'military_tech',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
        ],
      },
    ],
  },

  {
    id: 'stores-assets',
    title: 'Stores & Fixed Assets',
    icon: 'inventory',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.BURSAR,
      UserRole.ACCOUNTANT,
    ],
    items: [
      {
        id: 'inventory',
        label: 'Inventory & Fixed Assets',
        icon: 'inventory',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
        ],
      },
    ],
  },

  {
    id: 'digital-diary',
    title: 'Digital Diary & Media',
    icon: 'campaign',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.ADMISSIONS,
      UserRole.BURSAR,
      UserRole.ACCOUNTANT,
      UserRole.TEACHER,
      UserRole.PARENT,
      UserRole.GUARDIAN,
      UserRole.STUDENT,
    ],
    items: [
      {
        id: 'announcements',
        label: 'Notice Board & Circulars',
        icon: 'campaign',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.ADMISSIONS,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
          UserRole.TEACHER,
          UserRole.PARENT,
          UserRole.GUARDIAN,
          UserRole.STUDENT,
        ],
      },
      {
        id: 'staff-messages',
        label: 'Staff Messages',
        icon: 'forum',
        allowedRoles: [UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER,UserRole.ADMISSIONS,UserRole.BURSAR,UserRole.ACCOUNTANT,UserRole.TEACHER],
      },
      {
        id: 'ediary',
        label: 'Daily Homefun & Communication Diary (E-Diary)',
        icon: 'edit_note',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
          UserRole.PARENT,
          UserRole.GUARDIAN,
          UserRole.STUDENT,
        ],
      },
      {
        id: 'visual-CBC',
        label: 'Visual CBE & Help Desk',
        icon: 'photo_camera',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
          UserRole.PARENT,
          UserRole.GUARDIAN,
        ],
      },
      {
        id: 'whatsapp-bot',
        label: 'WhatsApp Parent Desk',
        icon: 'chat',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
        ],
      },
      {
        id: 'concerns',
        label: 'Parent Concerns',
        icon: 'rate_review',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.PARENT,
          UserRole.GUARDIAN,
        ],
      },
    ],
  },

  {id:'document-verification',title:'Document Verification',icon:'verified_user',isStandalone:true,
    allowedRoles:[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER,UserRole.CURRICULUM_TEACHER,UserRole.TEACHER,UserRole.BURSAR,UserRole.ACCOUNTANT],
    items:[
      {id:'document-serialization',label:'Document Serial Center',icon:'verified_user',allowedRoles:[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER,UserRole.CURRICULUM_TEACHER,UserRole.TEACHER,UserRole.BURSAR,UserRole.ACCOUNTANT]},
    ]},

  {
    id: 'admin-system',
    title: 'Administration & System',
    icon: 'admin_panel_settings',
    allowedRoles: [
      UserRole.SUPER_ADMIN,
      UserRole.ADMIN,
      UserRole.SCHOOL_ADMIN,
      UserRole.HEAD_TEACHER,
      UserRole.DEPUTY_HEAD_TEACHER,
      UserRole.TEACHER,
      UserRole.BURSAR,
      UserRole.ACCOUNTANT,
      UserRole.ADMISSIONS,
    ],
    items: [
      {
        id: 'user-management',
        label: 'User Management & Access',
        icon: 'manage_accounts',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
        ],
      },
      {
        id: 'digital-signature',
        label: 'My Digital Signature',
        icon: 'draw',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
          UserRole.ADMISSIONS,
        ],
      },
      {
        id: 'consent-management',
        label: 'Parent Consent Records',
        icon: 'how_to_reg',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
        ],
      },
      {
        id: 'document-signing',
        label: 'Document Signing Centre',
        icon: 'fact_check',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
          UserRole.DEPUTY_HEAD_TEACHER,
          UserRole.TEACHER,
          UserRole.BURSAR,
          UserRole.ACCOUNTANT,
          UserRole.ADMISSIONS,
        ],
      },
      { id: 'database-backups', label: 'Database Backups & Recovery', icon: 'database', allowedRoles: [UserRole.SUPER_ADMIN] },
      {
        id: 'archived-records',
        label: 'Archived Data Vault',
        icon: 'inventory_2',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
          UserRole.HEAD_TEACHER,
        ],
      },
      {
        id: 'system-logs',
        label: 'System Audit Logs',
        icon: 'manage_search',
        allowedRoles: [
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.SCHOOL_ADMIN,
        ],
      },
    ],
  },
];

// Flat sections for backward compatibility
export const ALL_NAV_SECTIONS: NavGroupDef[] = ALL_NAV_MODULES.map((mod) => ({
  group: mod.title,
  items: mod.items,
}));

export function normalizeRoleAliases(role?: UserRole): UserRole[] {
  if (!role) return [];
  if (role === UserRole.SUPER_ADMIN) {
    return Object.values(UserRole);
  }
  const roles: UserRole[] = [role];
  if (role === UserRole.ADMIN && !roles.includes(UserRole.SCHOOL_ADMIN)) roles.push(UserRole.SCHOOL_ADMIN);
  if (role === UserRole.SCHOOL_ADMIN && !roles.includes(UserRole.ADMIN)) roles.push(UserRole.ADMIN);
  if (role === UserRole.BURSAR && !roles.includes(UserRole.ACCOUNTANT)) roles.push(UserRole.ACCOUNTANT);
  if (role === UserRole.ACCOUNTANT && !roles.includes(UserRole.BURSAR)) roles.push(UserRole.BURSAR);
  if (role === UserRole.PARENT && !roles.includes(UserRole.GUARDIAN)) roles.push(UserRole.GUARDIAN);
  if (role === UserRole.GUARDIAN && !roles.includes(UserRole.PARENT)) roles.push(UserRole.PARENT);
  return roles;
}

export function getFilteredNavModules(role?: UserRole): NavModuleDef[] {
  if(role===UserRole.CURRICULUM_TEACHER)return [{id:'curriculum-review',title:'Curriculum Documents & Approvals',icon:'fact_check',allowedRoles:[role],items:[
    {id:'timetable',label:'Class Timetable',icon:'calendar_view_week',allowedRoles:[role]},
    {id:'school-calendar-plan',label:'School Calendar Plan',icon:'calendar_month',allowedRoles:[role]},
    {id:'learner-support',label:'Learner support',icon:'volunteer_activism',allowedRoles:[role]},
    {id:'syllabus-coverage-plan',label:'Syllabus Planning',icon:'calendar_month',allowedRoles:[role]},
    {id:'schemes-lesson-plans',label:'Scheme Approvals',icon:'fact_check',allowedRoles:[role]},
    {id:'records-of-work',label:'Record Approvals',icon:'task_alt',allowedRoles:[role]},
    {id:'lesson-plans',label:'Lesson Plans',icon:'menu_book',allowedRoles:[role]},
    {id:'document-serialization',label:'Document Serial Center',icon:'verified_user',allowedRoles:[role]},
  ]},{id:'staff-management',title:'Staff Management',icon:'badge',allowedRoles:[role],items:[{id:'staff-leave',label:'Staff Leave',icon:'event_available',allowedRoles:[role]}]}];
  const activeRoles = normalizeRoleAliases(role || UserRole.SUPER_ADMIN);
  return ALL_NAV_MODULES.map((module) => {
    const isModuleAllowed = module.allowedRoles.some((r) => activeRoles.includes(r));
    if (!isModuleAllowed) return null;

    const allowedItems = module.items.filter((item) => {
      if (item.id === 'teacher-profile' && ![UserRole.TEACHER, UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER].includes(role!)) return false;
      return item.allowedRoles.some((r) => activeRoles.includes(r));
    }).map(item=>item.id==='formative-assessments'&&[UserRole.PARENT,UserRole.GUARDIAN].includes(role!)?{...item,label:'Daily Learning Assessment'}:item);

    if (allowedItems.length === 0) return null;

    return {
      ...module,
      title: role === UserRole.TEACHER && module.id === 'welfare-infirmary' ? 'Student Welfare' : module.title,
      items: allowedItems,
    };
  }).filter((mod): mod is NavModuleDef => mod !== null);
}

export function getFilteredNavSections(role?: UserRole): NavGroupDef[] {
  const filteredModules = getFilteredNavModules(role);
  return filteredModules.map((mod) => ({
    group: mod.title,
    items: mod.items,
  }));
}

export function isTabPermitted(tab: TabType, role?: UserRole): boolean {
  if (tab === 'database-backups') return role === UserRole.SUPER_ADMIN;
  if (!role) return false;
  if (['slot-applications', 'onboard-queue', 'new-applications', 'admission-assessments', 'admission-decisions', 'admission-offers', 'admission-enrolment', 'admission-settings'].includes(tab)) return false;
  if(role===UserRole.CURRICULUM_TEACHER)return CURRICULUM_TEACHER_TABS.includes(tab);

  // Administrators and Super Admins have full access across the entire school platform
  if (
    role === UserRole.SUPER_ADMIN ||
    role === UserRole.ADMIN ||
    role === UserRole.SCHOOL_ADMIN
  ) {
    return true;
  }

  const activeRoles = normalizeRoleAliases(role);

  // Map sub-tabs and aliases to their parent or canonical navigation permission
  const tabAliases: Record<string, TabType> = {
    'teaching-staff': 'teachers-staff',
    'teachers': 'teachers-staff',
    'staff-directory': 'teachers-staff',
    'cashflow-ledger': 'financial-reports',
    'scheme-of-work-builder': 'schemes-lesson-plans',
    'capitation-income': 'financial-reports',
    'assessments': 'formative-assessments',
    'complaints': 'concerns',
    'defaulters-receipts': 'arrears',
  };

  const effectiveTab = tabAliases[tab] || tab;

  for (const module of ALL_NAV_MODULES) {
    const found = module.items.find((item) => item.id === effectiveTab);
    if (found) {
      return found.allowedRoles.some((r) => activeRoles.includes(r));
    }
  }
  return false;
}

export function getRoleDisplayName(role?: UserRole): string {
  switch (role) {
    case UserRole.SUPER_ADMIN:
      return 'Super Administrator';
    case UserRole.ADMIN:
      return 'School Director';
    case UserRole.SCHOOL_ADMIN:
      return 'School Administrator';
    case UserRole.HEAD_TEACHER:
      return 'Principal / Head Teacher';
    case UserRole.DEPUTY_HEAD_TEACHER:
      return 'Deputy Head Teacher';
    case UserRole.ADMISSIONS:
      return 'Admissions Officer';
    case UserRole.BURSAR:
    case UserRole.ACCOUNTANT:
      return 'Bursar / Finance Officer';
    case UserRole.TEACHER:
      return 'CBC Educator';
    case UserRole.PARENT:
    case UserRole.GUARDIAN:
      return 'Parent / Guardian';
    case UserRole.STUDENT:
      return 'CBC Learner';
    default:
      return 'Guest';
  }
}

export function getRoleBadgeStyle(role?: UserRole): { bg: string; text: string } {
  switch (role) {
    case UserRole.SUPER_ADMIN:
      return { bg: 'bg-[#791329]/15', text: 'text-[#791329]' };
    case UserRole.ADMIN:
    case UserRole.SCHOOL_ADMIN:
      return { bg: 'bg-rose-100', text: 'text-rose-900' };
    case UserRole.HEAD_TEACHER:
      return { bg: 'bg-purple-100', text: 'text-purple-900' };
    case UserRole.DEPUTY_HEAD_TEACHER:
      return { bg: 'bg-indigo-100', text: 'text-indigo-900' };
    case UserRole.ADMISSIONS:
      return { bg: 'bg-blue-100', text: 'text-blue-900' };
    case UserRole.BURSAR:
    case UserRole.ACCOUNTANT:
      return { bg: 'bg-amber-100', text: 'text-amber-900' };
    case UserRole.TEACHER:
      return { bg: 'bg-emerald-100', text: 'text-emerald-900' };
    case UserRole.PARENT:
    case UserRole.GUARDIAN:
      return { bg: 'bg-sky-100', text: 'text-sky-900' };
    case UserRole.STUDENT:
      return { bg: 'bg-cyan-100', text: 'text-cyan-900' };
    default:
      return { bg: 'bg-gray-100', text: 'text-gray-700' };
  }
}
