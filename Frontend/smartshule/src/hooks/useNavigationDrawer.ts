import {useEffect,useState} from 'react';
import {useDialogFocus} from './useDialogFocus';
export const PORTAL_DOCKED_WIDTH=1280;
/** Drawer navigation preserves content width on phones and tablets. */
export function useNavigationDrawer(open:boolean,onClose:()=>void){
 const [isDrawer,setIsDrawer]=useState(()=>typeof window!=='undefined'&&typeof window.matchMedia==='function'?!window.matchMedia(`(min-width: ${PORTAL_DOCKED_WIDTH}px)`).matches:false);
 const ref=useDialogFocus(open&&isDrawer,onClose);
 useEffect(()=>{
  const query=window.matchMedia(`(min-width: ${PORTAL_DOCKED_WIDTH}px)`);
  const update=()=>{setIsDrawer(!query.matches);if(query.matches&&open)onClose();};
  update();query.addEventListener('change',update);return()=>query.removeEventListener('change',update);
 },[open,onClose]);
 useEffect(()=>{
  if(!isDrawer||!open)return;
  const previous=document.body.style.overflow;document.body.style.overflow='hidden';
  return()=>{document.body.style.overflow=previous;};
 },[open,isDrawer]);
 return {ref,isDrawer};
}
