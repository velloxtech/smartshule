import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AuthProvider } from '../src/context/AuthContext';
import { LearnerProfileModal } from '../src/components/modals/LearnerProfileModal';
import { LearnerProfileContent } from '../src/components/common/LearnerProfileSections';
import { AdmitLearnerModal } from '../src/components/modals/AdmitLearnerModal';
import { emptyParentDetails, ParentDetailsFields, validateParentDetails, getParentEmergencyContacts } from '../src/components/common/ParentDetailsFields';

const parents = emptyParentDetails();
parents.mother = { fullName: 'Mary Test', nationalId: '12345678' };
assert.equal(validateParentDetails(parents, 'mother'), null, 'an unavailable father must not block admission');
assert.match(validateParentDetails(parents, 'father')!, /Father/);
parents.father.fullName = 'John Test';
assert.match(validateParentDetails(parents, 'mother')!, /Father.*ID/);
parents.father = { fullName: '', nationalId: '' };
assert.equal(validateParentDetails(emptyParentDetails()), null, 'a separate guardian can be admitted without parent identities');
const fields = renderToStaticMarkup(<ParentDetailsFields value={parents} onChange={() => {}} primaryParent="mother" />);
assert.equal((fields.match(/required=""/g) || []).length, 2, 'only the selected parent identity is required');
const admission = renderToStaticMarkup(<AuthProvider><AdmitLearnerModal isPage onAdmit={() => {}} /></AuthProvider>);
assert.ok(admission.includes('Other guardian'));
assert.ok(admission.includes('Primary Contact Phone'));
assert.ok(!admission.includes('Guardian Full Name'), 'the default parent flow must not show duplicate guardian identity inputs');
assert.ok(!admission.includes('Relationship to Learner'), 'a selected parent already supplies the relationship');
parents.father = { fullName: 'John Test', nationalId: '87654321', phone: '0722334455' };
assert.equal(validateParentDetails(parents, 'mother'), null);
assert.deepEqual(getParentEmergencyContacts(parents, 'mother'), [{ fullName: 'John Test', relationship: 'Father', phone: '+254722334455' }]);
parents.mother.phone = '0733445566';
assert.deepEqual(getParentEmergencyContacts(parents, 'father'), [{ fullName: 'Mary Test', relationship: 'Mother', phone: '+254733445566' }]);
parents.father.phone = '';
assert.match(validateParentDetails(parents, 'mother')!, /Father.*phone/);
assert.ok(admission.includes('One Additional Emergency Contact (Optional)'));
const student = {
  id: 'learner-1', name: 'Learner Test', guardianName: 'Mary Test', guardianPhone: '+254711223344',
  emergencyContacts: [
    { fullName: 'John Test', relationship: 'Father', phone: '+254722334455' },
    { fullName: 'Aunt Test', relationship: 'Aunt', phone: '+254733445566' }
  ]
} as any;
// Contacts now have their own profile tab; the modal initially shows Overview.
const modal = renderToStaticMarkup(<AuthProvider><LearnerProfileModal isOpen onClose={() => {}} student={student}/></AuthProvider>);
assert.ok(modal.includes('Learner Test'));
const profile = renderToStaticMarkup(<LearnerProfileContent student={student} section="contacts" onSelectSection={() => {}}/>);
assert.ok(profile.includes('John Test'));
assert.ok(profile.includes('Aunt Test'));
assert.ok(profile.includes('href="tel:+254722334455"'));
assert.ok(profile.includes('href="tel:+254733445566"'));
console.log('Admission family validation and primary-parent form checks passed.');
