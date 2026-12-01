import {lessonAssessmentCriteria,matchesLessonCohort} from '../../utils/lessonRubric';
import React,{useEffect,useRef,useState} from 'react';
import {LessonPlan,RecordOfWork,LearnerRubricInput} from '../../types';
import {apiService,captureApiRequestScope} from '../../services/api';
import {LessonLearnerRubricEditor,RubricLearner,rubricAssessmentReady} from '../curriculum/LessonLearnerRubricEditor';

type Props={plan:LessonPlan;record?:RecordOfWork;planningContext?:{academicYearId:string;termId:string};onClose:()=>void;onSaved:()=>Promise<void>};
const field='mt-1.5 block w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-800 outline-none focus:border-rose-800 focus:ring-2 focus:ring-rose-800/10';
export function LessonAfterClassModal({plan,record,planningContext,onClose,onSaved}:Props){
  const details=record?.reflectionData;
  const criteria=lessonAssessmentCriteria(plan.assessmentRubric);
  const [status,setStatus]=useState(details?.teachingStatus||'COMPLETED');
  const [date,setDate]=useState(record?.lessonDate||plan.lessonDate);
  const [covered,setCovered]=useState<string[]>(details?.outcomesCovered||plan.specificLearningOutcomes);
  const [notes,setNotes]=useState(record?.learningActivities||'');
  const [remaining,setRemaining]=useState(details?.remainingWork||'');
  const [reflection,setReflection]=useState(record?.reflection||plan.teacherSelfReflection||'');
  const [assessments,setAssessments]=useState<LearnerRubricInput[]>((details?.learnerRubricAssessments||[]).map(row=>({studentId:row.studentId,ratings:row.ratings.map(rating=>({criterionIndex:rating.criterionIndex,level:rating.level})),evidence:row.evidence,followUp:row.followUp})));
  const [students,setStudents]=useState<RubricLearner[]>([]),[rosterLoading,setRosterLoading]=useState(true),[rosterError,setRosterError]=useState(''),[attempt,setAttempt]=useState(0);
  const [lessonClass,setLessonClass]=useState('');
  const [submissionIssue,setSubmissionIssue]=useState('');
  const errorRef=useRef<HTMLParagraphElement>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(()=>{if(error)errorRef.current?.scrollIntoView({behavior:'smooth',block:'nearest'});},[error]);
  const noTeaching=['POSTPONED','CANCELLED'].includes(status);
  const readOnly=Boolean(record&&['SUBMITTED','APPROVED'].includes(record.status));
  const ready=assessments.filter(row=>rubricAssessmentReady(row,criteria.length)).length;
  useEffect(()=>{
    let live=true;const currentScope=captureApiRequestScope();setStudents([]);setLessonClass('');setSubmissionIssue('');setRosterLoading(true);setRosterError('');
    apiService.getLessonAssessmentContext(plan.id,planningContext).then(result=>{
      if(!live||!currentScope())return;
      if(!result.success||!result.data)throw new Error(result.message||'The lesson learners could not be loaded.');
      const roster=result.data;
      if(!matchesLessonCohort(plan,roster,planningContext))throw new Error('The learner list does not match this lesson’s class and period. Reload the lesson before assessing learners.');
      setStudents(roster.students);
      setSubmissionIssue(roster.submissionIssue||'');
      setLessonClass([roster.className,roster.streamName].filter(Boolean).join(' · '));
    }).catch(problem=>{if(live&&currentScope())setRosterError(problem.message||'The lesson learners could not be loaded.');}).finally(()=>{if(live&&currentScope())setRosterLoading(false);});
    return ()=>{live=false;};
  },[plan.id,plan.classRoomId,plan.streamId,planningContext?.academicYearId,planningContext?.termId,attempt]);
  const save=async()=>{
    if(readOnly)return;
    if(submissionIssue){setError(submissionIssue);return;}
    if(status==='COMPLETED'&&plan.specificLearningOutcomes.some(outcome=>!covered.includes(outcome))){setError('Choose Partly taught when some lesson outcomes remain unfinished.');return;}
    if(noTeaching&&assessments.length){setError('Remove learner assessments before submitting a postponed or cancelled lesson.');return;}
    if(assessments.length&&(rosterLoading||rosterError)){setError('Load the lesson learners before submitting their assessments.');return;}
    if(assessments.some(row=>!students.some(student=>student.id===row.studentId))){setError('Remove assessments for learners who are no longer active in this lesson’s cohort.');return;}
    if(ready!==assessments.length){setError('Rate every criterion and add evidence for each selected learner. Unselect learners you did not assess.');return;}
    setBusy(true);setError('');
    try{const result=await apiService.saveLessonAfterClass(plan.id,{teachingStatus:status,actualDate:date,outcomesCovered:noTeaching?[]:covered,notes,remainingWork:remaining,reflection,learnerRubricAssessments:assessments},planningContext);if(!result.success)throw new Error(result.message||'Could not submit the report.');await onSaved();onClose();}catch(problem:any){setError(problem.message||'Could not save the after-class report.');}finally{setBusy(false);}
  };
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-stone-950/60 p-3 backdrop-blur-sm sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="after-class-title" className="flex max-h-[94vh] w-full min-w-0 max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
    <header className="flex shrink-0 items-start justify-between gap-4 border-b border-stone-200 px-5 py-4 sm:px-7"><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-widest text-rose-900">After class</p><h2 id="after-class-title" className="mt-1 text-xl font-bold text-stone-900">Teaching report &amp; learner assessment</h2><p className="mt-1 break-words text-xs text-stone-500">{plan.strand} / {plan.subStrand} · {plan.lessonDate} · {plan.lessonTime}</p></div><button type="button" className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 disabled:opacity-50" disabled={busy} onClick={onClose}>Close</button></header>
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-7">
      <p className="rounded-xl bg-stone-50 px-4 py-3 text-xs leading-relaxed text-stone-600">{readOnly?'This report has been submitted. Ask leadership to return the teaching record if a correction is needed.':'Record what was taught, assess learners using the lesson rubric, then submit the report for leadership review. Verified syllabus coverage updates after approval.'}</p>
      {submissionIssue&&<p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{submissionIssue}</p>}
      {error&&<p ref={errorRef} role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <section aria-labelledby="after-class-report-heading"><h3 id="after-class-report-heading" className="mb-4 text-base font-bold text-stone-900">Teaching report</h3><fieldset disabled={busy||readOnly} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold text-stone-600">Actual teaching / postponement date<input type="date" className={field} max={new Date().toISOString().slice(0,10)} value={date} onChange={event=>setDate(event.target.value)}/></label><label className="text-xs font-semibold text-stone-600">Teaching status<select className={field} value={status} onChange={event=>{if(['POSTPONED','CANCELLED'].includes(event.target.value)&&assessments.length){setError('Remove the learner assessments first, or keep this lesson marked as taught.');return;}setStatus(event.target.value as typeof status);if(['POSTPONED','CANCELLED'].includes(event.target.value))setCovered([]);}}>{[['COMPLETED','Taught — completed'],['PARTIAL','Partly taught — continue later'],['POSTPONED','Postponed — not taught'],['CANCELLED','Cancelled — not taught']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label></div>
        <fieldset className="rounded-xl border border-stone-200 p-4" disabled={noTeaching}><legend className="px-1 text-xs font-semibold text-stone-600">Lesson outcomes actually covered</legend>{plan.specificLearningOutcomes.map(outcome=><label className="mt-2 flex gap-2 text-sm text-stone-700" key={outcome}><input className="mt-1 shrink-0 accent-rose-900" type="checkbox" checked={!noTeaching&&covered.includes(outcome)} onChange={event=>setCovered(old=>event.target.checked?[...old,outcome]:old.filter(value=>value!==outcome))}/><span className="min-w-0 flex-1">{outcome}</span></label>)}</fieldset>
        <div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-semibold text-stone-600">Work covered / what happened <span className="text-rose-700">*</span><textarea rows={4} maxLength={10000} className={field} value={notes} onChange={event=>setNotes(event.target.value)}/></label><label className="text-xs font-semibold text-stone-600">Remaining work / next steps<textarea rows={4} maxLength={10000} className={field} value={remaining} onChange={event=>setRemaining(event.target.value)}/></label></div>
        <label className="block text-xs font-semibold text-stone-600">After-class reflection <span className="text-rose-700">*</span><textarea rows={3} maxLength={10000} className={field} value={reflection} onChange={event=>setReflection(event.target.value)} placeholder="What went well? What will you change or practise next?"/></label>
      </fieldset></section>
      <section aria-labelledby="after-class-register-heading" className="border-t border-stone-200 pt-5"><div className="mb-4"><h3 id="after-class-register-heading" className="text-base font-bold text-stone-900">Class assessment register{lessonClass?` · ${lessonClass}`:''}</h3><p className="mt-1 text-xs text-stone-500">Learners are loaded from this lesson’s saved class and stream.</p></div><LessonLearnerRubricEditor rubric={criteria} students={students} rows={assessments} onChange={setAssessments} loading={rosterLoading} error={rosterError} retry={()=>setAttempt(value=>value+1)} disabled={busy||readOnly||noTeaching} saved={details?.learnerRubricAssessments}/></section>
    </div>
    <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-5 py-4 sm:px-7"><p className="text-xs text-stone-500">{assessments.length?`${ready} of ${assessments.length} learner assessments complete`:'Class register: no learners assessed yet'}{notes.trim().length<3||reflection.trim().length<3?' · Complete the teaching report and reflection':''}</p><div className="flex gap-2">{!readOnly&&<button type="button" className="rounded-xl bg-rose-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-950 disabled:opacity-50" disabled={busy||Boolean(submissionIssue)||notes.trim().length<3||reflection.trim().length<3||!date||date>new Date().toISOString().slice(0,10)} onClick={()=>void save()}>{busy?'Saving & submitting…':'Submit after-class report'}</button>}</div></footer>
  </section></div>;
}
