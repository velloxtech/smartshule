# Fictional lab module record counts

Counts below describe the configured seed baseline. `verify` writes actual fixture and whole-database counts to `.local/verification.json`. The real PostgreSQL single-user test reads back the same baseline and checks repeat inserts.

The main school has 300 learners, 250 guardians, 20 teachers and 10 support staff. A boundary school adds one learner, one guardian and one teacher profile. Leadership profiles are additional to the teaching population. No production identities or records are included.

| PostgreSQL table | Fixture rows |
| --- | ---: |
| academic_terms | 4 |
| academic_years | 2 |
| admissions_enquiries | 10 |
| archive_retention_policies | 1 |
| attendance_registers | 160 |
| biometric_credentials | 0 |
| book_loans | 10 |
| books | 10 |
| bulk_billing_batches | 1 |
| cbc_report_cards | 300 |
| class_teacher_assignments | 16 |
| classrooms | 9 |
| complaints | 10 |
| curriculum_planning_config | 2 |
| curriculum_trackers | 16 |
| deleted_students | 4 |
| document_serial_aliases | 6 |
| document_serial_registry | 6 |
| document_signature_records | 0 |
| document_signing_batch_items | 1 |
| document_signing_batches | 1 |
| document_signing_challenges | 1 |
| ediary_entries | 16 |
| expenses | 27 |
| fee_banner_configs | 1 |
| fee_credit_applications | 1 |
| fee_structures | 8 |
| financial_approval_requests | 1 |
| fixed_assets | 12 |
| formative_assessments | 300 |
| global_subjects | 2 |
| goods_received_notes | 8 |
| guardians | 251 |
| inventory_items | 12 |
| inventory_purchase_requests | 12 |
| inventory_stock_movements | 16 |
| inventory_supplier_invoices | 8 |
| learner_support_cases | 0 |
| learning_areas | 16 |
| lesson_plans | 48 |
| lunch_enrollments | 30 |
| lunch_expenses | 1 |
| lunch_payments | 15 |
| occurrence_records | 10 |
| other_incomes | 1 |
| parent_consent_requests | 1 |
| parent_consent_responses | 8 |
| payments | 201 |
| payroll_records | 34 |
| records_of_work | 36 |
| schemes_of_work | 16 |
| schools | 2 |
| signature_policies | 1 |
| signature_profiles | 1 |
| staff_leave_policies | 1 |
| staff_leaves | 10 |
| staff_messages | 10 |
| stock_transactions | 8 |
| strands | 16 |
| streams | 17 |
| student_fee_credits | 51 |
| student_invoices | 352 |
| student_parent_links | 301 |
| student_sponsorships | 50 |
| students | 301 |
| sub_strands | 16 |
| subject_teacher_assignments | 32 |
| summative_assessments | 300 |
| system_logs | 23 |
| teacher_clockins | 10 |
| teacher_correction_requests | 10 |
| teachers | 35 |
| timetables | 16 |
| transaction_reversal_requests | 1 |
| users | 335 |

| Runtime module | Fixture records |
| --- | ---: |
| clinicProfiles | 10 |
| clinicVisits | 10 |
| announcements | 4 |
| clubs | 1 |
| incidents | 10 |
| notifications | 10 |
| helpRequests | 10 |
| progressPhotos | 10 |

`teachers` contains the application’s payroll/staff profiles: teaching, support, head/deputy leadership and one boundary-school profile. `users` also includes administrative, parent/guardian, student-role and inactive/suspended control accounts. The 30 student-role accounts exercise existing authentication permissions; the schema does not implement an independent account-to-learner binding.

WebAuthn credentials and successful document signature records are intentionally zero. Populate them through real authenticated browser enrollment/signing. The lab provides expired consumed challenges, an unsigned batch, signature policy and profile, and immutable serialized documents without fabricating usable authentication material.

The 16 mathematics schemes include 4 pending schemes and 12 approved schemes, with incomplete/rescheduled work. Language areas and their official-definition-shaped fictional catalogue are available for subject-restriction tests and further planning. Teacher-reported coverage remains separate from verified coverage.

Financial fixtures include 50 prior-term arrears invoices, 50 sponsorship discounts, 50 overpayment credits plus a separate credit-application example at default sizes. No financial gateway is called.
