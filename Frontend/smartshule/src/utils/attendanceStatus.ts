import type {AttendanceEntry} from '../types';
export type RegisterStatus=AttendanceEntry['status'];
export const ATTENDANCE_STATUSES:ReadonlyArray<RegisterStatus>=['PRESENT','ABSENT','LATE','EXCUSED','SICK'];
export const attendanceLabels:Record<RegisterStatus,string>={PRESENT:'Present',ABSENT:'Absent',LATE:'Late',EXCUSED:'Excused',SICK:'Sick'};
export const attendanceMeaning:Record<RegisterStatus,string>={PRESENT:'At school; counts as attending.',LATE:'Arrived late; counts as attending.',ABSENT:'Not attending; no approved excuse recorded.',EXCUSED:'Approved absence; does not count as attending.',SICK:'Reported sick; does not count as attending.'};
export function registerCounts(students:ReadonlyArray<{id:string}>,entries:Record<string,RegisterStatus>){
 const statuses=students.map(s=>entries[s.id]);const count=(status:RegisterStatus)=>statuses.filter(s=>s===status).length;
 const present=count('PRESENT'),absent=count('ABSENT'),late=count('LATE'),excused=count('EXCUSED'),sick=count('SICK');const marked=present+absent+late+excused+sick;
 return {present,absent,late,excused,sick,marked,unmarked:students.length-marked,rate:marked?Math.round((present+late)*100/marked):null};
}
