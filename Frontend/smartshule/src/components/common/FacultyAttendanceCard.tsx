import React from 'react';
import type {FacultyRosterItem} from '../../types';
import {resolveTeacherAssignedClasses} from '../../utils/formatters';
import {StatusBadge} from './ResponsiveData';
/** A second presentation of the existing filtered, automatically synchronized roster. */
export function FacultyAttendanceCard({teacher}:{teacher:FacultyRosterItem}){
 const present=teacher.status==='CLOCKED_IN',departed=teacher.status==='CLOCKED_OUT';
 const status=present?'Clocked In':departed?'Clocked Out':'Pending Arrival';
 return <article aria-label={`Staff attendance for ${teacher.name}`} className="space-y-3">
  <div className="flex min-w-0 items-start gap-3"><span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-xs font-bold text-on-primary-fixed">{teacher.name.split(/\s+/).map(n=>n[0]).slice(0,2).join('')}</span><div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-on-surface">{teacher.name}</h3><p className="ui-long-value mt-1 text-xs text-on-surface-variant">{teacher.tscNumber?`TSC: ${teacher.tscNumber}`:`Employee: ${teacher.employeeNumber||'Not recorded'}`}</p></div></div>
  <StatusBadge className={present?'bg-primary-fixed text-on-primary-fixed':departed?'bg-surface-container-low text-on-surface':'bg-amber-100 text-amber-900'}>{status}</StatusBadge>
  <dl className="grid grid-cols-2 gap-3 text-xs">
   <div><dt className="text-on-surface-variant">Clock in</dt><dd className="mt-1 font-semibold">{teacher.clockInTime||'Not recorded'}</dd></div>
   <div><dt className="text-on-surface-variant">Clock out</dt><dd className="mt-1 font-semibold">{teacher.clockOutTime||'Not recorded'}</dd></div>
   <div className="col-span-2"><dt className="text-on-surface-variant">Distance to geofence center</dt><dd className="mt-1 font-semibold">{teacher.distanceMeters!=null?`${teacher.distanceMeters}m from center`:'Pending check'}</dd></div>
   <div className="col-span-2"><dt className="text-on-surface-variant">Assigned subjects</dt><dd className="mt-1">{teacher.specialization?.join(', ')||'General Faculty'}</dd></div>
   <div className="col-span-2"><dt className="text-on-surface-variant">Assigned classes / streams</dt><dd className="mt-1">{resolveTeacherAssignedClasses(teacher.assignedClassStreamIds)}</dd></div>
   <div className="col-span-2"><dt className="text-on-surface-variant">Compliance</dt><dd className="mt-1">{present||departed?'Inside Compound':'Expected on Site'}</dd></div>
  </dl>
  {teacher.phoneNumber&&<div className="ui-toolbar border-t border-outline-variant/30 pt-3"><a className="ui-button" href={`tel:${teacher.phoneNumber}`} aria-label={`Call ${teacher.name}`}>{teacher.phoneNumber}</a>{!present&&!departed&&<a className="ui-button" href={`sms:${teacher.phoneNumber}?body=Hello ${encodeURIComponent(teacher.name)}, this is a friendly reminder to please clock in at the school compound.`}>Send reminder</a>}</div>}
 </article>;
}
