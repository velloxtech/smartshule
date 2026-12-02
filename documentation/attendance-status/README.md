# Attendance status interpretation

The teacher register, administrative morning roll-call dashboard and attendance reports use the following meanings. Existing saved status values are retained; no database migration or historical data rewrite is required.

| Saved status | Meaning | Counts as attending |
| --- | --- | --- |
| PRESENT | Learner is present | Yes |
| LATE | Learner arrived late | Yes |
| ABSENT | Absence without an approved excuse recorded | No |
| EXCUSED | Approved absence | No |
| SICK | Reported medical absence | No |
| No entry | Attendance not recorded | Neither present nor absent |

Attendance rate is `(Present + Late) / marked learners`. Excused and Sick remain in the marked denominator as recorded non-attendance. Unmarked learners are displayed separately and excluded from the denominator. A register with only some learners marked is partial, rather than a completed class register.

A new register starts unmarked. Teachers can explicitly mark remaining learners Present, choose individual statuses, save marked entries, and return to the remaining learners. Saved Sick values are available in the editor. Read errors no longer create a default all-present roster. Stale requests cannot replace a newly selected register.

The administrative overview and grade chart distinguish all five statuses and unmarked learners. Excused/Sick are no longer folded into an Absent chart segment, Sick is no longer folded into the Excused counter, and Late contributes to attendance percentages. Drill-down actions filter the selected absence type. The morning dashboard and its trends use DAILY_MORNING records, so afternoon/lesson entries cannot override a morning status.

Resolving guardian contact is a follow-up action, not an attendance status change. The admin label states this explicitly. Resaving the register retains saved follow-up and notification evidence; it does not resend an absence SMS already recorded as sent. Follow-up saves invalidate the dashboard cache. Teacher exports no longer claim that every absence has triggered an SMS, and an empty parent history does not export a fictional Present entry.

The local lab fixture generator now emits DAILY_MORNING register types and includes Present, Absent, Late, Excused and Sick examples. CBE attendance totals include Late as attending. Rerunning the seed remains non-destructive; use the documented fresh lab database procedure if an earlier lab baseline contains the old unsupported DAILY fixture type.

Verification covers nine backend attendance/follow-up tests, three frontend status tests, backend compilation, frontend type checking and bundle compilation. The lab source checks and real isolated PostgreSQL fixture/read-back/idempotency checks also pass. HTTP/browser end-to-end checks still require the local running application because this environment blocks server sockets. No production deployment or live school data modification was performed.
