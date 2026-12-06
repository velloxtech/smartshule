import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CURRICULUM_UPDATED,publishCurriculumUpdate,watchCurriculumUpdates} from '../src/utils/curriculumUpdates';
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function environment(run:(window:EventTarget,document:any)=>Promise<void>){
 const previous={window:globalThis.window,document:globalThis.document,storage:globalThis.localStorage};
 const win=Object.assign(new EventTarget(),{setTimeout,clearTimeout,setInterval,clearInterval});
 const doc=Object.assign(new EventTarget(),{visibilityState:'visible'});
 const store=new Map();Object.assign(globalThis,{window:win,document:doc,localStorage:{getItem:(key:string)=>store.get(key)||null,setItem:(key:string,value:string)=>store.set(key,value)}});
 try{await run(win,doc);}finally{Object.assign(globalThis,{window:previous.window,document:previous.document,localStorage:previous.storage});}
}
test('refreshes after successful curriculum invalidation and coalesces related events',async()=>environment(async(win)=>{
 let calls=0;const stop=watchCurriculumUpdates(()=>{calls++;});
 try{publishCurriculumUpdate();win.dispatchEvent(new Event(CURRICULUM_UPDATED));win.dispatchEvent(new Event('focus'));await delay(220);assert.equal(calls,1);assert.ok(localStorage.getItem(CURRICULUM_UPDATED));}finally{stop();}
}));
test('updates another tab and pauses while hidden, then refreshes on return',async()=>environment(async(win,doc)=>{
 let calls=0;const stop=watchCurriculumUpdates(()=>{calls++;});
 try{doc.visibilityState='hidden';win.dispatchEvent(Object.assign(new Event('storage'),{key:CURRICULUM_UPDATED}));await delay(220);assert.equal(calls,0);doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));await delay(220);assert.equal(calls,1);}finally{stop();}
}));
test('refreshes visible server changes periodically and stops after leaving the page',async()=>environment(async(win)=>{
 let calls=0;const stop=watchCurriculumUpdates(()=>{calls++;},300);
 await delay(500);assert.equal(calls,1);stop();win.dispatchEvent(new Event(CURRICULUM_UPDATED));await delay(220);assert.equal(calls,1);
}));
test('serializes requests and retries a change received during an in-flight refresh',async()=>environment(async(win)=>{
 let calls=0,release:()=>void=()=>{};const pending=new Promise<void>(resolve=>{release=resolve;});
 const stop=watchCurriculumUpdates(async()=>{calls++;if(calls===1)await pending;});
 try{win.dispatchEvent(new Event(CURRICULUM_UPDATED));await delay(220);win.dispatchEvent(new Event(CURRICULUM_UPDATED));await delay(220);assert.equal(calls,1);release();await delay(220);assert.equal(calls,2);}finally{release();stop();}
}));
