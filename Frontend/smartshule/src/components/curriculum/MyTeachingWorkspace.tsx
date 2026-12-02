import React,{useEffect,useState} from 'react';
import {apiService,captureApiRequestScope} from '../../services/api';
import {TermCoveragePlanner} from './TermCoveragePlanner';
import {SubStrandSchemePlanner} from './SubStrandSchemePlanner';
import {WeeklyMonitoringRegister} from './WeeklyMonitoringRegister';
import {RecordTeachingSessionModal} from '../modals/RecordTeachingSessionModal';
import {CreateLessonPlanModal} from '../modals/CreateLessonPlanModal';
import {LessonPlanDocument} from './LessonPlanDocument';
import {workspaceLessonState} from '../../utils/workspaceLessons';

const stages=[['today','Teaching overview'],['coverage','Syllabus Coverage Plan'],['scheme','Schemes of Work'],['plans','Lesson Plans'],['records','Records of Work'],['progress','Strands & Progress']];
export function MyTeachingWorkspace(props:any){
  const {scope,area}=props;
  const [stage,setStage]=useState('today'),[data,setData]=useState<any>(),[error,setError]=useState(''),[loading,setLoading]=useState(false);
  const [recordLesson,setRecordLesson]=useState<any>(),[source,setSource]=useState<any>(),[viewPlan,setViewPlan]=useState<any>();
  const [filter,setFilter]=useState('attention');
  const query=new URLSearchParams(Object.entries(scope).filter(([,v])=>v) as [string,string][]).toString();
  const load=async()=>{
    if(!area.schemeId){setData(undefined);return;}
    const result=await apiService.schemePlanning(`${area.schemeId}/weekly?${query}`);setData(result.data);
  };
  useEffect(()=>{
    let live=true;const current=captureApiRequestScope();setData(undefined);setError('');setLoading(true);
    if(!area.schemeId){setLoading(false);return;}
    apiService.schemePlanning(`${area.schemeId}/weekly?${query}`).then(result=>{if(live&&current())setData(result.data);}).catch(e=>{if(live&&current())setError(e.message);}).finally(()=>{if(live&&current())setLoading(false);});
    return()=>{live=false;};
  },[area.schemeId,query]);
  const lessons=(data?.weeks||[]).flatMap((week:any)=>week.lessons).filter((lesson:any)=>lesson.entry).map((lesson:any)=>({...lesson,...workspaceLessonState(lesson)}));
  const today=new Date().toLocaleDateString('en-CA',{timeZone:'Africa/Nairobi'});
  const unfinished=lessons.filter((l:any)=>['IN_PROGRESS','PARTIAL','RESCHEDULED','POSTPONED'].includes(l.status));
  const revisions=lessons.filter((l:any)=>l.status==='REQUIRES_REVISION');
  const approved=(l:any)=>data?.scheme.planningState?.approvedEntryIds?data.scheme.planningState.approvedEntryIds.includes(l.entry.id):data?.scheme.status==='APPROVED';
  const next=[...revisions,...unfinished,...lessons.filter((l:any)=>l.status==='NOT_STARTED').sort((a:any,b:any)=>a.date.localeCompare(b.date))].find(approved);
  const showRecord=(lesson:any)=>setRecordLesson({...lesson,recordsOfWork:lesson.records,continuationOf:lesson.canContinue?lesson.latest:undefined});
  const createPlan=(lesson:any)=>{
    const period=data.timetableSlots?.find((p:any)=>p.date===lesson.date)||data.timetableSlots?.[0];
    setSource({...lesson.entry,schemeOfWorkId:data.scheme.id,schemeOfWorkEntryId:lesson.entry.id,...scope,lessonDate:period?.date||data.termStartDate,lessonTime:period?`${period.startTime}-${period.endTime}`:'',weekNumber:lesson.weekNumber,lessonNumber:lesson.lessonNumber,className:data.className,streamName:data.streamName,learningAreaName:data.learningAreaName,schemeTitle:data.scheme.title});
  };
  const navigate=(tab:string)=>{const target:Record<string,string>={'syllabus-coverage-plan':'coverage','scheme-of-work-builder':'scheme','schemes-lesson-plans':'scheme','lesson-plans':'plans','records-of-work':'records','curriculum-tracker':'progress','competencies-strands':'progress'};if(target[tab])setStage(target[tab]);else props.onNavigateTab?.(tab);};
  const refresh=async()=>{await load();await props.onRefresh();};
  const visible=stage==='plans'?lessons:stage==='records'?lessons.filter((l:any)=>l.records.length):filter==='today'?lessons.filter((l:any)=>l.date===today):filter==='upcoming'?lessons.filter((l:any)=>l.date>today&&l.status!=='COMPLETED'):filter==='revision'?revisions:filter==='all'?lessons:lessons.filter((l:any)=>l.status!=='COMPLETED');
  return <section className="space-y-5" aria-label="My Teaching Workspace">
    <nav aria-label="Teaching workspace sections" className="flex flex-wrap gap-2">{stages.map(([id,label])=><button type="button" key={id} aria-pressed={stage===id} className={`min-h-12 rounded-xl border px-4 py-3 text-sm font-semibold ${stage===id?'border-rose-900 bg-rose-900 text-white':'border-stone-300 bg-white text-stone-800 hover:bg-stone-50'}`} onClick={()=>setStage(id)}>{label}</button>)}</nav>
    <p className="text-sm text-stone-600">Plan → Prepare → Teach → Record → Review progress. Your selected class, learning area and term apply throughout this workspace.</p>
    {stage==='coverage'?<TermCoveragePlanner {...props} presentation="web" onNavigateTab={navigate}/>:stage==='scheme'?<SubStrandSchemePlanner {...props} onNavigateTab={navigate}/>:stage==='progress'?<>
      <div className="space-y-3">{data?.coverageSummary?.subStrands.map((sub:any)=>{
        const sessions=lessons.filter((l:any)=>l.entry.subStrandId===sub.subStrandId);const completed=sessions.filter((l:any)=>l.status==='COMPLETED').length;
        return <details key={sub.subStrandId} className="rounded-2xl border border-stone-200 bg-white p-5"><summary className="cursor-pointer text-base font-semibold">{sub.strandTitle} / {sub.title}<span className="mt-2 block text-sm font-normal">{sub.plannedLessons} planned · {completed} completed · {Math.max(0,sub.plannedLessons-completed)} remaining · {sessions.filter((l:any)=>l.status==='REQUIRES_REVISION').length} requiring revision</span></summary><div className="mt-4 space-y-3"><label className="block text-sm">Verified outcomes: {sub.confirmedOutcomes} of {sub.totalOutcomes}<progress className="mt-2 block h-3 w-full accent-rose-900" max={sub.totalOutcomes||1} value={sub.confirmedOutcomes}/></label><p className="text-sm">{sub.recordedOutcomes} outcomes recorded by the teacher. Partial coverage is retained; repeated practice does not count twice.</p>{sub.remainingOutcomes.map((outcome:string)=><p key={outcome} className="text-sm text-stone-600">Still to verify: {outcome}</p>)}</div></details>;
      })}</div><WeeklyMonitoringRegister schemeId={area.schemeId} scope={scope} onNavigateTab={props.onNavigateTab}/>
    </>:<>
      {stage==='today'&&<><div className="grid gap-3 sm:grid-cols-3">{[[lessons.filter((l:any)=>l.date===today).length,"Today's lessons"],[unfinished.length,'Unfinished lessons'],[revisions.length,'Requires revision']].map(([count,label])=><div key={label} className="rounded-2xl border border-stone-200 bg-white p-5"><strong className="text-2xl text-rose-900">{count}</strong><p className="mt-1 text-sm text-stone-600">{label}</p></div>)}</div>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-rose-50 p-5"><div><h2 className="text-lg font-bold">At your learners’ pace</h2><p className="mt-1 text-sm">{next?`${next.entry.subStrandTitle} · ${next.label}`:'Save your syllabus, prepare a scheme and submit its lessons for approval to begin.'}</p><p className="mt-2 text-sm">{lessons.filter((l:any)=>!approved(l)).length} scheme lessons awaiting preparation or approval · {lessons.filter((l:any)=>approved(l)&&!l.lessonPlan).length} lesson plans to prepare</p></div><button type="button" disabled={!next} className="ui-button ui-button-primary min-h-12" onClick={()=>next.lessonPlan?showRecord(next):createPlan(next)}>Continue Teaching</button></div>
      {data?.coverageSummary&&<div className="rounded-2xl border border-stone-200 bg-white p-5"><h3 className="font-semibold">Curriculum coverage</h3><p className="mt-2 text-sm">{data.coverageSummary.recordedOutcomes} of {data.coverageSummary.totalOutcomes} outcomes recorded · {data.coverageSummary.confirmedOutcomes} verified by leadership</p><progress aria-label="Verified curriculum coverage" className="mt-3 h-3 w-full accent-rose-900" max={data.coverageSummary.totalOutcomes||1} value={data.coverageSummary.confirmedOutcomes}/><p className="mt-2 text-sm text-stone-600">Coverage follows saved teaching evidence. Dates never complete lessons.</p></div>}
      <label className="block text-sm font-semibold">Show lessons<select className="ui-field mt-2 sm:max-w-sm" value={filter} onChange={e=>setFilter(e.target.value)}>{[['attention','Requiring attention'],['today',"Today’s lessons"],['upcoming','Upcoming lessons'],['revision','Requires revision'],['all','All lessons']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label></>}
      {loading?<p role="status">Loading teaching records…</p>:error?<p role="alert" className="rounded-xl bg-red-50 p-4 text-red-900">{error}<button className="ui-button ml-3" onClick={()=>void load().catch(e=>setError(e.message))}>Retry</button></p>:!visible.length?<div className="rounded-2xl border border-stone-200 bg-white p-6"><p>No {stage==='records'?'teaching records':stage==='plans'?'scheme lessons':'lessons matching this view'} yet.</p><button className="ui-button mt-3" onClick={()=>setStage(data?'scheme':'coverage')}>{data?'Prepare your scheme':'Start Syllabus Coverage Plan'}</button></div>:<div className="space-y-3">{visible.map((lesson:any)=><article key={lesson.entry.id} className="rounded-2xl border border-stone-200 bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="text-base font-bold">{lesson.entry.subStrandTitle}</h3><p className="mt-1 text-sm text-stone-600">{lesson.entry.strandTitle} · Planned {lesson.plannedDate||'date not set'}</p></div><span className="text-sm font-semibold text-rose-900">{lesson.label}</span></div><div className="mt-4 flex flex-wrap gap-2">{lesson.lessonPlan?<button className="ui-button min-h-11" onClick={()=>setViewPlan(lesson.lessonPlan)}>Open lesson plan</button>:<button className="ui-button min-h-11" disabled={!approved(lesson)} onClick={()=>createPlan(lesson)}>Prepare lesson plan</button>}{approved(lesson)&&(!lesson.latest||['DRAFT','RETURNED'].includes(lesson.latest.status)||lesson.canContinue)&&<button className="ui-button ui-button-primary min-h-11" onClick={()=>showRecord(lesson)}>{lesson.status==='COMPLETED'?'Repeat / remedial lesson':lesson.canContinue?'Continue / repeat lesson':lesson.latest?'Update teaching record':'Record classroom teaching'}</button>}</div>{lesson.records.length>0&&<details className="mt-4"><summary className="cursor-pointer text-sm font-semibold">Teaching history ({lesson.records.length} sessions)</summary>{lesson.records.map((r:any)=><div key={r.id} className="mt-3 border-t border-stone-200 pt-3 text-sm"><p className="font-semibold">{r.lessonDate} · {workspaceLessonState({recordsOfWork:[r]}).label} · {r.status}</p><p className="mt-1 whitespace-pre-wrap">{r.learningActivities}</p>{r.reflectionData?.remainingWork&&<p className="mt-1">Follow-up: {r.reflectionData.remainingWork}</p>}{r.reflectionData?.nextTeachingDate&&<p>Continue on {r.reflectionData.nextTeachingDate}</p>}</div>)}</details>}</article>)}</div>}
    </>}
    {recordLesson&&<React.Fragment key={`${recordLesson.entry.id}:${recordLesson.continuationOf?.id||''}`}><RecordTeachingSessionModal data={data} lesson={recordLesson} onClose={()=>setRecordLesson(undefined)} onSaved={refresh}/></React.Fragment>}
    {source&&<CreateLessonPlanModal isOpen sourceEntry={source} onClose={()=>setSource(undefined)} onPlanCreated={()=>{setSource(undefined);void refresh();}}/>}
    {viewPlan&&<section className="rounded-2xl border border-stone-200 bg-white p-5"><button className="ui-button mb-4" onClick={()=>setViewPlan(undefined)}>Close lesson plan</button><LessonPlanDocument plan={viewPlan} context={{}}/></section>}
  </section>;
}
