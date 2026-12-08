import {ResponsiveTable} from '../common/ResponsiveData';
import React from 'react';
import type {LearnerRubricAssessment} from '../../types';
import {LESSON_RUBRIC_LEVELS,lessonRubricCode} from '../../utils/lessonRubric';

/** Saved names, descriptors and evidence are historical records, not editable roster data. */
export function LessonLearnerAssessmentRecord({assessments}:{assessments:LearnerRubricAssessment[]}){
 const ratings=(row:LearnerRubricAssessment)=><ul className="space-y-2">{row.ratings.map((rating,index)=>{
  const code=lessonRubricCode(rating.level)||rating.performanceLevel;
  const level=LESSON_RUBRIC_LEVELS.find(level=>level.code===code);
  return <li key={`${rating.criterionIndex}-${index}`} className="space-y-1"><p className="text-sm font-semibold">{rating.criterion}</p><p className={`text-sm font-bold ${level?.color||'text-on-surface-variant'}`}>{code?`${code} · ${level?.label||'Recorded level'}`:'Level not recorded'}</p>{rating.descriptor&&<p className="text-sm text-on-surface-variant">{rating.descriptor}</p>}</li>;
 })}</ul>;
 return <section aria-label="Saved learner assessment register" className="space-y-3">
  <p className="text-xs text-on-surface-variant">{assessments.length} {assessments.length===1?'learner assessed':'learners assessed'}</p>
  {!assessments.length?<p className="text-sm text-on-surface-variant">No individual learner assessments were recorded for this lesson.</p>:<>
   <ul className="space-y-3 md:hidden print:hidden">{assessments.map(row=><li key={row.studentId} className="rounded-xl border border-outline-variant/30 p-3 space-y-3"><div><h5 className="font-bold">{row.studentName}</h5><p className="text-xs text-on-surface-variant">Adm. {row.admissionNumber||'Not recorded'}</p></div>{ratings(row)}<div className="border-t border-outline-variant/30 pt-2 text-sm"><p><strong>Evidence:</strong> {row.evidence||'Not recorded'}</p>{row.followUp&&<p className="mt-1"><strong>Follow-up:</strong> {row.followUp}</p>}</div></li>)}</ul>
   <ResponsiveTable role="region" aria-label="Saved learner rubric table" tabIndex={0} className="hidden md:block print:block overflow-x-auto rounded-xl border border-outline-variant/30">
    <table className="w-full min-w-[760px] print:min-w-0 text-left text-sm"><thead className="bg-primary text-white"><tr>{['Learner','Selected rubric','Evidence & follow-up'].map(label=><th key={label} scope="col" className="p-3 font-semibold">{label}</th>)}</tr></thead><tbody className="divide-y divide-outline-variant/30">{assessments.map(row=><tr key={row.studentId}><th scope="row" className="p-3 align-top text-left font-normal"><p className="font-bold">{row.studentName}</p><p className="mt-1 text-xs text-on-surface-variant">Adm. {row.admissionNumber||'Not recorded'}</p></th><td className="p-3 align-top">{ratings(row)}</td><td className="p-3 align-top"><p>{row.evidence||'Not recorded'}</p>{row.followUp&&<p className="mt-2"><strong>Follow-up:</strong> {row.followUp}</p>}{row.assessedAt&&<p className="mt-2 text-xs text-on-surface-variant">Assessed {row.assessedAt.slice(0,10)}</p>}</td></tr>)}</tbody></table>
   </ResponsiveTable>
  </>}
 </section>;
}
