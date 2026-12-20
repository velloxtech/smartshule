import {safeStorage} from './safeStorage';

export const CURRICULUM_UPDATED='smartshule:curriculum-updated';

/** Broadcast invalidation only; teaching evidence stays on the authenticated API. */
export function publishCurriculumUpdate(){
  window.dispatchEvent(new Event(CURRICULUM_UPDATED));
  safeStorage.setItem(CURRICULUM_UPDATED,`${Date.now()}:${Math.random()}`);
}

export function watchCurriculumUpdates(refresh:()=>Promise<unknown>|void,intervalMs=30000){
  let timer:number|undefined,disposed=false,running=false,queued=false;
  const run=async()=>{
    timer=undefined;
    if(disposed||document.visibilityState==='hidden')return;
    if(running){queued=true;return;}
    running=true;
    try{await refresh();}catch{/* The consuming view retains data and displays its error. */}
    finally{running=false;if(queued&&!disposed){queued=false;schedule();}}
  };
  const schedule=()=>{if(!disposed){window.clearTimeout(timer);timer=window.setTimeout(()=>void run(),150);}};
  const storage=(event:StorageEvent)=>{if(event.key===CURRICULUM_UPDATED)schedule();};
  window.addEventListener(CURRICULUM_UPDATED,schedule);
  window.addEventListener('storage',storage);
  window.addEventListener('focus',schedule);
  document.addEventListener('visibilitychange',schedule);
  const interval=intervalMs>0?window.setInterval(schedule,intervalMs):undefined;
  return()=>{disposed=true;window.clearTimeout(timer);if(interval!==undefined)window.clearInterval(interval);window.removeEventListener(CURRICULUM_UPDATED,schedule);window.removeEventListener('storage',storage);window.removeEventListener('focus',schedule);document.removeEventListener('visibilitychange',schedule);};
}
