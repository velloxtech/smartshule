import React from 'react';
import {createRoot} from 'react-dom/client';
import {AuthProvider,useAuth} from '../../src/context/AuthContext';
import {AcademicPortfolio,AcademicAccessControl} from '../../src/components/academic/AcademicPortfolio';
import {ParentAcademicView} from '../../src/components/academic/ParentAcademicView';
import {SchemeImportWizard} from '../../src/components/academic/SchemeImportWizard';
import {LearnerProfileModal} from '../../src/components/modals/LearnerProfileModal';
import {CBCFormativeModal} from '../../src/components/modals/CBCFormativeModal';
import {apiService} from '../../src/services/api';
const view=new URLSearchParams(location.search).get('view');
const student={id:'student-001',name:'Fixture Learner',admNo:'0001',grade:'Grade 7',gradeLevel:'GRADE_7',classroomId:'class-grade-7',streamId:'stream-g7-east',stream:'East',status:'ACTIVE'} as any;
function Content(){const {user,isLoading}=useAuth();if(isLoading||!user)return <p>Loading test identity…</p>;
 return <main className="portal-content mx-auto max-w-6xl p-3 sm:p-6">{view==='access'?<AcademicAccessControl studentId={student.id}/>:view==='parent'?<ParentAcademicView daily/>:view==='import'?<SchemeImportWizard classes={[{id:'class-grade-7',name:'Grade 7',gradeLevel:'GRADE_7'}]} areas={[{id:'la-science-7',name:'Integrated Science',gradeLevel:'GRADE_7'}]} years={[{id:'year-2026',name:'2026',isCurrent:true}]} onClose={()=>{}} onImported={ids=>{(window as any).importedSchemeIds=ids;}}/>:view==='profile'?<LearnerProfileModal isOpen student={student} onClose={()=>{}}/>:view==='assessment'?<CBCFormativeModal isOpen students={[student]} initialStudent={student} learningAreas={[{id:'la-science-7',name:'Integrated Science'}] as any} onClose={()=>{}} onSave={async record=>{const result=await apiService.recordFormativeAssessment({studentId:record.studentId,learningAreaId:'la-science-7',subStrandId:'substrand-scie-01',termId:'term-2026-1',academicYearId:'year-2026',assessmentDate:record.assessmentDate,assessmentMethod:record.assessmentMethod as any,performanceLevel:record.rating as any,specificOutcomeTested:record.specificOutcomeTested||'Identify microscope parts',teacherRemarks:record.evidence,learningDetails:record.learningDetails});(window as any).recordedAssessment=result.data;}}/>:<AcademicPortfolio studentId={student.id}/>}</main>;
}
createRoot(document.getElementById('root')!).render(<AuthProvider><Content/></AuthProvider>);
