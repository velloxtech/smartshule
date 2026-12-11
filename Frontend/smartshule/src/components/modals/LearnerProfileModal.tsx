import {AcademicPortfolio,AcademicAccessControl} from '../academic/AcademicPortfolio';
import React,{useEffect,useRef,useState} from 'react';
import {Student,UserRole} from '../../types';
import {apiService,captureApiRequestScope} from '../../services/api';
import {useAuth} from '../../context/AuthContext';
import {useDialogFocus} from '../../hooks/useDialogFocus';
import {LearnerIdentity,LearnerProfileContent,learnerProfileFeeAccess,type LearnerProfileSection} from '../common/LearnerProfileSections';
import {LearnerAssessmentPortfolioPanel} from '../assessments/LearnerAssessmentPortfolioPanel';

interface LearnerProfileModalProps {
 isOpen:boolean;student:Student|null;onClose:()=>void;
 onGradeStudent?:(student:Student)=>void;
 onManageParents?:(student:Student)=>void;
}
export const LearnerProfileModal:React.FC<LearnerProfileModalProps>=({isOpen,student,onClose,onGradeStudent,onManageParents})=>{
 const {user,activeViewMode,isStaffWithChildren}=useAuth();
 const effectiveRole=isStaffWithChildren&&activeViewMode==='PARENT'?UserRole.PARENT:user?.role;
 const scopeKey=`${user?.schoolId}:${user?.userId||user?.id}:${effectiveRole}:${student?.id}`;
 const [details,setDetails]=useState<any>(null),[feePosition,setFeePosition]=useState<any>(null);
 const [loading,setLoading]=useState(false),[error,setError]=useState(''),[attempt,setAttempt]=useState(0);
 const [feeLoading,setFeeLoading]=useState(false),[feeError,setFeeError]=useState(''),[feeAttempt,setFeeAttempt]=useState(0);
 const [section,setSection]=useState<LearnerProfileSection>('overview');
 const body=useRef<HTMLDivElement>(null),dialog=useDialogFocus(isOpen,onClose);
 const canReadFees=learnerProfileFeeAccess(effectiveRole);
 const canReadAcademics=['SUPER_ADMIN','ADMIN','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER','TEACHER','PARENT','GUARDIAN'].includes(effectiveRole||'');
 const canManageAcademicAccess=['SUPER_ADMIN','ADMIN','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER'].includes(effectiveRole||'');
 const isTeacher=effectiveRole===UserRole.TEACHER;
 useEffect(()=>{
  let live=true;const currentScope=captureApiRequestScope();
  setDetails(null);setFeePosition(null);setError('');setFeeError('');setSection('overview');
  if(!isOpen||!student?.id){setLoading(false);return;}
  setLoading(true);
  apiService.getStudentById(student.id).then(result=>{
   if(!live||!currentScope())return;
   if(!result.success||!result.data||result.data.id!==student.id)throw new Error('The learner profile could not be loaded.');
   setDetails({scopeKey,value:result.data});
  }).catch(problem=>{if(live&&currentScope())setError(problem.message||'The learner profile could not be loaded.');})
   .finally(()=>{if(live&&currentScope())setLoading(false);});
  return()=>{live=false;};
 },[isOpen,student?.id,user?.id,user?.schoolId,effectiveRole,attempt]);
 useEffect(()=>{
  if(!isOpen||!student?.id||section!=='fees'||!canReadFees)return;
  let live=true;const currentScope=captureApiRequestScope();setFeeLoading(true);setFeeError('');
  apiService.getLearnerFeePosition(student.id).then(result=>{
   if(!live||!currentScope())return;
   if(!result.success||!result.data?.financialPosition)throw new Error('The learner fee position could not be loaded.');
   setFeePosition({scopeKey,studentId:student.id,value:result.data});
  }).catch(problem=>{if(live&&currentScope())setFeeError(problem.message||'The learner fee position could not be loaded.');})
   .finally(()=>{if(live&&currentScope())setFeeLoading(false);});
  return()=>{live=false;};
 },[isOpen,student?.id,section,canReadFees,user?.id,user?.schoolId,effectiveRole,feeAttempt]);
 const changeSection=(next:LearnerProfileSection)=>{setSection(next);body.current?.scrollTo({top:0});};
 if(!isOpen||!student)return null;
 const raw=details?.scopeKey===scopeKey&&details.value?.id===student.id?details.value:{};
 const fee=feePosition?.scopeKey===scopeKey&&feePosition.studentId===student.id?feePosition.value.financialPosition:null;
<<<<<<< Updated upstream
 const sections:Array<{id:LearnerProfileSection;label:string}>=[{id:'overview',label:'Overview'},{id:'contacts',label:'Contacts'},{id:'support',label:'Health & support'},...(canReadAcademics?[{id:'portfolio' as const,label:'Academic Portfolio'}]:[]),...(canManageAcademicAccess?[{id:'academic-access' as const,label:'Academic Access Control'}]:[]),...(canReadFees?[{id:'fees' as const,label:'Fees'}]:[])];
=======
 const sections:Array<{id:LearnerProfileSection;label:string}>=[{id:'overview',label:'Overview'},{id:'assessments',label:'Assessments & Portfolio'},{id:'contacts',label:'Contacts'},{id:'support',label:'Health & support'},...(canReadFees?[{id:'fees' as const,label:'Fees'}]:[])];
>>>>>>> Stashed changes
 const amount=(value:unknown)=>value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))?`KES ${Number(value).toLocaleString('en-KE')}`:'Not available';
 return <div className="ui-dialog-backdrop z-50">
  <section ref={dialog} role="dialog" aria-modal="true" aria-label={`Learner profile: ${student.name}`} className="ui-dialog max-w-4xl">
   <header className="ui-dialog-header"><LearnerIdentity student={student} details={raw}/><button type="button" aria-label="Close learner profile" className="ui-button ui-button-secondary shrink-0" onClick={onClose}><span className="material-symbols-outlined" aria-hidden="true">close</span></button></header>
   <nav aria-label="Learner profile sections" className="flex shrink-0 gap-1 overflow-x-auto border-b border-outline-variant/30 bg-white px-3 sm:px-5">
    {sections.map(item=><button key={item.id} type="button" aria-pressed={section===item.id} onClick={()=>changeSection(item.id)} className={`shrink-0 border-b-2 px-3 py-3 text-sm font-semibold ${section===item.id?'border-primary text-primary':'border-transparent text-on-surface-variant hover:text-primary'}`}>{item.label}</button>)}
   </nav>
   <div ref={body} className="ui-dialog-body">
    {loading&&<p role="status" className="text-sm text-on-surface-variant">Loading saved profile details…</p>}
    {error&&<div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error} Roster details remain available.<button type="button" className="ui-button ml-2" onClick={()=>setAttempt(value=>value+1)}>Retry details</button></div>}
<<<<<<< Updated upstream
    {section==='portfolio'&&canReadAcademics?<AcademicPortfolio studentId={student.id}/>:section==='academic-access'&&canManageAcademicAccess?<AcademicAccessControl studentId={student.id}/>:section==='fees'&&canReadFees?<section className="ui-editor-panel"><h3 className="font-bold text-primary">Fee position</h3>
=======
    {section==='assessments'?<LearnerAssessmentPortfolioPanel studentId={student.id} isParentView={effectiveRole===UserRole.PARENT||effectiveRole===UserRole.GUARDIAN}/>:section==='fees'&&canReadFees?<section className="ui-editor-panel"><h3 className="font-bold text-primary">Fee position</h3>
>>>>>>> Stashed changes
     {feeError?<div role="alert" className="text-sm text-on-error-container">{feeError}<button type="button" className="ui-button ml-2" onClick={()=>setFeeAttempt(value=>value+1)}>Retry fees</button></div>:feeLoading||!fee?<p role="status" className="text-sm text-on-surface-variant">Loading fee position…</p>:<>
      <p className="text-sm font-semibold text-primary">{fee.statusLabel||fee.status||'Status unavailable'}</p>
      <dl className="grid gap-3 sm:grid-cols-2">{[['Fees this term',fee.feesThisTerm],['Previous arrears',fee.previousBalance],['Total paid',fee.totalPaid],['Net balance',fee.outstandingBalance]].map(([label,value])=><div key={String(label)} className="rounded-xl border border-outline-variant/25 bg-slate-50 p-3"><dt className="text-xs text-on-surface-variant">{label}</dt><dd className="mt-1 text-lg font-bold text-on-surface">{amount(value)}</dd></div>)}</dl>
     </>}
    </section>:<LearnerProfileContent student={student} details={raw} section={section} onSelectSection={changeSection} onManageParents={onManageParents&&!isTeacher?()=>{onClose();onManageParents(student);}:undefined}/>}
   </div>
   <footer className="ui-dialog-footer"><button type="button" className="ui-button ui-button-secondary" onClick={onClose}>Close</button>{onGradeStudent&&effectiveRole&&![UserRole.PARENT,UserRole.GUARDIAN,UserRole.STUDENT,UserRole.CURRICULUM_TEACHER].includes(effectiveRole)&&<button type="button" className="ui-button ui-button-primary" onClick={()=>{onClose();onGradeStudent(student);}}>Record marks</button>}</footer>
  </section>
 </div>;
};
