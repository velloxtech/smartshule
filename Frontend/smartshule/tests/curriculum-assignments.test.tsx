import React from 'react';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { assignedCurriculumRows } from '../src/utils/curriculumAssignments';
import { curriculumFilterOptions } from '../src/utils/curriculumListFilters';
import { CurriculumListFilters } from '../src/components/curriculum/CurriculumListFilters';
import { CreateSchemeModal } from '../src/components/modals/CreateSchemeModal';
import { AuthProvider } from '../src/context/AuthContext';
import type { TeacherAuthorizedContext } from '../src/services/api';

const context: TeacherAuthorizedContext = {
  isGlobalAdmin: false, teachingModel: 'HYBRID',
  assignedClasses: [
    { id: 'own', name: 'Grade 8', gradeLevel: 'GRADE_8', streams: [{ id: 'own-stream', name: 'Acacia' }] },
    { id: 'subject', name: 'Grade 7', gradeLevel: 'GRADE_7', streams: [{ id: 'subject-stream', name: 'Jacaranda' }] },
  ],
  authorizedSubjectsByClass: { own: [], subject: [{ id: 'math', name: 'Mathematics', code: 'MAT' }], unassigned: [{ id: 'other', name: 'English', code: 'ENG' }] },
};
test('class-teacher and subject-teacher classes appear without any saved schemes', () => {
  const rows = assignedCurriculumRows(context);
  assert.deepEqual(curriculumFilterOptions(rows, 'class').map(row => row.id), ['subject', 'own']);
  assert.deepEqual(curriculumFilterOptions(rows, 'area', 'subject'), [{ id: 'math', name: 'Mathematics' }]);
  assert.deepEqual(curriculumFilterOptions(rows, 'area', 'own'), []);
  assert.ok(!rows.some(row => row.classId === 'unassigned' || row.areaId === 'other'));
  const html = renderToStaticMarkup(<CurriculumListFilters rows={rows} value={{ classId: '', areaId: '' }} onChange={() => {}} />);
  for (const label of ['Grade 8', 'Grade 7', 'Mathematics']) assert.ok(html.includes(label), label);
});
test('stream-specific subject assignments deduplicate within their own class', () => {
  const assigned = structuredClone(context);
  assigned.assignedClasses[1].subjectsByStream = { Jacaranda: [{ id: 'math', name: 'Mathematics', code: 'MAT' }] };
  const rows = assignedCurriculumRows(assigned);
  assert.equal(rows.filter(row => row.areaId === 'math').length, 1);
  assert.equal(curriculumFilterOptions(rows, 'area', 'own').length, 0);
});
test('revoked or missing assignment context does not fall back to school-wide classes', () => {
  assert.deepEqual(assignedCurriculumRows(), []);
  const revoked = { ...context, assignedClasses: [context.assignedClasses[0]] };
  assert.deepEqual(curriculumFilterOptions(assignedCurriculumRows(revoked), 'class').map(row => row.id), ['own']);
  assert.ok(!assignedCurriculumRows(revoked).some(row => row.areaId === 'math'));
});
test('scheme editor provides class and subject selection and a route to syllabus preparation', () => {
  const html = renderToStaticMarkup(<AuthProvider><CreateSchemeModal isOpen onClose={() => {}} onSchemeCreated={() => {}} onOpenSyllabus={() => {}} /></AuthProvider>);
  for (const label of ['Choose an assigned class and learning area', 'Class<select', 'Learning area / subject<select', 'Open Syllabus Planning']) assert.ok(html.includes(label), label);
});
