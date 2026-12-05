import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {LessonStageEditor} from '../src/components/curriculum/LessonStageEditor.tsx';
import type {LessonPlanStep} from '../src/types.ts';

const steps:LessonPlanStep[]=[
  {stepNumber:1,stepTitle:'Introduction',durationMinutes:5,teacherActivities:'Model counting',learnerActivities:'Count counters',assessmentCriterion:'Count five',learningPoints:'One-to-one matching',resources:'Counters'},
  {stepNumber:2,stepTitle:'Lesson Development: practice',durationMinutes:20,teacherActivities:'Guide groups',learnerActivities:'Sort objects'},
  {stepNumber:3,stepTitle:'Conclusion',durationMinutes:5,teacherActivities:'Review',learnerActivities:'Explain'}
];
const controls=(node:React.ReactNode):React.ReactElement<any>[]=>{
  if(!React.isValidElement(node))return Array.isArray(node)?node.flatMap(controls):[];
  return [node,...React.Children.toArray((node.props as any).children).flatMap(controls)];
};
test('stage cards preserve school-format fields and accessible labels without a scrolling input table',()=>{
  const html=renderToStaticMarkup(<LessonStageEditor steps={steps} onChange={()=>{}}/>);
  for(const label of ['Introduction teacher activities','Introduction learner activities','Introduction assessment criterion','Introduction learning points','Introduction resources','Introduction minutes'])assert.ok(html.includes(label));
  assert.match(html,/One-to-one matching/);assert.match(html,/Counters/);
  assert.doesNotMatch(html,/<table|overflow-x-auto|min-w-64/);
  assert.equal((html.match(/aria-label="Remove /g)||[]).length,1);
});
test('editing a stage changes only that field and retains all other saved fields and stages',()=>{
  let saved:LessonPlanStep[]=[];
  const tree=LessonStageEditor({steps,onChange:value=>{saved=value;}});
  const input=controls(tree).find(item=>item.props['aria-label']==='Introduction teacher activities')!;
  input.props.onChange({target:{value:'Use larger counters'}});
  assert.deepEqual(saved,[{...steps[0],teacherActivities:'Use larger counters'},steps[1],steps[2]]);
  assert.equal(steps[0].teacherActivities,'Model counting');
  controls(tree).find(item=>item.props['aria-label']==='Introduction minutes')!.props.onChange({target:{value:'7'}});
  assert.equal(saved[0].durationMinutes,7);
});
test('removing a development stage preserves introduction and conclusion and renumbers their order',()=>{
  let saved:LessonPlanStep[]=[];
  const tree=LessonStageEditor({steps,onChange:value=>{saved=value;}});
  controls(tree).find(item=>item.props['aria-label']==='Remove Lesson Development: practice')!.props.onClick();
  assert.deepEqual(saved,[steps[0],{...steps[2],stepNumber:2}]);
});
