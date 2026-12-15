import {SchemeImportWizard} from '../academic/SchemeImportWizard';
import {LessonPlanPreview} from '../curriculum/LessonPlanPreview';
import {savedLessonPlanView,withLessonAuthor} from '../../utils/savedLessonPlanView';
import {PlanningDocumentCard,PlanningMoreActions} from '../curriculum/PlanningDocumentCard';
import {useDialogFocus} from '../../hooks/useDialogFocus';
import {CurriculumListFilters} from '../curriculum/CurriculumListFilters';
import {useCurriculumListFilters} from '../../hooks/useCurriculumListFilters';
import {useCurriculumAssignments} from '../../hooks/useCurriculumAssignments';
import {matchesCurriculumFilters} from '../../utils/curriculumListFilters';
import {runDocumentOutput} from '../../utils/documents/reportOutput';
import {registeredLessonDocuments,registeredDocuments} from '../../utils/documents/curriculumReports';
import { savedSchemeSessions } from '../../utils/curriculumActivity';
import { TeachingProgressChecks } from '../curriculum/TeachingProgressChecks';
import { LessonAfterClassModal } from '../modals/LessonAfterClassModal';
import { loadDocumentSchool } from '../curriculum/SchoolDocumentHeader';
import { schemeOfWorkPDF } from '../curriculum/SchemeOfWorkDocument';
import { SchemeApprovalActions } from '../curriculum/SchemeApprovalActions';
import { canReviewCurriculum, canPrepareCurriculum } from '../../utils/curriculumPermissions';
import { lessonPlansPDF } from '../curriculum/LessonPlanDocument';
import React, { useState, useEffect, useRef } from 'react';
import { apiService, captureApiRequestScope } from '../../services/api';
import { SchemeOfWork, LessonPlan, RecordOfWork, UserRole } from '../../types';
import { CreateLessonPlanModal } from '../modals/CreateLessonPlanModal';
import { CreateSchemeModal } from '../modals/CreateSchemeModal';
import { ViewSchemeModal } from '../modals/ViewSchemeModal';
import { useAuth } from '../../context/AuthContext';

interface SchemesViewProps {
  onNavigateTab?: (tab: string) => void;
  initialTab?: 'schemes' | 'lesson-plans';
  initialCreateOpen?: boolean;
}

const schemePeriodLabel = (scheme: SchemeOfWork, years:any[]=[], terms:any[]=[]) => {
  const year = years.find(row=>row.id===scheme.academicYearId)?.name || scheme.academicYearId?.match(/\d{4}/)?.[0] || 'Academic year';
  const term =
    scheme.termId?.match(/(?:term)?[-_ ]?\d{4}[-_ ]?t?([1-3])$/i)?.[1] ||
    scheme.termId?.match(/(?:term|t)[-_ ]?([1-3])$/i)?.[1];
  return `${terms.find(row=>row.id===scheme.termId)?.name || (term ? `Term ${term}` : 'Academic term')} · ${year}`;
};

export const SchemesView: React.FC<SchemesViewProps> = ({
  onNavigateTab,
  initialTab = 'schemes',
  initialCreateOpen = false,
}) => {
  const { user } = useAuth();
  const isTeacher = user?.role === UserRole.TEACHER;
  const isApprover = canReviewCurriculum(user?.role);

  const activeTab = initialTab;
  const navigatePlanningTab = (tab: string) => {
    if (onNavigateTab) onNavigateTab(tab === 'schemes' ? 'schemes-lesson-plans' : tab);
  };
  const [importOpen,setImportOpen]=useState(false);
  const [schemes, setSchemes] = useState<SchemeOfWork[]>([]);
  const deleteInProgress=useRef(false);
  const [deletingId,setDeletingId]=useState('');
  const [deleteError,setDeleteError]=useState('');
  const [deleteNotice,setDeleteNotice]=useState('');
  const [afterClassPlan, setAfterClassPlan] = useState<LessonPlan | null>(null);
  const [teachingRecords, setTeachingRecords] = useState<RecordOfWork[]>([]);
  const workForPlan = (plan: LessonPlan) =>
    teachingRecords.find(
      (record) =>
        record.planningLink?.lessonPlanId === plan.id ||
        record.reflectionData?.lessonPlanSnapshot?.id === plan.id
    );
  const [lessonPlans, setLessonPlans] = useState<LessonPlan[]>([]);
  const [teacherProfile, setTeacherProfile] = useState<any>(null);
  const [schoolInfo, setSchoolInfo] = useState<any>(null);
  const [planClasses, setPlanClasses] = useState<any[]>([]);
  const [planAreas, setPlanAreas] = useState<any[]>([]);
  const [planYears,setPlanYears]=useState<any[]>([]),[planTerms,setPlanTerms]=useState<any[]>([]);
  const schemePeriod=(scheme:SchemeOfWork)=>schemePeriodLabel(scheme,planYears,planTerms);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [metadataError, setMetadataError] = useState('');
  const [metadataAttempt, setMetadataAttempt] = useState(0);
  const [schemeSearch, setSchemeSearch] = useState('');
  const {filters,setFilters,clearFilters}=useCurriculumListFilters(user);
  const assignments = useCurriculumAssignments(user);
  const schemeAreaName = (scheme: SchemeOfWork) =>
    planAreas.find((area) => area.id === scheme.learningAreaId)?.name ||
    (metadataLoading ? 'Loading learning area…' : 'Learning area unavailable');
  const schemeClassName = (scheme: SchemeOfWork) =>
    planClasses.find((cls) => cls.id === scheme.classRoomId)?.name ||
    (metadataLoading ? 'Loading class…' : 'Class unavailable');
  const planContext = {
    school: schoolInfo,
    classes: planClasses,
    areas: planAreas,
    schemes,
    teacher: teacherProfile
      ? {
          id: teacherProfile.id,
          userId: teacherProfile.userId || teacherProfile.user?.id || user?.userId || user?.id,
          name: teacherProfile.name || teacherProfile.user?.fullName || [teacherProfile.user?.firstName,teacherProfile.user?.lastName].filter(Boolean).join(' ') || user?.fullName,
          registrationNumber: teacherProfile.tscNumber,
        }
      : { userId: user?.userId || user?.id, name: user?.fullName },
  };

  useEffect(() => {
    let live = true;
    setMetadataLoading(true);
    setMetadataError('');
    Promise.allSettled([
      apiService.getClasses().then((result) => {
        if (!result.success) throw new Error('Classes unavailable');
        if (live) setPlanClasses(result.data || []);
      }),
      apiService.getLearningAreas().then((result) => {
        if (!result.success) throw new Error('Learning areas unavailable');
        if (live) setPlanAreas(result.data || []);
      }),
      apiService.getAcademicYears().then(result=>{if(!result.success)throw new Error('Academic years unavailable');if(live)setPlanYears(result.data||[]);}),
      apiService.getTerms().then(result=>{if(!result.success)throw new Error('Terms unavailable');if(live)setPlanTerms(result.data||[]);}),
    ]).then((results) => {
      if (!live) return;
      if (results.some((result) => result.status === 'rejected'))
        setMetadataError('Some curriculum labels could not be loaded.');
      setMetadataLoading(false);
    });
    apiService
      .getSchool()
      .then(async (result) => {
        const school = await loadDocumentSchool(result.data);
        if (live) setSchoolInfo(school);
      })
      .catch((err) => console.error('School document details could not be loaded', err));
    return () => {
      live = false;
    };
  }, [metadataAttempt]);

  const [loading, setLoading] = useState(true);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [loadError, setLoadError] = useState('');
  const savedSchemes = savedSchemeSessions(schemes);
  const pendingReviews = savedSchemes.filter((scheme) => scheme.status === 'SUBMITTED');
  const reviewSchemes = reviewOnly ? pendingReviews : savedSchemes;
  const filterRow=(item:SchemeOfWork|LessonPlan)=>({classId:item.classRoomId,areaId:item.learningAreaId,className:planClasses.find(cls=>cls.id===item.classRoomId)?.name,areaName:planAreas.find(area=>area.id===item.learningAreaId)?.name});
  const visibleLessonPlans=lessonPlans.filter(plan=>matchesCurriculumFilters(filterRow(plan),filters)&&[plan.strand,plan.subStrand,plan.lessonDate,filterRow(plan).className,filterRow(plan).areaName].join(' ').toLocaleLowerCase().includes(schemeSearch.trim().toLocaleLowerCase()));
  const search = schemeSearch.trim().toLocaleLowerCase();
  const visibleSchemes = reviewSchemes.filter(
    (scheme) =>
      matchesCurriculumFilters(filterRow(scheme),filters) &&
      (!search ||
        [
          scheme.title,
          schemeAreaName(scheme),
          schemeClassName(scheme),
          schemePeriod(scheme),
          scheme.status,
        ]
          .join(' ')
          .toLocaleLowerCase()
          .includes(search))
  );
  const clearSchemeFilters = () => {
    setSchemeSearch('');
    clearFilters();
  };

  // Modals
  const [isCreatePlanOpen, setIsCreatePlanOpen] = useState(false);
  const [isCreateSchemeOpen, setIsCreateSchemeOpen] = useState(initialCreateOpen);
  const [selectedPlan, setSelectedPlan] = useState<LessonPlan | null>(null);
  const [selectedScheme, setSelectedScheme] = useState<SchemeOfWork | null>(null);
  const planDialog=useDialogFocus(Boolean(selectedPlan),()=>setSelectedPlan(null));
  const openGeneration=useRef(0);
  const [openingPlanId,setOpeningPlanId]=useState(''),[documentError,setDocumentError]=useState('');

  const resolveExportSchool=async()=>{
    const result=await apiService.getSchool();
    if(!result.success||!result.data?.name)throw new Error('School letterhead details must be loaded before downloading curriculum documents.');
    return loadDocumentSchool(result.data);
  };

  const openLessonDocument=async(plan:LessonPlan)=>{
    const generation=++openGeneration.current,currentScope=captureApiRequestScope();
    setOpeningPlanId(plan.id);setDocumentError('');
    try{
      if(!plan.teacherName){const result=await apiService.getLessonPlanById(plan.id);if(!result.success||!result.data)throw new Error('The lesson author could not be loaded. Please retry.');plan=withLessonAuthor(plan,result.data);}
      const candidate=savedLessonPlanView(plan,workForPlan(plan));
      const [[registered],school]=await Promise.all([
        registeredLessonDocuments([candidate],teachingRecords,apiService.getLessonPlanById,apiService.getRecordOfWorkById),
        resolveExportSchool(),
      ]);
      if(generation!==openGeneration.current||!currentScope())return;
      setSchoolInfo(school);setSelectedPlan(registered);
    }catch(problem:any){if(generation===openGeneration.current&&currentScope())setDocumentError(problem.message||'The lesson document could not be opened.');}
    finally{if(generation===openGeneration.current&&currentScope())setOpeningPlanId('');}
  };

  const downloadSchemePDF = async (scheme: SchemeOfWork) => {
    try { await runDocumentOutput(async()=>{
      [scheme]=await registeredDocuments([scheme],apiService.getSchemeById);
      const [years, terms] = await Promise.all([
        apiService.getAcademicYears(),
        apiService.getAcademicTermsByYear(scheme.academicYearId),
      ]);
      await schemeOfWorkPDF(scheme, await resolveExportSchool(), {
        className: planClasses.find((c) => c.id === scheme.classRoomId)?.name,
        areaName: planAreas.find((a) => a.id === scheme.learningAreaId)?.name,
        termName: terms.data?.find((t) => t.id === scheme.termId)?.name,
        yearName: years.data?.find((y) => y.id === scheme.academicYearId)?.name,
      }).save(`Scheme_${scheme.documentSerial}.pdf`,{returnPromise:true});
      });
    } catch (err: any) {
      setLoadError(err?.message || 'Could not export the scheme document.');
    }
  };

  const downloadLessonPlans = async (plans: LessonPlan[]) => {
    try { await runDocumentOutput(async()=>{
      const registered=await registeredLessonDocuments(plans.map(plan=>savedLessonPlanView(plan,workForPlan(plan))),teachingRecords,apiService.getLessonPlanById,apiService.getRecordOfWorkById);
      await lessonPlansPDF(registered,{...planContext,school:await resolveExportSchool()}).save('Lesson_Plans.pdf',{returnPromise:true});
    }); } catch(err:any) {setLoadError(err?.message||'Could not export lesson plans.');}
  };
  const downloadLessonPlanPDF = (plan:LessonPlan) => downloadLessonPlans([plan]);

  useEffect(() => {
    async function initTeacher() {
      if (isTeacher) {
        try {
          const res = await apiService.getMyTeacherProfile();
          if (res?.data) {
            setTeacherProfile(res.data);
          }
        } catch {
          // Continue
        }
      }
    }
    initTeacher();
  }, [isTeacher]);

  const loadCurriculum = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const teacherFilter =
        isTeacher && teacherProfile?.id ? { teacherId: teacherProfile.id } : undefined;
      const [sRes, lpRes, workRes] = await Promise.all([
        apiService.getSchemes(teacherFilter),
        apiService.getLessonPlans(teacherFilter).catch(() => null),
        activeTab === 'lesson-plans' ? apiService.getRecordsOfWork() : Promise.resolve(null),
      ]);
      if (!sRes?.success) throw new Error('Schemes could not be loaded.');
      if (activeTab === 'lesson-plans' && !lpRes?.success) throw new Error('Lesson plans could not be loaded. Please retry.');
      setSchemes(sRes?.data || []);
      setLessonPlans(lpRes?.data || []);
      setTeachingRecords(workRes?.data || []);
    } catch (err: any) {
      setLoadError(err.message || 'Schemes could not be loaded. Please retry.');
      setSchemes([]);
      setLessonPlans([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCurriculum();
  }, [teacherProfile]);

  const handleSubmitScheme = async (schemeId: string) => {
    try {
      const res = await apiService.submitScheme(schemeId);
      if (res.success) {
        loadCurriculum();
      }
    } catch (err: any) {
      alert(err.message || 'Error submitting scheme');
    }
  };

  const deleteDocument=async(kind:'scheme'|'lesson',id:string,title:string)=>{
    if(deleteInProgress.current)return;
    const label=kind==='scheme'?'scheme and its syllabus coverage plan':'lesson plan';
    if(!window.confirm(`Delete ${label} "${title}"? Linked teaching records${kind==='scheme'?' and lesson plans':''} must be removed first. This cannot be undone.`))return;
    deleteInProgress.current=true;setDeletingId(id);setDeleteError('');setDeleteNotice('');
    const current=captureApiRequestScope();
    try{
      const response=kind==='scheme'?await apiService.deleteScheme(id):await apiService.deleteLessonPlan(id);
      if(!response.success)throw new Error(response.message||`The ${label} could not be deleted.`);
      if(!current())return;
      if(kind==='scheme')setSchemes(previous=>previous.filter(row=>row.id!==id));
      else setLessonPlans(previous=>previous.filter(row=>row.id!==id));
      setDeleteNotice(kind==='scheme'?'Scheme and syllabus coverage plan deleted.':'Lesson plan deleted.');
    }catch(error:any){if(current())setDeleteError(error.message||`The ${label} could not be deleted.`);}
    finally{deleteInProgress.current=false;setDeletingId('');}
  };

  return (
    <div className="planning-page space-y-4 bg-white pb-12">
      {deleteError&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{deleteError}</p>}
      {deleteNotice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{deleteNotice}</p>}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">
            {activeTab === 'lesson-plans' ? 'Lesson Plans' : 'Schemes of Work'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab==='schemes'&&canPrepareCurriculum(user?.role)&&<button className="ui-button ui-button-secondary" onClick={()=>setImportOpen(true)}>Import Scheme of Work</button>}
          {activeTab === 'schemes' ? (
            <button
              onClick={() => setIsCreateSchemeOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white rounded-lg hover:bg-primary-container text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>New Scheme of Work</span>
            </button>
          ) : (
            <button
              onClick={() => setIsCreatePlanOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary text-white rounded-lg hover:bg-primary-container text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">post_add</span>
              <span>New Lesson Plan</span>
            </button>
          )}
        </div>
      </div>

      <CurriculumListFilters rows={[...assignments.rows, ...(activeTab==='schemes'?savedSchemes:lessonPlans).map(filterRow)]} value={filters} onChange={setFilters} />
      {assignments.loading && <p role="status" className="text-sm text-on-surface-variant">Loading assigned classes and learning areas…</p>}
      {assignments.error && <div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{assignments.error}<button type="button" className="ui-button ml-2" onClick={assignments.retry}>Retry assignments</button></div>}

          {metadataError && (
            <div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              {metadataError}
              <button
                className="ui-button ml-2"
                onClick={() => setMetadataAttempt((attempt) => attempt + 1)}
              >
                Retry names
              </button>
            </div>
          )}


      {loadError&&<div role="alert" className="rounded-xl border border-error/30 bg-error-container p-4 text-sm text-on-error-container">{loadError}<button type="button" className="ui-button ml-2" onClick={loadCurriculum}>Retry</button></div>}
      {documentError&&<p role="alert" className="rounded-xl bg-error-container p-3 text-sm text-on-error-container">{documentError}</p>}
      {loading&&<p role="status" className="rounded-xl bg-white p-4 text-sm">Loading {activeTab==='schemes'?'schemes':'lesson plans'}…</p>}
      <div className="flex flex-wrap items-center gap-3">
        <label className="min-w-0 flex-1 text-xs font-semibold">Search {activeTab==='schemes'?'schemes':'lesson plans'}<input type="search" className="ui-field mt-1 w-full" value={schemeSearch} onChange={event=>setSchemeSearch(event.target.value)} placeholder="Class, learning area, topic or date"/></label>
        <button type="button" className="ui-button ui-button-secondary self-end" disabled={loading} onClick={()=>{setMetadataAttempt(value=>value+1);void loadCurriculum();}}>Refresh</button>
      </div>

      {/* Schemes View */}
      {activeTab === 'schemes' && (
        <div className="space-y-4">
          {isApprover && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                className="ui-button"
                aria-pressed={reviewOnly}
                disabled={loading}
                onClick={() => setReviewOnly(!reviewOnly)}
              >
                {reviewOnly ? 'Show all schemes' : `Awaiting review (${visibleSchemes.filter(scheme=>scheme.status==='SUBMITTED').length})`}
              </button>
            </div>
          )}

          {!loading&&!loadError&&<p role="status" className="text-xs text-on-surface-variant">{visibleSchemes.length} {visibleSchemes.length===1?'scheme':'schemes'}{reviewOnly?' awaiting review':''}</p>}

          {reviewSchemes.length > 0 && !visibleSchemes.length && (
            <div className="rounded-[12px] border border-[#4b5563] bg-[#f9fafb] p-6 text-sm">
              <p>No schemes match your filters.</p>
              <button className="ui-button mt-2" onClick={clearSchemeFilters}>
                Clear filters
              </button>
            </div>
          )}

          {reviewOnly && !pendingReviews.length && (
            <p className="rounded-[12px] border border-[#4b5563] bg-[#f9fafb] p-4 text-sm">
              No scheme sessions are awaiting review.
            </p>
          )}

          {!loading&&!loadError&&(savedSchemes.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {visibleSchemes.map(s=>{
                const entries=s.entries?.filter(entry=>!entry.archivedAt)||[];
                const preview=[...entries].sort((a,b)=>a.weekNumber-b.weekNumber||a.lessonNumber-b.lessonNumber)[0];
                return <PlanningDocumentCard key={s.id} kind="scheme" title={schemeAreaName(s)} subtitle={s.title} meta={`${schemeClassName(s)} · ${schemePeriod(s)}`} status={s.status}
                  actions={<>
                    <button type="button" className="ui-button ui-button-primary" onClick={()=>setSelectedScheme(s)}>Open scheme</button>
                    {entries.length>0&&<button type="button" className="ui-button ui-button-secondary" onClick={()=>downloadSchemePDF(s)}>PDF</button>}
                    {canPrepareCurriculum(user?.role)&&['DRAFT','REJECTED'].includes(s.status)&&entries.length>0&&<button type="button" className="ui-button ui-button-secondary" onClick={()=>handleSubmitScheme(s.id)}>Submit for review</button>}
                    {s.status==='DRAFT'&&!entries.length&&s.planningState&&<button type="button" className="ui-button ui-button-secondary" onClick={()=>onNavigateTab?.('scheme-of-work-builder')}>Continue draft</button>}
                    {user?.role!==UserRole.CURRICULUM_TEACHER&&<button type="button" className="ui-button ui-button-danger" disabled={Boolean(deletingId)} onClick={()=>void deleteDocument('scheme',s.id,s.title)}><span className="material-symbols-outlined text-lg" aria-hidden="true">delete</span>{deletingId===s.id?'Deleting…':'Delete scheme'}</button>}
                  </>}
                  review={isApprover?<SchemeApprovalActions compact scheme={s} onReviewed={loadCurriculum}/>:undefined}>
                  <div className="flex flex-wrap gap-2 text-xs font-medium text-on-surface-variant"><span className="rounded-lg border border-[#4b5563] bg-[#f9fafb] px-3 py-2">{entries.length} lessons</span><span className="rounded-lg border border-[#4b5563] bg-[#f9fafb] px-3 py-2">{new Set(entries.map(entry=>entry.weekNumber)).size} weeks planned</span></div>
                  {preview&&<details className="text-sm"><summary className="cursor-pointer font-semibold text-primary">Lesson outline</summary><div className="mt-2 rounded-[12px] border border-[#4b5563] bg-[#f9fafb] p-3 space-y-2"><p>Week {preview.weekNumber} · {preview.subStrandTitle}</p><p className="text-on-surface-variant">{preview.specificLearningOutcomes?.[0]||'Outcomes available in the scheme'}</p></div></details>}
                  {!entries.length&&<p className="text-sm text-on-surface-variant">Add lesson allocations to continue this draft.</p>}
                  {s.reviewRemarks&&<p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><strong>Review feedback:</strong> {s.reviewRemarks}</p>}
                </PlanningDocumentCard>;
              })}
            </div>
          ) : <div className="rounded-[16px] border border-dashed border-[#4b5563] bg-white p-8 text-center space-y-2"><h2 className="font-bold">Your schemes start here</h2><p className="text-sm text-on-surface-variant">Choose New Scheme of Work to plan lessons from your saved syllabus.</p></div>)}
        </div>
      )}

      {/* Lesson Plans View */}
      {activeTab === 'lesson-plans' && (
        <div>
          {visibleLessonPlans.length > 0 && (
            <button
              disabled={loading||Boolean(loadError)}
              onClick={() => downloadLessonPlans(visibleLessonPlans)}
              className="px-3 py-2 mb-3 bg-primary text-white rounded-lg"
            >
              Download filtered lesson plans (PDF)
            </button>
          )}
          {!loading&&!loadError&&<p role="status" className="mb-3 text-xs text-on-surface-variant">{visibleLessonPlans.length} {visibleLessonPlans.length===1?'lesson plan':'lesson plans'}</p>}
          {!loading&&!loadError&&(visibleLessonPlans.length>0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {visibleLessonPlans.map(lp=>{
                const work=workForPlan(lp);
                const teachingLabel=work?({COMPLETED:'Taught',PARTIAL:'Partly taught',POSTPONED:'Postponed',CANCELLED:'Cancelled'} as Record<string,string>)[(work.reflectionData as any)?.teachingStatus]||'Teaching recorded':'Ready to teach';
                return <PlanningDocumentCard key={lp.id} kind="lesson" title={lp.subStrand||lp.strand||'Lesson plan'} subtitle={planAreas.find(area=>area.id===lp.learningAreaId)?.name||'Learning area unavailable'} meta={`${planClasses.find(cls=>cls.id===lp.classRoomId)?.name||'Class unavailable'} · ${lp.lessonDate} · ${lp.durationMinutes} min`} status={lp.status||'DRAFT'}
                  actions={<>
                    <button type="button" className="ui-button ui-button-primary" disabled={Boolean(openingPlanId)} onClick={()=>void openLessonDocument(lp)}>{openingPlanId===lp.id?'Opening…':'Open lesson plan'}</button>
                    {canPrepareCurriculum(user?.role)&&(!work||['DRAFT','RETURNED'].includes(work.status))&&<button type="button" className="ui-button ui-button-secondary" onClick={()=>setAfterClassPlan(lp)}>Record teaching</button>}
                    {user?.role!==UserRole.CURRICULUM_TEACHER&&<button type="button" className="ui-button ui-button-danger" disabled={Boolean(deletingId)} onClick={()=>void deleteDocument('lesson',lp.id,lp.subStrand||lp.strand)}><span className="material-symbols-outlined text-lg" aria-hidden="true">delete</span>{deletingId===lp.id?'Deleting…':'Delete lesson plan'}</button>}
                    <PlanningMoreActions>
                      <button type="button" className="ui-button ui-button-secondary" onClick={()=>downloadLessonPlanPDF(lp)}>Download PDF</button>
                      {work?.reflectionData?.lessonPlanSnapshot&&<button type="button" className="ui-button ui-button-secondary" onClick={()=>void openLessonDocument({...work.reflectionData!.lessonPlanSnapshot!,documentSerial:work.documentSerial})}>View teaching report & learner rubric</button>}
                    </PlanningMoreActions>
                  </>}>
                  <p className="text-sm text-on-surface-variant line-clamp-2">{lp.specificLearningOutcomes?.[0]||'Open the plan to view its learning activities.'}</p>
                  <p className={`text-xs font-semibold ${!work?'text-primary':(work.reflectionData as any)?.teachingStatus==='COMPLETED'?'text-emerald-800':'text-amber-900'}`}>{teachingLabel}{work?` · ${work.status==='APPROVED'?'Verified':work.status==='SUBMITTED'?'Pending record review':work.status.toLowerCase()}`:''}</p>
                  <details className="text-sm"><summary className="cursor-pointer font-semibold text-primary">Teaching progress</summary><TeachingProgressChecks lessonPlan={lp} record={work}/></details>
                </PlanningDocumentCard>;
              })}
            </div>
          ) : <div className="rounded-[16px] border border-dashed border-[#4b5563] bg-white p-8 text-center space-y-2"><h2 className="font-bold">{lessonPlans.length?'No lesson plans match':'Prepare your next lesson'}</h2><p className="text-sm text-on-surface-variant">{lessonPlans.length?'Change or clear your filters to see more plans.':'Choose New Lesson Plan and start with an approved scheme.'}</p></div>)}
        </div>
      )}

      {/* Lesson Plan Detail Modal */}
      {selectedPlan && (
        <div className="ui-dialog-backdrop z-50">
          <div ref={planDialog} role="dialog" aria-modal="true" aria-label="Lesson plan details" className="ui-dialog max-w-5xl">
            <div className="ui-dialog-header">
              <div>
                <h3 className="font-semibold text-sm">CBC Lesson Plan</h3>
                <p className="text-xs text-on-surface-variant">
                  {selectedPlan.strand} · {selectedPlan.subStrand}
                </p>
              </div>
              <button aria-label="Close" title="Close"
                onClick={() => setSelectedPlan(null)}
                className="ui-button ui-button-secondary"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="ui-dialog-body">

              {selectedPlan.afterClassReport && (
                <p className="rounded-xl border p-3 text-xs">
                  Saved after-class copy · submitted {selectedPlan.afterClassReport.submittedAt}. This copy is retained with the teaching record.
                </p>
              )}
              <LessonPlanPreview plan={selectedPlan} context={planContext} />
            </div>

            {/* Modal Review Actions Footer */}
            <div className="ui-dialog-footer">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedPlan(null)}
                  className="px-3 py-1.5 rounded-lg border border-outline text-on-surface hover:bg-surface-container-high text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                {!selectedPlan.afterClassReport &&
                  canPrepareCurriculum(user?.role) &&
                  (!workForPlan(selectedPlan) ||
                    ['DRAFT', 'RETURNED'].includes(workForPlan(selectedPlan)!.status)) && (
                    <button
                      type="button"
                      className="ui-button ui-button-primary"
                      onClick={() => {
                        setAfterClassPlan(selectedPlan);
                        setSelectedPlan(null);
                      }}
                    >
                      After class: report &amp; assess
                    </button>
                  )}
                {selectedPlan.afterClassReport && (
                  <span className="text-xs text-on-surface-variant">Saved after-class copy</span>
                )}


              </div>
            </div>
          </div>
        </div>
      )}

      {afterClassPlan && (
        <React.Fragment key={`${afterClassPlan.id}:${afterClassPlan.classRoomId}:${afterClassPlan.streamId||''}`}>
        <LessonAfterClassModal
          plan={afterClassPlan}
          planningContext={(() => {const scheme=schemes.find(item=>item.entries?.some(entry=>entry.id===afterClassPlan.schemeOfWorkEntryId));return scheme?{academicYearId:scheme.academicYearId,termId:scheme.termId}:undefined;})()}
          record={workForPlan(afterClassPlan)}
          onClose={() => setAfterClassPlan(null)}
          onSaved={loadCurriculum}
        />
        </React.Fragment>
      )}

      {/* Modals */}
      {importOpen&&<SchemeImportWizard classes={planClasses} areas={planAreas} years={planYears} onClose={()=>setImportOpen(false)} onImported={()=>{setReviewOnly(false);setSchemeSearch('');clearFilters();void loadCurriculum();}}/>}
      <CreateSchemeModal
        isOpen={isCreateSchemeOpen}
        onOpenSyllabus={onNavigateTab ? () => { setIsCreateSchemeOpen(false); onNavigateTab('syllabus-coverage-plan'); } : undefined}
        onClose={() => setIsCreateSchemeOpen(false)}
        onSchemeCreated={async () => {
          await loadCurriculum();
        }}
      />
      <CreateLessonPlanModal
        isOpen={isCreatePlanOpen}
        onClose={() => setIsCreatePlanOpen(false)}
        onPlanCreated={() => loadCurriculum()}
        onNavigateTab={onNavigateTab}
      />

      {/* On-screen Scheme of Work Matrix Modal */}
      <ViewSchemeModal
        scheme={selectedScheme}
        context={planContext}
        onClose={() => setSelectedScheme(null)}
        onDownloadPDF={downloadSchemePDF}
        onSubmitForReview={handleSubmitScheme}
        onRefresh={async () => {
          await loadCurriculum();
          if (selectedScheme) {
            const result = await apiService.getSchemeById(selectedScheme.id);
            if (result.data) setSelectedScheme(result.data);
          }
        }}
        onNavigateTab={(tab) => {
          setSelectedScheme(null);
          navigatePlanningTab(tab);
        }}
      />
    </div>
  );
};

export function SchemesOfWorkView(props: {
  onNavigateTab?: (tab: string) => void;
  initialCreateOpen?: boolean;
}) {
  return <SchemesView {...props} initialTab="schemes" />;
}
export function LessonPlansView(props: { onNavigateTab?: (tab: string) => void }) {
  return <SchemesView {...props} initialTab="lesson-plans" />;
}
