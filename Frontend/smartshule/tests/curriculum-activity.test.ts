import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CurriculumActivityOverview, type CurriculumActivityItem } from '../src/components/curriculum/CurriculumActivityOverview.tsx';
import { hasSavedSyllabusPlan, savedSchemeSessions, syllabusPlanStatus } from '../src/utils/curriculumActivity.ts';
import { canReviewCurriculum } from '../src/utils/curriculumPermissions.ts';
import type { SchemeOfWork } from '../src/types.ts';

const scheme = (values: Partial<SchemeOfWork> = {}): SchemeOfWork => ({ id: 's', teacherId: 'teacher', learningAreaId: 'math', classRoomId: 'grade3', academicYearId: '2026', termId: 'term1', title: 'Maths coverage', entries: [], totalLessons: 0, status: 'DRAFT', ...values });
const item: CurriculumActivityItem = { id: 'p', title: 'Weekly scheme', className: 'Grade 3', learningAreaName: 'Mathematics', period: 'Term 1 · 2026', status: 'SUBMITTED', detail: '12 scheme lessons' };
const render = (overrides = {}) => renderToStaticMarkup(React.createElement(CurriculumActivityOverview, {
  title: 'Created schemes of work', description: 'Saved classroom plans', items: [item], loading: false, onRefresh() {}, onView() {}, ...overrides,
}));

test('only saved syllabus work counts, while scheme grids without saved allocations stay out of the overview', () => {
  assert.equal(hasSavedSyllabusPlan(scheme()), false);
  assert.equal(hasSavedSyllabusPlan(scheme({ planningState: { revision: 0, allocations: [] } })), false);
  const saved = scheme({ planningState: { revision: 1, allocations: [{ lessons: 4 }] } });
  assert.equal(hasSavedSyllabusPlan(saved), true);
  assert.equal(syllabusPlanStatus(saved), 'Saved draft');
  assert.equal(syllabusPlanStatus(scheme({ planningState: { locked: true } })), 'Locked & saved');
});

test('coverage-only drafts do not appear as completed scheme sessions, and archived entries do not revive them', () => {
  const coverage = scheme({ planningState: { revision: 1, allocations: [{ lessons: 4 }] } });
  const archived = scheme({ ...coverage, id: 'archived', entries: [{ archivedAt: '2026-01-01' } as any] });
  const weekly = scheme({ ...coverage, id: 'weekly', entries: [{ strandTitle: 'Numbers' } as any] });
  assert.deepEqual(savedSchemeSessions([coverage, archived, weekly]).map(s => s.id), ['weekly']);
});

test('cards identify the class, learning area, period, review state and view action', () => {
  const html = render();
  for (const text of ['Created schemes of work', 'Grade 3', 'Mathematics', 'Term 1', '2026', 'Awaiting review', 'SUBMITTED', '12 scheme lessons', 'View details']) assert.ok(html.includes(text), text);
  assert.ok(html.includes('View Weekly scheme for Grade 3, Mathematics'));
});

test('loading and failures do not present zero counts or a misleading empty state', () => {
  assert.ok(render({ loading: true }).includes('Loading curriculum activity'));
  assert.ok(!render({ loading: true }).includes('Awaiting review'));
  const failed = render({ error: 'Could not load plans' });
  assert.ok(failed.includes('role="alert"'));
  assert.ok(!failed.includes('No saved work'));
});

test('syllabus plans have saved/locked metrics without suggesting syllabus approval is required', () => {
  const html = render({ requiresReview: false, items: [{ ...item, status: 'SAVED', statusLabel: 'Saved draft' }] });
  assert.ok(html.includes('Saved drafts'));
  assert.ok(html.includes('Locked &amp; saved'));
  assert.ok(!html.includes('Awaiting review'));
});

test('large school overviews expose six cards initially and an action to see all work', () => {
  const html = render({ items: Array.from({ length: 9 }, (_, i) => ({ ...item, id: String(i) })) });
  assert.equal((html.match(/<article/g) || []).length, 6);
  assert.ok(html.includes('Show all created work'));
  assert.ok(html.includes('Showing 6 of 9'));
});

test('administrators and all curriculum leadership roles have overview access', () => {
  for (const role of ['SUPER_ADMIN', 'ADMIN', 'SCHOOL_ADMIN', 'CURRICULUM_TEACHER', 'HEAD_TEACHER', 'DEPUTY_HEAD_TEACHER']) assert.equal(canReviewCurriculum(role), true, role);
  for (const role of ['TEACHER', 'PARENT', 'STUDENT', 'BURSAR']) assert.equal(canReviewCurriculum(role), false, role);
});

test('newly created plans appear before older cards even if the API returns insertion order', () => {
  const html = render({ items: [
    { ...item, id: 'old', title: 'Older plan', createdAt: '2025-01-01' },
    { ...item, id: 'new', title: 'Newest plan', createdAt: '2026-11-30' },
  ] });
  assert.ok(html.indexOf('Newest plan') < html.indexOf('Older plan'));
});
