import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { AdmissionsEnrolmentHubView } from '../src/components/views/AdmissionsEnrolmentHubView';
import { onboardingService } from '../src/services/onboardingService';
import { uniqueAdmissionApplications } from '../src/utils/admissionsWorkflow';
import type { TabType } from '../src/types';

const noop = () => {};
for (const tab of ['admissions-dashboard', 'application-review', 'admission-reports'] as TabType[]) {
  const html = renderToStaticMarkup(<AuthProvider><AdmissionsEnrolmentHubView currentSubTab={tab} onNavigateTab={noop} students={[]} teachers={[]}
    onOpenAdmitModal={noop} onOpenOnboardTeacher={noop} /></AuthProvider>);
  assert.ok(html.length > 1000, `${tab} renders a usable page`);
  assert.ok(html.includes('saved in this browser'));
}
const application: any = { id: 'app-1', firstName: 'Jane', lastName: 'Test', targetGrade: 'Grade 1', entryTerm: 'Term 1',
  parentName: 'Mary Test', parentNationalId: '12345678', parentRelationship: 'MOTHER', parentPhone: '0711223344', parentEmail: 'parent@example.test',
  emergencyContactName: 'John Test', emergencyContactRelationship: 'Father', emergencyContactPhone: '0722334455' };
assert.equal(uniqueAdmissionApplications([application, application]).length, 1);
const values = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) } });
try {
  values.set('smartshule_admitted_onboardings_v3:school-a', JSON.stringify([application]));
  onboardingService.setSchoolScope('school-a');
  assert.equal(onboardingService.getOnboardings().length, 1);
  onboardingService.setSchoolScope('school-b');
  assert.equal(onboardingService.getOnboardings().length, 0, 'browser records must not cross school scopes');
  onboardingService.setSchoolScope('school-a');
  assert.equal(onboardingService.getOnboardings()[0].id, application.id);
  onboardingService.setSchoolScope(undefined);
  assert.equal(onboardingService.getOnboardings().length, 0, 'no records before an authenticated school is selected');
} finally { delete (globalThis as any).localStorage; }
console.log('Retained admissions pages, deduplication, school storage checks passed.');
