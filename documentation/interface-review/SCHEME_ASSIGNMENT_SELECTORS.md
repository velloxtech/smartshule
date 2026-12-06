# Scheme class and learning-area selectors

The schemes list previously derived filter options only from saved schemes. An assigned class without a scheme therefore disappeared from the selector. The scheme editor offered a combined syllabus list without class and subject filters.

Implemented:

- A shared assignment hook loads the existing period-aware teacher-authorized context. That backend response already combines class-teacher and subject-teacher duties; the frontend now uses both rather than inferring assignments from saved work.
- Schemes/lesson list filters include assigned classes and their authorized subjects even before any document exists. Authorized saved documents remain available for filtering and history.
- The scheme editor uses the same retained class/subject selections and filters its saved syllabus choices accordingly. Changing to a class without a syllabus clears the previous selection and provides an action to open Syllabus Planning.
- Loading and retry states distinguish missing assignments from missing plans. Requests are scoped to the signed-in account, school and remembered academic period, with cancellation of stale responses.
- A class without subject options remains selectable. Subject choices are not inferred from all school learning areas. Existing preparation permissions, stream scope, private-document access and approvals remain enforced by the backend.

Files: new `utils/curriculumAssignments.ts` and `hooks/useCurriculumAssignments.ts`; changes to `SchemesView.tsx` and `CreateSchemeModal.tsx`; new `tests/curriculum-assignments.test.tsx` and stronger hybrid/revoked-assignment assertions in the existing backend teacher-assignment suite.

Checks: frontend assignment/filter/editor presentation and button checks; 31 backend teacher-assignment tests; frontend TypeScript and build. Tests use fictional fixtures. No database records or schemas are changed. Browser visual verification and deployment remain outstanding.
