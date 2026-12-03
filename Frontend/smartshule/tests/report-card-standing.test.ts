import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reportCardClassStanding as standing } from '../src/utils/reportCardStanding.ts';

test('class position uses all class learners even when the requested broadsheet is one stream', () => {
  assert.deepEqual(standing({classPosition: 7, classPopulation: 40}, {totalClassStudents: 40}, {classRank: 7, evaluatedCount: 2}),
    {population: 40, position: 7, text: '7 out of 40', fraction: '7 / 40'});
});
test('report class totals take precedence over a teacher-restricted broadsheet', () => {
  assert.equal(standing({classPosition: 7, classPopulation: 40}, {totalClassStudents: 20}, {classRank: 3}).text, '7 out of 40');
});
test('unassessed learners retain class population without a fabricated rank', () => {
  assert.deepEqual(standing({classPopulation: 40}, null, null),
    {population: 40, position: null, text: 'Not ranked', fraction: 'Not ranked'});
  assert.equal(standing(null, {totalClassStudents: 40}, {classRank: 40, evaluatedCount: 0}).position, null);
});
test('broadsheet fallback uses class rank and class population together', () => {
  assert.equal(standing(null, {totalClassStudents: 40}, {classRank: 7, evaluatedCount: 1}).text, '7 out of 40');
});
test('missing, invalid and inconsistent population data never become a class of one', () => {
  assert.equal(standing(null, null, null).population, null);
  assert.equal(standing({classPopulation: 0, classPosition: 1}, null, null).text, 'Not ranked');
  assert.equal(standing({classPopulation: 4, classPosition: 7}, null, null).text, 'Not ranked');
});
