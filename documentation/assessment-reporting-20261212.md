# Assessment reporting verification — 12 December 2026

The Assessment Tools Suite previously used tool-session records alone for its reports and analysis. Existing saved CBC formative and summative results were omitted. Failed or unresolved requests could also render fallback zero metrics. The school dashboard converted rubric bands to fixed percentage estimates instead of using paired raw marks and maxima.

The suite now reads saved CBC results and submitted tool outcomes through a school- and teacher-scoped reporting endpoint. Legacy results retain their actual source and recorded status; they are not created as tool sessions or given invented approval status. Blank or draft tool entries do not count as completed assessments. Period changes invalidate older requests, and loading errors remain explicit.

Reports and dashboard means reuse the existing assessment score verification and repeated-import rules. Identical summative copies count once, conflicting copies require verification, invalid raw/maximum pairs do not produce a percentage, and actual zero marks remain zero. Dashboard subject means combine matching subject names using the number of scored results. Unlinked legacy learner records do not become a subject bar merely because they contain a technical learning-area ID.

## Online reconciliation

The application reporting functions were run inside a read-only PostgreSQL transaction for the current school period, 2026 Term 3. Only aggregate results were retained. No production marks, links, or schema were modified.

| Measure | Verified count |
| --- | ---: |
| Stored summative rows before reconciliation | 1,930 |
| Unlinked legacy rows excluded from school learner results | 14 |
| Repeated physical copies collapsed in presentation | 949 |
| Logical summative results available in reports | 967 |
| Results with valid numeric marks | 949 |
| Results requiring score verification | 18 |
| Genuine numeric zero marks | 1 |
| Active learners in scope | 166 |
| Active learners with a usable recorded outcome | 145 |
| Learner assessment coverage | 87% |
| Recorded EE/ME outcome share | 79% |

The 18 verification records remain visible in reporting, with their existing issues and repeated-copy IDs retained. Existing investigation evidence is in [investigation/README.md](investigation/README.md). No disputed score was replaced with a guessed value.

## Validation

- Full backend suite: 153 suites, 1,771 tests passed.
- Focused checks cover real zero marks, unscored rubrics, blank drafts, saved CBC results without tool sessions, repeated imports, conflicts, invalid marks, invalid periods, school isolation, and teacher stream/subject scope.
- Chrome workflows at 1440, 375 and 768 pixels cover CBC record visibility, raw-mark means, source labels, zero-mark learner reports, failed-request recovery, stale-period responses, and unassessed periods.
- Frontend browser command: `npm --prefix Frontend/smartshule run test:assessment-reporting`.
