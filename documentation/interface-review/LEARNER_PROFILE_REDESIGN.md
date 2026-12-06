# Learner profile redesign

The compact, long learner dialog is now a responsive workspace with a learner identity header, section navigation, scrolling content and fixed actions. Overview groups identity, class, enrolment, learning level, attendance and the primary contact. Contacts groups guardians and emergency contacts with call links; Health & support shows recorded needs without assuming the child has no medical or learning needs. Fees appears only for supported staff/parent roles and is requested when that section is opened. The existing backend still enforces school, class and parent-child access.

The profile uses maroon navigation and actions, a green active-status badge, and amber attention styling only when health/support notes exist. Missing birth dates no longer use a fictional date, and CBE labels follow the saved EE/ME/AE/BE value rather than always saying Meeting. Missing values are explicit, invalid attendance/date values do not render NaN/Invalid Date, and freshly cleared health fields do not resurrect old roster data. Empty phone numbers do not create invalid call links.

Requests ignore stale responses after closing, changing learners or changing account/school/view mode. Rendered details/fees are keyed to that same scope, so prior learner/account data cannot flash during a change. Loading, retry and error states remain usable with the original roster details. Unavailable fee amounts are not converted to false zero balances. Action buttons appear only when their callbacks and view roles support them. Parent-link/assessment actions close the profile before opening their next screen.

The profile-history page shares the same identity presentation and opens the full profile. On phones the learner picker collapses after selection and provides Change learner; on desktop it stays visible. Search controls, year filters, empty states and report table scrolling use the shared responsive controls. Report-card history APIs, class population and print data are unchanged.

## Files and verification

- `Frontend/smartshule/src/components/modals/LearnerProfileModal.tsx`
- `Frontend/smartshule/src/components/common/LearnerProfileSections.tsx`
- `Frontend/smartshule/src/components/views/LearnerProfilesView.tsx`
- `Frontend/smartshule/tests/learner-profile-presentation.test.tsx`

Seven presentation/data checks and the button contrast/accessibility audit pass. Frontend type checking and production build pass. These checks cover identity, actual rubric labels, missing/invalid fields, guardian/emergency contact rendering, fee-role gating and cleared health notes. Live browser, keyboard/touch-device verification and screenshots remain outstanding because this environment blocks loopback browser test servers. No database records, schema, API contracts, approval workflows or production services were modified.
