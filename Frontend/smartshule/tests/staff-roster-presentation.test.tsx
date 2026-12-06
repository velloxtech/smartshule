import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {StaffRosterDetails,isInstructionalStaff,staffRosterIdentifier} from '../src/components/common/StaffRosterDetails';
import type {Teacher} from '../src/types';
const staff={id:'staff',name:'Fictional Staff',role:'ACCOUNTANT',employeeNumber:'LAB-EMP-001',tscNumber:'Not issued / pending',learningAreas:[],assignedClass:'Unassigned',department:'Finance',phone:'+254000000001'} as Teacher;
test('accountants show employee and department details instead of teaching-only fields',()=>{
 const html=renderToStaticMarkup(<><p>{staffRosterIdentifier(staff)}</p><StaffRosterDetails staff={staff} className="Unassigned"/></>);
 for(const value of ['LAB-EMP-001','Accountant','Finance','+254000000001'])assert.ok(html.includes(value));
 assert.doesNotMatch(html,/TSC|Assigned class|Unassigned|Learning areas|Specialization/);
 assert.equal(isInstructionalStaff(staff),false);
});
test('admissions and support roles are classified consistently while teaching roles keep their assignments',()=>{
 for(const role of ['ADMISSIONS','ACCOUNTANT','BURSAR','NURSE','LIBRARIAN','SCHOOL_ADMIN'])assert.equal(isInstructionalStaff({role}),false,role);
 for(const role of ['TEACHER','Teacher / Educator','Head Teacher','DEPUTY_HEAD_TEACHER'])assert.equal(isInstructionalStaff({role}),true,role);
});
test('teacher cards retain TSC, assigned class and learning areas',()=>{
 const teacher={...staff,role:'TEACHER',tscNumber:'LAB-TSC-001',learningAreas:['Mathematics','English']};
 const html=renderToStaticMarkup(<><p>{staffRosterIdentifier(teacher)}</p><StaffRosterDetails staff={teacher} className="PP1 Jacaranda"/></>);
 for(const value of ['TSC: LAB-TSC-001','Assigned class','PP1 Jacaranda','Mathematics, English'])assert.ok(html.includes(value));
});
test('missing staff values have explicit fallbacks without invented qualifications or empty subject rows',()=>{
 const html=renderToStaticMarkup(<StaffRosterDetails staff={{...staff,phone:'',department:undefined,qualification:undefined}} className="Unassigned"/>);
 assert.match(html,/Not recorded/);assert.doesNotMatch(html,/Bachelor of Education|Learning areas|undefined/);
 assert.equal(staffRosterIdentifier({...staff,employeeNumber:undefined}),'Employee no: Not recorded');
});
