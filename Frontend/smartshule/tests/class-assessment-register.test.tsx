import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {LessonLearnerRubricEditor} from '../src/components/curriculum/LessonLearnerRubricEditor';
import {assignLessonRubric,lessonRubricCode,lessonAssessmentCriteria,rubricAssessmentReady,matchesLessonCohort} from '../src/utils/lessonRubric';
import type {LearnerRubricInput} from '../src/types';
const students=[{id:'alice',name:'Alice Fixture',admissionNumber:'0001'},{id:'brian',name:'Brian Fixture',admissionNumber:'0002'}];
const render=(rows:LearnerRubricInput[]=[],rubric=lessonAssessmentCriteria(undefined),disabled=false)=>renderToStaticMarkup(<LessonLearnerRubricEditor rubric={rubric} students={students} rows={rows} onChange={()=>{}} loading={false} error="" retry={()=>{}} disabled={disabled}/>);
const empty=render();for(const student of students){assert.ok(empty.includes(student.name));for(const code of ['EE','ME','AE','BE'])assert.ok(empty.includes(`aria-label="${student.name}: Overall understanding of the lesson: ${code}"`));}
assert.ok(empty.includes('Class assessment register'));assert.ok(!empty.includes('checked=""'));assert.ok(!empty.includes('type="checkbox"'));assert.equal((empty.match(/type="radio"/g)||[]).length,8);
for(const [score,code] of [[4,'EE'],[3,'ME'],[2,'AE'],[1,'BE']] as const)assert.equal(lessonRubricCode(score),code);
let rows=assignLessonRubric([],'alice',2,0,4);assert.equal(rows.length,1);assert.equal(rows[0].ratings[0].level,4);assert.equal(rows[0].ratings[1].level,0);assert.equal(rubricAssessmentReady(rows[0],2),false);
const first=rows;rows=assignLessonRubric(rows,'alice',2,1,3);assert.equal(first[0].ratings[1].level,0);assert.deepEqual(rows[0].ratings.map(r=>r.level),[4,3]);assert.equal(rows[0].evidence,'');
rows=rows.map(row=>({...row,evidence:'Observed practical work',followUp:'More practice'}));const replaced=assignLessonRubric(rows,'alice',2,0,2);assert.deepEqual(replaced[0].ratings.map(r=>r.level),[2,3]);assert.equal(replaced[0].evidence,'Observed practical work');assert.equal(replaced[0].followUp,'More practice');assert.equal(replaced.some(row=>row.studentId==='brian'),false);assert.equal(rubricAssessmentReady(replaced[0],2),true);
const marked=render([{studentId:'alice',ratings:[{criterionIndex:0,level:3}],evidence:'Observed task'}]);assert.equal((marked.match(/checked=""/g)||[]).length,1);assert.ok(marked.includes('Brian Fixture'));assert.ok(marked.includes('Not assessed'));
const locked=render([{studentId:'alice',ratings:[{criterionIndex:0,level:3}],evidence:'Observed task'}],undefined,true);assert.equal((locked.match(/type="radio"[^>]*disabled=""/g)||[]).length,8);
console.log('Class register lists every learner, uses EE/ME/AE/BE, preserves blank learners and updates only the chosen criterion.');

const lesson={classRoomId:'class-a',streamId:'stream-a'},period={academicYearId:'2027',termId:'term-1'};
assert.equal(matchesLessonCohort(lesson,{...lesson,...period},period),true);
for(const other of [{classRoomId:'class-b'},{streamId:'stream-b'},{academicYearId:'2026'},{termId:'term-2'}])assert.equal(matchesLessonCohort(lesson,{...lesson,...period,...other},period),false);
console.log('Class register rejects responses for another lesson class, stream or academic period.');

const outside=render([{studentId:'another-class-child',ratings:[{criterionIndex:0,level:3}],evidence:'Earlier assessment'}]);
const registerBody=outside.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/)?.[1]||'';
assert.ok(registerBody.includes('Alice Fixture'));assert.ok(registerBody.includes('Brian Fixture'));assert.ok(!registerBody.includes('Previously assessed learner'));assert.ok(outside.includes('outside the lesson’s active class roster'));
console.log('Saved assessments outside the current class are kept out of the active class register.');

const failed=renderToStaticMarkup(<LessonLearnerRubricEditor rubric={lessonAssessmentCriteria(undefined)} students={[]} rows={[]} onChange={()=>{}} loading={false} error="Roster request failed" retry={()=>{}}/>);
assert.ok(failed.includes('Roster request failed'));assert.ok(failed.includes('The class roster could not be loaded.'));assert.ok(!failed.includes('No active learners are enrolled'));assert.ok(failed.includes('—'));
console.log('A roster request failure is displayed as an error, not an empty class.');
