# Security testing account and permissions matrix

All identities are fictional. Passwords are generated per account into the Git-ignored `lab-seed/.local/credentials.json` after seeding. This matrix describes existing application permissions; it does not grant new rights.

| Role | Fixture accounts | Intended allowed scope | Denied control |
| --- | ---: | --- | --- |
| SUPER_ADMIN | 2 | Existing global administration | Still requires authentication; use only the local lab |
| ADMIN | 4 | School administration and existing approval actions | Unauthenticated calls |
| SCHOOL_ADMIN | 3 | School administration; includes designated school director | Another school except where the existing application explicitly grants global authority |
| HEAD_TEACHER | 2 | Academic leadership and existing review flows | Unapproved financial powers not granted by existing RBAC |
| DEPUTY_HEAD_TEACHER | 2 | Existing deputy academic permissions | Approval actions limited to the application role policy |
| ADMISSIONS | 5 | Existing admissions/staff permissions | Financial and privileged administration routes |
| BURSAR | 5 | Billing, financial records and existing authorized actions | Unassigned administrative capabilities; self-approval when prohibited |
| ACCOUNTANT | 6 | Existing accounting permissions | Privileged user management and forbidden approval actions |
| CURRICULUM_TEACHER | 2 | Scheme/record review and existing permitted document reads | Teacher authoring and unrelated school administration |
| TEACHER | 21 | Assigned class/stream/learning area for the academic period | Unassigned subjects/classes, other teachers’ work and other-school learners |
| PARENT | 128 | Linked learners via normalized parent links | Another parent’s learners or finance |
| GUARDIAN | 125 | Linked learners via guardian and parent links | Unlinked learners and another-school data |
| STUDENT | 30 | Existing STUDENT role authentication and routes | No new user-to-learner binding or broader learner access is invented |

## Repeatable scenarios

| Scenario | Local fixtures | Expected check |
| --- | --- | --- |
| Parent isolation | `parentA`, `studentA`, `parentB`, `studentB` | Parent A can access its linked children; cannot access parent B’s unrelated child. |
| Tenant boundary | `otherParent`, `boundaryStudent`, `boundarySchoolId` | Main-school teacher/parent cannot read boundary-school child. Document actual privileged-role behavior rather than assuming all admin roles are tenant limited. |
| Teacher duties | `assignedTeacher`, `assignedClass`, `assignedStream`, `assignedArea`, `unassignedTeacher` | Assigned teacher works within duties; unassigned teacher is denied. |
| Approval separation | Submitted schemes, record drafts, pending purchase requests and leave | Teacher/bursar cannot obtain extra review powers by changing request fields. |
| Inactive and suspended logins | `suspended-admin.*`, `inactive-parent.*`, suspended learner accounts | Login/session access follows the unchanged authentication rules. |
| Archived learners | ARCHIVED learners plus `deleted_students` snapshots | Archive reads/restores require existing archive permissions; no automatic purge runs in the lab launcher. |
| Authentication/session tests | Distinct passwords, local-only JWT signing keys, multiple role accounts | Exercise login, expiry, refresh, logout, password reset and role checks through the real API. No forged tokens or pre-created sessions are seeded. |
| Financial integrity | Unpaid/partial/paid/arrears invoices, credits and credit applications | Amounts reconcile, duplicate payment references are rejected, and unauthorized updates fail. |
| Audit integrity | Explicitly labelled synthetic `system_logs`, immutable document serials | Authorized actions create new audit evidence; serial registry UPDATE/DELETE remains blocked. |
| Signature and biometric enrollment | Expired consumed signing challenge, unsigned report batch, zero pre-enrolled WebAuthn keys | Generate fresh OTPs and enroll actual browser authenticators; no usable credentials or fake signatures bypass verification. |

Actual target IDs are written to `.local/targets.json`. The boundary school adds one learner, one guardian, one teacher profile and three accounts beyond the requested main-school population. Main school has exactly 300 learners, 250 guardians, 20 teachers and 10 support staff by default, plus leadership accounts/profiles.

Director is a designation on a SCHOOL_ADMIN account because DIRECTOR is not an implemented role. Support staff have existing ADMISSIONS, ACCOUNTANT or BURSAR roles and no teaching assignments. Payroll uses the existing teacher/profile table for support staff as well as teachers. Leadership profiles are additional to the 20 teachers.

STUDENT accounts are supplied for authentication/RBAC testing. The current schema does not implement a user-to-learner foreign key; no new linkage or authorization shortcut is introduced.
