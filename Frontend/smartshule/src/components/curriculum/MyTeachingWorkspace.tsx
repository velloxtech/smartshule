import React,{useEffect,useState,useRef,useCallback} from 'react';
import {apiService,captureApiRequestScope} from '../../services/api';
import {useAuth} from '../../context/AuthContext';
import {createRequestGate} from '../../utils/pageData';
import {rememberPlanningScope} from '../../utils/planningPeriod';
import {workspaceLessonState} from '../../utils/workspaceLessons';
import {nairobiToday,lessonCalendarDates,teachingCalendarDay} from '../../utils/teachingCalendar';
import {calendarDate,formatCalendarDate,isSchoolWeekday} from '../../utils/schoolCalendar';
import {TeachingMonthCalendar} from './TeachingMonthCalendar';
import {RecordTeachingSessionModal} from '../modals/RecordTeachingSessionModal';
import {CreateLessonPlanModal} from '../modals/CreateLessonPlanModal';
import {LessonPlanDocument} from './LessonPlanDocument';

export function MyTeachingWorkspace(props:any){
 const {scope,areas=[],term}=props;const {user}=useAuth();const today=nairobiToday();
 const start=String(term?.startDate||'').slice(0,10),end=String(term?.endDate||'').slice(0,10);
 const initial=today>=start&&today<=end?today:start||today;
 const [selected,setSelected]=useState(initial),[month,setMonth]=useState(initial.slice(0,7)),[filter,setFilter]=useState('');
 const [data,setData]=useState<any>(),[loading,setLoading]=useState(true),[issues,setIssues]=useState<string[]>([]);
 const [record,setRecord]=useState<any>(),[source,setSource]=useState<any>(),[viewPlan,setViewPlan]=useState<any>();
 const requests=useRef(createRequestGate());
 const query=new URLSearchParams(Object.entries(scope).filter(([,value])=>Boolean(value)) as [string,string][]).toString();
 const areaKey=JSON.stringify(areas.map((area:any)=>[area.learningAreaId,area.schemeId,area.canPlan]));
 const load=useCallback(async()=>{
  const latest=requests.current.begin(),auth=captureApiRequestScope();setLoading(true);
  const planAreas=areas.filter((area:any)=>area.schemeId&&(area.canPlan||user?.role!=='TEACHER'));
  const jobs=[apiService.planning(`calendar?${query}`),user?.role==='TEACHER'?apiService.getTeacherTimetable(user.id,scope.termId,scope.academicYearId):apiService.getStreamTimetable(scope.streamId,scope.termId,scope.classRoomId,scope.academicYearId),...planAreas.map((area:any)=>apiService.schemePlanning(`${area.schemeId}/weekly?${query}`))];
  const responses=await Promise.allSettled(jobs);
  if(!latest()||!auth())return;
  const warnings:string[]=[];
  const get=(index:number,label:string)=>{const result=responses[index];if(result.status==='fulfilled'&&result.value.success)return result.value.data;warnings.push(`${label} could not be loaded.`);return undefined;};
  const config=get(0,'School calendar'),table=get(1,'Teaching timetable');
  const schedules=planAreas.map((area:any,index:number)=>{const weekly=get(index+2,`${area.name} lesson details`);return weekly?{area,weekly}:undefined;}).filter(Boolean);
  const slots=user?.role==='TEACHER'?(Array.isArray(table)?table:[]):(table?.slots||[]).map((slot:any)=>({...slot,timetableActive:table.isActive,dayEnabled:table.days?.find((day:any)=>String(day.dayOfWeek||day.key).toUpperCase()===String(slot.dayOfWeek).toUpperCase())?.isEnabled!==false}));
  const ownClassSlots=slots.filter((slot:any)=>(!slot.classRoomId||slot.classRoomId===scope.classRoomId)&&(!slot.streamId||slot.streamId===scope.streamId));
  setData({calendar:config?.data,published:Boolean(config?.data?.published),calendarAvailable:responses[0].status==='fulfilled'&&responses[0].value.success,slots:ownClassSlots,schedules,timetableAvailable:table!==undefined});
  setIssues(warnings);setLoading(false);
 },[query,areaKey,user?.id,user?.role]);
 useEffect(()=>{setData(undefined);setIssues([]);void load();return()=>requests.current.invalidate();},[load]);
 useEffect(()=>{const refresh=()=>{if(!document.hidden&&!record&&!source)void load();};window.addEventListener('focus',refresh);const timer=window.setInterval(refresh,300000);return()=>{window.removeEventListener('focus',refresh);window.clearInterval(timer);};},[load,record,source]);
 const lessons=(data?.schedules||[]).flatMap(({area,weekly}:any)=>(weekly.weeks||[]).flatMap((week:any)=>week.lessons).filter((lesson:any)=>lesson.entry).map((lesson:any)=>({...lesson,...workspaceLessonState(lesson),area,weekly})));
 const filtered=lessons.filter((lesson:any)=>!filter||lesson.area.learningAreaId===filter);
 const slots=(data?.calendarAvailable?data?.slots||[]:[]).filter((slot:any)=>!filter||slot.learningAreaId===filter);
 const activities=data?.published?data.calendar.exceptions||[]:[];
 const day=teachingCalendarDay(selected,scope,start,end,slots,activities);
 const recordedDates=filtered.flatMap((lesson:any)=>(lesson.records||[]).filter((entry:any)=>['SUBMITTED','APPROVED'].includes(entry.status)&&!['RESCHEDULED','POSTPONED','CANCELLED'].includes(entry.reflectionData?.teachingStatus)).map((entry:any)=>entry.lessonDate));
 const selectedLessons=filtered.filter((lesson:any)=>lessonCalendarDates(lesson).includes(selected));
 const agendaSlots=day.teaching.filter((slot:any)=>!selectedLessons.some((lesson:any)=>lesson.date===selected&&lesson.area.learningAreaId===slot.learningAreaId&&lesson.startTime===slot.startTime&&lesson.endTime===slot.endTime));
 const followUp=filtered.filter((lesson:any)=>!lessonCalendarDates(lesson).length||['IN_PROGRESS','PARTIAL','REQUIRES_REVISION','RESCHEDULED','POSTPONED'].includes(lesson.status));
 const approved=(lesson:any)=>lesson.weekly.scheme.planningState?.approvedEntryIds?lesson.weekly.scheme.planningState.approvedEntryIds.includes(lesson.entry.id):lesson.weekly.scheme.status==='APPROVED';
 const openPage=(tab:string,learningAreaId?:string)=>{rememberPlanningScope(user,{...scope,learningAreaId:learningAreaId||filter||areas[0]?.learningAreaId||''});props.onNavigateTab?.(tab);};
 const createPlan=(lesson:any)=>{
  const weekly=lesson.weekly;const date=lesson.date||selected;
  const period=weekly.timetableSlots?.find((slot:any)=>slot.id===lesson.timetableSlotId)||weekly.timetableSlots?.find((slot:any)=>slot.date===date);
  setSource({...lesson.entry,schemeOfWorkId:weekly.scheme.id,schemeOfWorkEntryId:lesson.entry.id,...scope,learningAreaId:lesson.area.learningAreaId,lessonDate:date,lessonTime:lesson.lessonPlan?.lessonTime||(period?`${period.startTime}-${period.endTime}`:''),weekNumber:lesson.weekNumber,lessonNumber:lesson.lessonNumber,className:weekly.className,streamName:weekly.streamName,learningAreaName:weekly.learningAreaName,schemeTitle:weekly.scheme.title});
 };
 const selectDate=(date:string)=>{setSelected(date);setMonth(date.slice(0,7));};
 const changeMonth=(value:string)=>{setMonth(value);setSelected(value===initial.slice(0,7)?initial:value+'-01'<start?start:value+'-01');};
 const afterSave=async()=>{await load();};
 const lessonCard=(lesson:any)=><article key={`${lesson.weekly.scheme.id}:${lesson.entry.id}`} className="rounded-xl border border-outline-variant bg-white p-3">
  <p className="text-xs font-semibold text-primary">{lesson.area.name}</p><h3 className="mt-1 text-sm font-semibold">{lesson.entry.subStrandTitle}</h3><p className="mt-1 text-xs text-on-surface-variant">{lesson.startTime&&lesson.endTime?`${lesson.startTime}–${lesson.endTime} · `:''}{lesson.label}</p>
  <div className="mt-3 flex flex-wrap gap-2">{lesson.lessonPlan?<button type="button" className="ui-button" onClick={()=>setViewPlan(lesson.lessonPlan)}>Lesson plan</button>:approved(lesson)&&isSchoolWeekday(lesson.date||selected)?<button type="button" className="ui-button" onClick={()=>createPlan(lesson)}>Prepare lesson plan</button>:<span className="text-xs text-on-surface-variant">Scheme approval needed</span>}
  {approved(lesson)&&selected<=today&&isSchoolWeekday(selected)&&(!lesson.latest||['DRAFT','RETURNED'].includes(lesson.latest.status)||lesson.canContinue)&&<button type="button" className="ui-button ui-button-primary" onClick={()=>setRecord({weekly:lesson.weekly,lesson:{...lesson,actualDate:selected,recordsOfWork:lesson.records,continuationOf:lesson.canContinue?lesson.latest:undefined}})}>{lesson.canContinue?'Continue / repeat':'Record teaching'}</button>}</div>
  {lesson.records.length>0&&<details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Teaching history ({lesson.records.length})</summary>{lesson.records.map((entry:any)=><p key={entry.id} className="mt-2 whitespace-pre-wrap text-xs text-on-surface-variant">{formatCalendarDate(entry.lessonDate)} · {entry.learningActivities}</p>)}</details>}
 </article>;
 return <section aria-label="Teaching calendar workspace" className="space-y-3">
  <div className="flex flex-wrap items-center justify-between gap-3"><label className="flex flex-wrap items-center gap-2 text-sm font-semibold">Learning area<select aria-label="Calendar learning area" className="ui-field w-auto max-w-full" value={filter} onChange={event=>setFilter(event.target.value)}><option value="">All learning areas</option>{areas.map((area:any)=><option key={area.learningAreaId} value={area.learningAreaId}>{area.name}</option>)}</select></label><button type="button" className="ui-button" disabled={loading} onClick={()=>void load()}>{loading?'Refreshing…':'Refresh calendar'}</button></div>
  {issues.length>0&&<div role="alert" className="rounded-xl border border-error/20 bg-error-container p-3 text-sm text-on-error-container">{issues.join(' ')} Use Refresh calendar to retry.</div>}
  {loading&&!data?<p role="status" className="p-4 text-sm">Loading teaching days and school activities…</p>:<>
   {data&&!data.published&&data.calendarAvailable&&<p role="status" className="text-sm text-on-surface-variant">The school calendar has not been published. Teaching days follow the saved timetable; activities will appear after publication.</p>}
   <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem]">
    <TeachingMonthCalendar month={month} onMonth={changeMonth} selected={selected} onSelect={selectDate} today={today} start={start} end={end} scope={scope} slots={slots} activities={activities} recordedDates={recordedDates}/>
    <aside aria-label="Selected day agenda" className="min-w-0 space-y-3 rounded-2xl border border-outline-variant bg-white p-4">
     <header className="flex items-center justify-between gap-2"><h2 className="text-base font-bold text-primary">{calendarDate(selected).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})}</h2>{selected===today&&<span className="rounded-lg bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">Today</span>}</header>
     {day.events.map((event:any,index:number)=><article key={index} className={`rounded-xl border p-3 ${!event.classRoomIds?.length&&!event.streamIds?.length?'border-orange-200 bg-orange-50 text-orange-950':'border-yellow-300 bg-yellow-50 text-yellow-950'}`}><p className="text-xs font-semibold">{!event.classRoomIds?.length&&!event.streamIds?.length?'Whole school':'Your class'}{event.kind==='HOLIDAY'?' · Holiday':event.kind==='CLOSURE'?' · Closure':''}</p><h3 className="mt-1 text-sm font-semibold">{event.reason}</h3><p className="mt-1 text-xs">{event.startTime?`${event.startTime}–${event.endTime}`:event.periodNumbers?.length?`Periods ${event.periodNumbers.join(', ')}`:'All day'}{event.endDate&&event.endDate!==event.date?` · Until ${formatCalendarDate(event.endDate)}`:''}</p></article>)}
     {agendaSlots.map((slot:any,index:number)=><div key={slot.id||index} className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-3"><span aria-hidden="true" className="mt-1 h-2 w-2 shrink-0 rounded-full bg-green-700"/><div className="min-w-0"><h3 className="text-sm font-semibold text-green-950">{slot.learningAreaName||areas.find((area:any)=>area.learningAreaId===slot.learningAreaId)?.name||'Teaching period'}</h3><p className="mt-1 text-xs text-green-900">{slot.startTime}–{slot.endTime}{slot.roomName?` · ${slot.roomName}`:''}</p><button type="button" className="ui-button mt-3" onClick={()=>openPage('lesson-plans',slot.learningAreaId)}>Lesson plans</button></div></div>)}
     {selectedLessons.map(lessonCard)}
     {!day.events.length&&!day.teaching.length&&!selectedLessons.length&&<p className="py-4 text-sm text-on-surface-variant">{day.weekend?'Weekend — no regular teaching.':data?.timetableAvailable?'No teaching or activities for this date.':'Teaching details are unavailable for this date.'}</p>}
    </aside>
   </div>
   {followUp.length>0&&<details className="ui-disclosure"><summary>Unfinished or unscheduled lessons ({followUp.length})</summary><div className="mt-3 grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-3">{followUp.map(lessonCard)}</div></details>}
  </>}
  {record&&<React.Fragment key={`${record.lesson.entry.id}:${record.lesson.continuationOf?.id||''}`}><RecordTeachingSessionModal data={record.weekly} lesson={record.lesson} onClose={()=>setRecord(undefined)} onSaved={afterSave}/></React.Fragment>}
  {source&&<CreateLessonPlanModal isOpen sourceEntry={source} onClose={()=>setSource(undefined)} onPlanCreated={()=>{setSource(undefined);void load();}}/>}
  {viewPlan&&<section className="ui-editor-panel"><button type="button" className="ui-button" onClick={()=>setViewPlan(undefined)}>Close lesson plan</button><LessonPlanDocument plan={viewPlan} context={{}}/></section>}
 </section>;
}
