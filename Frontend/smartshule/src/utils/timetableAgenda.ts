import type {DayDefinition,PeriodDefinition,TimetableSlot} from '../types';

export function timetableAgendaDays(days:DayDefinition[],slots:TimetableSlot[]):DayDefinition[]{
  const known=new Set(days.map(day=>day.dayOfWeek));
  const extra=Array.from(new Set(slots.map(slot=>slot.dayOfWeek))).filter(day=>!known.has(day));
  return [...days.filter(day=>day.isEnabled),...extra.map(day=>({dayOfWeek:day,label:day.slice(0,1)+day.slice(1).toLowerCase(),isEnabled:true}))];
}

export function timetableDayEntries(periods:PeriodDefinition[],slots:TimetableSlot[],day:string,includeEmpty:boolean){
  const daily=slots.filter(slot=>slot.dayOfWeek===day);
  const entries:Array<{period:PeriodDefinition;slot?:TimetableSlot}>=[];
  for(const period of periods){
    const matches=daily.filter(slot=>slot.periodNumber===period.periodNumber);
    if(matches.length)entries.push(...matches.map(slot=>({period,slot})));
    else if(includeEmpty)entries.push({period});
  }
  const known=new Set(periods.map(period=>period.periodNumber));
  for(const slot of daily.filter(slot=>!known.has(slot.periodNumber)))entries.push({slot,period:{periodNumber:slot.periodNumber,name:`Period ${slot.periodNumber}`,startTime:slot.startTime,endTime:slot.endTime,isBreak:!!slot.isBreak,isLunch:!!slot.isLunch}});
  return entries.sort((a,b)=>(a.slot?.startTime||a.period.startTime).localeCompare(b.slot?.startTime||b.period.startTime)||a.period.periodNumber-b.period.periodNumber);
}
