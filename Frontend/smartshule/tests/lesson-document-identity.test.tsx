import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {LessonPlanDocument,templateLessonSections,lessonPlansPDF} from '../src/components/curriculum/LessonPlanDocument';
import {withLessonAuthor,savedLessonPlanView} from '../src/utils/savedLessonPlanView';
import {registeredLessonDocuments} from '../src/utils/documents/curriculumReports';
import type {LessonPlan,RecordOfWork} from '../src/types';
const plan={id:'plan',documentSerial:'4G82S1S60',teacherId:'owner',teacherName:'Teacher Example',teacherRegistrationNumber:'LAB-TSC-001',classRoomId:'class',learningAreaId:'math',lessonDate:'2026-12-04',durationMinutes:30,strand:'Numbers',subStrand:'Counting',steps:[],rollBoys:7,rollGirls:8} as LessonPlan;
const context={school:{name:'Fictional School'},teacher:{id:'administrator',name:'Viewing Administrator'}};
test('reading view and PDF show the author, not the person viewing the document',()=>{
 const html=renderToStaticMarkup(<LessonPlanDocument plan={plan} context={context}/>),pdf=lessonPlansPDF([plan],context).output();
 for(const value of ['Teacher Example','LAB-TSC-001','7 boys, 8 girls; Total 15']){assert.ok(html.includes(value));assert.ok(pdf.includes(value));}
 assert.doesNotMatch(html,/Viewing Administrator|undefined undefined/);assert.match(html,/grid-cols-\[7rem_minmax/);
});
test('missing identity is labelled and a genuine saved zero roll is preserved',()=>{
 const rows=templateLessonSections({...plan,teacherName:undefined,teacherRegistrationNumber:undefined,rollBoys:0,rollGirls:0},context).identity;
 assert.deepEqual(rows.slice(0,2),[['Name','Not recorded'],['Reg. No.','Not recorded']]);assert.equal(rows.find(row=>row[0]==='Roll')?.[1],'0 boys, 0 girls; Total 0');
});
test('older saved copies can resolve the same author without replacing their historical content',async()=>{
 const copy={...plan,teacherName:undefined,teacherRegistrationNumber:undefined,afterClassReport:{teachingStatus:'PARTIAL',outcomesCovered:[],notes:'Historical notes',actualDate:'2026-12-04',submittedAt:'2026-12-04T12:00:00Z'}};
 const record={id:'work',documentSerial:'4G82S1S60',planningLink:{lessonPlanId:plan.id},reflectionData:{lessonPlanSnapshot:copy}} as RecordOfWork;
 const view=savedLessonPlanView(plan,record);const [issued]=await registeredLessonDocuments([view],[record],async()=>({success:true,data:plan}),async()=>({success:true,data:record}));
 assert.equal(issued.teacherName,'Teacher Example');assert.equal(issued.teacherRegistrationNumber,'LAB-TSC-001');assert.equal(issued.afterClassReport?.notes,'Historical notes');
 assert.equal(withLessonAuthor({...copy,teacherName:'Historical Name'},plan).teacherName,'Historical Name');
 assert.equal(withLessonAuthor(copy,{...plan,teacherId:'another'}),copy);
});
