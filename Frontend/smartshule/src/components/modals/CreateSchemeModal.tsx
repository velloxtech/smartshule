import {PlanningEditorNavigation} from '../curriculum/PlanningEditorNavigation';
import {useDialogFocus} from '../../hooks/useDialogFocus';
import React, {useEffect, useRef, useState} from 'react';
import {apiService, captureApiRequestScope} from '../../services/api';
import {useAuth} from '../../context/AuthContext';
import {useCurriculumAssignments} from '../../hooks/useCurriculumAssignments';
import {useCurriculumListFilters} from '../../hooks/useCurriculumListFilters';
import {CurriculumListFilters} from '../curriculum/CurriculumListFilters';
import {matchesCurriculumFilters} from '../../utils/curriculumListFilters';
import {isCompleteSchemeEntry} from '../../utils/curriculumPermissions';
import {defaultSchemePacing,editableSubStrandLessons,subStrandSchemeLessons} from '../../utils/schemeLessonPacing';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSchemeCreated: (scheme: any) => void | Promise<void>;
  onOpenSyllabus?: () => void;
}
const fields = {keyInquiryQuestions:'Key inquiry questions',learningExperiences:'Learning experiences',learningResources:'Learning resources',assessmentMethods:'Assessment methods'};
type Content = Record<keyof typeof fields,string>;
const emptyContent = ():Content => ({keyInquiryQuestions:'',learningExperiences:'',learningResources:'',assessmentMethods:''});
const periodLabel=(scheme:any)=>{
  const term=scheme.termId?.match(/(?:term)?[-_ ]?\d{4}[-_ ]?t?([1-3])$/i)?.[1]||scheme.termId?.match(/(?:term|t)[-_ ]?([1-3])$/i)?.[1];
  return `${term?`Term ${term}`:'Saved term'} · ${scheme.academicYearId?.match(/\d{4}/)?.[0]||'Saved academic year'}`;
};

/** Allocate planned lessons from saved syllabus content, without week/strand coupling. */
export function CreateSchemeModal({isOpen,onClose,onSchemeCreated,onOpenSyllabus}:Props){
  const {user}=useAuth();
  const assignments=useCurriculumAssignments(user,isOpen);
  const {filters,setFilters}=useCurriculumListFilters(user);
  const [sources,setSources]=useState<any[]>([]),[classes,setClasses]=useState<any[]>([]),[areas,setAreas]=useState<any[]>([]);
  const [streams,setStreams]=useState<any[]>([]);
  const [sourceId,setSourceId]=useState(''),[description,setDescription]=useState<any>(),[weekly,setWeekly]=useState<any>();
  const [partId,setPartId]=useState(''),[outcomes,setOutcomes]=useState<string[]>([]),[content,setContent]=useState<Content>(emptyContent);
  const [detailsLoading,setLoading]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [sourcesLoading,setSourcesLoading]=useState(false);
  const [dirty,setDirty]=useState(false);
  const loading=sourcesLoading||detailsLoading;
  const [attempt,setAttempt]=useState(0);
  const [grid,setGrid]=useState<{weeks:number;lessonsPerWeek:number}>({weeks:13,lessonsPerWeek:5});
  const chooseSource=(row:any)=>{
    const pacing=defaultSchemePacing(row);
    setGrid(pacing);setSourceId(row?.id||'');
    if(!row){setLoading(false);setDescription(undefined);setWeekly(undefined);setPartId('');setOutcomes([]);}
  };
  const saveInProgress=useRef(false);
  const sourceRow=(row:any)=>({classId:row.classRoomId,className:classes.find(cls=>cls.id===row.classRoomId)?.name,areaId:row.learningAreaId,areaName:areas.find(area=>area.id===row.learningAreaId)?.name});
  const visibleSources=sources.filter(row=>matchesCurriculumFilters(sourceRow(row),filters));
  const scheme=visibleSources.some(row=>row.id===sourceId)?weekly?.scheme||description?.scheme:undefined;
  const approved=new Set<string>(scheme?.planningState?.approvedEntryIds||[]);
  const sourceLabel=(row:any)=>`${areas.find(area=>area.id===row.learningAreaId)?.name||'Saved learning area'} · ${classes.find(cls=>cls.id===row.classRoomId)?.name||row.title}${row.streamId?` · ${streams.find(stream=>stream.id===row.streamId)?.name||'Saved stream'}`:' · Whole class'} · ${periodLabel(row)}`;
  useEffect(()=>{
    if(!isOpen)return;
    if(!visibleSources.some(row=>row.id===sourceId))chooseSource(visibleSources.find(row=>['DRAFT','REJECTED'].includes(row.status))||visibleSources[0]);
  },[isOpen,sources,sourceId,filters.classId,filters.areaId]);
  const curriculum=(description?.catalogue||[]).flatMap((strand:any)=>strand.subStrands.map((sub:any)=>({strand,sub})));
  const parts=(scheme?.planningState?.allocations||[]).filter((allocation:any)=>allocation.lessons>0).map((allocation:any)=>{
    const items=[allocation.subStrandId,...(allocation.combinedSubStrandIds||[])].map(id=>curriculum.find((item:any)=>item.sub.id===id)).filter(Boolean);
    return {allocation,items,label:items.map((item:any)=>`${item.strand.title} / ${item.sub.title}`).join(' + ')};
  });
  const part=parts.find((item:any)=>item.allocation.subStrandId===partId);
  const allowedOutcomes=[...new Set<string>((part?.allocation.specificLearningOutcomes?.length?part.allocation.specificLearningOutcomes:part?.items.flatMap((item:any)=>item.sub.specificLearningOutcomes)||[]).map((text:string)=>text.trim()).filter(Boolean))];
  const weeks:any[]=weekly?.weeks||[];
  const readOnly=Boolean(scheme&&!['DRAFT','REJECTED'].includes(scheme.status)&&!(scheme.status==='APPROVED'&&scheme.planningState?.approvedEntryIds));
  const readyEntries=(scheme?.entries||[]).filter((entry:any)=>!entry.archivedAt&&!approved.has(entry.id)&&isCompleteSchemeEntry(entry));
  const selectedForReview=readyEntries;
  const canSubmit=Boolean(scheme?.planningState?.allocations?.some((row:any)=>row.lessons>0)&&!readOnly&&selectedForReview.length);
  const selectPart=(id:string)=>{setPartId(id);setNotice('');};
  const partLessons=subStrandSchemeLessons(scheme?.entries||[],partId);
  const editablePartLessons=editableSubStrandLessons(weeks,partId,approved);


  useEffect(()=>{
    if(!isOpen)return;
    let live=true;const current=captureApiRequestScope();
    setSourcesLoading(true);setDirty(false);setError('');setNotice('');setSources([]);setSourceId('');setDescription(undefined);setWeekly(undefined);setStreams([]);
    Promise.all([apiService.getSchemes(),apiService.getClasses(),apiService.getLearningAreas(),apiService.getCurrentContext()]).then(async([schemes,cls,subjects,context])=>{
      if(!live||!current())return;
      if(!schemes.success||!cls.success||!subjects.success)throw new Error('The saved syllabus list could not be loaded.');
      const available=(schemes.data||[]).filter((row:any)=>row.planningState?.allocations?.some((allocation:any)=>allocation.lessons>0));
      available.sort((a:any,b:any)=>Number(b.termId===context.data?.currentTerm?.id)-Number(a.termId===context.data?.currentTerm?.id));
      const streamClasses=[...new Set<string>(available.filter((row:any)=>row.streamId).map((row:any)=>row.classRoomId))];
      const namedStreams=await Promise.all(streamClasses.map(classId=>apiService.getStreamsByClass(classId).then(result=>result.data||[]).catch(()=>[])));
      if(!live||!current())return;
      setStreams(namedStreams.flat());setSources(available);setClasses(cls.data||[]);setAreas(subjects.data||[]);
      const editable=available.find((row:any)=>['DRAFT','REJECTED'].includes(row.status)||(row.status==='APPROVED'&&row.planningState?.approvedEntryIds));
      chooseSource(editable||available[0]);
    }).catch(reason=>{if(live&&current())setError(reason.message||'Could not load saved syllabus coverage.');}).finally(()=>{if(live&&current())setSourcesLoading(false);});
    return()=>{live=false;};
  },[isOpen,attempt]);

  useEffect(()=>{
    if(!isOpen||!sourceId)return;
    let live=true;const current=captureApiRequestScope();
    setLoading(true);setError('');setNotice('');setDescription(undefined);setWeekly(undefined);setPartId('');setOutcomes([]);
    Promise.all([apiService.schemePlanning(`${sourceId}/allocations?${new URLSearchParams({weeks:String(grid.weeks),lessonsPerWeek:String(grid.lessonsPerWeek)})}`),apiService.schemePlanning(`${sourceId}/weekly?${new URLSearchParams({weeks:String(grid.weeks),lessonsPerWeek:String(grid.lessonsPerWeek)})}`)]).then(async([saved,timeline])=>{
      if(!live||!current())return;
      if(!saved.success||!timeline.success)throw new Error('The saved syllabus and scheme could not be loaded.');
      const source=saved.data.scheme;
      if(!source.planningState?.weeklyPlanningStarted&&!source.entries?.some((entry:any)=>!entry.archivedAt)&&['DRAFT','REJECTED'].includes(source.status)){
        const explicitSlots=source.planningState?.allocations?.some((row:any)=>row.slotIds?.length);
        const prepared=await apiService.schemePlanning(`${sourceId}/weekly/prepare`,{method:'POST',body:JSON.stringify({revision:source.planningState.revision,...(explicitSlots?{}:{pacing:grid})})});
        if(!live||!current())return;
        if(!prepared.success)throw new Error(prepared.message||'The syllabus lesson distribution could not be prepared.');
        saved=prepared;
        timeline=await apiService.schemePlanning(`${sourceId}/weekly?${new URLSearchParams({weeks:String(grid.weeks),lessonsPerWeek:String(grid.lessonsPerWeek)})}`);
        if(!live||!current())return;
        if(!timeline.success)throw new Error('The prepared scheme could not be loaded.');
        setSources(old=>old.map(row=>row.id===sourceId?prepared.data.scheme:row));
      }
      setDescription(saved.data);setWeekly(timeline.data);
      setPartId(saved.data.scheme.planningState?.allocations?.find((allocation:any)=>allocation.lessons>0)?.subStrandId||'');
    }).catch(reason=>{if(live&&current())setError(reason.message||'Could not load saved syllabus and scheme lesson positions.');}).finally(()=>{if(live&&current())setLoading(false);});
    return()=>{live=false;};
  },[isOpen,sourceId,grid.weeks,grid.lessonsPerWeek]);

  useEffect(()=>{
    if(!description||!partId)return;
    const allocation=description.scheme.planningState.allocations.find((row:any)=>row.subStrandId===partId);
    const selected=[partId,...(allocation?.combinedSubStrandIds||[])].map(id=>curriculum.find((item:any)=>item.sub.id===id)).filter(Boolean);
    const existing=editablePartLessons[0]||partLessons[0];
    setOutcomes((existing?.specificLearningOutcomes|| (allocation?.specificLearningOutcomes?.length?allocation.specificLearningOutcomes:selected.flatMap((item:any)=>item.sub.specificLearningOutcomes))).map((text:string)=>text.trim()).filter(Boolean));
    setContent(Object.fromEntries(Object.keys(fields).map(key=>[key,(existing?.[key]||allocation?.[key]||(key==='learningExperiences'?selected.flatMap((item:any)=>item.sub.suggestedExperiences||[]):[])).join('\n')])) as Content);
    setDirty(false);
  },[partId,description]);

  const close=()=>{if(!saveInProgress.current&&(!dirty||window.confirm('Your latest changes have not saved. Close and discard these changes?')))onClose();};
  const dialog=useDialogFocus(isOpen,close,saving);
  useEffect(()=>{
    if(!isOpen)return;
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();}};
    window.addEventListener('keydown',escape,true);
    const previous=document.body.style.overflow;document.body.style.overflow='hidden';
    return()=>{window.removeEventListener('keydown',escape,true);document.body.style.overflow=previous;};
  },[isOpen,onClose,dirty]);

  useEffect(()=>{
    if(!isOpen||!dirty)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return()=>window.removeEventListener('beforeunload',warn);
  },[isOpen,dirty]);

  const saveAutomatic=async()=>{
    if(saveInProgress.current||!scheme||!editablePartLessons.length||readOnly)return;
    const current=captureApiRequestScope();
    saveInProgress.current=true;setSaving(true);setError('');
    try{
      const response=await apiService.schemePlanning(`${sourceId}/weekly/content`,{method:'PUT',body:JSON.stringify({revision:scheme.planningState.revision,entryIds:editablePartLessons.map(entry=>entry.id),specificLearningOutcomes:outcomes,...Object.fromEntries(Object.keys(fields).map(key=>[key,content[key as keyof Content].split('\n').map(text=>text.trim()).filter(Boolean)]))})});
      if(!current())return;
      if(!response.success)throw new Error(response.message||'Could not save lesson preparation.');
      setWeekly(old=>({...old,scheme:response.data.scheme}));setSources(old=>old.map(row=>row.id===sourceId?response.data.scheme:row));
      setDirty(false);setNotice(`Preparation saved automatically for ${editablePartLessons.length} allocated lessons.`);
      try{await onSchemeCreated(response.data.scheme);}catch{/* The saved draft remains available when the list refreshes. */}
    }catch(reason:any){if(current())setError(reason.message||'Automatic saving failed. Your changes remain here; retry saving.');}
    finally{saveInProgress.current=false;setSaving(false);}
  };
  useEffect(()=>{
    if(!isOpen||!dirty||saving||loading||error||readOnly||!editablePartLessons.length)return;
    const timer=window.setTimeout(()=>{void saveAutomatic();},900);
    return()=>window.clearTimeout(timer);
  },[isOpen,dirty,saving,loading,error,content,outcomes,sourceId,partId]);

  const submitSelected=async()=>{
    if(saveInProgress.current||dirty||loading||!scheme||scheme.id!==sourceId||!canSubmit)return;
    saveInProgress.current=true;setSaving(true);setError('');setNotice('');
    try{
      const response=await apiService.schemePlanning(`${sourceId}/weekly/submit`,{method:'POST',body:JSON.stringify({revision:scheme.planningState.revision,entryIds:selectedForReview.map((entry:any)=>entry.id)})});
      const updated=response.data.scheme;
      setWeekly(old=>({...old,scheme:updated}));setSources(old=>old.map(row=>row.id===sourceId?updated:row));
      setNotice(`Submitted ${selectedForReview.length} ready lessons for school leadership review. The remaining saved lessons are retained as drafts.`);
      try{await onSchemeCreated(updated);}catch{setNotice('Your ready lessons were submitted. Refresh the schemes list after closing this modal.');}
    }catch(reason:any){setError(reason.message||'The ready lessons could not be submitted.');}
    finally{saveInProgress.current=false;setSaving(false);}
  };

  if(!isOpen)return null;
  return <div className="ui-dialog-backdrop z-[80]" onMouseDown={event=>{if(event.target===event.currentTarget)close();}}>
    <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="create-scheme-title" className="ui-dialog planning-editor max-w-5xl">
      <header className="ui-dialog-header"><div><h2 id="create-scheme-title" className="text-xl font-bold">New Scheme of Work</h2><p className="mt-1 text-sm text-on-surface-variant">Lessons are allocated automatically from your saved syllabus.</p></div><button type="button" className="ui-button" disabled={saving} onClick={close} aria-label="Close scheme creator">✕</button></header>
      {scheme&&<PlanningEditorNavigation items={[{id:'scheme-outcomes',label:'Learning focus'},{id:'scheme-content',label:'Activities'},{id:'scheme-map',label:'Review allocations'}]}/>}
      <div className="ui-dialog-body">
        {error&&<div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}<button className="ui-button ml-2" disabled={saving} onClick={()=>{if(!dirty||window.confirm('Discard unsaved changes and reload the saved plan?'))setAttempt(value=>value+1);}}>Reload saved plans</button></div>}
        {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
        <fieldset disabled={saving||dirty}><CurriculumListFilters label="Choose an assigned class and learning area" rows={[...assignments.rows,...sources.map(sourceRow)]} value={filters} onChange={setFilters}/></fieldset>
        {assignments.loading&&<p role="status" className="text-sm text-on-surface-variant">Loading assigned classes and learning areas…</p>}
        {assignments.error&&<div role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{assignments.error}<button type="button" className="ui-button ml-2" onClick={assignments.retry}>Retry assignments</button></div>}
        <label className="block text-sm font-semibold">Planned syllabus<select className="ui-field mt-2 w-full" value={sourceId} disabled={loading||saving||dirty} onChange={event=>chooseSource(sources.find(row=>row.id===event.target.value))}><option value="">Choose saved syllabus coverage</option>{visibleSources.map(row=><option key={row.id} value={row.id}>{sourceLabel(row)} · {row.planningState.coverageReviewStatus||'DRAFT'}</option>)}</select></label>
        {loading?<p role="status" className="rounded-xl bg-surface p-4 text-sm">Loading saved curriculum and scheme lessons…</p>:!visibleSources.length?<div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900"><p>No planned syllabus matches this selection. Save lesson allocations in Syllabus Planning to prepare a scheme for this class and learning area.</p>{onOpenSyllabus&&<button type="button" className="ui-button ui-button-primary mt-3" onClick={onOpenSyllabus}>Open Syllabus Planning</button>}</div>:scheme&&<>
          {readOnly&&<p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm">This scheme is awaiting review or locked. Use an editable draft, or ask leadership to return it before changing its lessons.</p>}
          <p className="text-sm text-on-surface-variant">{sourceLabel(scheme)}</p>
          <label className="block text-sm font-semibold">Strand / sub-strand from the planned syllabus<select className="ui-field mt-2 w-full" value={partId} disabled={saving||dirty||readOnly} onChange={event=>selectPart(event.target.value)}>{parts.map((item:any)=><option key={item.allocation.subStrandId} value={item.allocation.subStrandId}>{item.label||'Saved curriculum item'} · {item.allocation.lessons} lessons</option>)}</select></label>
          {part&&<p className="text-sm text-on-surface-variant"><strong>{part.allocation.lessons} lessons</strong> assigned in the syllabus · <strong>{partLessons.length}</strong> allocated automatically.</p>}
          <fieldset id="scheme-outcomes" tabIndex={-1} className="ui-editor-panel scroll-mt-4" disabled={saving||readOnly||!editablePartLessons.length}><legend className="px-1 text-sm font-semibold">Learning outcomes for this sub-strand</legend><p className="text-xs text-on-surface-variant">These outcomes apply to this sub-strand’s allocated lessons.</p>{allowedOutcomes.map(outcome=><label key={outcome} className="ui-choice"><input type="checkbox" className="mt-1" checked={outcomes.includes(outcome)} onChange={event=>{setDirty(true);setError('');setOutcomes(old=>event.target.checked?[...old,outcome]:old.filter(value=>value!==outcome));}}/><span>{outcome}</span></label>)}{!allowedOutcomes.length&&<p className="text-sm text-amber-800">This syllabus item has no published outcomes. Ask the curriculum administrator to complete it.</p>}</fieldset>
          <section id="scheme-content" tabIndex={-1} className="ui-editor-panel scroll-mt-4"><h3 className="font-bold">Learning activities & assessment</h3><p className="text-sm text-on-surface-variant">Changes save automatically to this sub-strand’s editable lessons.</p><div className="grid gap-3 sm:grid-cols-2">{Object.entries(fields).map(([key,label])=><label key={key} className="text-sm font-semibold">{label}<textarea className="ui-field mt-1 min-h-24 w-full font-normal" disabled={saving||readOnly||!editablePartLessons.length} value={content[key as keyof Content]} onChange={event=>{setDirty(true);setError('');setContent(old=>({...old,[key]:event.target.value}));}}/></label>)}</div></section>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><p role="status" aria-live="polite">{saving?'Saving draft…':dirty?'Unsaved changes':`Automatically allocated · ${editablePartLessons.length} editable lessons`}</p>{error&&dirty&&<button type="button" className="ui-button" disabled={saving} onClick={()=>{setError('');void saveAutomatic();}}>Retry saving</button>}{parts.findIndex((item:any)=>item.allocation.subStrandId===partId)<parts.length-1&&<button type="button" className="ui-button" disabled={saving||dirty} onClick={()=>selectPart(parts[parts.findIndex((item:any)=>item.allocation.subStrandId===partId)+1].allocation.subStrandId)}>Next sub-strand →</button>}</div>
          <section id="scheme-map" tabIndex={-1} aria-label="Sub-strand lesson allocations" className="space-y-2"><h3 className="font-bold">Sub-strand lesson allocations</h3>
            <p className="text-sm text-on-surface-variant">The system uses each syllabus lesson count in order. Ready lessons are included automatically when you submit for review.</p>
            <ol className="divide-y divide-outline-variant/20 rounded-xl border border-outline-variant/30 bg-white px-3">{parts.map((item:any)=>{
              const lessons=subStrandSchemeLessons(scheme.entries,item.allocation.subStrandId);
              const ready=lessons.filter((entry:any)=>isCompleteSchemeEntry(entry)&&!approved.has(entry.id)).length;
              const confirmed=lessons.filter((entry:any)=>approved.has(entry.id)).length;
              return <li key={item.allocation.subStrandId} className="flex flex-wrap items-center justify-between gap-2 py-3"><button type="button" disabled={saving||dirty} className="text-left text-sm font-semibold text-primary" onClick={()=>selectPart(item.allocation.subStrandId)}>{item.label}</button><span className="text-sm">{lessons.length}/{item.allocation.lessons} lessons allocated · {ready} ready{confirmed>0?` · ${confirmed} approved`:''}</span></li>;
            })}</ol>
          </section>
        </>}
      </div>
      <footer className="ui-dialog-footer"><p role="status" className="text-sm">{selectedForReview.length} lessons ready for review</p><div className="flex flex-wrap gap-2"><button type="button" className="ui-button" disabled={saving} onClick={close}>Done</button><button type="button" className="ui-button ui-button-primary" disabled={loading||saving||dirty||scheme?.id!==sourceId||!canSubmit} onClick={submitSelected}>{saving?'Please wait…':`Submit ready lessons for review (${selectedForReview.length})`}</button></div></footer>
    </section>
  </div>;
}
