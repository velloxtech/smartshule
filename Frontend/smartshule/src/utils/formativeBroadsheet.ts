import type { AssessmentRecord, Student } from '../types';

export const formativeLevels = {
  EE: 'Exceeding Expectations', ME: 'Meeting Expectations',
  AE: 'Approaching Expectations', BE: 'Below Expectations',
};
export const normalizeGrade = (grade: string) => String(grade || '').trim().replace(/_/g, ' ').replace(/\s+/g, ' ').toUpperCase();
export function compareFormativeGrades(a: string, b: string) {
  const order = (grade: string) => {
    const clean = normalizeGrade(grade).replace(/\s/g, '');
    return clean === 'PLAYGROUP' ? 0 : clean === 'PP1' ? 1 : clean === 'PP2' ? 2 : 3;
  };
  return order(a) - order(b) || a.localeCompare(b, undefined, { numeric: true });
}
export const formativeAreaKey = (record: AssessmentRecord) => record.learningAreaId || record.learningArea;
export const formativeColumnKey = (record: AssessmentRecord, detail: boolean) => detail
  ? JSON.stringify([formativeAreaKey(record), record.subStrandId || [record.strand, record.subStrand]])
  : formativeAreaKey(record);

export function assessmentTimestamp(date: string) {
  const timestamp = Date.parse(date);
  return Number.isFinite(timestamp) ? timestamp : 0;
}
export function newestAssessments(records: AssessmentRecord[]) {
  return [...records].sort((a, b) => assessmentTimestamp(b.date) - assessmentTimestamp(a.date)
    || assessmentTimestamp(b.createdAt || '') - assessmentTimestamp(a.createdAt || '')
    || assessmentTimestamp(b.updatedAt || '') - assessmentTimestamp(a.updatedAt || '') || a.id.localeCompare(b.id));
}

export interface FormativeSheetFilters {
  grade: string; stream: string; area: string; query: string; rating: string; from: string; to: string;
  year?: string; term?: string;
}

/** Uses only records and roster already authorized by the API. Missing ratings never become BE. */
export function buildFormativeBroadsheet(records: AssessmentRecord[], students: Student[], filters: FormativeSheetFilters) {
  const roster = new Map(students.map(student => [student.id, student]));
  const gradeMatches = (grade: string) => !filters.grade || normalizeGrade(grade) === filters.grade;
  const scoped = records.filter(record => {
    const student = roster.get(record.studentId);
    const day = assessmentTimestamp(record.date);
    return gradeMatches(record.grade || student?.grade || '')
      && (!filters.stream || student?.stream === filters.stream)
      && (!filters.area || formativeAreaKey(record) === filters.area)
      && (!filters.year || record.academicYearId === filters.year)
      && (!filters.term || record.termId === filters.term)
      && (!filters.from || day >= Date.parse(`${filters.from}T00:00:00`))
      && (!filters.to || day <= Date.parse(`${filters.to}T23:59:59.999`));
  });
  const detail = Boolean(filters.area);
  const columns = Array.from(new Map(scoped.map(record => [formativeColumnKey(record, detail), {
    key: formativeColumnKey(record, detail), label: detail ? record.subStrand : record.learningArea,
    strand: detail ? record.strand : '',
  }])).values()).sort((a, b) => a.label.localeCompare(b.label));
  const learners = new Map<string, { id: string; name: string; admNo: string; grade: string; stream: string }>();
  for (const student of students) {
    if (gradeMatches(student.grade) && (!filters.stream || student.stream === filters.stream)
      && ['ACTIVE', ''].includes((student.status || '').toUpperCase())) {
      learners.set(student.id, { id: student.id, name: student.name, admNo: student.admNo, grade: student.grade, stream: student.stream });
    }
  }
  // Keep historical assessments even if a learner has moved or is no longer in the active roster.
  for (const record of scoped) {
    if (!learners.has(record.studentId)) learners.set(record.studentId, {
      id: record.studentId, name: record.studentName, admNo: record.admNo, grade: record.grade,
      stream: roster.get(record.studentId)?.stream || '',
    });
  }
  const histories = new Map<string, AssessmentRecord[]>();
  for (const record of newestAssessments(scoped)) {
    const history = histories.get(record.studentId) || [];
    history.push(record);
    histories.set(record.studentId, history);
  }
  const query = filters.query.trim().toLowerCase();
  const rows = Array.from(learners.values()).map(learner => {
    const history = histories.get(learner.id) || [];
    const cells = new Map<string, AssessmentRecord[]>();
    for (const record of history) {
      const key = formativeColumnKey(record, detail);
      cells.set(key, [...(cells.get(key) || []), record]);
    }
    return { ...learner, history, cells };
  }).filter(row => (!query || `${row.name} ${row.admNo}`.toLowerCase().includes(query))
    && (!filters.rating || (filters.rating === 'missing' ? row.cells.size < columns.length || !row.cells.size
      : Array.from(row.cells.values()).some(cell => cell[0].rating === filters.rating))))
    .sort((a, b) => a.name.localeCompare(b.name) || a.admNo.localeCompare(b.admNo));
  const counts = { EE: 0, ME: 0, AE: 0, BE: 0, missing: 0 };
  for (const row of rows) for (const column of columns) {
    const rating = row.cells.get(column.key)?.[0]?.rating;
    if (rating && Object.hasOwn(formativeLevels, rating)) counts[rating]++;
    else if (!rating) counts.missing++;
  }
  return { columns, rows, counts, recordCount: rows.reduce((sum, row) => sum + row.history.length, 0) };
}
