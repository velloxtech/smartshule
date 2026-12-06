# Schemes and lesson-plan presentation

The schemes and lesson-plan lists now use a shared card layout: class/date context, full topic and learning area, readable status, then primary actions. Maroon remains the primary school colour. Green indicates approved/ready states and completed teaching; partial or postponed teaching uses amber. The gray portal canvas and sidebar colours remain unchanged.

## Changes

- Removed duplicate admin overview cards; the main filtered list retains the documents and review controls. Refresh, search, class and subject selectors work for both lists. Loading/errors appear explicitly instead of showing an empty list as if nothing were saved.
- Scheme cards show lesson and week counts, a collapsed lesson outline and visible review feedback. Open, PDF, submission and administrative review remain available. Destructive actions are under More actions and retain their existing confirmation checks.
- Lesson cards show the lesson topic, learning area, class, date, duration, saved status and actual teaching state. Detailed teaching checks expand when needed. Open lesson plan and Record teaching are prominent; downloads, historical report/rubric copies and deletion remain under More actions.
- Cards use one column on phones, two on medium screens and three when sufficient desktop width is available. Titles wrap rather than being truncated. Actions wrap and use existing accessible shared buttons.
- Editors provide horizontal section shortcuts without changing the application's hash route. Shortcuts respect reduced-motion preferences, scroll to the relevant section and move keyboard focus. Required fields remain visible and retain their existing validation.
- Scheme editor sections group learning focus, weeks/lessons, activities and review allocations. Grid configuration is disclosed separately from routine weekly allocation. Existing weekly sections, draft saves, protected history and review selection remain intact.
- Lesson editor sections group lesson details, curriculum, teaching activities and assessment. Activities precede the more detailed integration/assessment content. Draft-save status stays visible in the footer. The school lesson format and field bindings are preserved.
- Scheme creation/detail and lesson detail dialogs use focus trapping, Escape handling and focus restoration. Existing dirty-edit checks are retained. Lesson detail uses the shared dialog shell; the official document and PDF generators remain unchanged.

## Files

Under `Frontend/smartshule`:

- `src/components/views/SchemesView.tsx`
- `src/components/curriculum/PlanningDocumentCard.tsx`
- `src/components/curriculum/PlanningEditorNavigation.tsx`
- `src/components/modals/CreateSchemeModal.tsx`
- `src/components/modals/CreateLessonPlanModal.tsx`
- `src/components/modals/ViewSchemeModal.tsx`
- `src/index.css`
- `tests/planning-presentation.test.tsx`

No database migration, backend API, role restrictions, approval rules or school document format changes are required. Historical lesson and teaching records are not modified.

## Verification

Sixteen presentation, lesson-opening, shared-filter and lesson-stage checks pass, together with the button contrast/accessibility audit. Type checking and the production build pass. New checks verify full context/status rendering, progressive secondary actions, section focus, reduced motion and route preservation.

Live visual verification and screenshots remain outstanding because the environment blocks loopback browser test servers (`listen EPERM`). No browser viewport passes are claimed. Review populated schemes and lessons on mobile, tablet and desktop, including the section navigation, admin review actions, draft resumption and report/PDF output.
