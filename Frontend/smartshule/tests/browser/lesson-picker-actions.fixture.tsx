// Synthetic approved schemes; no database connection.
import React from 'react';
import {createRoot} from 'react-dom/client';
import {AuthProvider} from '../../src/context/AuthContext';
import {ApprovedSchemePicker} from '../../src/components/curriculum/ApprovedSchemePicker';
import {apiService} from '../../src/services/api';
const entries=Array.from({length:31},(_,i)=>({id:`entry-${i}`,weekNumber:Math.floor(i/5)+1,lessonNumber:i%5+1,subStrandId:'writing',subStrandTitle:'Writing',strandTitle:'Composition',specificLearningOutcomes:['Write a sentence']}));
const scheme={id:'fixture-scheme',title:'Approved English scheme',classRoomId:'class',learningAreaId:'english',academicYearId:'2026',termId:'term-3',status:'APPROVED',entries,planningState:{pacing:{weeks:13,lessonsPerWeek:5}}};
const ok=(data:any)=>Promise.resolve({success:true,data});
Object.assign(apiService,{getSchemes:()=>ok([scheme]),getClasses:()=>ok([{id:'class',name:'Grade 4'}]),getLearningAreas:()=>ok([{id:'english',name:'English'}]),schemePlanning:()=>ok({scheme,learningAreaName:'English',className:'Grade 4',termStartDate:'2026-09-01',timetableSlots:[{id:'period',date:'2026-09-02',startTime:'09:00',endTime:'09:40'}],weeks:[{lessons:entries.map(entry=>({entry,weekNumber:entry.weekNumber,lessonNumber:entry.lessonNumber,lessonPlan:entry.id==='entry-30'?{id:'existing'}:undefined}))}]})});
createRoot(document.getElementById('root')!).render(<AuthProvider><div className="ui-dialog-backdrop"><section className="ui-dialog max-w-5xl"><header className="ui-dialog-header">Create lesson plan</header><div className="ui-dialog-body"><ApprovedSchemePicker onSelect={source=>{(window as any).selected=source;}}/></div></section></div></AuthProvider>);
