import React from 'react';

interface Props {
  sub:{id:string;title:string;specificLearningOutcomes?:string[]};
  outcomes:string[];lessons:number|string;included:boolean;allocated:boolean;
  sequenceNumber?:number;disabled:boolean;sharedWith?:string;combinedWith?:string;
  onLessonsChange:(value:string)=>void;onAdd:()=>void;onOutcomesChange:(value:string[])=>void;
  onCombine?:()=>void;onSeparate?:()=>void;
}

export function CoverageAllocationCard({sub,outcomes,lessons,included,allocated,sequenceNumber,disabled,sharedWith,combinedWith,onLessonsChange,onAdd,onOutcomesChange,onCombine,onSeparate}:Props){
  return <article className={`min-w-0 rounded-xl border bg-white p-4 ${included?'border-success/35':'border-outline-variant'}`}>
    <div className="flex items-start justify-between gap-3">
      <h4 className="min-w-0 text-base font-semibold text-on-surface">{sub.title}</h4>
      {included&&<span className="shrink-0 rounded-lg bg-success-container px-2 py-1 text-xs font-semibold text-success">{sequenceNumber?`#${sequenceNumber} in plan`:'Shared allocation'}</span>}
    </div>
    <div className="mt-4 grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
      <div className="min-w-0"><p className="text-xs font-semibold text-on-surface-variant">Learning focus</p>
        {outcomes.length?<ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-on-surface">{outcomes.slice(0,3).map((outcome,index)=><li className="flex gap-2" key={index}><span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-success"/><span className="min-w-0 break-words">{outcome}</span></li>)}</ul>:<p className="mt-2 text-sm text-on-surface-variant">Learning outcomes have not been added yet.</p>}
        {outcomes.length>3&&<p className="mt-2 text-xs text-on-surface-variant">{outcomes.length-3} more outcomes</p>}
      </div>
      <label className="block text-xs font-semibold text-on-surface-variant">Planned lessons<input aria-label={`Lessons for ${sub.title}`} type="number" min="0" max="10000" disabled={disabled||Boolean(sharedWith)} value={lessons} onChange={event=>onLessonsChange(event.target.value)} className="ui-field mt-2 max-w-28 text-lg font-semibold"/></label>
    </div>
    {sharedWith&&<p className="mt-3 text-xs text-on-surface-variant">Shared with {sharedWith}. These lessons count once.</p>}
    {combinedWith&&<p className="mt-3 text-xs text-on-surface-variant">Combined with {combinedWith}. These lessons count once.</p>}
    {(!included||onCombine||onSeparate)&&<div className="mt-4 flex flex-wrap gap-2 border-t border-outline-variant pt-3">
      {!included&&<button type="button" className="ui-button" aria-label={`Add ${sub.title} to the teaching sequence`} disabled={disabled} onClick={onAdd}>Add to sequence</button>}
      {onCombine&&<button type="button" className="ui-button" disabled={disabled} onClick={onCombine}>Combine allocations</button>}
      {onSeparate&&<button type="button" className="ui-button" disabled={disabled} onClick={onSeparate}>Separate allocation</button>}
    </div>}
    {allocated&&<details className="mt-4 border-t border-outline-variant pt-3"><summary className="cursor-pointer text-sm font-semibold text-on-surface">Coverage outcomes</summary><label className="mt-3 block text-sm font-semibold">Specific learning outcomes<textarea aria-label={`Specific Learning Outcomes for ${sub.title}`} rows={4} disabled={disabled} className="ui-field mt-1 font-normal" value={outcomes.join('\n')} onChange={event=>onOutcomesChange(event.target.value.split('\n'))}/></label></details>}
  </article>;
}
