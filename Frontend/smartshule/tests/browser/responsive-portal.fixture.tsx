import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AuthProvider} from '../../src/context/AuthContext';
import {Header} from '../../src/components/Header';
import {Sidebar} from '../../src/components/Sidebar';
import {AddTimetableSlotModal} from '../../src/components/modals/AddTimetableSlotModal';
import {TeacherLearnerRoster} from '../../src/components/common/TeacherLearnerRoster';
import {TeachingMonthCalendar} from '../../src/components/curriculum/TeachingMonthCalendar';
import type {Student} from '../../src/types';

const learner={id:'fixture-learner',name:'Jabali Kilonzo',admNo:'LAB-cyberlab-00001',upi:'LAB-UPI-00001',guardianName:'Sifa Kilonzo',guardianPhone:'+254000000001',gender:'Boy'} as Student;

// Synthetic presentation fixtures only; no database or external services.
function Fixture(){
 const [navigation,setNavigation]=useState(false),[editor,setEditor]=useState(false);
 const [selected,setSelected]=useState('2026-09-01'),[month,setMonth]=useState('2026-09');
 return <div className="school-portal min-h-screen bg-surface">
  <Sidebar currentTab="dashboard" onSelectTab={()=>setNavigation(false)} mobileOpen={navigation} onCloseMobile={()=>setNavigation(false)}/>
  <div className="min-w-0 xl:pl-64">
   <Header currentTerm="Term 3" onChangeTerm={()=>{}} students={[]} teachers={[]} onToggleMobile={()=>setNavigation(true)}/>
   <main className="portal-content max-w-7xl mx-auto p-6">
    <h1 className="text-2xl font-bold">Responsive layout fixture</h1>
    <button data-test="editor" className="ui-button ui-button-primary my-4" onClick={()=>setEditor(true)}>Edit timetable slot</button>
    <TeacherLearnerRoster students={[learner]} onGrade={()=>{}} onProfile={()=>{}}/>
    <TeachingMonthCalendar month={month} onMonth={setMonth} selected={selected} onSelect={setSelected} today="2026-09-01" start="2026-09-01" end="2026-12-01" scope={{classRoomId:"class"}} slots={[]} activities={[]}/>
    <div className="ui-table-scroll" role="region" aria-label="Fixture timetable" tabIndex={0}>
     <table style={{minWidth:1000}}><thead><tr>{Array.from({length:8},(_,i)=><th key={i}>Period {i+1}</th>)}</tr></thead><tbody><tr>{Array.from({length:8},(_,i)=><td key={i}>Learning activity</td>)}</tr></tbody></table>
    </div>
   </main>
   <footer className="portal-footer flex justify-between p-6"><span>Fixture school</span><span>Local layout check</span></footer>
  </div>
  <AddTimetableSlotModal isOpen={editor} onClose={()=>setEditor(false)} onSlotAdded={()=>{}}
   classes={[{id:'class',name:'PP1',gradeLevel:'PP1'}]} streams={[{id:'stream',name:'Jacaranda',classRoomId:'class'}]}
   classRoomId="class" streamId="stream" learningAreas={[{id:'area',name:'Mathematical Activities',gradeLevel:'PP1'}]}
   teachers={[{id:'teacher',name:'Fixture Teacher',fullName:'Fixture Teacher'}]}
   periods={[{periodNumber:1,startTime:'09:00',endTime:'09:40'}]}/>
 </div>;
}
createRoot(document.getElementById('root')!).render(<AuthProvider><Fixture/></AuthProvider>);
