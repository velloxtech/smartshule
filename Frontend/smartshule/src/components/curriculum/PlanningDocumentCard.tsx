import React from 'react';

const labels:Record<string,string>={DRAFT:'Draft',SUBMITTED:'Pending review',APPROVED:'Approved',REJECTED:'Returned',RETURNED:'Returned',SAVED:'Saved',LOCKED:'Ready for teaching'};
interface PlanningDocumentCardProps {kind:'scheme'|'lesson';title:string;subtitle?:string;meta:string;status:string;children?:React.ReactNode;actions:React.ReactNode;review?:React.ReactNode}
export const PlanningDocumentCard:React.FC<PlanningDocumentCardProps>=({kind,title,subtitle,meta,status,children,actions,review})=>{
 const tone=['APPROVED','LOCKED'].includes(status)?'bg-emerald-50 text-emerald-800 border-emerald-200':status==='SUBMITTED'?'bg-amber-50 text-amber-900 border-amber-200':['RETURNED','REJECTED'].includes(status)?'bg-rose-50 text-primary border-rose-200':'bg-slate-50 text-slate-700 border-slate-200';
 return <article className="min-w-0 flex flex-col overflow-hidden rounded-[16px] border border-[#4b5563] bg-[#e2e8f0] shadow-[0_1px_2px_rgba(16,24,40,0.04),0_4px_12px_rgba(16,24,40,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgba(16,24,40,0.08),0_2px_6px_rgba(16,24,40,0.05)]">
  <div className="flex-1 space-y-4 p-4 sm:p-5">
   <div className="flex items-start justify-between gap-3">
    <span aria-hidden="true" className="material-symbols-outlined rounded-xl bg-primary/5 p-2.5 text-primary box-content">{kind==='scheme'?'calendar_month':'description'}</span>
    <span className={`max-w-full rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}>{labels[status]||status||'Draft'}</span>
   </div>
   <div className="space-y-1"><p className="text-xs font-semibold text-on-surface-variant">{meta}</p><h2 className="text-base font-bold leading-snug text-on-surface">{title}</h2>{subtitle&&<p className="text-sm text-on-surface-variant">{subtitle}</p>}</div>
   {children}
  </div>
  <footer className="space-y-3 border-t border-[#4b5563] bg-[#f9fafb] p-4 sm:px-5"><div className="flex flex-wrap items-center gap-2">{actions}</div>{review}</footer>
 </article>;
};
export function PlanningMoreActions({children}: {children:React.ReactNode}){
 return <details className="w-full text-sm"><summary className="cursor-pointer py-2 font-semibold text-primary">More actions</summary><div className="flex flex-wrap gap-2 pt-2">{children}</div></details>;
}
