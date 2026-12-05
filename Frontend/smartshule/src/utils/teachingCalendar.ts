import {CalendarActivity,calendarDate,dateKey,isSchoolWeekday} from './schoolCalendar';
export interface TeachingCalendarScope {classRoomId:string;streamId?:string}
export interface CalendarTeachingSlot {id?:string;timetableId?:string;classRoomId?:string;streamId?:string;learningAreaId?:string;learningAreaName?:string;dayOfWeek:string;periodNumber:number;startTime:string;endTime:string;isBreak?:boolean;isLunch?:boolean;dayEnabled?:boolean;timetableActive?:boolean}
const names=['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
export const nairobiToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function activityApplies(activity:CalendarActivity,scope:TeachingCalendarScope){
 return (!activity.classRoomIds?.length||activity.classRoomIds.includes(scope.classRoomId))&&(!activity.streamIds?.length||Boolean(scope.streamId&&activity.streamIds.includes(scope.streamId)));
}
export const isSchoolActivity=(activity:CalendarActivity)=>!activity.classRoomIds?.length&&!activity.streamIds?.length;
export function activityBlocksSlot(activity:CalendarActivity,slot:CalendarTeachingSlot){
 return (!activity.periodNumbers?.length||activity.periodNumbers.includes(slot.periodNumber))&&(!activity.startTime||Boolean(activity.endTime&&slot.startTime<activity.endTime&&slot.endTime>activity.startTime));
}
export function teachingCalendarDay(date:string,scope:TeachingCalendarScope,start:string,end:string,slots:CalendarTeachingSlot[],activities:CalendarActivity[]){
 const inTerm=Boolean(start&&end&&date>=start&&date<=end);
 const events=inTerm?activities.filter(item=>activityApplies(item,scope)&&item.date<=date&&(item.endDate||item.date)>=date):[];
 const scheduled=inTerm&&isSchoolWeekday(date)?slots.filter(slot=>!slot.isBreak&&!slot.isLunch&&slot.dayEnabled!==false&&slot.timetableActive!==false&&slot.dayOfWeek.toUpperCase()===names[calendarDate(date).getUTCDay()]&&(!slot.classRoomId||slot.classRoomId===scope.classRoomId)&&(!slot.streamId||slot.streamId===scope.streamId)):[];
 const teaching=scheduled.filter(slot=>!events.some(activity=>activityBlocksSlot(activity,slot)));
 return {date,inTerm,weekend:!isSchoolWeekday(date),events,schoolEvents:events.filter(isSchoolActivity),classEvents:events.filter(event=>!isSchoolActivity(event)),scheduled,teaching};
}
export function calendarMonthDates(month:string){
 if(!/^\d{4}-\d{2}$/.test(month))return [];
 const first=calendarDate(month+'-01');if(!Number.isFinite(first.getTime()))return [];
 const last=new Date(first);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);
 const offset=(first.getUTCDay()+6)%7;const count=Math.ceil((offset+last.getUTCDate())/7)*7;
 first.setUTCDate(first.getUTCDate()-offset);
 return Array.from({length:count},(_,index)=>{const date=new Date(first);date.setUTCDate(date.getUTCDate()+index);return dateKey(date);});
}
export function shiftCalendarMonth(month:string,offset:number){const value=calendarDate(month+'-01');value.setUTCMonth(value.getUTCMonth()+offset);return dateKey(value).slice(0,7);}
export function lessonCalendarDates(lesson:any):string[]{
 return [...new Set<string>([lesson.date,lesson.plannedDate,lesson.entry?.scheduledDate,...(lesson.records||[]).map((record:any)=>record.lessonDate)].filter(value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')))];
}
