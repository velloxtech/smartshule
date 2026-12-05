import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {LearnerSupportRegister,SUPPORT_REGISTER_COLUMNS,supportRegisterRows} from '../src/components/curriculum/LearnerSupportRegister.tsx';
import {SupportEntryForm,HomeActivityForm,ParentActivityFeedback} from '../src/components/curriculum/LearnerSupportForms.tsx';
import {reportHTML} from '../src/utils/documents/reportOutput.ts';
import {isTabPermitted} from '../src/utils/rbac.ts';
import {UserRole} from '../src/types.ts';
import type {SupportEntry} from '../src/types/learnerSupport.ts';
const noop=()=>{},save=async()=>{};
const entry:SupportEntry={id:'entry',date:'2026-12-05',observedLearningNeed:'Grouping objects',baselineEvidence:'Needed prompts',interventionProvided:'Used counters',progressEvidence:'Grouped two sets',nextAction:'Repeat at home',teacherId:'teacher',teacherName:'Teacher Test',recordedAt:'2026-12-05T09:00:00Z',status:'MONITORING'};
test('the school register preserves the seven columns in the supplied format and offers a mobile layout',()=>{
 assert.deepEqual(SUPPORT_REGISTER_COLUMNS,['Date','Observed learning need','Baseline evidence','Intervention provided','Progress evidence','Next action','Teacher']);
 assert.deepEqual(supportRegisterRows([entry])[0],['2026-12-05','Grouping objects','Needed prompts','Used counters','Grouped two sets','Repeat at home','Teacher Test']);
 const html=renderToStaticMarkup(<LearnerSupportRegister entries={[entry]}/>);
 for(const column of SUPPORT_REGISTER_COLUMNS)assert.ok(html.includes(column));
 assert.match(html,/xl:block/);assert.match(html,/xl:hidden/);
 assert.match(html,/Teacher Test/);
});
test('teacher recording is simple, allows deferred follow-up details and disables inputs during saving',()=>{
 const html=renderToStaticMarkup(<SupportEntryForm busy onSave={save} onCancel={noop} onDirty={noop}/>);
 assert.match(html,/<fieldset disabled/);
 assert.match(html,/Observed learning need/);assert.match(html,/Baseline evidence/);assert.match(html,/Intervention provided/);
 assert.match(html,/<details[^>]*><summary[^>]*>Progress and follow-up/);
 assert.doesNotMatch(html,/Approve|Automatically complete|weak child/i);
});
test('home guidance requires explicit teacher sharing and gives parents a feedback action',()=>{
 const home=renderToStaticMarkup(<HomeActivityForm topic="Counting" busy={false} onSave={save} onCancel={noop} onDirty={noop}/>);
 assert.match(home,/linked parents and guardians/);assert.match(home,/Share with family/);assert.match(home,/How to check understanding/);
 const parent=renderToStaticMarkup(<ParentActivityFeedback busy={false} onSave={save} onDirty={noop}/>);
 assert.match(parent,/Send feedback to teacher/);assert.match(parent,/We need help to get started/);
 assert.doesNotMatch(parent,/Baseline evidence|Assessment evidence|Approve|Dismiss/i);
});
test('printing escapes evidence text while retaining the register structure and a valid document serial',()=>{
 const rows=supportRegisterRows([{...entry,baselineEvidence:'<script>alert(1)</script>'}]);
 const html=reportHTML({title:'4.7 Academic intervention / remedial support record',school:'Fictional school',serial:'SS-123E4567-E89B-42D3-A456-426614174000',landscape:true,sections:[{title:'Support sessions',columns:SUPPORT_REGISTER_COLUMNS,rows}]});
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);assert.match(html,/landscape/);
});
test('learning support navigation is available to academic staff and guardians, but not finance or admissions roles',()=>{
 for(const role of [UserRole.TEACHER,UserRole.SCHOOL_ADMIN,UserRole.SUPER_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER,UserRole.CURRICULUM_TEACHER,UserRole.PARENT,UserRole.GUARDIAN])assert.equal(isTabPermitted('learner-support',role),true,role);
 for(const role of [UserRole.BURSAR,UserRole.ACCOUNTANT,UserRole.ADMISSIONS,UserRole.STUDENT])assert.equal(isTabPermitted('learner-support',role),false,role);
});
