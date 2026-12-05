import React,{useEffect,useState} from 'react';
import {apiService,captureApiRequestScope} from '../../services/api';
import {useAuth} from '../../context/AuthContext';
import {UserRole} from '../../types';
import {isTabPermitted} from '../../utils/rbac';
import type {LearnerSupportOverview} from '../../types/learnerSupport';
export function useLearnerSupportNotifications(){
  const {user,activeViewMode}=useAuth();
  const parent=['PARENT','GUARDIAN'].includes(user?.role||'')||activeViewMode==='PARENT';
  const allowed=!!user&&isTabPermitted('learner-support',parent?UserRole.PARENT:user.role);
  const scope=JSON.stringify([user?.id,user?.schoolId,user?.role,parent]);
  const [result,setResult]=useState<{scope:string;stats?:LearnerSupportOverview['stats'];error:boolean}>();
  const stats=allowed&&result?.scope===scope?result.stats:undefined;
  const error=allowed&&result?.scope===scope?result.error:false;
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    let live=true;const current=captureApiRequestScope();
    if(!allowed)return()=>{live=false;};
    apiService.learnerSupport<{stats:LearnerSupportOverview['stats']}>('/summary').then(response=>{if(live&&current()){if(!response.success||!response.data?.stats)throw Error('Unavailable');setResult({scope,stats:response.data.stats,error:false});}}).catch(()=>{if(live&&current())setResult({scope,error:true});});
    const refresh=()=>{if(!document.hidden)setAttempt(value=>value+1);};
    window.addEventListener('focus',refresh);window.addEventListener('smartshule:learner-support-updated',refresh);const timer=window.setInterval(refresh,60000);
    return()=>{live=false;window.clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('smartshule:learner-support-updated',refresh);};
  },[scope,allowed,attempt]);
  const attention=stats?(parent?(stats.shared||0):(stats.flagged||0)+(stats.due||0)):0;
  return {allowed,parent,stats,error,attention,retry:()=>setAttempt(value=>value+1)};
}
export function LearnerSupportNotification({state,onOpen}:{state:ReturnType<typeof useLearnerSupportNotifications>;onOpen:()=>void}){
  if(!state.allowed)return null;
  const {parent,stats,error,retry}=state;
  return <section aria-label="Learning support notifications" className="py-3">
    <h3 className="text-sm font-semibold">{parent?'Learning together at home':'Learner support'}</h3>
    <p className="mt-1 text-sm text-on-surface-variant" role="status">{error?'Learning support could not be checked.':!stats?'Checking learning support…':parent?`${stats.shared||0} shared home learning plans`:`${stats.flagged||0} learning needs to review · ${stats.active||0} receiving support · ${stats.due||0} follow-ups due`}</p>
    <div className="mt-3 flex flex-wrap gap-2">{error&&<button type="button" className="ui-button" onClick={retry}>Retry</button>}<button type="button" className="ui-button" onClick={onOpen}>{parent?'Open home activities':'Review learning support'}</button></div>
  </section>;
}
