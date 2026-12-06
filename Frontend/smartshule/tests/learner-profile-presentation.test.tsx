import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {LearnerIdentity,LearnerProfileContent,learnerProfileFeeAccess} from '../src/components/common/LearnerProfileSections';
import type {Student} from '../src/types';
const student={id:'learner',name:'Amani Test',admNo:'LAB-001',grade:'PP1',stream:'Jacaranda',gender:'Boy',CBCRating:'AE',attendanceRate:82,status:'ACTIVE',guardianName:'Guardian Test',guardianPhone:'+254000000001'} as Student;
const noop=()=>{};
test('profile summary retains learner identity, class, admission and enrolment status',()=>{
 const html=renderToStaticMarkup(<LearnerIdentity student={student}/>);
 for(const value of ['Amani Test','PP1','Jacaranda','LAB-001','ACTIVE'])assert.ok(html.includes(value));
 assert.doesNotMatch(html,/truncate/);
});
test('overview has no fictional birth date or medical assertions and labels the actual rubric level',()=>{
 const html=renderToStaticMarkup(<LearnerProfileContent student={student} section="overview" onSelectSection={noop}/>);
 assert.match(html,/Date of birth/);assert.match(html,/Not recorded/);assert.match(html,/AE · Approaching expectations/);assert.match(html,/82%/);
 assert.doesNotMatch(html,/2013-05-14|AE · Meeting|mainstream standard|No chronic medical/);
});
test('support displays recorded needs safely and leaves unknown medical details unknown',()=>{
 const empty=renderToStaticMarkup(<LearnerProfileContent student={student} section="support" onSelectSection={noop}/>);
 assert.match(empty,/Not recorded/);assert.doesNotMatch(empty,/None reported|No chronic medical/);
 const html=renderToStaticMarkup(<LearnerProfileContent student={student} section="support" details={{medicalConditions:'Avoid peanuts <script>',specialNeeds:'Large-print learning resources'}} onSelectSection={noop}/>);
 assert.match(html,/Avoid peanuts &lt;script&gt;/);assert.match(html,/Large-print learning resources/);assert.doesNotMatch(html,/<script>/);
});
test('contacts preserve real guardian and emergency details without inventing missing links',()=>{
 const html=renderToStaticMarkup(<LearnerProfileContent student={student} section="contacts" details={{guardians:[{id:'parent',relationship:'Guardian',isPrimary:true,user:{fullName:'Parent Test',phone:'+254000000002',email:'parent@example.test'}}],emergencyContacts:[{fullName:'Emergency Test',relationship:'Aunt',phone:'+254000000003'}]}} onSelectSection={noop}/>);
 for(const value of ['Parent Test','Guardian','parent@example.test','Emergency Test','tel:+254000000002','tel:+254000000003'])assert.ok(html.includes(value));
 const missing=renderToStaticMarkup(<LearnerProfileContent student={{...student,guardianName:'',guardianPhone:''}} section="contacts" onSelectSection={noop}/>);
 assert.doesNotMatch(missing,/tel:undefined|tel:null|tel:"/);assert.match(missing,/Not recorded/);
});
test('teacher, reviewer and learner profiles do not request a financial section; authorized staff and linked parents may',()=>{
 for(const role of ['TEACHER','CURRICULUM_TEACHER','STUDENT',undefined])assert.equal(learnerProfileFeeAccess(role),false);
 for(const role of ['ADMIN','SCHOOL_ADMIN','BURSAR','ACCOUNTANT','HEAD_TEACHER','ADMISSIONS','PARENT','GUARDIAN'])assert.equal(learnerProfileFeeAccess(role),true);
});
test('invalid attendance and invalid birth dates do not display misleading values',()=>{
 const html=renderToStaticMarkup(<LearnerProfileContent student={{...student,attendanceRate:NaN,dateOfBirth:'not-a-date'}} section="overview" onSelectSection={noop}/>);
 assert.doesNotMatch(html,/NaN|Invalid Date/);assert.match(html,/Not recorded/);
});
test('freshly cleared health fields do not revive stale roster notes',()=>{
 const html=renderToStaticMarkup(<LearnerProfileContent student={{...student,medicalConditions:'Old medical note',specialNeeds:'Old support note'}} details={{medicalConditions:null,specialNeeds:''}} section="support" onSelectSection={noop}/>);
 assert.doesNotMatch(html,/Old medical note|Old support note/);assert.match(html,/Not recorded/);
});
