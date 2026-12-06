import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AuthProvider} from '../../src/context/AuthContext';
import {AppErrorBoundary} from '../../src/components/common/AppErrorBoundary';
import {RecordPaymentModal} from '../../src/components/modals/RecordPaymentModal';
import {ViewCurriculumTrackerModal} from '../../src/components/modals/ViewCurriculumTrackerModal';
import {CreateLessonPlanModal} from '../../src/components/modals/CreateLessonPlanModal';
import {LessonPlanPreview} from '../../src/components/curriculum/LessonPlanPreview';
import type {CurriculumTracker} from '../../src/types';

const tracker={id:'fixture-tracker',subjectName:'Fixture learning area',className:'Fixture class',items:[],dailyLogs:[]} as unknown as CurriculumTracker;
function Fixture(){
 const [payment,setPayment]=useState(false),[details,setDetails]=useState(false),[lesson,setLesson]=useState(false),[preview,setPreview]=useState(false);
 return <><button data-test="payment" onClick={()=>setPayment(v=>!v)}>Toggle payment</button><button data-test="tracker" onClick={()=>setDetails(v=>!v)}>Toggle tracker</button><button data-test="lesson" onClick={()=>setLesson(v=>!v)}>New lesson plan</button><button data-test="preview" onClick={()=>setPreview(v=>!v)}>Preview PDF</button>
 <AppErrorBoundary><AuthProvider><RecordPaymentModal isOpen={payment} onClose={()=>setPayment(false)} students={[]}/><ViewCurriculumTrackerModal tracker={details?tracker:null} onClose={()=>setDetails(false)}/><CreateLessonPlanModal isOpen={lesson} onClose={()=>setLesson(false)} onPlanCreated={()=>{}}/>{preview&&<LessonPlanPreview plan={{id:'fixture',documentSerial:'4G82S1S60',classRoomId:'class',learningAreaId:'math',lessonDate:'2026-12-04',durationMinutes:30,strand:'Numbers',subStrand:'Counting',steps:[],pcis:['Water conservation']} as any} context={{school:{name:'Fictional School'}}}/>}</AuthProvider></AppErrorBoundary></>;
}
createRoot(document.getElementById('root')!).render(<Fixture/>);
