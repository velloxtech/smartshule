import React from 'react';
import type {Teacher} from '../../types';

export function isInstructionalStaff(staff:Pick<Teacher,'role'> & {user?:{role?:string}}){
 const role=String(staff.role||staff.user?.role||'').trim().toUpperCase().replace(/\s+/g,'_');
 return ['TEACHER','TEACHER_/_EDUCATOR','HEAD_TEACHER','DEPUTY_HEAD_TEACHER'].includes(role);
}
export function staffRosterIdentifier(staff:Teacher){
 return isInstructionalStaff(staff)?`TSC: ${staff.tscNumber||'Not recorded'}`:`Employee no: ${staff.employeeNumber||'Not recorded'}`;
}
export function StaffRosterDetails({staff,className}:{staff:Teacher;className:string}){
 const teaching=isInstructionalStaff(staff);
 const areas=staff.learningAreas?.length?staff.learningAreas.join(', '):Array.isArray(staff.specialization)?staff.specialization.join(', '):staff.specialization;
 const designation=String(staff.role||'Not recorded').replace(/_/g,' ').toLowerCase().replace(/\b\w/g,letter=>letter.toUpperCase());
 const rows:Array<[string,string]>=[['Role / designation',designation],...(teaching?[['Assigned class',className||'Unassigned'],['Learning areas',areas||'Not recorded']] as Array<[string,string]>:[['Department',staff.department||'Not recorded']] as Array<[string,string]>),...(staff.qualification?[['Qualification',staff.qualification]] as Array<[string,string]>:[]),['Direct phone',staff.phone||'Not recorded']];
 return <dl className="mt-4 space-y-2 rounded-[12px] border border-[#4b5563] bg-[#f9fafb] p-3 text-xs">
  {rows.map(([label,value])=><div key={label} className="flex min-w-0 justify-between gap-3"><dt className="shrink-0 text-on-surface-variant">{label}:</dt><dd className="min-w-0 break-words text-right font-semibold text-on-surface">{value}</dd></div>)}
 </dl>;
}
