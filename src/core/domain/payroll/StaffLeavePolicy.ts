import {ValidationError} from '../shared/Errors';
import {UserRole} from '../user/User';
export const LEAVE_STAFF_ROLES=[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER,UserRole.DEPUTY_HEAD_TEACHER,UserRole.ADMISSIONS,UserRole.BURSAR,UserRole.ACCOUNTANT,UserRole.TEACHER,UserRole.CURRICULUM_TEACHER];
export const LEAVE_REVIEW_ROLES=[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.HEAD_TEACHER];
export const LEAVE_COORDINATOR_ROLES=[...LEAVE_REVIEW_ROLES,UserRole.DEPUTY_HEAD_TEACHER];
export const LEAVE_POLICY_ROLES=[UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN];
export const LEAVE_TYPES=['ANNUAL','SICK','MATERNITY','PATERNITY','COMPASSIONATE','STUDY','UNPAID'] as const;
export type LeaveType=typeof LEAVE_TYPES[number];
export interface StaffLeavePolicy {schoolId:string;countWeekends:boolean;allowances:Record<LeaveType,number|null>;updatedAt?:string;updatedByUserId?:string}
export const defaultLeavePolicy=(schoolId:string):StaffLeavePolicy=>({schoolId,countWeekends:true,allowances:Object.fromEntries(LEAVE_TYPES.map(type=>[type,null])) as StaffLeavePolicy['allowances']});
export function leaveDate(value:string):Date {
  const date=new Date(value+'T00:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw new ValidationError('Use valid leave dates in YYYY-MM-DD format.');
  return date;
}
export function leaveDays(start:string,end:string,countWeekends=true,year?:number):number {
  const first=leaveDate(start),last=leaveDate(end);
  if(last<first)throw new ValidationError('Leave end date must be on or after its start date.');
  if((last.getTime()-first.getTime())/86400000>3660)throw new ValidationError('A leave request cannot exceed ten years.');
  let days=0;
  for(const date=new Date(first);date<=last;date.setUTCDate(date.getUTCDate()+1))if((year===undefined||date.getUTCFullYear()===year)&&(countWeekends||![0,6].includes(date.getUTCDay())))days++;
  return days;
}

export function canReadLeaveReport(role:UserRole,userId:string,issuedForUserId?:string){return LEAVE_COORDINATOR_ROLES.includes(role)||LEAVE_STAFF_ROLES.includes(role)&&userId===issuedForUserId;}
