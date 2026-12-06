import React,{useCallback,useEffect,useRef,useState} from 'react';
import {apiService,captureApiRequestScope} from '../../services/api';
import {useAuth} from '../../context/AuthContext';

export function CurriculumProposalReview({areaId,admin,onPublished,refreshToken=0}:{areaId:string;admin:boolean;onPublished?:()=>void;refreshToken?:number}){
 const {user}=useAuth();
 const [data,setData]=useState<any>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const generation=useRef(0);
 const query=new URLSearchParams({learningAreaId:areaId}).toString();
 const load=useCallback(async()=>{
  const request=++generation.current,current=captureApiRequestScope();
  if(!areaId)return;
  const response=await apiService.planning(`curriculum-proposals?${query}`);
  if(!response.success||!Array.isArray(response.data?.proposals))throw Error('Proposals could not be loaded.');
  if(request===generation.current&&current()){setData(response.data);setError('');}
 },[areaId,query,user?.id,user?.schoolId]);
 useEffect(()=>{
  setData(undefined);setError('');
  let live=true;
  void load().catch(reason=>{if(live)setError(reason.message);});
  return()=>{live=false;generation.current++;};
 },[load,refreshToken]);
 const review=async(id:string,approved:boolean)=>{
  const remarks=window.prompt(approved?'Validation comments before publishing':'What should the teacher change?')?.trim();
  if(!remarks)return;
  setBusy(true);setError('');
  try{
   await apiService.planning(`curriculum-proposals/review?${query}`,{method:'POST',body:JSON.stringify({id,revision:data.revision,approved,remarks})});
   await load();if(approved)onPublished?.();
  }catch(reason:any){setError(reason.message);}finally{setBusy(false);}
 };
 if(!areaId)return null;
 if(error)return <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-error-container p-3 text-sm text-on-error-container"><p>{error}</p><button type="button" disabled={busy} className="ui-button" onClick={()=>void load().catch(reason=>setError(reason.message))}>Retry proposals</button></div>;
 if(!data?.proposals.length)return null;
 return <details className="ui-disclosure">
  <summary>{admin?'Earlier curriculum requests':'Earlier requests'} ({data.proposals.length})</summary>
  <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-on-surface-variant">Saved requests from the earlier approval workflow. New strand and sub-strand changes save directly.</p><button type="button" disabled={busy} className="ui-button" onClick={()=>void load().catch(reason=>setError(reason.message))}>Refresh proposals</button></div>
  {data.proposals.map((proposal:any)=><article key={proposal.id} className="mt-3 border-t border-outline-variant pt-3">
   <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">{proposal.payload.title}</h3><span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold">{String(proposal.status).replace(/_/g,' ').toLowerCase()}</span></div>
   {(proposal.payload.description||proposal.payload.specificLearningOutcomes?.length)&&<details className="mt-2 text-sm"><summary className="cursor-pointer font-semibold">Proposed changes</summary><p className="mt-2 whitespace-pre-wrap text-on-surface-variant">{proposal.payload.description||proposal.payload.specificLearningOutcomes?.join('; ')}</p></details>}
   {proposal.remarks&&<p className="mt-2 text-sm text-on-surface-variant">Reviewer: {proposal.remarks}</p>}
   {admin&&proposal.status==='SUBMITTED'&&<div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={busy} className="ui-button ui-button-primary" onClick={()=>void review(proposal.id,true)}>Approve &amp; publish</button><button type="button" disabled={busy} className="ui-button" onClick={()=>void review(proposal.id,false)}>Return with comments</button></div>}
  </article>)}
 </details>;
}
