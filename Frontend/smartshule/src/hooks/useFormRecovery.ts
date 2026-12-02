import {useEffect,useRef,useState} from 'react';

/** Keep incomplete forms locally; explicit save remains the server confirmation. */
export function useFormRecovery(key:string|undefined,values:Record<string,unknown>,restore:(value:any)=>void){
  const initialized=useRef<string|undefined>(undefined);
  const skip=useRef(false),cleared=useRef(false);
  const restoreRef=useRef(restore);restoreRef.current=restore;
  const [status,setStatus]=useState('');
  useEffect(()=>{
    if(!key||initialized.current===key)return;
    initialized.current=key;skip.current=true;cleared.current=false;
    try{const saved=sessionStorage.getItem(key);if(saved)restoreRef.current(JSON.parse(saved));}
    catch{setStatus('Local draft recovery is unavailable. Save before leaving.');}
  },[key]);
  const serialized=JSON.stringify(values);
  useEffect(()=>{
    if(!key||cleared.current)return;
    if(skip.current){skip.current=false;return;}
    try{sessionStorage.setItem(key,serialized);setStatus('Draft saved on this device for this session');}
    catch{setStatus('Local draft saving is unavailable. Save before leaving.');}
  },[key,serialized]);
  useEffect(()=>{
    const guard=(event:BeforeUnloadEvent)=>{if(status.includes('unavailable')){event.preventDefault();event.returnValue='';}};
    window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);
  },[status]);
  return {status,clear:()=>{cleared.current=true;setStatus('Saved to school records');try{if(key)sessionStorage.removeItem(key);}catch{/* Server save is retained. */}}};
}
