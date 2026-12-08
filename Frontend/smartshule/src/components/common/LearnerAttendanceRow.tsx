import React from 'react';
import {ATTENDANCE_STATUSES,attendanceLabels,attendanceMeaning,RegisterStatus} from '../../utils/attendanceStatus';
type Props={key?:string;student:any;status:RegisterStatus|'NOT_RECORDED';remarks:string;disabled:boolean;onStatus:(status:RegisterStatus)=>void;onRemarks:(value:string)=>void};
/** Presentation only: the register owns assignments, records, validation and saving. */
export function LearnerAttendanceRow({student,status,remarks,disabled,onStatus,onRemarks}:Props){
 const name=student.fullName||`${student.firstName||''} ${student.lastName||''}`.trim()||student.name||'Learner';
 return <article className="ui-attendance-row" aria-label={`Attendance for ${name}`}>
  <div className="flex min-w-0 items-center gap-3">
   {student.profilePhotoUrl?<img src={student.profilePhotoUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover"/>:<span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">{name.split(/\s+/).map((n:string)=>n[0]).slice(0,2).join('')}</span>}
   <div className="min-w-0"><h4 className="text-sm font-bold text-on-surface">{name}</h4><p className="ui-long-value mt-1 text-xs text-on-surface-variant">Adm: {student.admissionNumber||student.admNo||'Not recorded'}</p></div>
  </div>
  <div className="min-w-0 space-y-2">
   <div role="group" aria-label={`Attendance status for ${name}`} className="ui-attendance-options">{ATTENDANCE_STATUSES.map(value=><button key={value} type="button" aria-pressed={status===value} aria-label={`${name}: ${attendanceLabels[value]}`} title={attendanceMeaning[value]} disabled={disabled} onClick={()=>onStatus(value)} className={`min-h-11 rounded-lg px-2 py-2 text-xs font-bold transition-colors disabled:opacity-50 ${status===value?value==='ABSENT'?'bg-error text-white':'bg-primary text-white':'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'}`}>{attendanceLabels[value]}</button>)}</div>
   {status==='NOT_RECORDED'&&<p className="text-xs font-semibold text-amber-800">Not recorded</p>}
   {['ABSENT','EXCUSED','SICK'].includes(status)&&<label className="block text-xs font-semibold text-on-surface-variant">Attendance remark (optional)<input type="text" aria-label={`${name}: attendance remark`} disabled={disabled} placeholder={status==='ABSENT'?'Absence note (optional)':status==='SICK'?'Sickness note (optional)':'Approved absence note (optional)'} value={remarks} onChange={event=>onRemarks(event.target.value)} className="ui-field mt-1 w-full min-w-0"/></label>}
  </div>
 </article>;
}
