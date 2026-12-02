import {useEffect, useState} from 'react';

/** Session-scoped recovery; the caller's key includes school, user and document IDs. */
export function useTeachingDraft<T>(key:string, initial:T) {
  const [value,setValue]=useState<T>(()=>{try{return JSON.parse(sessionStorage.getItem(key)||'null')||initial;}catch{return initial;}});
  const [saveStatus,setSaveStatus]=useState('');
  useEffect(()=>{
    try{sessionStorage.setItem(key,JSON.stringify(value));setSaveStatus('Draft saved on this device for this session');}
    catch{setSaveStatus('Draft could not be saved on this device. Keep this page open.');}
  },[key,value]);
  useEffect(()=>{
    const guard=(event:BeforeUnloadEvent)=>{if(saveStatus.startsWith('Draft could not')){event.preventDefault();event.returnValue='';}};
    window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard);
  },[saveStatus]);
  return {value,setValue,saveStatus,clear:()=>{try{sessionStorage.removeItem(key);}catch{/* The confirmed server record remains available. */}}};
}
