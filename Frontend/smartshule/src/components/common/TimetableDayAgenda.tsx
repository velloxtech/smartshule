import React,{useState} from 'react';
import type {DayDefinition,PeriodDefinition,TimetableSlot} from '../../types';
import {timetableAgendaDays,timetableDayEntries} from '../../utils/timetableAgenda';

interface Props {
 days:DayDefinition[];
 periods:PeriodDefinition[];
 slots:TimetableSlot[];
 includeEmpty:boolean;
 canEditGrid:boolean;
 canEditPersonalLessons:boolean;
 busy?:boolean;
 onEdit:(day:string,period:PeriodDefinition,slot?:TimetableSlot)=>void;
}
export function TimetableDayAgenda({days,periods,slots,includeEmpty,canEditGrid,canEditPersonalLessons,busy=false,onEdit}:Props){
 const available=timetableAgendaDays(days,slots);
 const [selected,setSelected]=useState(()=>new Date().toLocaleDateString('en-US',{weekday:'long'}).toUpperCase());
 const day=available.find(day=>day.dayOfWeek===selected)||available[0];
 const entries=day?timetableDayEntries(periods,slots,day.dayOfWeek,includeEmpty):[];
 return <section aria-label="Daily timetable" className="space-y-3">
  <label className="block space-y-1 text-sm font-semibold text-on-surface">Teaching day
   <select className="ui-field w-full" value={day?.dayOfWeek||''} onChange={event=>setSelected(event.target.value)} disabled={!available.length}>
    {!available.length&&<option value="">No teaching days</option>}
    {available.map(day=><option key={day.dayOfWeek} value={day.dayOfWeek}>{day.label}</option>)}
   </select>
  </label>
  {busy?<p role="status" className="p-4 text-sm text-on-surface-variant">Loading timetable…</p>:entries.length?<ol aria-label={`${day.label} periods`} className="divide-y divide-outline-variant/30">
   {entries.map(({period,slot},index)=>{
    const isBreak=slot?!!slot.isBreak:period.isBreak;
    const editable=canEditGrid||!!(canEditPersonalLessons&&slot?.timetableId);
    return <li key={`${period.periodNumber}-${slot?.id||index}`} className="py-3 space-y-2">
     <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span className="font-semibold text-primary whitespace-nowrap">{slot?.startTime||period.startTime}–{slot?.endTime||period.endTime}</span>
      <span className="text-on-surface-variant">{slot&&!isBreak?`Period ${period.periodNumber}`:(period.name||`Period ${period.periodNumber}`)}</span>
     </div>
     <h3 className={`text-sm font-bold ${isBreak?'text-amber-900':'text-on-surface'}`}>{slot?(isBreak?(slot.label||(slot.isLunch?'Lunch':'Break')):(slot.learningAreaName||'Assigned lesson')):(isBreak?period.name:'Free period')}</h3>
     {slot&&!isBreak&&<p className="text-sm text-on-surface-variant">{[slot.teacherName,slot.roomName].filter(Boolean).join(' · ')||'Teacher and room not recorded'}</p>}
     {editable&&<button type="button" className="ui-button ui-button-secondary" aria-label={`${slot?'Edit':'Add'} ${isBreak?'break':'lesson'} on ${day.label}, period ${period.periodNumber}`} onClick={()=>onEdit(day.dayOfWeek,period,slot)}>{slot?'Edit lesson':isBreak?'Edit break':'Add lesson'}</button>}
    </li>;
   })}
  </ol>:<p className="rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">{day?`No lessons scheduled for ${day.label}.`:'No teaching days are enabled.'}</p>}
 </section>;
}
