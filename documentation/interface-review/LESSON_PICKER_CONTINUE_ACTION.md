# Continue beside the selected lesson

The approved scheme picker previously placed its continuation button after every approved session. Teachers had to scroll past the remaining sessions to reach the lesson editor.

The selected lesson card now contains **Continue with this lesson**. It opens the editor using that lesson's approved curriculum and planned position. Optional timetable suggestions sit in an expandable section below the action. On selection, the action moves into the nearest visible scroll position instead of requiring navigation to the end of the list. Existing lesson plans remain disabled in the picker.

Changed `ApprovedSchemePicker.tsx` and added the synthetic browser fixture and check in `tests/browser/lesson-picker-actions.*`.

Verification: headless Chrome checked lesson selections 1, 16 and 30 in a 31-lesson scheme at 1366×768 and 390×844. The action was visible after each selection and passed the correct approved lesson to the editor callback. The session already linked to a lesson plan remained disabled. Frontend type checking and production build passed. No database or production service was modified.

Run from the repository root after building the frontend: `node Frontend/smartshule/tests/browser/lesson-picker-actions.test.cjs`.
