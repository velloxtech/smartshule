import React from 'react';
export function PlanningEditorNavigation({items}:{items:Array<{id:string;label:string}>}){
 return <nav aria-label="Editor sections" className="no-print flex shrink-0 gap-2 overflow-x-auto border-b border-outline-variant/30 bg-slate-50 px-4 py-3 sm:px-6">
  {items.map((item,index)=><button key={item.id} type="button" className="shrink-0 rounded-full border border-outline-variant/40 bg-white px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary" onClick={()=>{
   const section=document.getElementById(item.id);section?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});section?.focus({preventScroll:true});
  }}><span className="mr-1.5 text-on-surface-variant">{index+1}.</span>{item.label}</button>)}
 </nav>;
}
