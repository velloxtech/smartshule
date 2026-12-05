import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {TeacherLearnerRoster} from '../src/components/common/TeacherLearnerRoster';
import type {Student} from '../src/types';

const learner={id:'fixture-learner',name:'Jabali Kilonzo',admNo:'LAB-cyberlab-00001',upi:'LAB-UPI-00001',gender:'Boy',guardianName:'Sifa Kilonzo',guardianPhone:'+254000000001'} as Student;
const noop=()=>{};
test('responsive roster retains identifiers and emergency contacts with accessible actions',()=>{
 const html=renderToStaticMarkup(<TeacherLearnerRoster students={[learner]} onGrade={noop} onProfile={noop}/>);
 for(const value of [learner.name,learner.admNo,learner.upi,learner.guardianName,learner.guardianPhone])assert.ok(html.includes(value));
 assert.match(html,/aria-label="Grade Jabali Kilonzo"/);
 assert.match(html,/aria-label="View profile for Jabali Kilonzo"/);
 assert.match(html,/<details[^>]*><summary[^>]*>Guardian &amp; learner details<\/summary>/);
 assert.match(html,/scope="col"/);assert.match(html,/scope="row"/);
 assert.match(html,/scroll horizontally for more columns/);
 assert.doesNotMatch(html,/Invoice|Fee balance|NaN|undefined/);
});
test('missing optional identifiers and contacts have readable fallbacks and names are escaped',()=>{
 const student={id:'missing',name:'Amani <Test>',admNo:''} as Student;
 const html=renderToStaticMarkup(<TeacherLearnerRoster students={[student]} onGrade={noop} onProfile={noop}/>);
 assert.match(html,/Not recorded/);assert.match(html,/Amani &lt;Test&gt;/);
 assert.doesNotMatch(html,/undefined|null|<Test>/);
});
