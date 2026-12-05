import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { StudentsView } from '../src/components/views/StudentsView';
import { filterLearnerDirectory, hasPrimaryContact, learnerDirectoryPage } from '../src/utils/learnerDirectory';
import type { Student } from '../src/types';

const learners = [
  { id: 'one', name: 'Jane Test', admNo: '0001', grade: 'GRADE_1', CBCRating: 'ME', guardianName: 'Mary Test', guardianPhone: '+254711223344', feeBalance: 3000, emergencyContacts: [{ fullName: 'John Test', phone: '+254722334455', relationship: 'Father' }] },
  { id: 'two', name: 'Adam Test', admNo: '0002', grade: 'Grade 2', CBCRating: 'EE', guardianName: '--', guardianPhone: '--', feeBalance: 0 },
  { id: 'legacy', name: 'Legacy learner', grade: 'Grade 1' },
] as Student[];
assert.equal(hasPrimaryContact(learners[0]), true);
assert.equal(hasPrimaryContact(learners[1]), false);
assert.equal(hasPrimaryContact(learners[2]), false);
const filter = (search = '', grade = 'All', rating = 'All', contact = 'All') => filterLearnerDirectory(learners, search, grade, rating, contact).map(student => student.id);
assert.deepEqual(filter('JOHN TEST'), ['one'], 'emergency contact names can locate a learner');
assert.deepEqual(filter('722334455'), ['one']);
assert.deepEqual(filter('', 'Grade 1'), ['one', 'legacy'], 'grade formats must agree');
assert.deepEqual(filter('', 'All', 'All', 'Missing'), ['two', 'legacy']);
assert.deepEqual(filter('', 'Grade 1', 'ME', 'Available'), ['one']);
assert.deepEqual(filter('  Mary  '), ['one']);
assert.deepEqual(filter('not present'), []);
const many = Array.from({ length: 45 }, (_, index) => ({ ...learners[0], id: String(index) }));
assert.equal(learnerDirectoryPage(many, 2, 20).learners.length, 20);
assert.equal(learnerDirectoryPage(many, 3, 20).learners.length, 5);
assert.equal(learnerDirectoryPage(many.slice(0, 2), 3, 20).page, 1, 'shrinking results cannot leave the directory on an empty page');
assert.equal(learnerDirectoryPage([], 3, 20).learners.length, 0);
const noop = () => {};
const render = (students: Student[]) => renderToStaticMarkup(<AuthProvider><StudentsView students={students} onOpenMpesaWithStudent={noop} onOpenCBCWithStudent={noop} onOpenAdmitModal={noop} onViewReportCard={noop} /></AuthProvider>);
const html = render(learners);
assert.ok(html.includes('Learners &amp; Guardians'));
assert.ok(html.includes('Phone needed'));
assert.ok(html.includes('Not assessed'));
assert.ok(html.includes('1 emergency contact'));
assert.ok(html.includes('href="tel:+254711223344"'));
assert.ok(html.includes('More actions for Jane Test'));
assert.ok(html.includes('Select learners on this page'));
assert.ok(html.includes('Showing 1–3 of 3 learners'));
const paged = render(many);
assert.ok(paged.includes('Showing 1–20 of 45 learners'));
assert.ok(render([]).includes('Your learner directory is empty'));
console.log('Learner directory filtering, pagination, legacy data and rendered layout checks passed.');

const renderState = (state: {loading?: boolean; loadError?: string}) => renderToStaticMarkup(<AuthProvider><StudentsView students={[]} {...state} onOpenMpesaWithStudent={noop} onOpenCBCWithStudent={noop} onOpenAdmitModal={noop} onViewReportCard={noop} /></AuthProvider>);
assert.ok(renderState({loading: true}).includes('Loading your learner register'));
assert.ok(!renderState({loading: true}).includes('Your learner directory is empty'));
assert.ok(renderState({loadError: 'Connection failed'}).includes('Learner records are unavailable'));
assert.ok(!renderState({loadError: 'Connection failed'}).includes('Your learner directory is empty'));
