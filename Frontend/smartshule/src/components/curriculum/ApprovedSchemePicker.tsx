import {CurriculumListFilters} from './CurriculumListFilters';
import {useCurriculumListFilters} from '../../hooks/useCurriculumListFilters';
import {matchesCurriculumFilters} from '../../utils/curriculumListFilters';
import {useAuth} from '../../context/AuthContext';
import React, { useEffect, useRef, useState } from 'react';
import { apiService } from '../../services/api';
import { SchemeOfWork, ClassRoom, BackendLearningArea, LessonPlanSourceEntry } from '../../types';
import { isApprovedSchemeEntry } from '../../utils/curriculumPermissions';
import {subStrandSchemeLessons} from '../../utils/schemeLessonPacing';

interface Props {
  onSelect: (source: LessonPlanSourceEntry) => void;
  onOpenSchemes?: () => void;
}

const periodLabel = (scheme: SchemeOfWork) => {
  const year = scheme.academicYearId.match(/\d{4}/)?.[0];
  const term = scheme.termId.match(/(?:term|t)[-_ ]?(?:\d{4}[-_]?)?([1-3])$/i)?.[1];
  return [term ? `Term ${term}` : 'Academic term', year].filter(Boolean).join(' · ');
};

export function ApprovedSchemePicker({ onSelect, onOpenSchemes }: Props) {
  const {user}=useAuth();
  const {filters,setFilters}=useCurriculumListFilters(user);
  const filterRow=(scheme:SchemeOfWork)=>({classId:scheme.classRoomId,areaId:scheme.learningAreaId,className:classes.find(row=>row.id===scheme.classRoomId)?.name,areaName:areas.find(row=>row.id===scheme.learningAreaId)?.name});
  const [schemes, setSchemes] = useState<SchemeOfWork[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [areas, setAreas] = useState<BackendLearningArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [schedule, setSchedule] = useState<any>();
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [search, setSearch] = useState('');
  const [subStrand, setSubStrand] = useState('');
  const [reload, setReload] = useState(0);
  const [entryId,setEntryId]=useState(''),[periodId,setPeriodId]=useState('');
  const generation = useRef(0);
  const selectedActions=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(entryId)selectedActions.current?.scrollIntoView({block:'nearest',inline:'nearest'});
  },[entryId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError('');
    Promise.all([
      apiService.getSchemes(),
      apiService.getClasses().catch(() => null),
      apiService.getLearningAreas().catch(() => null),
    ]).then(([plans, classOptions, areaOptions]) => {
      if (cancelled) return;
      if (!plans.success || !Array.isArray(plans.data)) throw new Error('Approved schemes could not be loaded.');
      setSchemes(plans.data.filter(scheme => scheme.entries?.some(entry => isApprovedSchemeEntry(scheme, entry))));
      setClasses(classOptions?.data || []); setAreas(areaOptions?.data || []);
    }).catch(err => { if (!cancelled) setError(err.message || 'Approved schemes could not be loaded.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; generation.current++; };
  }, [reload]);

  const chooseScheme = async (scheme: SchemeOfWork) => {
    const request = ++generation.current;
    setSelectedId(scheme.id); setEntryId(''); setPeriodId(''); setSchedule(undefined); setSubStrand(''); setSessionError(''); setLoadingSessions(true);
    const query = new URLSearchParams({ academicYearId: scheme.academicYearId, termId: scheme.termId }).toString();
    try {
      // Read the current timetable and approval scope again; never trust stale list dates.
      const result = await apiService.schemePlanning(`${scheme.id}/weekly?${query}`);
      if (!result.success || !result.data?.scheme || !Array.isArray(result.data.weeks)) throw new Error('Approved teaching sessions could not be loaded.');
      if (generation.current === request) setSchedule(result.data);
    } catch (err: any) { if (generation.current === request) setSessionError(err.message || 'Approved teaching sessions could not be loaded.'); }
    finally { if (generation.current === request) setLoadingSessions(false); }
  };

  const current = schemes.find(scheme => scheme.id === selectedId);
  const sessions: any[] = schedule?.weeks?.flatMap((week: any) => week.lessons || []).filter((session: any) =>
    session.entry && isApprovedSchemeEntry(schedule.scheme, session.entry)) || [];
  const visible = schemes.filter(scheme => matchesCurriculumFilters(filterRow(scheme),filters) && [scheme.title, classes.find(row => row.id === scheme.classRoomId)?.name, areas.find(row => row.id === scheme.learningAreaId)?.name, periodLabel(scheme), ...scheme.entries.filter(entry => isApprovedSchemeEntry(scheme, entry)).map(entry => entry.subStrandTitle)].join(' ').toLowerCase().includes(search.trim().toLowerCase()));

  const chosenSession=sessions.find(session=>session.entry.id===entryId);
  const actualPeriods:any[]=schedule?.timetableSlots||[];
  const chosenPeriod=actualPeriods.find(period=>period.id===periodId);
  const sessionProgress=(session:any)=>{
    const entries=subStrandSchemeLessons(schedule?.scheme?.entries||[],session.entry.subStrandId);
    const index=entries.findIndex(entry=>entry.id===session.entry.id);
    return index>=0?`Sub-strand lesson ${index+1} of ${entries.length}`:'';
  };
  const selectSession = () => {
    const session=chosenSession,period=chosenPeriod;
    if(!session)return;
    const scheme = schedule.scheme as SchemeOfWork;
    if (session.lessonPlan || !isApprovedSchemeEntry(scheme, session.entry)) return;
    onSelect({
      ...session.entry,
      schemeOfWorkEntryId: session.entry.id,
      classRoomId: scheme.classRoomId,
      streamId: scheme.streamId,
      learningAreaId: scheme.learningAreaId,
      academicYearId: scheme.academicYearId,
      termId: scheme.termId,
      lessonDate: period?.date||schedule.termStartDate||'',
      lessonTime: period?`${period.startTime}-${period.endTime}`:'',
      weekNumber: scheme.planningState?.pacing ? session.entry.weekNumber : period?.weekNumber||session.weekNumber,
      lessonNumber: scheme.planningState?.pacing ? session.entry.lessonNumber : period?.lessonNumber||session.lessonNumber,
      className: schedule.className,
      streamName: schedule.streamName,
      learningAreaName: schedule.learningAreaName,
      schemeTitle: scheme.title,
    });
  };

  return <section aria-label="Approved scheme picker" className="space-y-5">
    <div><h3 className="text-lg font-bold text-on-surface">Choose an approved scheme</h3><p className="mt-1 text-sm text-on-surface-variant">Choose the scheme and session for your lesson plan.</p></div>
    <CurriculumListFilters rows={schemes.map(filterRow)} value={filters} onChange={next=>{setFilters(next);setSelectedId('');setSchedule(undefined);setEntryId('');setPeriodId('');generation.current++;}} label="Filter approved schemes" />
    {loading ? <p role="status" className="text-sm">Loading approved schemes…</p> : error ? <div role="alert" className="rounded-xl bg-error-container p-4 text-sm text-on-error-container">{error}<button type="button" className="ui-button mt-3" onClick={() => setReload(value => value + 1)}>Retry approved schemes</button></div> : !schemes.length ? <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 text-sm"><p>No approved scheme sessions are available yet. Submit completed scheme sessions for school leadership approval first.</p>{onOpenSchemes && <button type="button" className="ui-button mt-3" onClick={onOpenSchemes}>Open Schemes of Work</button>}</div> : <>
      <label className="block text-xs font-semibold text-on-surface-variant">Find a scheme<input aria-label="Search approved schemes" className="ui-field mt-1" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search scheme, class, learning area or sub-strand" /></label>
      <div className="grid gap-3 sm:grid-cols-2">{visible.map(scheme => <button type="button" key={scheme.id} aria-pressed={selectedId === scheme.id} className="min-h-11 rounded-xl border border-outline-variant bg-white p-4 text-left transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary/5" onClick={() => chooseScheme(scheme)}>
        <strong className="block text-sm text-primary">{scheme.title}</strong>
        <p className="mt-1 text-sm text-on-surface">{classes.find(row => row.id === scheme.classRoomId)?.name || 'Assigned class'} · {areas.find(row => row.id === scheme.learningAreaId)?.name || 'Scheme learning area'}</p>
        <p className="mt-2 text-xs text-on-surface-variant">{periodLabel(scheme)} · {scheme.entries.filter(entry => isApprovedSchemeEntry(scheme, entry)).length} approved scheme entries</p>
      </button>)}</div>
      {!visible.length && <p className="text-sm text-on-surface-variant">No approved schemes match your search.</p>}
      {current && <section aria-label="Approved teaching sessions" className="ui-editor-panel">
        <h4 className="font-bold">{schedule?.learningAreaName || current.title} · Approved teaching sessions</h4><p className="text-xs text-on-surface-variant">Select a lesson, then continue to its plan. You can set the teaching date and time in the editor.</p>
        {loadingSessions ? <p role="status" className="text-sm">Loading current teaching sessions…</p> : sessionError ? <div role="alert" className="text-sm text-on-error-container">{sessionError}<button type="button" className="ui-button mt-2" onClick={() => chooseScheme(current)}>Retry teaching sessions</button></div> : !sessions.length ? <p className="text-sm text-on-surface-variant">No approved scheme lessons are available. Open the scheme to review its approval status.</p> : <>
          <p className="text-xs text-on-surface-variant">{schedule?.className} {schedule?.streamName ? `· ${schedule.streamName}` : ''}</p>
          <label className="block text-xs font-semibold text-on-surface-variant">Sub-strand<select aria-label="Approved session sub-strand" className="ui-field mt-1" value={subStrand} onChange={event => setSubStrand(event.target.value)}><option value="">All approved sub-strands</option>{Array.from(new Set<string>(sessions.map(session => session.entry.subStrandId || session.entry.subStrandTitle))).map(id => <option key={id} value={id}>{sessions.find(session => (session.entry.subStrandId || session.entry.subStrandTitle) === id)?.entry.subStrandTitle}</option>)}</select></label>
          <div className="grid items-start gap-3 sm:grid-cols-2">{sessions.filter(session => !subStrand || (session.entry.subStrandId || session.entry.subStrandTitle) === subStrand).map(session => <div key={session.entry.id} className={`overflow-hidden rounded-xl border bg-white ${session.entry.id===entryId?'border-primary':'border-outline-variant'}`}>
            <button type="button" disabled={Boolean(session.lessonPlan)} aria-pressed={session.entry.id===entryId} className="min-h-11 w-full p-3 text-left hover:bg-primary/5 aria-pressed:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60" onClick={() => {setEntryId(session.entry.id);setPeriodId('');}}>
              <strong className="text-sm text-primary">{session.entry.subStrandTitle}</strong><p className="mt-1 text-xs text-on-surface-variant">{session.entry.strandTitle}</p><p className="mt-2 text-sm">Scheme Week {session.weekNumber} · Lesson {session.lessonNumber}</p><p className="mt-1 text-xs text-on-surface-variant">{sessionProgress(session)}</p><span className="mt-3 block text-xs font-semibold">{session.lessonPlan ? 'Lesson plan already exists' : session.entry.id===entryId ? 'Selected scheme content' : 'Select scheme content'}</span>
            </button>
            {session.entry.id===entryId&&chosenSession&&!session.lessonPlan&&<div ref={selectedActions} className="space-y-3 border-t border-outline-variant/30 p-3" aria-label="Selected lesson actions">
              <button type="button" className="ui-button ui-button-primary w-full" onClick={selectSession}>Continue with this lesson →</button>
              {actualPeriods.length>0&&<details><summary className="cursor-pointer text-xs font-semibold text-on-surface-variant">Suggested timetable period (optional)</summary><label className="mt-2 block text-sm">Teaching date and period<select className="ui-field mt-1 w-full" value={periodId} onChange={event=>setPeriodId(event.target.value)}><option value="">Enter details in the lesson plan</option>{actualPeriods.map(period=><option key={period.id} value={period.id}>{period.date} · {period.startTime}–{period.endTime}</option>)}</select></label></details>}
            </div>}
          </div>)}</div>
        </>}
      </section>}
    </>}
  </section>;
}
