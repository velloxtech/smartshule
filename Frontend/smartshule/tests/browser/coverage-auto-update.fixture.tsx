// Synthetic browser fixture. All API traffic stays on the local fixture server.
import React from 'react';
import {createRoot} from 'react-dom/client';
import {AuthProvider,useAuth} from '../../src/context/AuthContext';
import {WeeklyMonitoringRegister} from '../../src/components/curriculum/WeeklyMonitoringRegister';
import {apiService} from '../../src/services/api';
localStorage.setItem('smartshule_token','fixture-token');
Object.assign(apiService,{getProfile:async()=>({success:true,data:{id:'teacher',userId:'teacher',schoolId:'school',role:'TEACHER',email:'fixture@example.test',firstName:'Fixture',lastName:'Teacher'}})});
(window as any).changeProgress=(stage:number)=>apiService.planning('fixture-progress',{method:'POST',body:JSON.stringify({stage})});
function Fixture(){const {user}=useAuth();return user?<main className="p-4"><WeeklyMonitoringRegister schemeId="scheme" scope={{academicYearId:'year',termId:'term',classRoomId:'class',learningAreaId:'math'}}/></main>:null;}
createRoot(document.getElementById('root')!).render(<AuthProvider><Fixture/></AuthProvider>);
