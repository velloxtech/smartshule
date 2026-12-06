import React from 'react';

const labels:Record<string,string>={DRAFT:'Draft',SUBMITTED:'Pending review',APPROVED:'Approved',REJECTED:'Returned',RETURNED:'Returned',SAVED:'Saved',LOCKED:'Ready for teaching'};
interface PlanningDocumentCardProps {kind:'scheme'|'lesson';title:string;subtitle?:string;meta:string;status:string;children?:React.ReactNode;actions:React.ReactNode;review?:React.ReactNode}
export const PlanningDocumentCard:React.FC<PlanningDocumentCardProps>=({kind,title,subtitle,meta,status,children,actions,review})=>{
 const tone=['APPROVED','LOCKED'].includes(status)?'bg-emerald-50 text-emerald-800 border-emerald-200':status==='SUBMITTED'?'bg-amber-50 text-amber-900 border-amber-200':['RETURNED','REJECTED'].includes(status)?'bg-rose-50 text-primary border-rose-200':'bg-slate-50 text-slate-700 border-slate-200';
 return <article className="min-w-0 flex flex-col overflow-hidden rounded-2xl border border-outline-variant/40 bg-white shadow-xs transition-shadow hover:shadow-md">
  <div className="flex-1 space-y-4 p-4 sm:p-5">
   <div className="flex items-start justify-between gap-3">
    <span aria-hidden="true" className="material-symbols-outlined rounded-xl bg-primary/5 p-2.5 text-primary box-content">{kind==='scheme'?'calendar_month':'description'}</span>
    <span className={`max-w-full rounded-full border px-2.5 py-1 text-xs font-semibold ${tone}`}>{labels[status]||status||'Draft'}</span>
   </div>
   <div className="space-y-1"><p className="text-xs font-semibold text-on-surface-variant">{meta}</p><h2 className="text-base font-bold leading-snug text-on-surface">{title}</h2>{subtitle&&<p className="text-sm text-on-surface-variant">{subtitle}</p>}</div>
   {children}
  </div>
  <footer className="space-y-3 border-t border-outline-variant/25 bg-slate-50/60 p-4 sm:px-5"><div className="flex flex-wrap items-center gap-2">{actions}</div>{review}</footer>
 </article>;
};
export function PlanningMoreActions({children}: {children:React.ReactNode}){
 return <details className="w-full text-sm"><summary className="cursor-pointer py-2 font-semibold text-primary">More actions</summary><div className="flex flex-wrap gap-2 pt-2">{children}</div></details>;
}
