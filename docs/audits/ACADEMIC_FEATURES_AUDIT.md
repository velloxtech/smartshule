# SmartShule academic features audit

Date: 2026-12-08. Branch: `feature/academic-portfolio-scheme-import`.

This implementation extends the existing learner, formative/summative assessment, CBE report, scheme, calendar and assignment records. No production database, financial record, attendance record or curriculum dictionary was modified during development. Tests use isolated in-memory fixtures and a disposable PostgreSQL 18 server on localhost port 55438.

## Existing functionality and discovered gaps

| Area | Baseline | Audit finding and implementation |
| --- | --- | --- |
| Formative / daily assessments | PARTIALLY IMPLEMENTED | Curriculum, methods, competencies, rubric levels, observations and evidence notes existed. Added activity, improvement, recommendation and optional activity-score metadata to the existing formative row. Connected the normal daily-entry action, authorized learning-area loading and real save acknowledgement. |
| Assessment publication | MISSING | No explicit publication lifecycle existed. Parent CBC endpoints and the guardian dashboard could return unpublished assessments. Added versioned DRAFT → SUBMITTED → PUBLISHED / RETURNED metadata; changes invalidate publication. Parents receive approved content only. |
| Parent academic access | PARTIALLY IMPLEMENTED | Linked-child permissions existed, but report APIs and parent screens also automatically blocked academics using outstanding fees. Replaced this with manual learner/category restrictions and audit history. Finance, attendance and welfare services retain their existing access. |
| Learner profile / history | PARTIALLY IMPLEMENTED | Learner profiles and saved report history existed. Added the Academic Portfolio and Academic Access Control sections directly to the existing profile modal. Parents have Daily Learning Assessment and Academic Portfolio navigation entries using the same services. |
| Consultation / evidence | MISSING | Public media uploads were unsuitable for private academic evidence. Added separately authorized private files, explicit parental-sharing approval, a published consultation projection, and an isolated print / Save PDF document. |
| Schemes of Work | PARTIALLY IMPLEMENTED | Structured lessons, editable planners and DRAFT/SUBMITTED/APPROVED/REJECTED approval already existed. Imported lessons now use those same records, allocations, editor and review methods. |
| Scheme import | MISSING | Marks CSV import existed; scheme-document import did not. Added source upload, extraction, mapping, editable preview, strict dictionary validation, annual term splitting, conflict review, transactional draft saving and resumable import sessions. |
| Calendar integration | EXISTING AND VERIFIED | CalendarPlanningService already calculates real slots from term dates, active timetables, teaching weekdays and configured closures. Imports reuse it; no independent calendar engine was introduced. |
| Resource links / templates | MISSING | Added school-managed HTTPS resource links and downloadable DOCX, XLSX and CSV templates. No external website is scraped or commercial document redistributed. |

## Design and data ownership

`AcademicAccessService`, `AcademicPortfolioService`, `AcademicFileService` and `SchemeImportService` compose the existing repositories and `TeacherAssignmentAccess`. `AppContainer` wires them for the existing PostgreSQL deployment and isolated tests. No replacement learner, assessment, finance or scheme store was introduced.

The additive migration is `database/migrations/20261208_academic_features.sql`; its runtime definition is `src/infrastructure/database/postgres/AcademicFeatureSchema.ts`. It adds:

- `formative_assessments.learning_details` JSONB for the new daily-learning fields, written atomically with the assessment.
- Learner-history indexes on the existing assessment tables.
- `academic_feature_documents`, containing versioned access policies, publication metadata, private-file metadata, import sessions/provenance and approved resource links. It contains no file bytes and does not duplicate assessment scores or learner records.
- `academic_feature_events`, an append-only application audit history, with a composite foreign key to its school-scoped document. Restriction reasons, internal remarks and feedback revisions are available only to authorized staff.

School and learner relationships are checked in services and again in PostgreSQL writes. Learner foreign keys use `ON DELETE SET NULL`, with an immutable learner-identity snapshot retained in private metadata. Normal archival remains possible, and restored records can recover their associated restrictions/publication/evidence metadata. Import sessions, generated schemes, replacements and their audit event commit in one transaction. CAS revisions, row locks and duplicate-source hashes protect retries and concurrent changes.

PostgreSQL is the supported persistent adapter for these extensions. The optional MongoDB adapter explicitly fails closed for academic publication/restriction writes rather than silently storing security state in process memory. Its parent finance and welfare services remain independent.

## Academic visibility and restrictions

The resource categories are `DAILY`, `FORMATIVE`, `SUMMATIVE`, `PORTFOLIO`, `PROGRESS_REPORTS` and `REPORT_DOWNLOADS`. Daily and formative presentations share the existing formative records; either corresponding restriction prevents access to those records through alternative formative representations. A portfolio-only restriction does not disable separately permitted daily learning.

Only SUPER_ADMIN, ADMIN, SCHOOL_ADMIN, HEAD_TEACHER and DEPUTY_HEAD_TEACHER can restrict or restore academic access. The profile shows the existing Finance & Fees service's actual ledger-based outstanding position; no fee-structure estimate or automatic debt restriction is used. Restriction and restoration record categories, reason, internal remarks, actor, server timestamp, optional expiry and revision in the audit history. Parent responses contain only effective category status and configured school contact details.

Parents must also satisfy the existing authoritative guardian/learner links and `canViewAcademics` permission. Restrictions apply per child, independently from authentication and sibling records. Staff access uses current school/class/stream/learning-area assignments. Subject teachers receive subject-limited history; aggregate report access and report review history require the class teacher or school leadership. Historic records are not removed merely because they predate the current term.

Publication metadata binds to a canonical hash of the actual persisted assessment/report content. Editing the source record makes the old approval ineffective. Teachers may submit their own assessments; leadership publishes, returns or unpublishes. Feedback revisions retain previous and next metadata in the staff-only audit. Existing historical assessments are **not silently published** during migration: the school must review and publish the records it wants parents to receive.

Checks cover the existing CBC routes, the embedded guardian dashboard summary, the new portfolio, consultation/export projections and authenticated evidence downloads. Academic responses use private/no-store cache headers. Parent notice text does not disclose internal reasons, remarks or sensitive financial information. Financial records and account status are never changed by an academic restriction.

## Private academic files

Evidence accepts JPEG, PNG, WebP and PDF, up to 10 MB; scheme sources accept DOCX, XLSX, CSV and PDF, up to 15 MB. Extension, magic bytes, encoding, base64 bounds and file size are validated. Files receive random storage keys, private filesystem permissions and database metadata with an integrity hash. They are served through authenticated attachment responses, never public `/uploads` URLs.

Every download rechecks school, learner, assignment/link permissions, effective resource restrictions, publication freshness and parental-sharing approval. A file approved for sharing is still unavailable until it belongs to an accessible published assessment. Private storage paths and internal audit remarks are not returned to parents. Downloads also discard a response if the client account/portal changes while it is in flight.

Production uploads fail closed until `ACADEMIC_PRIVATE_STORAGE_ROOT` points to approved persistent private storage outside public assets/uploads. Backup, retention and any multi-instance storage arrangement must be reviewed with the deployment configuration. Development fixtures use temporary directories and are removed after tests.

## Scheme import fidelity and lifecycle

1. Upload an original document and select an authorized class/stream, learning area and academic year.
2. Extract structured Office tables/worksheets or CSV. Word and Excel parsing uses a bounded OOXML reader with archive checksums, safe paths, expansion/row/cell limits, entity/macro rejection and formula rejection. Extraction runs in a worker with memory/time limits and bounded concurrency. No parser package dependency was added.
3. Detect source year, grade, learning-area hints and explicit term labels; show uncertain or missing boundaries for correction.
4. Map headers, edit every lesson field, inspect unmapped information and select exact curriculum mappings where names are ambiguous.
5. Validate existing grade/area/strand/sub-strand/outcome relationships. Matching preserves punctuation and mathematical operators; uncertain matches never create dictionary records. Source extras remain on the lesson and the original document remains downloadable.
6. Preview separate term schemes and actual instructional slots. Configured holidays, breaks, examination closures and other non-teaching exceptions are handled by the existing calendar service. Insufficient periods are shown without removing or silently compressing content. Missing calendar/timetable setup permits an unaligned draft, but imported drafts must be aligned before submission.
7. Resolve existing schemes by cancelling, saving a new draft version, merging selected existing lessons into a new draft, or replacing a confirmed unlocked draft. Approved/submitted/locked schemes and drafts with linked lesson plans are protected. A replacement retains the full previous snapshot in import history. Duplicate positions and stale preview/calendar fingerprints block confirmation.
8. Confirm and save all generated terms transactionally. Repeated uploads/commits return the original session/scheme IDs. Continue editing and use the existing approval workflow, lesson-plan creation, records of work and curriculum coverage services.

PDF extraction uses `/usr/bin/pdftotext` only where already installed, with a timeout, output limits and mandatory extraction warnings. No converter is fetched or installed automatically. Scanned PDFs without text, legacy `.doc`, unsafe Office archives and formula-dependent workbooks fail clearly. Legacy conversion and OCR remain explicit deployment capability limits.

## Interfaces and API contracts

All new endpoints are authenticated under `/api/v1/academic-features`; they retain `{ success, data, message, error }` response conventions.

| Method and relative route | Purpose / boundary |
| --- | --- |
| GET `/learners/:id/portfolio` | School/learner-scoped academic history; parent publication and restriction checks; teacher subject filtering. Filters: year, term, dates, area, strand, method, level, record type, evidence-only, consultation and bounded pagination. `section=daily` forces formative content and enforces daily/formative permissions. `export=true` additionally enforces download restrictions. |
| GET / POST `/learners/:id/access` | Safe status for linked parents; complete policy/history and CAS restriction/restoration for authorized managers. |
| POST `/assessments/:kind/:id/publication` | Save learning feedback, submit, publish, return or unpublish existing records. `kind` is formative, summative or report. |
| GET `/assessments/:kind/:id/history` | Authorized staff review history; subject-only teachers cannot inspect aggregate report review history. |
| POST `/files`; GET `/files/:id`; POST `/files/:id/sharing` | Private upload, reauthorized download and leadership sharing review. |
| GET / POST `/scheme-imports`; GET / PUT `/scheme-imports/:id` | Resume/create/review/edit a teacher-owned source import. |
| POST `/scheme-imports/:id/commit` | Confirm validated term drafts, conflict actions and calendar fingerprints transactionally. |
| POST `/imported-schemes/:id/align` | Align an unlocked unused imported draft to actual instructional periods, preserving source numbering and content. |
| GET `/scheme-template/:format` | Staff-only DOCX/XLSX/CSV templates. |
| GET / POST `/scheme-resources`; PUT `/scheme-resources/:id` | Staff resource discovery and manager-only creation/update/archival. |

The existing `/CBC/formative` payload accepts optional `learningDetails`; no alternative recording endpoint was introduced. Existing parent CBC lists/report downloads and `/students/guardian/me` now enforce the same publication/access policy.

## Verification and remaining deployment limits

Exact suite results, browser artifacts, implementation statuses and blockers are maintained in `ACADEMIC_FEATURES_PROGRESS.md` and `evidence/academic-features/`. SQL is validated against disposable PostgreSQL; no production migration is applied. The repository has no installed Prisma CLI or backend ESLint command; frontend lint is the existing TypeScript check, and backend compilation plus SQL tests validate the runtime path.

Before production merge/deployment, review the additive migration and configure persistent private storage. Explicitly review historical publication choices. Legacy DOC conversion, OCR and Safari/WebKit verification require capabilities not available in the current verified environment. No production deployment is triggered by this feature branch.
