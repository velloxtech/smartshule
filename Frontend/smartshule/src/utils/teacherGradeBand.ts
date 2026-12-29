/** Grade bands used to keep class-teacher choices within the same school phase. */
export type TeacherGradeBand = 'PRE_PRIMARY' | 'LOWER_PRIMARY' | 'UPPER_PRIMARY' | 'JUNIOR_SCHOOL' | 'SENIOR_SCHOOL';

export function gradeBand(value?: string): TeacherGradeBand | undefined {
  const grade = String(value || '').toUpperCase().replace(/[\s-]+/g, '_');
  if (['PRE_PRIMARY', 'LOWER_PRIMARY', 'UPPER_PRIMARY', 'JUNIOR_SCHOOL', 'SENIOR_SCHOOL'].includes(grade)) return grade as TeacherGradeBand;
  if (['PLAYGROUP', 'PP1', 'PP2', 'PRE_PRIMARY', 'CRECHE', 'RECEPTION'].includes(grade)) return 'PRE_PRIMARY';
  const match = grade.match(/(?:GRADE_?|CLASS_?|STD_?)(\d+)/) || grade.match(/^(\d+)$/);
  const number = match ? Number(match[1]) : NaN;
  if (number >= 1 && number <= 3) return 'LOWER_PRIMARY';
  if (number >= 4 && number <= 6) return 'UPPER_PRIMARY';
  if (number >= 7 && number <= 9) return 'JUNIOR_SCHOOL';
  if (number >= 10 && number <= 12) return 'SENIOR_SCHOOL';
  return undefined;
}

export function classGradeBand(classroom?: any): TeacherGradeBand | undefined {
  return gradeBand(classroom?.educationLevel) || gradeBand(classroom?.gradeLevel) || gradeBand(classroom?.name);
}

/** Resolve a teacher's assigned class from API profile fields and loaded class/stream lists. */
export function teacherGradeBand(teacher: any, classes: any[] = [], streams: any[] = []): TeacherGradeBand | undefined {
  const ids = new Set<string>([
    ...(Array.isArray(teacher?.assignedClassStreamIds) ? teacher.assignedClassStreamIds : []),
    ...(Array.isArray(teacher?.classTeacherAssignments) ? teacher.classTeacherAssignments.map((a: any) => a.streamId).filter(Boolean) : []),
  ]);
  const assignedClasses = [
    ...classes.filter(c => ids.has(c.id)),
    ...classes.filter(c => ids.has(c.streamId)),
    ...streams.filter(s => ids.has(s.id)).map(s => classes.find(c => c.id === s.classRoomId)).filter(Boolean),
  ];
  const assignmentClassIds = Array.isArray(teacher?.classTeacherAssignments)
    ? teacher.classTeacherAssignments.map((a: any) => a.classRoomId).filter(Boolean) : [];
  assignedClasses.push(...classes.filter(c => assignmentClassIds.includes(c.id)));
  for (const classroom of assignedClasses) {
    const band = classGradeBand(classroom);
    if (band) return band;
  }
  const text = String(teacher?.assignedClass || '');
  return gradeBand(text);
}
