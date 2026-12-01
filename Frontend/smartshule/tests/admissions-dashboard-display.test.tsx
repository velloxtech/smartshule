import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { AdmissionsDashboardView } from '../src/components/views/AdmissionsDashboardView';
import { getFilteredNavModules, isTabPermitted } from '../src/utils/rbac';
import { UserRole, type Student } from '../src/types';

const students = [
  { id: 'mapped', name: 'Jane Mapped Learner', admNo: '0099', grade: 'GRADE_4', stream: 'East', gender: 'Girl', guardianName: 'Mary Test', guardianPhone: '+254711223344', status: 'Active' },
  { id: 'raw', firstName: 'John', middleName: 'Middle', lastName: 'Learner', admissionNumber: '0100', gradeLevel: 'PLAYGROUP', gender: 'MALE', guardianName: '--', guardianPhone: '--', status: 'Transferred' },
  { id: 'incomplete', gender: '', status: '' },
] as Student[];
const noop = () => {};
const html = renderToStaticMarkup(<AuthProvider><AdmissionsDashboardView students={students} teachers={[]} onOpenAdmitModal={noop} onOpenOnboardTeacher={noop} onNavigateTab={noop} /></AuthProvider>);
assert.ok(html.includes('Jane Mapped Learner'), 'directory full names must not produce blank learner cells');
assert.ok(html.includes('John Middle Learner'));
assert.ok(html.includes('Name not recorded'));
assert.ok(html.includes('0099'));
assert.ok(html.includes('0100'));
assert.ok(html.includes('Grade 4'));
assert.ok(html.includes('East'));
assert.ok(html.includes('Playgroup'));
assert.ok(!html.includes('GRADE_4'));
assert.ok(html.includes('bg-blue-50 text-blue-800'));
assert.ok(html.includes('No phone recorded'));
assert.ok(!html.includes('verified phone numbers'));
assert.ok(!html.includes('National ID credentialed'));
for (const role of Object.values(UserRole)) {
  const menu = getFilteredNavModules(role).flatMap(module => module.items);
  for (const retired of ['slot-applications', 'onboard-queue']) {
    assert.ok(!menu.some(item => item.id === retired));
    assert.equal(isTabPermitted(retired as any, role), false);
  }
}
console.log('Admissions dashboard names, grade/gender/contact display and retired menu checks passed.');
