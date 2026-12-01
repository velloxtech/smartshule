export const SCHOOL_WEEKDAYS = [1, 2, 3, 4, 5];
export interface CalendarActivity {
  date: string; endDate?: string; reason: string; kind: 'HOLIDAY' | 'CLOSURE' | 'ACTIVITY';
  classRoomIds?: string[]; streamIds?: string[]; periodNumbers?: number[]; startTime?: string; endTime?: string;
}
export const calendarDate = (value: string) => new Date(`${value}T00:00:00Z`);
export const dateKey = (value: Date) => value.toISOString().slice(0, 10);
export const isSchoolWeekday = (date: string) => SCHOOL_WEEKDAYS.includes(calendarDate(date).getUTCDay());
export const formatCalendarDate = (date: string) => date ? calendarDate(date).toLocaleDateString('en-GB', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}) : 'Not set';
export function weekdayDates(start: string, end: string) {
  if(!start || !end || start > end || !Number.isFinite(calendarDate(start).getTime()) || !Number.isFinite(calendarDate(end).getTime())) return [];
  const dates: string[]=[];
  for(let current=calendarDate(start); dateKey(current)<=end; current.setUTCDate(current.getUTCDate()+1)) {
    if(SCHOOL_WEEKDAYS.includes(current.getUTCDay())) dates.push(dateKey(current));
  }
  return dates;
}
export function calendarSummary(start: string, end: string, activities: CalendarActivity[]) {
  const weekdays=weekdayDates(start,end);
  const closed=new Set(weekdays.filter(date=>activities.some(event=>event.date<=date && (event.endDate||event.date)>=date && !event.classRoomIds?.length && !event.streamIds?.length && !event.periodNumbers?.length && !event.startTime && !event.endTime)));
  return {weekdays:weekdays.length,closed:closed.size,available:weekdays.length-closed.size,activities:activities.length};
}
export function validateCalendarActivity(event: CalendarActivity, start: string, end: string) {
  const last=event.endDate||event.date;
  if(!event.reason.trim()) return 'Enter a name or reason for this activity.';
  if(!event.date || event.date<start || last>end || last<event.date) return 'Choose activity dates within the term, with the end on or after the start.';
  if(!weekdayDates(event.date,last).length) return 'Choose a weekday. Saturdays and Sundays are not teaching days.';
  if(Boolean(event.startTime)!==Boolean(event.endTime) || (event.startTime && event.endTime && event.startTime>=event.endTime)) return 'Choose a finish time after the start time.';
  if(event.periodNumbers?.some(value=>!Number.isInteger(value)||value<1)) return 'Period numbers must be positive whole numbers, for example 1, 2, 3.';
  return '';
}
