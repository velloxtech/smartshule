import {useEffect,useState} from 'react';
import {rememberedPlanningScope,rememberPlanningScope} from '../utils/planningPeriod';
import {emptyCurriculumFilters,restoreCurriculumFilters,type CurriculumFilters} from '../utils/curriculumListFilters';

/** Shares list selections within the existing user/school-scoped planning session. */
export function useCurriculumListFilters(user:any){
 const scope=()=>rememberedPlanningScope(user)||{};
 const identity=`${user?.schoolId}:${user?.userId||user?.id}`;
 const read=():CurriculumFilters=>restoreCurriculumFilters(scope());
 const [state,setState]=useState(()=>({identity,filters:read()}));
 const filters=state.identity===identity?state.filters:read();
 useEffect(()=>{
  const sync=(event:Event)=>{const detail=(event as CustomEvent).detail;if(detail?.identity===identity)setState({identity,filters:restoreCurriculumFilters({curriculumListFilters:detail.filters})});};
  window.addEventListener('smartshule:curriculum-list-filters',sync);
  return()=>window.removeEventListener('smartshule:curriculum-list-filters',sync);
 },[identity]);
 const setFilters=(next:CurriculumFilters)=>{
  setState({identity,filters:next});
  const previous=scope();
  rememberPlanningScope(user,{...previous,curriculumListFilters:next,
   classRoomId:next.classId.startsWith('name:')?'':next.classId,
   learningAreaId:next.areaId.startsWith('name:')?'':next.areaId,
   ...(next.classId!==filters.classId?{streamId:''}:{})});
  window.dispatchEvent(new CustomEvent('smartshule:curriculum-list-filters',{detail:{identity,filters:next}}));
 };
 return {filters,setFilters,clearFilters:()=>setFilters({...emptyCurriculumFilters})};
}
