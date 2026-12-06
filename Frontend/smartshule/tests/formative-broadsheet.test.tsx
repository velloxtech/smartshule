import React from 'react';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildFormativeBroadsheet, compareFormativeGrades, type FormativeSheetFilters } from '../src/utils/formativeBroadsheet';
import { FormativeBroadsheet } from '../src/components/assessments/FormativeBroadsheet';
import type { AssessmentRecord, Student } from '../src/types';

const filters: FormativeSheetFilters = { grade: 'GRADE 1', stream: '', area: '', query: '', rating: '', from: '', to: '' };
const student = (id: string, stream = 'Acacia', grade = 'GRADE_1', status = 'ACTIVE') => ({ id, name: `Learner ${id}`, admNo: `LAB-${id}`, grade, stream, status }) as Student;
const record = (id: string, overrides: Partial<AssessmentRecord> = {}) => ({ id, studentId: 'a', studentName: 'Learner a', admNo: 'LAB-a', grade: 'GRADE 1', learningAreaId: 'math', learningArea: 'Mathematics', strand: 'Numbers', subStrandId: 'count', subStrand: 'Counting', date: '2026-11-10', rating: 'AE', evidence: 'Counted with support', termId: 'term3', academicYearId: 'year2026', ...overrides }) as AssessmentRecord;
const roster = [student('a'), student('b'), student('c', 'Jacaranda'), student('other-grade', 'Acacia', 'GRADE_2'), student('archived', 'Acacia', 'GRADE_1', 'WITHDRAWN')];
const records = [record('old'), record('new', { date: '2026-11-12', rating: 'ME' }), record('english', { learningAreaId: 'eng', learningArea: 'English', subStrandId: 'read', subStrand: 'Reading', rating: 'BE' })];

test('latest cells retain earlier evidence without counting it as a second current rating', () => {
  const sheet = buildFormativeBroadsheet(records, roster, filters);
  assert.equal(sheet.rows.length, 3);
  assert.equal(sheet.columns.length, 2);
  assert.equal(sheet.rows[0].cells.get('math')?.[0].id, 'new');
  assert.deepEqual(sheet.rows[0].cells.get('math')?.map(item => item.id), ['new', 'old']);
  assert.deepEqual(sheet.counts, { EE: 0, ME: 1, AE: 0, BE: 1, missing: 4 });
  assert.equal(sheet.recordCount, 3);
});
test('an unassessed learner stays visible with missing cells rather than a BE rating', () => {
  const sheet = buildFormativeBroadsheet(records, roster, { ...filters, query: 'LAB-b' });
  assert.equal(sheet.rows.length, 1);
  assert.equal(sheet.rows[0].cells.size, 0);
  assert.equal(sheet.counts.BE, 0);
  assert.equal(sheet.counts.missing, 2);
});
test('class, stream, search, period and date filters constrain the same rows, cells and counts', () => {
  const sheet = buildFormativeBroadsheet(records, roster, { ...filters, stream: 'Acacia', area: 'math', from: '2026-11-12', to: '2026-11-12', year: 'year2026', term: 'term3', query: 'LAB-a' });
  assert.equal(sheet.rows.length, 1);
  assert.equal(sheet.recordCount, 1);
  assert.equal(sheet.columns[0].label, 'Counting');
  assert.equal(sheet.counts.ME, 1);
  assert.equal(buildFormativeBroadsheet(records, roster, { ...filters, term: 'term2' }).recordCount, 0);
});
test('rubric filtering uses the latest observation and never erases the learner history', () => {
  assert.equal(buildFormativeBroadsheet(records, roster, { ...filters, rating: 'AE' }).rows.length, 0);
  const sheet = buildFormativeBroadsheet(records, roster, { ...filters, rating: 'ME' });
  assert.equal(sheet.rows.length, 1);
  assert.equal(sheet.recordCount, 3);
  assert.equal(sheet.counts.BE, 1);
  assert.equal(buildFormativeBroadsheet(records, roster, { ...filters, rating: 'missing' }).rows.length, 2);
});
test('sub-strands with identical names stay separate and archived assessment history is preserved', () => {
  const sheet = buildFormativeBroadsheet([
    ...records, record('distinct', { subStrandId: 'different', strand: 'Measurement' }),
    record('archive', { studentId: 'archived', studentName: 'Archived learner' }),
  ], roster, { ...filters, area: 'math' });
  assert.equal(sheet.columns.length, 2);
  assert.equal(sheet.rows.length, 4);
  assert.equal(sheet.rows.find(row => row.id === 'archived')?.history[0].id, 'archive');
});
test('same-day observations use their creation time and ECDE classes sort before primary', () => {
  const sheet = buildFormativeBroadsheet([
    record('a', { createdAt: '2026-11-10T08:00:00Z', rating: 'BE' }),
    record('z', { createdAt: '2026-11-10T12:00:00Z', rating: 'ME' }),
  ], roster, filters);
  assert.equal(sheet.rows[0].cells.get('math')?.[0].id, 'z');
  assert.deepEqual(['GRADE 2', 'PP2', 'GRADE 1', 'PP1', 'PLAYGROUP'].sort(compareFormativeGrades), ['PLAYGROUP', 'PP1', 'PP2', 'GRADE 1', 'GRADE 2']);
});
test('empty and legacy datasets render safely with responsive views and no fabricated verification', () => {
  const empty = renderToStaticMarkup(<FormativeBroadsheet assessments={[]} students={[]} readOnly deletingId={null} onDelete={() => {}} onNew={() => {}} />);
  assert.match(empty, /No assessment records yet/);
  assert.doesNotMatch(empty, /Record assessment<|Verified Assessment/);
  const html = renderToStaticMarkup(<FormativeBroadsheet assessments={records} students={roster} readOnly={false} deletingId={null} onDelete={() => {}} onNew={() => {}} />);
  for (const label of ['Class', 'Stream', 'Learning area', 'Academic year', 'Term', 'Find learner', 'Latest rubric', 'Latest observation per', 'Learner / Admission no.', 'Not assessed', 'View history']) assert.ok(html.includes(label), label);
  assert.match(html, /min-w-\[680px\]/);
  assert.match(html, /md:hidden/);
  assert.doesNotMatch(html, /Verified Assessment|Overall Mean|GPA|Learner other-grade|Learner archived/);
});
