import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {LessonPlanDocument,lessonPlansPDF} from '../src/components/curriculum/LessonPlanDocument';
import {LessonPlanPreview} from '../src/components/curriculum/LessonPlanPreview';
import type {LessonPlan,PciIntegration} from '../src/types';
const plan={id:'plan',documentSerial:'4G82S1S60',classRoomId:'class',learningAreaId:'math',lessonDate:'2027-02-01',durationMinutes:30,strand:'Numbers',subStrand:'Money',steps:[],pcis:['Water conservation and safe hygiene']} as LessonPlan;
const context={school:{name:'Fictional School'}};
const pci:PciIntegration={categoryCode:'PCI_04',reference:'GRACE_SEEDS_PCI_2027',specificIssue:'Budgeting',learningOutcome:'Plan spending',learningActivity:'Sort coins',coreCompetency:'CRITICAL_THINKING_AND_PROBLEM_SOLVING',valuePromoted:'RESPONSIBILITY',assessmentMethod:'Observation',evidence:'Saved worksheet'};
test('legacy PCI notes appear in a dedicated section and the PDF without structured integration entries',()=>{
 const html=renderToStaticMarkup(<LessonPlanDocument plan={plan} context={context}/>);
 assert.match(html,/aria-label="Recorded PCIs"/);assert.match(html,/Water conservation and safe hygiene/);
 assert.doesNotMatch(html,/No PCIs were recorded/);
 const pdf=lessonPlansPDF([plan],context).output();assert.ok(pdf.includes('PCI integration record'));assert.ok(pdf.includes('Water conservation'));
});
test('structured PCI integrations retain their saved activity, assessment and evidence in both formats',()=>{
 const saved={...plan,pciIntegrations:[pci]};
 const html=renderToStaticMarkup(<LessonPlanDocument plan={saved} context={context}/>),pdf=lessonPlansPDF([saved],context).output();
 for(const value of ['Budgeting','Sort coins','Observation','Saved worksheet']){assert.ok(html.includes(value));assert.ok(pdf.includes(value));}
});
test('missing PCI records show a clear empty state without inventing school-matrix choices',()=>{
 const html=renderToStaticMarkup(<LessonPlanDocument plan={{...plan,pcis:[]}} context={context}/>);
 assert.match(html,/No PCIs were recorded in this saved lesson copy/);assert.doesNotMatch(html,/Budgeting|Water conservation/);
});
test('reading view is the standard document presentation without a second PDF viewer',()=>{
 const html=renderToStaticMarkup(<LessonPlanPreview plan={plan} context={context}/>);
 assert.match(html,/Lesson plan reading view/);assert.match(html,/CBC Lesson Plan document/);assert.match(html,/Water conservation/);assert.doesNotMatch(html,/<object|PDF preview/);
});
