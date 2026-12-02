import assert from 'node:assert/strict';
import {test} from 'node:test';
import {workspaceLessonState} from '../src/utils/workspaceLessons.ts';

test('past scheduled dates never complete a lesson',()=>{
 const lesson=workspaceLessonState({date:'2020-01-01'});
 assert.equal(lesson.status,'NOT_STARTED');assert.equal(lesson.canContinue,false);
});
test('a later partial session controls the next action while original planning and history stay intact',()=>{
 const records=[{id:'first',lessonDate:'2026-11-09',status:'APPROVED',reflectionData:{teachingStatus:'COMPLETED'}},{id:'repeat',lessonDate:'2026-11-11',status:'SUBMITTED',reflectionData:{teachingStatus:'PARTIAL',nextTeachingDate:'2026-11-13'}}];
 const lesson=workspaceLessonState({date:'2026-11-09',recordsOfWork:records});
 assert.equal(lesson.status,'PARTIAL');assert.equal(lesson.plannedDate,'2026-11-09');assert.equal(lesson.date,'2026-11-13');assert.equal(lesson.canContinue,true);assert.equal(lesson.latest.id,'repeat');assert.equal(records[0].id,'first');
});
test('saved drafts and returned evidence require teacher attention and cannot create continuation branches',()=>{
 for(const status of ['DRAFT','RETURNED']){
  const lesson=workspaceLessonState({recordsOfWork:[{id:'record',lessonDate:'2026-11-09',status,reflectionData:{teachingStatus:'COMPLETED'}}]});
  assert.notEqual(lesson.status,'COMPLETED');assert.equal(lesson.canContinue,false);
 }
});
test('completed lessons can be repeated for remedial practice without editing evidence',()=>{
 const lesson=workspaceLessonState({recordsOfWork:[{lessonDate:'2026-11-09',status:'APPROVED',reflectionData:{teachingStatus:'COMPLETED'}}]});
 assert.equal(lesson.canContinue,true);assert.equal(lesson.status,'COMPLETED');
});

test('workspace navigation is limited to teaching and school leadership roles',async()=>{
 const {isTabPermitted}=await import('../src/utils/rbac.ts');
 const {UserRole}=await import('../src/types.ts');
 assert.equal(isTabPermitted('teaching-workspace',UserRole.TEACHER),true);
 assert.equal(isTabPermitted('teaching-workspace',UserRole.HEAD_TEACHER),true);
 assert.equal(isTabPermitted('teaching-workspace',UserRole.PARENT),false);
 assert.equal(isTabPermitted('teaching-workspace',UserRole.STUDENT),false);
 assert.equal(isTabPermitted('teaching-workspace',UserRole.CURRICULUM_TEACHER),false);
});
