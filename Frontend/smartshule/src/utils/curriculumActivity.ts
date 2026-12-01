import { SchemeOfWork } from '../types';

// Weekly grids can exist before syllabus allocations or scheme sessions have been saved.
export const hasSavedSyllabusPlan = (scheme: SchemeOfWork) => Boolean(scheme.planningState && (
  scheme.planningState.revision || scheme.planningState.locked || scheme.planningState.allocations?.length
));

export const syllabusPlanStatus = (scheme: SchemeOfWork) => scheme.planningState?.locked ? 'Locked & saved' : 'Saved draft';

export const savedSchemeSessions = (schemes: SchemeOfWork[]) => schemes.filter(scheme =>
  !scheme.planningState || (scheme.planningState as { weeklyPlanningStarted?: boolean }).weeklyPlanningStarted
    || scheme.entries?.some(entry => !entry.archivedAt)
);
