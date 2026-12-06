// Synthetic fixture: no database or external services.
import React from 'react';
import {createRoot} from 'react-dom/client';
import {AuthProvider} from '../../src/context/AuthContext';
import {apiService} from '../../src/services/api';
import {CreateSchemeModal} from '../../src/components/modals/CreateSchemeModal';
const entries=Array.from({length:10},(_,i)=>({id:`entry-${i}`,slotId:`slot-${i}`,weekNumber:Math.floor(i/5)+1,lessonNumber:i%5+1,subStrandId:i<7?'a':'b',strandTitle:'Numbers',subStrandTitle:i<7?'Counting':'Sorting',specificLearningOutcomes:['Count'],keyInquiryQuestions:[],learningExperiences:[],learningResources:[],assessmentMethods:['Observe counting']}));
let scheme:any={id:'scheme',title:'Math',classRoomId:'class',learningAreaId:'math',academicYearId:'2026',termId:'term-3',status:'DRAFT',entries:[],planningState:{revision:0,allocations:[{subStrandId:'a',lessons:7},{subStrandId:'b',lessons:3}],history:[]}};
const catalogue=[{id:'numbers',title:'Numbers',subStrands:[{id:'a',title:'Counting',specificLearningOutcomes:['Count']},{id:'b',title:'Sorting',specificLearningOutcomes:['Count']}]}];
const ok=(data:any)=>Promise.resolve({success:true,data});
Object.assign(apiService,{getSchemes:()=>ok([scheme]),getClasses:()=>ok([{id:'class',name:'PP1'}]),getLearningAreas:()=>ok([{id:'math',name:'Mathematical Activities'}]),getCurrentContext:()=>ok({currentTerm:{id:'term-3'}}),getTeacherAuthorizedContext:()=>ok({assignedClasses:[]}),schemePlanning:async(path:string,options:any={})=>{
 const body=options.body?JSON.parse(options.body):{};
 if(path.endsWith('/weekly/prepare')){scheme={...scheme,entries,planningState:{...scheme.planningState,weeklyPlanningStarted:true,pacing:body.pacing,revision:1}};(window as any).prepared=true;}
 if(path.endsWith('/weekly/submit')){(window as any).submitted=body.entryIds;}
 if(path.endsWith('/weekly/content')){if((window as any).failNext){(window as any).failNext=false;return {success:false,message:'Temporary fixture save failure'};}(window as any).saves=((window as any).saves||[]).concat(body);scheme={...scheme,entries:scheme.entries.map((entry:any)=>body.entryIds.includes(entry.id)?{...entry,...Object.fromEntries(Object.entries(body).filter(([key])=>!['entryIds','revision'].includes(key)))}:entry),planningState:{...scheme.planningState,revision:scheme.planningState.revision+1}};}
 return ok({scheme,catalogue,weeks:[1,2].map(weekNumber=>({weekNumber,lessons:entries.filter(entry=>entry.weekNumber===weekNumber).map(entry=>({id:entry.slotId,lessonNumber:entry.lessonNumber,entry:scheme.entries.find((row:any)=>row.id===entry.id)}))}))});
}});
createRoot(document.getElementById('root')!).render(<AuthProvider><CreateSchemeModal isOpen onClose={()=>{}} onSchemeCreated={()=>{}}/></AuthProvider>);
