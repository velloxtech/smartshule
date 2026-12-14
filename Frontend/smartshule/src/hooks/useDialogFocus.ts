import {useEffect,useRef} from 'react';

export function useDialogFocus<T extends HTMLElement = HTMLDivElement>(open:boolean,onClose:()=>void,busy=false){
  const ref=useRef<T|null>(null);
  const state=useRef({onClose,busy});state.current={onClose,busy};
  useEffect(()=>{
    if(!open)return;
    const previous=document.activeElement as HTMLElement|null;
    const selector='button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]';
    const controls=()=>(Array.from(ref.current?.querySelectorAll<HTMLElement>(selector)||[]) as HTMLElement[]).filter(element=>element.getClientRects().length);
    controls()[0]?.focus();
    const handle=(event:KeyboardEvent)=>{
      if(event.key==='Escape'&&!state.current.busy){event.preventDefault();state.current.onClose();}
      if(event.key!=='Tab')return;
      const items=controls();const first=items[0],last=items[items.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    };
    document.addEventListener('keydown',handle);
    return()=>{document.removeEventListener('keydown',handle);previous?.focus();};
  },[open]);
  return ref;
}
