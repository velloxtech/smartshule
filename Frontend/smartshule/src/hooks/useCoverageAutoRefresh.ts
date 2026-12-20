import {useEffect,useRef} from 'react';
import {watchCurriculumUpdates} from '../utils/curriculumUpdates';

export function useCoverageAutoRefresh(refresh:()=>Promise<unknown>|void,enabled:boolean,scopeKey:string,intervalMs=30000){
  const latest=useRef(refresh);latest.current=refresh;
  useEffect(()=>{
    if(!enabled)return;
    return watchCurriculumUpdates(()=>latest.current(),intervalMs);
  },[enabled,scopeKey,intervalMs]);
}
