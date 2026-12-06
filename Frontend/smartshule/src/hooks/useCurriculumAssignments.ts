import { useEffect, useState } from 'react';
import { apiService, captureApiRequestScope, type TeacherAuthorizedContext } from '../services/api';
import { rememberedPlanningScope } from '../utils/planningPeriod';
import { assignedCurriculumRows } from '../utils/curriculumAssignments';

export function useCurriculumAssignments(user: any, enabled = true) {
  const saved = rememberedPlanningScope(user) || {};
  const year = typeof saved.academicYearId === 'string' ? saved.academicYearId : '';
  const term = typeof saved.termId === 'string' ? saved.termId : '';
  const identity = `${user?.schoolId}:${user?.userId || user?.id}:${user?.role}:${year}:${term}`;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ identity: string; context?: TeacherAuthorizedContext; loading: boolean; error: string }>({ identity, loading: true, error: '' });
  useEffect(() => {
    if (!enabled || !user) return;
    let active = true;
    const current = captureApiRequestScope();
    setState({ identity, loading: true, error: '' });
    apiService.getTeacherAuthorizedContext(year || undefined, term || undefined).then(response => {
      if (!response.success || !Array.isArray(response.data?.assignedClasses)) throw new Error('Teaching assignments could not be loaded.');
      if (active && current()) setState({ identity, context: response.data, loading: false, error: '' });
    }).catch(error => {
      if (active && current()) setState({ identity, loading: false, error: error.message || 'Teaching assignments could not be loaded.' });
    });
    return () => { active = false; };
  }, [identity, enabled, attempt]);
  const current = state.identity === identity ? state : undefined;
  return { rows: assignedCurriculumRows(current?.context), classes: current?.context?.assignedClasses || [], loading: enabled && (!current || current.loading), error: current?.error || '', retry: () => setAttempt(value => value + 1) };
}
