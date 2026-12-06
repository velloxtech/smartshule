import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feeScheduleDueDate, validateFeeScheduleDraft, type FeeScheduleDraft } from '../src/utils/feeScheduleDraft';
import type { AcademicYear, AcademicTerm } from '../src/types';

const draft: FeeScheduleDraft = { academicYearId: 'year-2027', termId: 'term-2027-1', title: 'PP1 fees', dueDate: '2027-04-09', items: [{ name: 'Tuition', amount: '4500', isOptional: false }] };
test('the 2027 fee schedule uses its calendar rather than the computer year', () => {
  const year = { endDate: '2027-12-31T00:00:00Z' } as AcademicYear;
  const term = { endDate: '2027-04-09T00:00:00Z' } as AcademicTerm;
  assert.equal(feeScheduleDueDate(year, term), '2027-04-09');
  assert.equal(feeScheduleDueDate(year), '2027-12-31');
  assert.equal(feeScheduleDueDate(year, term, '2027-01-12'), '2027-01-12');
  assert.equal(feeScheduleDueDate(), '');
  assert.equal(validateFeeScheduleDraft(draft), null);
});
test('a partially entered default schedule explains the missing component before preview', () => {
  const partial = { ...draft, items: [...draft.items, { name: 'Activity', amount: '', isOptional: false }] };
  assert.match(validateFeeScheduleDraft(partial)!, /Activity.*remove this component/);
  assert.equal(validateFeeScheduleDraft({ ...partial, items: [draft.items[0]] }), null);
});
test('invalid and negative optional amounts cannot silently reduce fees or reach the API', () => {
  for (const amount of ['-200', 'NaN', 'Infinity']) assert.match(validateFeeScheduleDraft({ ...draft, items: [...draft.items, { name: 'Lunch', amount, isOptional: true }] })!, /non-negative amount/);
  assert.equal(validateFeeScheduleDraft({ ...draft, items: [...draft.items, { name: 'Lunch', amount: '', isOptional: true }] }), null);
});
test('incomplete calendar, title, due date and zero totals give actionable validation', () => {
  for (const changes of [{ academicYearId: '' }, { termId: '' }, { title: ' ' }, { dueDate: '' }, { dueDate: 'not-a-date' }, { dueDate: '2027-02-30' }, { items: [] }, { items: [{ name: '', amount: '4500', isOptional: false }] }, { items: [{ name: 'Lunch', amount: '0', isOptional: true }] }]) assert.ok(validateFeeScheduleDraft({ ...draft, ...changes }));
});
