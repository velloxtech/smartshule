import {useDialogFocus} from '../../hooks/useDialogFocus';
import React,{useState} from 'react';
import {useTeachingDraft} from '../../hooks/useTeachingDraft';
import {useAuth} from '../../context/AuthContext';
import {apiService} from '../../services/api';

export function RecordTeachingSessionModal({data,lesson,onClose,onSaved}:{data:any;lesson:any;onClose:()=>void;onSaved:()=>Promise<void>}){
  const {user}=useAuth();
  const prior=lesson.continuationOf;
  const [existing,setExisting]=useState<any>(prior?undefined:lesson.recordsOfWork?.[0]);
  const draft=useTeachingDraft(`teaching-draft:${user?.schoolId}:${user?.id}:${data.scheme.id}:${lesson.entry.id}:${prior?.id||lesson.recordsOfWork?.[0]?.id||'new'}`,{
    status:existing?.reflectionData?.teachingStatus||'IN_PROGRESS',date:existing?.lessonDate||new Date().toISOString().slice(0,10),
    slotId:lesson.timetableSlotId||'',notes:existing?.learningActivities||'',reflection:existing?.reflection||'',
    remaining:existing?.reflectionData?.remainingWork||prior?.reflectionData?.remainingWork||'',covered:existing?.reflectionData?.outcomesCovered||[] as string[],
    comprehension:existing?.reflectionData?.comprehensionLevel||'',challenges:existing?.reflectionData?.challengesFaced||'',nextDate:existing?.reflectionData?.nextTeachingDate||''
  });
  const {status,date,slotId,notes,reflection,remaining,covered,comprehension,challenges,nextDate}=draft.value;
  const change=(key:string,value:any)=>draft.setValue(old=>({...old,[key]:value}));
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const dialog=useDialogFocus(true,onClose,busy);
  const noTeaching=['POSTPONED','CANCELLED','RESCHEDULED'].includes(status);
  const today=new Date().toISOString().slice(0,10);
  const editable=!existing||['DRAFT','RETURNED'].includes(existing.status);
  const save=async(submit:boolean)=>{
    if(nextDate&&(nextDate<=date||(data.termEndDate&&nextDate>data.termEndDate))){setError('Choose a follow-up date after this session and within the term.');return;}
    if(status==='COMPLETED'&&lesson.entry.specificLearningOutcomes.some((outcome:string)=>!covered.includes(outcome))){setError('Choose Partly taught when outcomes still need teaching.');return;}
    setBusy(true);setError('');
    try{
      const values={teachingStatus:status,outcomesCovered:noTeaching?[]:covered,remainingWork:remaining,comprehensionLevel:comprehension||undefined,challengesFaced:challenges,nextTeachingDate:nextDate||undefined};
      let id=existing?.id;
      if(id)await apiService.updateRecordOfWork(id,{learningActivities:notes,comments:notes,reflection,reflectionData:{...existing.reflectionData,...values}});
      else{
        const query=new URLSearchParams({academicYearId:data.scheme.academicYearId,termId:data.scheme.termId});
        const result=await apiService.planning(`record-taught?${query}`,{method:'POST',body:JSON.stringify({schemeId:data.scheme.id,schemeEntryId:lesson.entry.id,lessonPlanId:lesson.lessonPlan?.id,timetableSlotId:slotId||undefined,actualDate:date,notes,reflection,continuationOfRecordId:prior?.id,...values})});
        id=result.data.id;setExisting(result.data);
      }
      if(submit){await apiService.submitRecordOfWork(id);setExisting((old:any)=>({...old,id,status:'SUBMITTED'}));}
      draft.clear();
      try{await onSaved();onClose();}catch{setError('Your teaching record was saved. The workspace could not refresh; close this form and reload your records.');}
    }catch(reason:any){setError(reason.message||'Could not save teaching progress.');}finally{setBusy(false);}
  };
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3"><section ref={dialog} aria-busy={busy} role="dialog" aria-modal="true" aria-labelledby="teaching-record-title" className="min-w-0 max-h-[92vh] w-full [overflow-wrap:anywhere] max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-surface-container-lowest p-5">
    <div className="flex justify-between gap-3"><div className="min-w-0 flex-1"><h2 id="teaching-record-title" className="text-xl font-bold">Record teaching &amp; reflection</h2><p className="text-sm">{data.learningAreaName} · {lesson.entry.strandTitle} / {lesson.entry.subStrandTitle}</p></div><button type="button" className="ui-button min-w-0 max-w-full whitespace-normal text-center" disabled={busy} onClick={onClose}>Close</button></div>
    <p role="status" className="text-sm text-on-surface-variant">{draft.saveStatus}</p>
    {prior&&<p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">Continuing the lesson taught on {prior.lessonDate}. The original teaching record is retained.</p>}
    <p className="text-sm text-on-surface-variant">Record what happened in this session. A postponed lesson leaves its outcomes unfinished; continue the sub-strand in another session when the children are ready.</p>
    {error&&<p role="alert" className="rounded-xl bg-error/10 p-3 text-error">{error}</p>}
    {!editable&&<p role="status">This record is {existing.status.toLowerCase()}. View it in Records of Work; submitted and approved evidence is retained.</p>}
    <fieldset disabled={busy||!editable} className="min-w-0 space-y-4">
      {!existing&&<label className="block text-sm font-semibold">Timetable suggestion (optional)<select className="ui-field mt-1 min-w-0 max-w-full" value={slotId} onChange={event=>{change('slotId',event.target.value);const slot=data.timetableSlots.find((item:any)=>item.id===event.target.value);if(slot)change('date',slot.date);}}><option value="">Use my entered teaching date</option>{(data.timetableSlots||[]).filter((slot:any)=>slot.date<=today).map((slot:any)=><option key={slot.id} value={slot.id}>{slot.date} · {slot.startTime}–{slot.endTime}</option>)}</select></label>}
      <label className="block text-sm font-semibold">Teaching / postponement date<input type="date" className="ui-field mt-1 min-w-0 max-w-full" value={date} max={today} disabled={Boolean(existing)} onChange={event=>change('date',event.target.value)}/></label>
      <label className="block text-sm font-semibold">Teaching status<select className="ui-field mt-1 min-w-0 max-w-full" value={status} onChange={event=>{change('status',event.target.value);if(['POSTPONED','CANCELLED','RESCHEDULED'].includes(event.target.value))change('covered',[]);}}>{[['IN_PROGRESS','In Progress'],['REQUIRES_REVISION','Requires Revision'],['RESCHEDULED','Rescheduled'],['COMPLETED','Completed'],['PARTIAL','Partly taught — continue later'],['POSTPONED','Postponed — not taught'],['CANCELLED','Cancelled — not taught']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <fieldset className="min-w-0" disabled={noTeaching}><legend className="text-sm font-semibold">Outcomes actually covered</legend>{lesson.entry.specificLearningOutcomes.map((outcome:string)=><label className="mt-2 flex items-start gap-2 text-sm" key={outcome}><input className="mt-1 shrink-0" type="checkbox" checked={!noTeaching&&covered.includes(outcome)} onChange={event=>change('covered',event.target.checked?[...covered,outcome]:covered.filter((value:string)=>value!==outcome))}/><span className="min-w-0 flex-1">{outcome}</span></label>)}</fieldset>
      <label className="block text-sm font-semibold">What happened / work covered<textarea className="ui-field mt-1 min-w-0 max-w-full" value={notes} onChange={event=>change('notes',event.target.value)}/></label>
      <label className="block text-sm font-semibold">Remaining work / next session<textarea className="ui-field mt-1 min-w-0 max-w-full" value={remaining} onChange={event=>change('remaining',event.target.value)}/></label>
      <label className="block text-sm font-semibold">Learner understanding (optional)<select className="ui-field mt-1" value={comprehension} onChange={event=>change('comprehension',event.target.value)}><option value="">Choose if helpful</option>{[['EXCELLENT','Confident'],['GOOD','Mostly understood'],['AVERAGE','Developing'],['NEEDS_REMEDIATION','Needs more practice']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <details><summary className="cursor-pointer text-sm font-semibold">Challenges and follow-up schedule</summary><label className="mt-3 block text-sm">Challenges encountered<textarea className="ui-field mt-1" value={challenges} onChange={event=>change('challenges',event.target.value)}/></label><label className="mt-3 block text-sm">Continue / repeat on (optional)<input type="date" className="ui-field mt-1" min={date} max={data.termEndDate} value={nextDate} onChange={event=>change('nextDate',event.target.value)}/></label><p className="mt-2 text-xs">The original planned date stays in teaching history. This date is a follow-up reminder, never automatic completion.</p></details>
      <label className="block text-sm font-semibold">Teacher reflection<textarea className="ui-field mt-1 min-w-0 max-w-full" value={reflection} onChange={event=>change('reflection',event.target.value)} placeholder="What went well? Where do the children need more practice?"/></label>
    </fieldset>
    {editable&&<div className="flex flex-wrap justify-end gap-2"><button type="button" className="ui-button min-w-0 max-w-full whitespace-normal text-center" disabled={busy||notes.trim().length<3||!date} onClick={()=>void save(false)}>Save progress draft</button><button type="button" className="ui-button min-w-0 max-w-full whitespace-normal text-center ui-button-primary" disabled={busy||notes.trim().length<3||!date} onClick={()=>void save(true)}>{busy?'Saving…':'Save & submit for review'}</button></div>}
  </section></div>;
}
