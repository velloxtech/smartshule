import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSchemePacing, editableSubStrandLessons, schemeLessonRange, subStrandSchemeLessons } from '../src/utils/schemeLessonPacing';

const entries=Array.from({length:10},(_,index)=>({id:`lesson-${index+1}`,weekNumber:Math.floor(index/5)+1,lessonNumber:index%5+1,subStrandId:index<7?'a':'b'}));
const week2=entries.slice(5).map(entry=>({lessonNumber:entry.lessonNumber,entry}));
test('automatic content saving includes both weeks and excludes approved or taught lessons',()=>{
  const weeks=[{lessons:entries.slice(0,5).map(entry=>({entry}))},{lessons:structuredClone(week2)}];
  assert.equal(editableSubStrandLessons(weeks,'a',new Set()).length,7);
  weeks[0].lessons[1]={...weeks[0].lessons[1],lessonPlan:{id:'plan'}} as any;
  weeks[1].lessons[0]={...weeks[1].lessons[0],recordsOfWork:[{id:'teaching'}]} as any;
  assert.deepEqual(editableSubStrandLessons(weeks,'a',new Set(['lesson-1'])).map(entry=>entry.id),['lesson-3','lesson-4','lesson-5','lesson-7']);
});
test('seven lessons retain their cross-week sequence before the next sub-strand starts',()=>{
  const part=subStrandSchemeLessons([...entries].reverse(),'a');
  assert.deepEqual(part.map(entry=>[entry.weekNumber,entry.lessonNumber]),[[1,1],[1,2],[1,3],[1,4],[1,5],[2,1],[2,2]]);
  assert.deepEqual(subStrandSchemeLessons(entries,'b').map(entry=>[entry.weekNumber,entry.lessonNumber]),[[2,3],[2,4],[2,5]]);
});
test('the editor defaults to two remaining lessons and does not overwrite the next sub-strand',()=>{
  assert.deepEqual(schemeLessonRange(week2,new Set(),'a'),{subStrandId:'a',firstLesson:1,lastLesson:2});
  assert.deepEqual(schemeLessonRange(week2,new Set(),'b'),{subStrandId:'b',firstLesson:3,lastLesson:5});
  const noNext=week2.map(lesson=>lesson.entry.subStrandId==='b'?{lessonNumber:lesson.lessonNumber}:lesson);
  assert.equal(schemeLessonRange(noNext,new Set(),'a').lastLesson,2);
});
test('approved lessons and recorded teaching are retained when selecting editable ranges',()=>{
  assert.deepEqual(schemeLessonRange(week2,new Set(['lesson-6']),'a'),{subStrandId:'a',firstLesson:2,lastLesson:2});
  const taught=week2.map(lesson=>({...lesson,recordsOfWork:lesson.entry.subStrandId==='a'?[{id:'saved-teaching'}]:[]}));
  assert.equal(schemeLessonRange(taught,new Set(),'a').firstLesson,0);
  assert.equal(schemeLessonRange(taught,new Set(),'b').firstLesson,3);
});
test('new plans use five lessons a week and provide enough weeks without replacing saved pacing',()=>{
  assert.deepEqual(defaultSchemePacing({planningState:{allocations:[{lessons:7},{lessons:3}]}}),{weeks:13,lessonsPerWeek:5});
  assert.equal(defaultSchemePacing({planningState:{allocations:[{lessons:70}]}}).weeks,14);
  const saved={weeks:4,lessonsPerWeek:3};
  assert.equal(defaultSchemePacing({planningState:{pacing:saved,allocations:[{lessons:7}]}}),saved);
  assert.equal(subStrandSchemeLessons([...entries,{...entries[0],id:'old',archivedAt:'2026-01-01'}],'a').length,7);
});
