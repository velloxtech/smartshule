import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {LessonPlanDocument,lessonPlansPDF} from '../src/components/curriculum/LessonPlanDocument';
import {LessonPlanPreview} from '../src/components/curriculum/LessonPlanPreview';
import type {LessonPlan} from '../src/types';
const plan={id:'reading-plan',documentSerial:'4G82S1S60',teacherId:'teacher',classRoomId:'pp1',learningAreaId:'math',lessonDate:'2026-12-04',durationMinutes:30,strand:'Numbers',subStrand:'Counting',specificLearningOutcomes:['Count five counters'],learningResources:['Wooden counters'],steps:[{stepNumber:1,stepTitle:'Introduction',durationMinutes:30,teacherActivities:'Model counting',learnerActivities:'Count objects'}],pcis:['Sharing classroom resources'],teacherSelfReflection:'Practise in small groups',afterClassReport:{teachingStatus:'PARTIAL',outcomesCovered:['Count five counters'],notes:'Used counters',actualDate:'2026-12-04',submittedAt:'2026-12-04T10:00:00Z',learnerRubricAssessments:[{studentId:'one',studentName:'Amani Test',admissionNumber:'LAB-001',ratings:[{criterionIndex:0,criterion:'Counts five',level:2,descriptor:'Counts with prompts'}],evidence:'Counted with support',followUp:'Repeat in small groups',assessedByUserId:'teacher',assessedAt:'2026-12-04T10:00:00Z'}]}} as LessonPlan;
const context={school:{name:'Fictional School'},classes:[{id:'pp1',name:'PP1'}],areas:[{id:'math',name:'Mathematical Activities'}]};
test('reading layout is always visible and does not depend on a PDF-viewer mode',()=>{
 const html=renderToStaticMarkup(<LessonPlanPreview plan={plan} context={context}/>);
 assert.match(html,/CBC Lesson Plan document/);assert.match(html,/Count five counters/);assert.match(html,/Amani Test/);
 assert.doesNotMatch(html,/<object|PDF preview|Preparing the lesson document/);
});
test('reading and downloaded documents carry the same sections and learner-register columns',()=>{
 const html=renderToStaticMarkup(<LessonPlanDocument plan={plan} context={context}/>),pdf=lessonPlansPDF([plan],context).output();
 for(const value of ['Count five counters','Wooden counters','Sharing classroom resources','Introduction','Model counting','Count objects','Practise in small groups','Lesson flow','Assessment rubric','Amani Test','LAB-001','Counts five','Counts with prompts','Selected rubric','Evidence & follow-up']){
  assert.ok(html.includes(value.replace('&','&amp;')),`Reading view: ${value}`);assert.ok(pdf.includes(value),`PDF: ${value}`);
 }
});
test('long reading sections and learner records paginate without dropping the final saved assessment',()=>{
 const long={...plan,teacherSelfReflection:'A long reflection about learner progress. '.repeat(250),afterClassReport:{...plan.afterClassReport!,learnerRubricAssessments:Array.from({length:70},(_,i)=>({...plan.afterClassReport!.learnerRubricAssessments![0],studentId:`student-${i}`,studentName:`Learner ${i}`}))}};
 const doc=lessonPlansPDF([long],context),pdf=doc.output();
 assert.ok(doc.getNumberOfPages()>3);assert.ok(pdf.includes('Learner 69'));assert.ok(pdf.includes('Repeat in small groups'));
 assert.ok(pdf.split('Document serial: 4G82S1S60').length-1>=doc.getNumberOfPages());
});
