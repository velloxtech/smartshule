# Staff directory fields

Accountant, admissions and other support staff cards were displaying teaching-only TSC, class assignment and specialization fields, including misleading Unassigned warnings and empty rows. Staff cards now share role-aware details: instructional staff retain TSC/class/learning areas; other staff show employee number and department. Assignment controls appear only for instructional roles. Profile headers and TSC detail sections use the same classification. Missing qualifications no longer default to Bachelor of Education.

Role normalization is consistent for spaced/uppercase role labels and packaged/web clients. Card details wrap rather than truncate; cards align at the top instead of stretching shorter staff cards. Profile, edit, clock and deletion behaviour remains unchanged. No staff records or permissions are modified.

Changed files are `TeachersView.tsx` and the new `StaffRosterDetails.tsx` under `Frontend/smartshule/src/components`. Four tests in `tests/staff-roster-presentation.test.tsx`, the button contrast audit, type checking and production build pass. Live visual verification remains outstanding under the previously documented browser restrictions. No database migration or backend restart is required.
