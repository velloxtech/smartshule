import type {StaffLeave} from '../types';
export type LeaveView='all'|'pending'|'current'|'upcoming'|'mine';
export function leaveMatchesView(row:StaffLeave,view:LeaveView,date:string):boolean {
  if(view==='mine')return row.isOwn===true;
  if(view==='pending')return row.status==='PENDING';
  if(view==='current')return row.status==='APPROVED'&&row.startDate<=date&&row.endDate>=date;
  if(view==='upcoming')return row.status==='APPROVED'&&row.startDate>date;
  return true;
}
export function filterStaffLeave(rows:StaffLeave[],view:LeaveView,date:string,status='ALL',search='') {
  const term=search.trim().toLowerCase();
  return rows.filter(row=>leaveMatchesView(row,view,date)&&(status==='ALL'||row.status===status)&&(!term||[row.teacherName,row.leaveType,row.substituteTeacherName].some(text=>text?.toLowerCase().includes(term))));
}
