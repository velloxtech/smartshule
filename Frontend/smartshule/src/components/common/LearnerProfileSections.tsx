import React from 'react';
import type {Student} from '../../types';

<<<<<<< Updated upstream
export type LearnerProfileSection='overview'|'contacts'|'support'|'fees'|'portfolio'|'academic-access';
=======
export type LearnerProfileSection='overview'|'contacts'|'support'|'assessments'|'fees';
>>>>>>> Stashed changes
export const learnerProfileFeeAccess=(role?:string)=>['SUPER_ADMIN','ADMIN','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER','ADMISSIONS','ACCOUNTANT','BURSAR','PARENT','GUARDIAN'].includes(role||'');
const levels:Record<string,string>={EE:'Exceeding expectations',ME:'Meeting expectations',AE:'Approaching expectations',BE:'Below expectations'};
const display=(value:unknown)=>typeof value==='string'&&value.trim()?value.trim():'Not recorded';
export function LearnerIdentity({student,details={}}:{student:Student;details?:any}){
 const name=details.name||student.name||'Learner';
 const photo=Object.prototype.hasOwnProperty.call(details,'profilePhotoUrl')?details.profilePhotoUrl:student.profilePhotoUrl;
 return <div className="flex min-w-0 items-center gap-3 sm:gap-4">
  <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary/15 bg-primary/5 text-lg font-bold text-primary"><span aria-hidden="true">{name.trim().split(/\s+/).slice(0,2).map((part:string)=>part[0]).join('')}</span>{photo&&<img className="absolute inset-0 h-full w-full object-cover" src={photo} alt={`${name} profile`} onError={event=>{event.currentTarget.hidden=true;}}/>}</div>
  <div className="min-w-0 space-y-1"><h2 className="break-words text-xl font-bold leading-snug text-on-surface">{name}</h2><p className="text-sm text-on-surface-variant">{[student.grade,student.stream].filter(Boolean).join(' · ')||'Class not recorded'} · Adm. {student.admNo||'Not recorded'}</p><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${String(student.status).toUpperCase()==='ACTIVE'?'bg-emerald-50 text-emerald-800':'bg-slate-100 text-slate-700'}`}>{display(student.status).replace(/_/g,' ')}</span></div>
 </div>;
}
function Fields({rows}:{rows:Array<[string,React.ReactNode]>}){
 return <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{rows.map(([label,value])=><div key={label} className="min-w-0"><dt className="text-xs text-on-surface-variant">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-on-surface">{value}</dd></div>)}</dl>;
}
export function LearnerProfileContent({student,details={},section,onSelectSection,onManageParents}:{student:Student;details?:any;section:LearnerProfileSection;onSelectSection:(section:LearnerProfileSection)=>void;onManageParents?:()=>void}){
 const guardians=Array.isArray(details.guardians)?details.guardians:[];
 const primary=guardians.find((guardian:any)=>guardian.isPrimary)||guardians[0];
 const guardianName=(guardian:any)=>guardian?.user?.fullName||[guardian?.user?.firstName,guardian?.user?.lastName].filter(Boolean).join(' ')||guardian?.fullName||guardian?.name;
 const phone=primary?.user?.phone||primary?.phone||primary?.emergencyContact||details.guardianPhone||student.guardianPhone;
 const saved=(key:string,fallback:unknown)=>Object.prototype.hasOwnProperty.call(details,key)?details[key]:fallback;
 const medical=saved('medicalConditions',student.medicalConditions),needs=saved('specialNeeds',student.specialNeeds);
 const contacts=Array.isArray(details.emergencyContacts)?details.emergencyContacts:(student as any).emergencyContacts||[];
 const telephone=(value?:string)=>value?<a className="font-semibold text-primary underline decoration-primary/30 underline-offset-4" href={`tel:${value}`}>{value}</a>:'Not recorded';
 const date=saved('dateOfBirth',student.dateOfBirth);
 const dob=date&&Number.isFinite(Date.parse(date))?new Date(`${String(date).slice(0,10)}T12:00:00`).toLocaleDateString('en-KE',{day:'numeric',month:'short',year:'numeric'}):'Not recorded';
 if(section==='contacts')return <div className="space-y-4">
  <section className="ui-editor-panel"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold text-primary">Parents & guardians</h3>{onManageParents&&<button type="button" className="ui-button ui-button-secondary" onClick={onManageParents}>Manage parent links</button>}</div>
   {guardians.length?guardians.map((guardian:any,index:number)=><div key={guardian.id||index} className="rounded-xl border border-outline-variant/25 p-3"><Fields rows={[[guardian===primary?'Primary contact':'Guardian',display(guardianName(guardian))],['Relationship',display(guardian.relationship)],['Phone',telephone(guardian.user?.phone||guardian.phone||guardian.emergencyContact)],['Email',display(guardian.user?.email||guardian.email)]]}/></div>):<Fields rows={[["Primary contact",display(details.guardianName||student.guardianName)],['Phone',telephone(details.guardianPhone||student.guardianPhone)]]}/>}
  </section>
  <section className="ui-editor-panel"><h3 className="font-bold text-primary">Emergency contacts</h3>{contacts.length?contacts.map((contact:any,index:number)=><div key={`${contact.phone}-${index}`} className="rounded-xl bg-slate-50 p-3"><p className="text-sm font-semibold">{display(contact.fullName||contact.name)}</p><p className="mb-2 text-xs text-on-surface-variant">{display(contact.relationship)}</p>{telephone(contact.phone)}</div>):<p className="text-sm text-on-surface-variant">No additional emergency contacts recorded.</p>}</section>
 </div>;
 if(section==='support')return <section className="ui-editor-panel"><h3 className="font-bold text-primary">Health & learning support</h3><Fields rows={[
  ['Medical conditions / allergies',display(medical)],
  ['Special educational needs',display(needs)],
 ]}/></section>;
 return <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
  <section className="ui-editor-panel"><h3 className="font-bold text-primary">Learner details</h3><Fields rows={[
   ['Admission number',display(student.admNo)],['UPI / NEMIS',display(student.upi||student.nemis)],['Class & stream',[student.grade,student.stream].filter(Boolean).join(' · ')||'Not recorded'],['Gender',display(student.gender)],['Date of birth',dob],['Enrolment status',display(student.status)],
  ]}/></section>
  <div className="min-w-0 space-y-4"><section className="ui-editor-panel"><h3 className="font-bold text-primary">Learning snapshot</h3><div><p className="text-xs text-on-surface-variant">CBE level</p><p className="mt-1 text-base font-bold text-primary">{levels[student.CBCRating]?`${student.CBCRating} · ${levels[student.CBCRating]}`:'Not recorded'}</p></div><div><p className="text-xs text-on-surface-variant">Term attendance</p><p className="mt-1 text-xl font-bold text-on-surface">{typeof student.attendanceRate==='number'&&Number.isFinite(student.attendanceRate)&&student.attendanceRate>=0&&student.attendanceRate<=100?`${student.attendanceRate}%`:'Not recorded'}</p></div></section>
   <section className="ui-editor-panel"><h3 className="font-bold text-primary">Primary contact</h3><p className="text-sm font-semibold">{display(guardianName(primary)||details.guardianName||student.guardianName)}</p>{telephone(phone)}<button type="button" className="ui-button ui-button-secondary w-full" onClick={()=>onSelectSection('contacts')}>View all contacts</button></section>
   {(medical||needs)&&<button type="button" className="w-full rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-sm font-semibold text-amber-900" onClick={()=>onSelectSection('support')}>Health or learning-support notes recorded <span aria-hidden="true">→</span></button>}
  </div>
 </div>;
}
