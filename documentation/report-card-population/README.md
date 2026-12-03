# Report card class population correction

The report card labelled a stream rank and stream headcount as “Class Position”.
The class broadsheet also excluded learners without a stream when a class had
multiple streams. Missing population data was displayed as a class of one.

The report screen, print output and PDF now use the class position paired with
the class population. Population includes active learners without assessment
marks. Learners awaiting stream allocation appear in an “Unassigned stream”
section in multi-stream class broadsheets; no stream is created in the database.
Inactive learners and learners belonging to another school/class are excluded.
Stream positions and populations remain available separately in the API.
Teacher access to the additional section requires a class-wide assignment.

Class population is displayed even when a learner is not ranked. Missing counts
are shown as unavailable. Report requests discard obsolete responses when the
learner or term changes, and use the selected term's academic year when supplied.

Changed implementation: `BroadsheetUseCases.ts`, `ReportCardsView.tsx`, frontend
`types.ts`, and `utils/reportCardStanding.ts`. No migration or database write is
required to install this fix. Existing report retrieval recalculates current
cohort rankings through the existing service.

Verification:

- 26 backend tests passed across ranking, class population, learner report history
  and examination broadsheet suites; the final roster suite also passed all eight
  tests after adding the missing-class-field scenario.
- Mixed roster scenario: two learners in East, one in West and one unassigned;
  only two have marks. Class population is four, East population is two, and
  class rank differs correctly from stream rank.
- Inactive, cross-school and conflicting class assignments excluded. A valid
  stream assignment still counts when the legacy class field is missing.
- Stream teacher cannot read the unassigned or other stream learners.
- Five passing frontend standing tests for class versus stream scope, restricted
  broadsheets, unassessed learners, missing values and invalid rank/denominator.
- Backend compilation, frontend type checking and production bundle build.

All scenario records are fictional and tests use isolated in-memory repositories.
No production database was accessed. Live browser/database verification remains
necessary in a permitted local or staging environment. Historical enrollment
snapshots are outside this change: calculations retain the existing current-roster
behavior rather than introducing a new enrollment-history model.
