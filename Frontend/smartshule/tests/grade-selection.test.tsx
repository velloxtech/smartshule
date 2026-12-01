import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AuthProvider} from '../src/context/AuthContext';
import {StrandsView} from '../src/components/views/StrandsView';
import {AdmitLearnerModal} from '../src/components/modals/AdmitLearnerModal';

// Render before any subjects/classes have loaded: a blank database must not
// remove the curriculum grade selector or masquerade as failed school setup.
const curriculum=renderToStaticMarkup(<AuthProvider><StrandsView/></AuthProvider>);
const filter=curriculum.match(/<select[^>]*>([\s\S]*?)<\/select>/)?.[1]||'';
for(const grade of ['PLAYGROUP','PP1','PP2',...Array.from({length:9},(_,i)=>`GRADE_${i+1}`)]) {
  assert.ok(filter.includes(`value="${grade}"`),`${grade} must be selectable without subjects`);
}
assert.ok(curriculum.includes('No learning areas are available for GRADE 1'));
const admission=renderToStaticMarkup(<AuthProvider><AdmitLearnerModal isPage onAdmit={()=>{}}/></AuthProvider>);
assert.ok(admission.includes('Loading grades…'));
assert.ok(!admission.includes('No classes configured'));
console.log('Empty curriculum and admission grade selector checks passed.');
