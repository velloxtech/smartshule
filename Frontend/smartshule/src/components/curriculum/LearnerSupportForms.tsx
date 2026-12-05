import React,{useState} from 'react';
import type {SupportStatus,SupportEntry} from '../../types/learnerSupport';
export const supportDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const supportStatuses:Record<SupportStatus,string>={ACTIVE:'Receiving support',MONITORING:'Monitoring progress',RESOLVED:'Support completed',DISMISSED:'Reviewed — no intervention needed'};
export function SupportEntryForm({initial,busy,onSave,onCancel,onDirty}:{initial?:Partial<SupportEntry>;busy:boolean;onSave:(value:any)=>Promise<void>;onCancel:()=>void;onDirty:()=>void}){
 const [form,setForm]=useState({date:supportDate(),observedLearningNeed:initial?.observedLearningNeed||'',baselineEvidence:initial?.baselineEvidence||'',interventionProvided:'',progressEvidence:'',nextAction:'',reviewDate:'',status:(initial?.status==='MONITORING'?'MONITORING':'ACTIVE') as SupportStatus});
 const update=(key:string,value:string)=>{setForm(old=>({...old,[key]:value}));onDirty();};
 const field=(key:'observedLearningNeed'|'baselineEvidence'|'interventionProvided'|'progressEvidence'|'nextAction',label:string,required=false)=><label className="block text-sm font-semibold">{label}<textarea maxLength={4000} required={required} rows={2} className="ui-field mt-1 w-full font-normal" value={form[key]} onChange={event=>update(key,event.target.value)} /></label>;
 return <form aria-label="Record learner support" className="space-y-4 rounded-xl border border-outline-variant bg-white p-4 sm:p-5" onSubmit={event=>{event.preventDefault();void onSave({...form,reviewDate:form.reviewDate||undefined});}}>
  <fieldset disabled={busy} className="space-y-4"><legend className="text-lg font-semibold">Record classroom support</legend>
  <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Date<input required type="date" max={supportDate()} className="ui-field mt-1 block w-full" value={form.date} onChange={event=>update('date',event.target.value)} /></label><label className="text-sm font-semibold">Support status<select className="ui-field mt-1 block w-full" value={form.status} onChange={event=>update('status',event.target.value)}>{Object.entries(supportStatuses).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label></div>
  {field('observedLearningNeed','Observed learning need',true)}
  {field('baselineEvidence','Baseline evidence',true)}
  {field('interventionProvided','Intervention provided',form.status!=='DISMISSED')}
  {form.status==='RESOLVED'&&field('progressEvidence','Progress evidence',true)}
  {form.status==='DISMISSED'&&field('nextAction','Reason / next action',true)}
  <details className="rounded-lg border border-outline-variant/60 p-3"><summary className="cursor-pointer text-sm font-semibold">Progress and follow-up</summary><div className="mt-3 space-y-3">
    {form.status!=='RESOLVED'&&field('progressEvidence','Progress evidence')}
    {form.status!=='DISMISSED'&&field('nextAction','Next action')}
    <label className="block text-sm font-semibold">Review date<input type="date" min={form.date} className="ui-field mt-1 block" value={form.reviewDate} onChange={event=>update('reviewDate',event.target.value)} /></label>
  </div></details>
  <div className="flex flex-wrap gap-2"><button type="submit" className="ui-button ui-button-primary" disabled={busy}>{busy?'Saving…':'Save support record'}</button><button type="button" className="ui-button" disabled={busy} onClick={onCancel}>Cancel</button></div>
  </fieldset>
 </form>;
}
export function HomeActivityForm({topic,busy,onSave,onCancel,onDirty}:{topic:string;busy:boolean;onSave:(value:any)=>Promise<void>;onCancel:()=>void;onDirty:()=>void}){
 const [form,setForm]=useState({goal:`Practise ${topic}`,activity:'',resources:'',minutes:10,checkUnderstanding:''});
 const update=(key:string,value:string|number)=>{setForm(old=>({...old,[key]:value}));onDirty();};
 return <form aria-label="Share a home activity" className="space-y-4 rounded-xl border border-outline-variant bg-white p-4" onSubmit={event=>{event.preventDefault();void onSave(form);}}>
  <fieldset disabled={busy} className="space-y-4"><legend className="text-lg font-semibold">Help the family practise at home</legend>
  <p className="text-sm text-on-surface-variant">Sharing makes these instructions visible to this learner’s linked parents and guardians.</p>
  {(['goal','activity','checkUnderstanding','resources'] as const).map(key=><label key={key} className="block text-sm font-semibold">{{goal:'Learning goal',activity:'Simple steps to practise',checkUnderstanding:'How to check understanding',resources:'Resources at home (optional)'}[key]}<textarea required={key!=='resources'} maxLength={4000} rows={key==='activity'?3:2} className="ui-field mt-1 w-full font-normal" value={form[key]} onChange={event=>update(key,event.target.value)} /></label>)}
  <label className="block text-sm font-semibold">Minutes per activity<input required type="number" min={1} max={30} className="ui-field mt-1 block w-28" value={form.minutes} onChange={event=>update('minutes',Number(event.target.value))} /></label>
  <div className="flex flex-wrap gap-2"><button type="submit" disabled={busy} className="ui-button ui-button-primary">Share with family</button><button type="button" disabled={busy} className="ui-button" onClick={onCancel}>Cancel</button></div>
  </fieldset>
 </form>;
}
export function ParentActivityFeedback({busy,onSave,onDirty}:{busy:boolean;onSave:(value:{attempted:boolean;note:string})=>Promise<void>;onDirty:()=>void}){
 const [attempted,setAttempted]=useState(true),[note,setNote]=useState('');
 return <form aria-label="Home learning feedback" className="mt-4 space-y-3 rounded-xl border border-success/25 bg-success-container p-4" onSubmit={event=>{event.preventDefault();void onSave({attempted,note});}}>
  <fieldset disabled={busy} className="space-y-3"><legend className="font-semibold">Let the teacher know how it went</legend>
  <label className="block text-sm">Activity tried?<select className="ui-field mt-1 block" value={attempted?'yes':'no'} onChange={event=>{setAttempted(event.target.value==='yes');onDirty();}}><option value="yes">We tried this activity</option><option value="no">We need help to get started</option></select></label>
  <label className="block text-sm">What helped, or where do you need help? (optional)<textarea rows={2} maxLength={4000} className="ui-field mt-1 w-full" value={note} onChange={event=>{setNote(event.target.value);onDirty();}} /></label>
  <button className="ui-button ui-button-primary" disabled={busy} type="submit">Send feedback to teacher</button>
  </fieldset>
 </form>;
}
