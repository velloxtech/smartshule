import React, {useEffect, useMemo, useRef, useState} from 'react';
import {CalendarDays, ChevronLeft, ChevronRight, Plus, Pencil, Trash2, Check, Clock3, X, ShieldCheck} from 'lucide-react';
import {TermClosingDateEditor} from '../common/TermClosingDateEditor';
import {CalendarActivity, calendarDate, dateKey, isSchoolWeekday, formatCalendarDate, weekdayDates, calendarSummary, validateCalendarActivity} from '../../utils/schoolCalendar';

type Props={calendar:any;setCalendar:React.Dispatch<React.SetStateAction<any>>;user:any;terms:any[];term:string;setTerms:React.Dispatch<React.SetStateAction<any[]>>;load:()=>Promise<void>;classes?:Array<{id:string;name:string}>;busy:boolean;hasChanges?:boolean;onDraftChange?:(pending:boolean)=>void;saveCalendar:(published:boolean)=>void;onTimetable?:()=>void};
const field='mt-1.5 block w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-rose-800 focus:ring-2 focus:ring-rose-800/15 disabled:bg-stone-100';
const label='block text-xs font-semibold text-stone-600';
const kinds={HOLIDAY:{name:'Holiday / half-term',color:'bg-rose-100 text-rose-900',dot:'bg-rose-600'},CLOSURE:{name:'School closure',color:'bg-stone-200 text-stone-800',dot:'bg-stone-600'},ACTIVITY:{name:'School activity',color:'bg-amber-100 text-amber-900',dot:'bg-amber-500'}};
const fresh=(date:string):CalendarActivity=>({date,kind:'ACTIVITY',reason:''});
const monthKey=(date:string)=>date.slice(0,7);

export function SchoolCalendarEditor({calendar,setCalendar,user,terms,term,setTerms,load,classes=[],busy,hasChanges=false,onDraftChange,saveCalendar,onTimetable}:Props){
  const events:CalendarActivity[]=calendar.exceptions||[];
  const firstWeekday=weekdayDates(calendar.startDate,calendar.endDate)[0]||calendar.startDate;
  const [month,setMonth]=useState(monthKey(calendar.startDate));
  const [draft,setDraft]=useState<CalendarActivity>(()=>fresh(firstWeekday));
  const [editing,setEditing]=useState<number|null>(null);
  const [scope,setScope]=useState<'school'|'classes'>('school');
  const [timing,setTiming]=useState<'day'|'time'|'periods'>('day');
  const [periods,setPeriods]=useState('');
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const formRef=useRef<HTMLFormElement>(null);
  useEffect(()=>{setMonth(monthKey(calendar.startDate));setDraft(fresh(firstWeekday));setEditing(null);setError('');setNotice('');setScope('school');setTiming('day');setPeriods('');},[term,calendar.startDate]);
  const summary=useMemo(()=>calendarSummary(calendar.startDate,calendar.endDate,events),[calendar.startDate,calendar.endDate,events]);
  const invalid=events.map(event=>validateCalendarActivity(event,calendar.startDate,calendar.endDate)).find(Boolean);
  const pendingActivity=editing!==null||Boolean(draft.reason.trim()||draft.endDate||draft.startTime||draft.endTime||draft.classRoomIds?.length||periods.trim());
  useEffect(()=>{onDraftChange?.(pendingActivity);},[pendingActivity,onDraftChange]);
  useEffect(()=>{if(!hasChanges)setNotice('');},[hasChanges]);
  const currentTerm=terms.find(item=>item.id===term);
  const monthDate=calendarDate(`${month}-01`);
  const cells=useMemo(()=>{
    const first=calendarDate(`${month}-01`);const offset=(first.getUTCDay()+6)%7;
    const count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    return Array.from({length:Math.ceil((offset+count)/7)*7},(_,index)=>{const day=new Date(first);day.setUTCDate(1-offset+index);return dateKey(day);});
  },[month]);
  const patch=(changes:Partial<CalendarActivity>)=>{setDraft(old=>({...old,...changes}));setError('');setNotice('');};
  const reset=()=>{setDraft(fresh(firstWeekday));setEditing(null);setScope('school');setTiming('day');setPeriods('');setError('');setNotice('');};
  const chooseDate=(date:string)=>{reset();setDraft(fresh(date));formRef.current?.scrollIntoView({behavior:'smooth',block:'nearest'});formRef.current?.querySelector<HTMLInputElement>('[name="activityName"]')?.focus({preventScroll:true});};
  const edit=(event:CalendarActivity,index:number)=>{setDraft({...event});setEditing(index);setScope(event.classRoomIds?.length?'classes':'school');setTiming(event.periodNumbers?.length?'periods':event.startTime?'time':'day');setPeriods(event.periodNumbers?.join(', ')||'');setError('');setNotice('');setMonth(monthKey(event.date));formRef.current?.scrollIntoView({behavior:'smooth',block:'nearest'});};
  const add=(e:React.FormEvent)=>{
    e.preventDefault();
    const event:CalendarActivity={...draft,reason:draft.reason.trim(),endDate:draft.endDate||undefined,classRoomIds:scope==='classes'?draft.classRoomIds:[],streamIds:draft.streamIds||[],startTime:timing!=='day'?draft.startTime:undefined,endTime:timing!=='day'?draft.endTime:undefined,periodNumbers:timing==='periods'?periods.split(',').filter(value=>value.trim()).map(Number):[]};
    if(scope==='classes'&&!event.classRoomIds?.length){setError('Select at least one class for this activity.');return;}
    if(timing==='time'&&(!event.startTime||!event.endTime)){setError('Enter both the start and finish times.');return;}
    if(timing==='periods'&&!event.periodNumbers?.length){setError('Enter the affected lesson periods.');return;}
    const problem=validateCalendarActivity(event,calendar.startDate,calendar.endDate);if(problem){setError(problem);return;}
    setCalendar((old:any)=>({...old,teachingDays:[1,2,3,4,5],extraTeachingDates:[],exceptions:editing===null?[...(old.exceptions||[]),event]:old.exceptions.map((row:CalendarActivity,index:number)=>index===editing?event:row)}));
    reset();setNotice(editing===null?'Activity added. Save or publish your changes below.':'Activity updated. Save or publish your changes below.');
  };
  const scopeLabel=(event:CalendarActivity)=>event.classRoomIds?.length?event.classRoomIds.map(id=>classes.find(item=>item.id===id)?.name||'Saved class').join(', '):event.streamIds?.length?'Selected streams':'Whole school';
  const timeLabel=(event:CalendarActivity)=>event.periodNumbers?.length?`Periods ${event.periodNumbers.join(', ')}${event.startTime?` · ${event.startTime}–${event.endTime}`:''}`:event.startTime?`${event.startTime}–${event.endTime}`:'Full day';
  const moveMonth=(direction:number)=>{const next=new Date(monthDate);next.setUTCMonth(next.getUTCMonth()+direction);setMonth(monthKey(dateKey(next)));};
  return <div className="min-w-0 space-y-5">
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4 sm:px-6">
        <div><h2 className="font-bold text-stone-900">{currentTerm?.name||'Term'} overview</h2><p className="mt-1 text-xs text-stone-500">{formatCalendarDate(calendar.startDate)} – {formatCalendarDate(calendar.endDate)}</p></div>
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${hasChanges?'bg-amber-50 text-amber-900':calendar.published?'bg-emerald-50 text-emerald-800':'bg-stone-100 text-stone-600'}`}><span className={`h-1.5 w-1.5 rounded-full ${hasChanges?'bg-amber-500':calendar.published?'bg-emerald-500':'bg-stone-400'}`}/>{hasChanges?'Unsaved changes':calendar.published?'Published':'Draft calendar'}</span>
      </div>
      <div className="grid divide-y divide-stone-100 sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4">
        {[[summary.weekdays,'Weekdays in term','Monday to Friday'],[summary.closed,'Full-school days blocked','Weekends are excluded'],[summary.available,'Days available to teach','Before class / partial-day activities'],[summary.activities,'Calendar activities','Holidays, closures and events']].map(([value,title,note])=><div key={title} className="px-5 py-5 sm:border-r sm:border-stone-100 last:border-r-0 sm:px-6"><p className="text-xs font-medium text-stone-500">{title}</p><p className="mt-1 text-3xl font-bold tracking-tight text-stone-900">{value}</p><p className="mt-1 text-[11px] text-stone-500">{note}</p></div>)}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 bg-stone-50/70 px-5 py-3 sm:px-6"><div className="flex items-center gap-2 text-xs font-medium text-stone-600"><ShieldCheck size={16} className="text-emerald-700"/>Teaching week</div><div className="flex flex-wrap gap-1.5">{['Mon','Tue','Wed','Thu','Fri'].map(day=><span key={day} className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">{day}</span>)}<span className="px-2 py-1 text-xs text-stone-500">Sat &amp; Sun · No lessons</span></div></div>
    </section>

    <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_390px] xl:grid-cols-[minmax(0,1fr)_350px]">
      <section className="min-w-0 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm" aria-label="Term month calendar">
        <div className="flex items-center justify-between gap-2 px-4 py-5 sm:px-6"><div className="flex items-center gap-3"><span className="hidden rounded-xl bg-rose-50 p-2.5 text-rose-900 sm:block"><CalendarDays size={21}/></span><div><h3 className="text-lg font-bold text-stone-900">{monthDate.toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'})}</h3><p className="mt-0.5 text-xs text-stone-500">Select a weekday to add an activity.</p></div></div><div className="flex gap-1"><button type="button" aria-label="Previous month" disabled={month<=monthKey(calendar.startDate)} onClick={()=>moveMonth(-1)} className="rounded-lg border border-stone-200 p-2 text-stone-700 hover:bg-stone-50 disabled:opacity-100 disabled:bg-stone-100 disabled:text-stone-600"><ChevronLeft size={18}/></button><button type="button" aria-label="Next month" disabled={month>=monthKey(calendar.endDate)} onClick={()=>moveMonth(1)} className="rounded-lg border border-stone-200 p-2 text-stone-700 hover:bg-stone-50 disabled:opacity-100 disabled:bg-stone-100 disabled:text-stone-600"><ChevronRight size={18}/></button></div></div>
        <div className="grid grid-cols-7 border-y border-stone-200 bg-stone-50">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day,index)=><div key={day} className={`py-3 text-center text-[11px] font-semibold uppercase tracking-wide ${index>4?'text-stone-400':'text-stone-600'}`}>{day}</div>)}</div>
        <div className="grid grid-cols-7">{cells.map(date=>{
          const weekend=!isSchoolWeekday(date),outside=date<calendar.startDate||date>calendar.endDate||monthKey(date)!==month;
          const dayEvents=outside||weekend?[]:events.filter(event=>event.date<=date&&(event.endDate||event.date)>=date);
          const selected=!outside&&!weekend&&draft.date===date;
          return <button key={date} type="button" disabled={outside||weekend||busy} aria-label={`${formatCalendarDate(date)}${weekend?', weekend, no lessons':''}${dayEvents.length?`, ${dayEvents.length} activities`:''}`} onClick={()=>chooseDate(date)} className={`group relative min-h-[78px] min-w-0 border-b border-r border-stone-100 p-1.5 text-left align-top transition sm:min-h-[105px] sm:p-2.5 ${outside?'bg-stone-50/50 text-stone-600':weekend?'bg-stone-100/60 text-stone-600':selected?'bg-rose-50 ring-2 ring-inset ring-rose-800':'bg-white text-stone-800 hover:bg-rose-50/50'} ${busy?'cursor-wait':''}`}>
            <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${date===dateKey(new Date())&&!outside?'bg-rose-900 text-white':''}`}>{Number(date.slice(-2))}</span>
            {weekend&&!outside&&<span className="mt-3 hidden text-[10px] text-stone-600 sm:block">No lessons</span>}
            <div className="mt-1 space-y-1">{dayEvents.slice(0,2).map((event,index)=><span key={index} title={`${event.reason} · ${scopeLabel(event)} · ${timeLabel(event)}`} className={`block truncate rounded px-1 py-0.5 text-[9px] font-medium sm:text-[10px] ${kinds[event.kind]?.color||kinds.ACTIVITY.color}`}>{event.reason}</span>)}{dayEvents.length>2&&<span className="block text-[10px] text-stone-500">+{dayEvents.length-2} more</span>}</div>
          </button>;
        })}</div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 px-5 py-4 text-[11px] text-stone-500">{Object.entries(kinds).map(([key,kind])=><span key={key} className="inline-flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${kind.dot}`}/>{kind.name}</span>)}</div>
      </section>

      <form ref={formRef} onSubmit={add} className="min-w-0 rounded-2xl border border-stone-200 bg-white shadow-sm">
        <fieldset disabled={busy}>
          <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4"><div><h3 className="font-bold text-stone-900">{editing===null?'Add an activity':'Edit activity'}</h3><p className="mt-1 text-xs text-stone-500">Only enter changes to normal weekday lessons.</p></div><span className="rounded-lg bg-rose-50 p-2 text-rose-900">{editing===null?<Plus size={18}/>:<Pencil size={18}/>}</span></div>
          <div className="space-y-4 p-5">
            <label className={label}>Activity name / reason<input name="activityName" required maxLength={250} value={draft.reason} onChange={e=>patch({reason:e.target.value})} className={field} placeholder="e.g. Half-term break or sports day"/></label>
            <label className={label}>Activity type<select value={draft.kind} onChange={e=>patch({kind:e.target.value as CalendarActivity['kind']})} className={field}>{Object.entries(kinds).map(([key,kind])=><option key={key} value={key}>{kind.name}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-3"><label className={label}>Start date<input required type="date" min={calendar.startDate} max={calendar.endDate} value={draft.date} onChange={e=>patch({date:e.target.value})} className={field}/></label><label className={label}>End date <span className="font-normal">(optional)</span><input type="date" min={draft.date||calendar.startDate} max={calendar.endDate} value={draft.endDate||''} onChange={e=>patch({endDate:e.target.value||undefined})} className={field}/></label></div>
            <label className={label}>Who is affected?<select value={scope} onChange={e=>{setScope(e.target.value as typeof scope);setError('');}} className={field}><option value="school">Whole school</option><option value="classes" disabled={!classes.length}>Specific classes</option></select></label>
            {scope==='classes'&&<fieldset className="rounded-xl border border-stone-200 bg-stone-50 p-3"><legend className="px-1 text-xs font-semibold text-stone-600">Affected classes</legend><div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto">{classes.map(cls=><label key={cls.id} className="flex items-center gap-2 text-xs text-stone-700"><input type="checkbox" checked={draft.classRoomIds?.includes(cls.id)||false} onChange={e=>patch({classRoomIds:e.target.checked?[...(draft.classRoomIds||[]),cls.id]:(draft.classRoomIds||[]).filter(id=>id!==cls.id)})} className="accent-rose-900"/>{cls.name}</label>)}</div></fieldset>}
            {draft.streamIds?.length?<p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">This saved activity also applies only to its selected streams. <button type="button" className="font-bold underline" onClick={()=>patch({streamIds:[]})}>Apply to all streams</button></p>:null}
            <fieldset><legend className={label}>Lessons affected</legend><div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">{[['day','Full day'],['time','Time range'],['periods','Periods']].map(([value,text])=><button key={value} type="button" aria-pressed={timing===value} onClick={()=>{setTiming(value as typeof timing);if(value!=='time')patch({startTime:undefined,endTime:undefined});setError('');}} className={`rounded-lg px-2 py-2 text-[11px] font-semibold ${timing===value?'bg-white text-rose-900 shadow-sm':'text-stone-600 hover:bg-white/60'}`}>{text}</button>)}</div></fieldset>
            {(timing==='time'||(timing==='periods'&&draft.startTime))&&<div className="grid grid-cols-2 gap-3"><label className={label}>From<input type="time" required value={draft.startTime||''} onChange={e=>patch({startTime:e.target.value})} className={field}/></label><label className={label}>Until<input type="time" required value={draft.endTime||''} onChange={e=>patch({endTime:e.target.value})} className={field}/></label></div>}
            {timing==='periods'&&<label className={label}>Period numbers<input required value={periods} onChange={e=>{setPeriods(e.target.value);setError('');}} className={field} placeholder="e.g. 1, 2, 3" inputMode="numeric"/></label>}
            <p className="text-[11px] leading-relaxed text-stone-500">{timing==='day'?'Lessons are excluded for the selected weekday dates.':'Only the selected times or periods are excluded.'} Weekends are always skipped.</p>
            {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{error}</p>}
            {notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</p>}
            <div className="flex gap-2"><button type="submit" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-950 disabled:opacity-50"><Check size={16}/>{editing===null?'Add to calendar':'Update activity'}</button>{editing!==null&&<button type="button" onClick={reset} className="rounded-xl border border-stone-200 p-2.5 text-stone-600" aria-label="Cancel editing"><X size={18}/></button>}</div>
          </div>
        </fieldset>
      </form>
    </div>

    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-5 py-4 sm:px-6"><div><h3 className="font-bold text-stone-900">Term activities <span className="ml-1 text-sm font-normal text-stone-400">{events.length}</span></h3><p className="mt-1 text-xs text-stone-500">Review the dates, affected classes and lesson time before publishing.</p></div></div>
      {!events.length?<div className="flex flex-col items-center px-6 py-10 text-center"><CalendarDays size={28} className="text-stone-300"/><p className="mt-3 text-sm font-semibold text-stone-700">No activities added yet</p><p className="mt-1 max-w-sm text-xs leading-relaxed text-stone-500">Normal Monday–Friday lessons apply throughout the term. Use the form above for holidays, half-term or other changes.</p></div>:<div className="divide-y divide-stone-100">{events.map((event,index)=>({event,index})).sort((a,b)=>a.event.date.localeCompare(b.event.date)).map(({event,index})=><div key={index} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6"><span className={`hidden h-10 w-1 rounded-full sm:block ${kinds[event.kind]?.dot||kinds.ACTIVITY.dot}`}/><div className="min-w-[160px] flex-1"><p className="text-sm font-semibold text-stone-900">{event.reason||'Unnamed activity'}</p><p className="mt-1 text-xs text-stone-500">{formatCalendarDate(event.date)}{event.endDate&&event.endDate!==event.date?` – ${formatCalendarDate(event.endDate)}`:''}</p></div><div className="min-w-[140px] flex-1 text-xs text-stone-600"><p>{scopeLabel(event)}</p><p className="mt-1 flex items-center gap-1 text-stone-500"><Clock3 size={12}/>{timeLabel(event)}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${kinds[event.kind]?.color||kinds.ACTIVITY.color}`}>{kinds[event.kind]?.name||'Activity'}</span><div className="ml-auto flex gap-1"><button type="button" disabled={busy} onClick={()=>edit(event,index)} aria-label={`Edit ${event.reason}`} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100 hover:text-rose-900"><Pencil size={16}/></button><button type="button" disabled={busy} onClick={()=>{setCalendar((old:any)=>({...old,exceptions:old.exceptions.filter((_:any,i:number)=>i!==index)}));reset();setNotice('Activity removed. Save or publish your changes below.');}} aria-label={`Remove ${event.reason}`} className="rounded-lg p-2 text-stone-500 hover:bg-rose-50 hover:text-rose-800"><Trash2 size={16}/></button></div></div>)}</div>}
    </section>

    <details className="rounded-2xl border border-stone-200 bg-white px-5 py-4 sm:px-6"><summary className="cursor-pointer text-sm font-semibold text-stone-700">Term dates <span className="ml-2 text-xs font-normal text-stone-400">{formatCalendarDate(calendar.startDate)} – {formatCalendarDate(calendar.endDate)}</span></summary><div className="mt-4 grid items-start gap-4 sm:grid-cols-2"><div className="rounded-xl bg-stone-50 p-4"><p className="text-xs font-medium text-stone-500">Opening date</p><p className="mt-2 font-semibold text-stone-900">{formatCalendarDate(calendar.startDate)}</p><p className="mt-2 text-xs leading-relaxed text-stone-500">Opening dates come from Academic Year &amp; Term Settings.</p></div>{user?.role!=='DEPUTY_HEAD_TEACHER'&&currentTerm?<fieldset disabled={busy||hasChanges||pendingActivity}>{(hasChanges||pendingActivity)&&<p className="mb-2 text-xs text-amber-800">Save or publish your activities before changing the term dates.</p>}<TermClosingDateEditor term={currentTerm} onUpdated={async updated=>{setTerms(old=>old.map(item=>item.id===updated.id?updated:item));setCalendar((old:any)=>({...old,endDate:updated.endDate}));await load();}}/></fieldset>:<div className="rounded-xl bg-stone-50 p-4 text-sm text-stone-600">Closing date: {formatCalendarDate(calendar.endDate)}</div>}</div></details>

    <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white/95 px-5 py-4 shadow-lg backdrop-blur sm:px-6">
      <div><p className="text-sm font-semibold text-stone-800">{hasChanges?'Your changes are ready to save':calendar.published?'Calendar available to staff':'Publish when the term activities are ready'}</p><p className="mt-1 text-xs text-stone-500">{pendingActivity?'Add or update the activity in the form before saving the calendar.':invalid||'Publishing updates lesson-date suggestions. Saved teacher plans stay in place.'}</p></div>
      <div className="flex flex-wrap gap-2">{calendar.published&&onTimetable&&<button type="button" disabled={busy} onClick={onTimetable} className="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-50">View timetable</button>}{!calendar.published&&<button type="button" disabled={busy||Boolean(invalid)||pendingActivity} onClick={()=>saveCalendar(false)} className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">Save draft</button>}<button type="button" disabled={busy||Boolean(invalid)||pendingActivity} onClick={()=>saveCalendar(true)} className="rounded-xl bg-rose-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-950 disabled:opacity-50">{busy?'Saving…':calendar.published?'Publish changes':'Publish calendar'}</button></div>
    </div>
  </div>;
}
