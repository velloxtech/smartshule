import React from 'react';
import type {LessonPlanStep} from '../../types';

/** Edit the school's lesson stages without a wide, horizontally scrolling form. */
export function LessonStageEditor({steps,onChange}:{steps:LessonPlanStep[];onChange:(steps:LessonPlanStep[])=>void}){
  const update=(index:number,patch:Partial<LessonPlanStep>)=>onChange(steps.map((step,i)=>i===index?{...step,...patch}:step));
  return <div className="space-y-3">{steps.map((step,index)=><section key={`${step.stepNumber}-${step.stepTitle}`} className="ui-editor-panel" aria-label={step.stepTitle}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h4 className="text-sm font-semibold">{step.stepTitle}</h4>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 text-sm">Minutes<input aria-label={`${step.stepTitle} minutes`} type="number" min="1" required value={step.durationMinutes} onChange={event=>update(index,{durationMinutes:Number(event.target.value)})} className="ui-field w-20"/></label>
        {step.stepTitle.startsWith('Lesson Development:')&&<button type="button" aria-label={`Remove ${step.stepTitle}`} onClick={()=>onChange(steps.filter((_,i)=>i!==index).map((item,i)=>({...item,stepNumber:i+1})))} className="ui-button text-error"><span className="material-symbols-outlined text-lg" aria-hidden="true">delete</span><span className="sr-only">Remove stage</span></button>}
      </div>
    </div>
    <div className="ui-editor-grid">
      <label className="text-sm font-semibold">Teacher activities<textarea aria-label={`${step.stepTitle} teacher activities`} required rows={3} value={step.teacherActivities} onChange={event=>update(index,{teacherActivities:event.target.value})} className="ui-field mt-1 font-normal" placeholder="What will you guide, model or explain?"/></label>
      <label className="text-sm font-semibold">Learner activities<textarea aria-label={`${step.stepTitle} learner activities`} required rows={3} value={step.learnerActivities} onChange={event=>update(index,{learnerActivities:event.target.value})} className="ui-field mt-1 font-normal" placeholder="What will learners practise, discuss or create?"/></label>
    </div>
    <label className="block text-sm font-semibold">Assessment criterion<textarea aria-label={`${step.stepTitle} assessment criterion`} rows={2} value={step.assessmentCriterion||''} onChange={event=>update(index,{assessmentCriterion:event.target.value})} className="ui-field mt-1 font-normal" placeholder="How will you check learning?"/></label>
    <details className="ui-disclosure" open={Boolean(step.learningPoints||step.resources)}><summary>Learning points and stage resources</summary><div className="ui-editor-grid mt-3">{(['learningPoints','resources'] as const).map(key=><label key={key} className="text-sm font-semibold">{key==='learningPoints'?'Learning points':'Stage resources'}<textarea aria-label={`${step.stepTitle} ${key==='learningPoints'?'learning points':'resources'}`} rows={2} value={step[key]||''} onChange={event=>update(index,{[key]:event.target.value})} className="ui-field mt-1 font-normal"/></label>)}</div></details>
  </section>)}</div>;
}
