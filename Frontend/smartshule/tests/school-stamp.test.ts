import assert from 'node:assert/strict';
import { formatSchoolStampDate, schoolStampHTML } from '../src/utils/schoolStamp';

assert.equal(formatSchoolStampDate('2026-11-28'), '28 NOV 2026');
assert.equal(formatSchoolStampDate('2026-11-28T22:30:00Z'), '29 NOV 2026');
assert.equal(formatSchoolStampDate(new Date('2026-01-01T00:00:00Z')), '01 JAN 2026');
assert.equal(formatSchoolStampDate('not-a-date'), '');
(globalThis as any).window = { location: { href: 'https://school.example/reports' } };
const printed = schoolStampHTML('2026-11-28');
assert.ok(printed.includes('28 NOV 2026'));
assert.ok(printed.includes('https://school.example/assets/grace-seeds-school-stamp.png'));
assert.ok(!schoolStampHTML().includes('<span'));
console.log('School stamp dates and print markup passed.');
