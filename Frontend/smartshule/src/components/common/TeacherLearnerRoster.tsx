import {ResponsiveTable} from './ResponsiveData';
import React from 'react';
import type {Student} from '../../types';

interface Props {
  students: Student[];
  onGrade: (student: Student) => void;
  onProfile: (student: Student) => void;
}

/** Two presentations of the same authorized class roster; no additional data requests. */
export function TeacherLearnerRoster({students,onGrade,onProfile}: Props) {
  const initials=(name:string)=>name.trim().split(/\s+/).map(part=>part[0]).slice(0,2).join('');
  const actions=(student:Student)=><div className="flex flex-wrap gap-2">
    <button type="button" onClick={()=>onGrade(student)} aria-label={`Grade ${student.name}`} className="ui-button ui-button-primary">Grade</button>
    <button type="button" onClick={()=>onProfile(student)} aria-label={`View profile for ${student.name}`} className="ui-button ui-button-secondary">Profile</button>
  </div>;
  const avatar=(student:Student)=><span aria-hidden="true" className="w-9 h-9 shrink-0 rounded-full bg-primary text-white inline-flex items-center justify-center font-bold text-xs">{initials(student.name)}</span>;
  return <>
    <ul aria-label="Class learners" className="md:hidden divide-y divide-surface-container">
      {students.map(student=><li key={student.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
        <div className="flex min-w-0 items-start gap-3">
          {avatar(student)}
          <div className="min-w-0 flex-1 space-y-1">
            <h4 className="font-bold text-sm text-on-surface">{student.name}</h4>
            <p className="text-xs text-on-surface-variant">Adm # {student.admNo || 'Not recorded'}</p>
            {student.gender&&<p className="text-xs text-on-surface-variant">{student.gender}</p>}
          </div>
        </div>
        {actions(student)}
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-primary py-2">Guardian & learner details</summary>
          <dl className="mt-2 space-y-3 rounded-xl bg-surface-container-low p-3">
            <div><dt className="text-xs text-on-surface-variant">UPI / NEMIS</dt><dd className="font-medium">{student.upi || 'Not recorded'}</dd></div>
            <div><dt className="text-xs text-on-surface-variant">Guardian / emergency contact</dt><dd className="font-medium">{student.guardianName || 'Not recorded'}</dd></div>
            <div><dt className="text-xs text-on-surface-variant">Emergency phone</dt><dd className="font-medium whitespace-nowrap">{student.guardianPhone || 'Not recorded'}</dd></div>
          </dl>
        </details>
      </li>)}
    </ul>
    <ResponsiveTable className="hidden md:block overflow-x-auto rounded-xl border border-outline-variant/30" role="region" aria-label="Class learner roster table, scroll horizontally for more columns" tabIndex={0}>
      <table className="w-full min-w-[960px] text-left text-sm [overflow-wrap:normal]">
        <thead className="bg-surface-container-low text-on-surface-variant text-xs border-b border-outline-variant/30">
          <tr>{['Learner name','Adm #','UPI / NEMIS','Gender','Guardian / emergency','Emergency phone','Actions'].map(label=><th key={label} scope="col" className="py-3 px-4 whitespace-nowrap font-semibold">{label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-surface-container">
          {students.map(student=><tr key={student.id} className="hover:bg-surface-container-low/50">
            <th scope="row" className="py-3 px-4 min-w-56 font-bold text-on-surface"><div className="flex items-center gap-3">{avatar(student)}<span>{student.name}</span></div></th>
            <td className="py-3 px-4 whitespace-nowrap">{student.admNo || 'Not recorded'}</td>
            <td className="py-3 px-4 whitespace-nowrap">{student.upi || 'Not recorded'}</td>
            <td className="py-3 px-4 whitespace-nowrap">{student.gender || 'Not recorded'}</td>
            <td className="py-3 px-4 min-w-44">{student.guardianName || 'Not recorded'}</td>
            <td className="py-3 px-4 whitespace-nowrap">{student.guardianPhone || 'Not recorded'}</td>
            <td className="py-3 px-4 min-w-48">{actions(student)}</td>
          </tr>)}
        </tbody>
      </table>
    </ResponsiveTable>
  </>;
}
