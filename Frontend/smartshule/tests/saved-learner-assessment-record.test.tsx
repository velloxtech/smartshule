import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {savedLessonPlanView} from '../src/utils/savedLessonPlanView';
import {LessonLearnerAssessmentRecord} from '../src/components/curriculum/LessonLearnerAssessmentRecord';
import {LessonPlanDocument,lessonPlansPDF} from '../src/components/curriculum/LessonPlanDocument';
import {registeredLessonDocuments} from '../src/utils/documents/curriculumReports';
import type {LessonPlan,RecordOfWork,LearnerRubricAssessment} from '../src/types';

const rows:LearnerRubricAssessment[]=[{studentId:'one',studentName:'Amani Test',admissionNumber:'LAB-001',ratings:[{criterionIndex:0,criterion:'Counts objects',level:3,descriptor:'Counts five objects independently'}],evidence:'Counted five counters',followUp:'Practise counting ten',assessedByUserId:'teacher',assessedAt:'2026-12-06T08:00:00Z'},{studentId:'two',studentName:'Neema Test',admissionNumber:'LAB-002',ratings:[{criterionIndex:0,criterion:'Counts objects',level:2,descriptor:'Counts with prompts'}],evidence:'Used counting prompts',assessedByUserId:'teacher',assessedAt:'2026-12-06T08:00:00Z'}];
const plan={id:'plan',classRoomId:'class',streamId:'stream',learningAreaId:'math',strand:'Numbers',subStrand:'Counting',lessonDate:'2026-12-04',durationMinutes:30,steps:[]} as LessonPlan;
const snapshot={...plan,afterClassReport:{learnerRubricAssessments:rows,teachingStatus:'PARTIAL',outcomesCovered:[],notes:'Practised counting',actualDate:'2026-12-04',submittedAt:'2026-12-06T08:00:00Z'}};
const record={id:'record',documentSerial:'4G82S1S60',status:'SUBMITTED',planningLink:{lessonPlanId:'plan'},reflectionData:{lessonPlanSnapshot:snapshot}} as RecordOfWork;
test('the ordinary lesson view uses the recorded teaching copy, retaining its learner ratings and record serial',()=>{
 const copy=savedLessonPlanView(plan,record);
 assert.equal(copy.afterClassReport?.learnerRubricAssessments,rows);assert.equal(copy.documentSerial,record.documentSerial);
 assert.equal(plan.afterClassReport,undefined);assert.equal(snapshot.documentSerial,undefined);
 assert.equal(savedLessonPlanView(copy,record),copy);
});
test('another lesson, class, subject or stream cannot supply a learner register',()=>{
 for(const change of [{id:'other'},{classRoomId:'other'},{learningAreaId:'other'},{streamId:'other'}]){
  assert.equal(savedLessonPlanView(plan,{...record,reflectionData:{lessonPlanSnapshot:{...snapshot,...change}}}),plan);
 }
 assert.equal(savedLessonPlanView(plan),plan);
});
test('read-only register displays each child with the saved criterion, selected level, evidence and follow-up',()=>{
 const html=renderToStaticMarkup(<LessonLearnerAssessmentRecord assessments={rows}/>);
 for(const value of ['Amani Test','Neema Test','LAB-001','LAB-002','Counts objects','ME · Meeting expectations','AE · Approaching expectations','Counted five counters','Practise counting ten'])assert.ok(html.includes(value));
 assert.doesNotMatch(html,/<input|<select|type="radio"/);
 assert.match(html,/md:hidden print:hidden/);assert.match(html,/aria-label="Saved learner rubric table"/);
 assert.match(renderToStaticMarkup(<LessonLearnerAssessmentRecord assessments={[]}/>),/No individual learner assessments were recorded/);
});
test('default lesson viewing and PDF output retain the saved learner register without refetching the original plan',async()=>{
 const copy=savedLessonPlanView(plan,record);
 const [registered]=await registeredLessonDocuments([copy],[record],async()=>{throw Error('Original plan must not replace the saved teaching copy');},async()=>({success:true,data:record}));
 const context={school:{name:'Fictional School'}};
 const html=renderToStaticMarkup(<LessonPlanDocument plan={registered} context={context}/>);
 assert.match(html,/Amani Test/);assert.match(html,/ME · Meeting expectations/);
 const pdf=lessonPlansPDF([registered],context).output();
 for(const value of ['Amani Test','Neema Test','Counts five objects independently'])assert.ok(pdf.includes(value));
});
