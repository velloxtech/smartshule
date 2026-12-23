# SmartShule CBC/CBE curriculum completeness report

## Existing functionality reused

- Existing `learning_areas`, `strands`, and `sub_strands` tables remain the curriculum hierarchy consumed by the CBC APIs and scheme-of-work builder.
- Existing `ICBCAssessmentRepository`, strand/substrand use cases, curriculum planning services, scheme import service, and curriculum UI remain in use.
- Existing school-scoped learning areas are matched by `(school_id, grade_level, code)` before an import writes anything.
- Existing strands and substrands are matched by their parent and code before an import writes anything.

## New functionality added

- Additive catalogue metadata for curriculum levels, versions, source documents, and import runs.
- An idempotent JSON importer with strict validation, natural-key reuse, transaction rollback, checksums, and import error logging.
- A canonical dataset contract in `cbc_curriculum.json` and `cbc_curriculum.csv`.

## Verification status

The checked-in dataset is deliberately marked `PENDING_OFFICIAL_EXTRACTION` and contains no curriculum rows. This is intentional: no strand, substrand, outcome, competency, PCI, value, assessment method, resource, or lesson allocation has been fabricated. It must not be imported until official KICD documents are extracted and reviewed into rows with `status: "VERIFIED"`.

Official catalogue pages identified for controlled extraction:

- Playgroup/Pre-Primary: https://kicd.ac.ke/cbc-materials/pre-primary/
- Lower Primary (Grades 1–3): https://kicd.ac.ke/cbc-materials/lower-primary/
- Upper Primary (Grades 4–6): https://kicd.ac.ke/cbc-materials/curriculum-designs/upper-primary-designs/
- Junior School (Grades 7–9): https://kicd.ac.ke/cbc-materials/curriculum-designs/junior-school-designs/

The importer rejects the checked-in pending manifest, so the system cannot be falsely reported as 100% complete. Once the official designs are extracted and manually verified, set the dataset status to `VERIFIED`, add the rows, and run:

```powershell
$env:CURRICULUM_SCHOOL_ID = '<school-id>'
npm run curriculum:import -- cbc_curriculum.json
```

The import creates/updates only verified records and records the result in `curriculum_import_runs`.
