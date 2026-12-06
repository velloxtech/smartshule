import type { TeacherAuthorizedContext } from '../services/api';
import type { CurriculumFilterRow } from './curriculumListFilters';

/** Assignment context already combines class-teacher and subject-teacher duties. */
export function assignedCurriculumRows(context?: TeacherAuthorizedContext): CurriculumFilterRow[] {
  const rows: CurriculumFilterRow[] = [];
  for (const classroom of context?.assignedClasses || []) {
    const subjects = new Map([
      ...(context?.authorizedSubjectsByClass[classroom.id] || []),
      ...Object.values(classroom.subjectsByStream || {}).flat(),
    ].map(subject => [subject.id, subject]));
    if (!subjects.size) rows.push({ classId: classroom.id, className: classroom.name });
    for (const subject of subjects.values()) rows.push({ classId: classroom.id, className: classroom.name, areaId: subject.id, areaName: subject.name });
  }
  return rows;
}
