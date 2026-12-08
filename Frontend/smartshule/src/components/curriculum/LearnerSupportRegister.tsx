import {ResponsiveTable} from '../common/ResponsiveData';
import React from 'react';
import type {SupportEntry} from '../../types/learnerSupport';
export const SUPPORT_REGISTER_COLUMNS=['Date','Observed learning need','Baseline evidence','Intervention provided','Progress evidence','Next action','Teacher'];
export const supportRegisterRows=(entries:SupportEntry[])=>entries.map(entry=>[entry.date,entry.observedLearningNeed,entry.baselineEvidence,entry.interventionProvided,entry.progressEvidence,entry.nextAction,entry.teacherName]);
export function LearnerSupportRegister({entries}:{entries:SupportEntry[]}){
 return <section aria-label="Academic intervention record" className="space-y-3">
  <h2 className="text-lg font-semibold">Academic intervention / remedial support record</h2>
  <ResponsiveTable className="hidden overflow-x-auto rounded-xl border border-outline-variant xl:block"><table className="w-full table-fixed text-left text-sm"><thead className="bg-primary text-white"><tr>{SUPPORT_REGISTER_COLUMNS.map(column=><th key={column} className="p-3 font-semibold">{column}</th>)}</tr></thead><tbody>{supportRegisterRows(entries).map((row,index)=><tr key={entries[index].id} className="border-t border-outline-variant">{row.map((value,column)=><td key={column} className="break-words whitespace-pre-wrap p-3 align-top">{value||'—'}</td>)}</tr>)}</tbody></table></ResponsiveTable>
  <div className="space-y-3 xl:hidden">{entries.map(entry=><article key={entry.id} className="rounded-xl border border-outline-variant bg-white p-4"><p className="font-semibold">{entry.date} · {entry.teacherName}</p><dl className="mt-3 space-y-3">{supportRegisterRows([entry])[0].slice(1,6).map((value,index)=><div key={index}><dt className="text-sm font-semibold text-on-surface-variant">{SUPPORT_REGISTER_COLUMNS[index+1]}</dt><dd className="mt-1 whitespace-pre-wrap text-sm">{value||'—'}</dd></div>)}</dl></article>)}</div>
  {!entries.length&&<p className="text-sm text-on-surface-variant">No support sessions recorded yet.</p>}
 </section>;
}
