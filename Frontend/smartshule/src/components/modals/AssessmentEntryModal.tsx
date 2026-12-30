import React, { useEffect, useRef, useState } from 'react';
import { apiService, captureApiRequestScope, MarksValidationResult } from '../../services/api';
import { Student } from '../../types';
import { useDialogFocus } from '../../hooks/useDialogFocus';
import { AssessmentImportRow, parseAssessmentCSV } from '../../utils/assessmentImport';

type AssessmentType = 'FORMATIVE' | 'SUMMATIVE';
type Entry = { score: string; performanceLevel: string; teacherRemarks: string };
interface Props {
  isOpen: boolean;
  onClose: () => void;
  onMarksUploaded?: (message?: string) => void;
  initialStudent?: Student;
  initialAssessmentType?: AssessmentType;
  initialMode?: 'entry' | 'import';
}
const levels = ['EE', 'ME', 'AE', 'BE'];
const methods = ['OBSERVATION', 'WRITTEN_TEST', 'PRACTICAL_WORK', 'PROJECT', 'PORTFOLIO', 'ORAL_QUESTIONING', 'SELF_PEER_ASSESSMENT'] as const;
const emptyEntry = (): Entry => ({score: '', performanceLevel: '', teacherRemarks: ''});
function list(response: any, label: string): any[] {
  if (!response.success || !Array.isArray(response.data)) throw new Error(response.message || `${label} could not be loaded.`);
  return response.data;
}

/** One compact entry/import flow; both paths use the same server-side preview and validation. */
export function AssessmentEntryModal({isOpen, onClose, onMarksUploaded, initialStudent, initialAssessmentType = 'SUMMATIVE', initialMode = 'entry'}: Props) {
  const [type, setType] = useState<AssessmentType>(initialAssessmentType);
  const [mode, setMode] = useState(initialMode);
  const [years, setYears] = useState<any[]>([]), [terms, setTerms] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]), [streams, setStreams] = useState<any[]>([]), [areas, setAreas] = useState<any[]>([]);
  const [strands, setStrands] = useState<any[]>([]), [subs, setSubs] = useState<any[]>([]), [learners, setLearners] = useState<any[]>([]);
  const [yearId, setYearId] = useState(''), [termId, setTermId] = useState('');
  const [classId, setClassId] = useState(initialStudent?.classroomId || (initialStudent as any)?.classRoomId || '');
  const [streamId, setStreamId] = useState(initialStudent?.streamId || ''), [areaId, setAreaId] = useState('');
  const [strandId, setStrandId] = useState(''), [subId, setSubId] = useState(''), [outcome, setOutcome] = useState('');
  const [customStrand, setCustomStrand] = useState(false), [customSubStrand, setCustomSubStrand] = useState(false);
  const [customStrandTitle, setCustomStrandTitle] = useState(''), [customSubStrandTitle, setCustomSubStrandTitle] = useState('');
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [date, setDate] = useState(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`; }), [method, setMethod] = useState<typeof methods[number]>('OBSERVATION');
  const [maxScore, setMaxScore] = useState('100'), [selectedLearner, setSelectedLearner] = useState(initialStudent?.id || '');
  const [entries, setEntries] = useState<Record<string, Entry>>({}), [importRows, setImportRows] = useState<AssessmentImportRow[]>([]);
  const [filename, setFilename] = useState(''), [search, setSearch] = useState(''), [showComments, setShowComments] = useState(false);
  const [preview, setPreview] = useState<MarksValidationResult | null>(null), [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [loadingRoster, setLoadingRoster] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null), revision = useRef(0);
  const invalidate = () => { revision.current++; setPreview(null); setReviewed(false); setMessage(''); };
  const dirty = importRows.length > 0 || (Object.values(entries) as Entry[]).some(entry => entry.score !== '' || entry.performanceLevel || entry.teacherRemarks);
  const close = () => { if (!busy && (!dirty || window.confirm('Close without saving these assessment entries?'))) onClose(); };
  const dialog = useDialogFocus(isOpen, close, busy);
  const change = (action: () => void) => {
    if (busy || (dirty && !window.confirm('Change the assessment selection and clear the current entries?'))) return;
    invalidate(); setEntries({}); setImportRows([]); setFilename(''); setError(''); action();
  };

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    let live = true; const current = captureApiRequestScope();
    apiService.getAcademicYears().then(response => { if (live && current()) { const rows = list(response, 'Academic years'); setYears(rows); setYearId(rows.find(row => row.isCurrent)?.id || rows[0]?.id || ''); } }).catch(e => { if (live && current()) setError(e.message); });
    return () => { live = false; };
  }, [isOpen]);
  useEffect(() => {
    setTerms([]); setTermId(''); if (!yearId) return;
    let live = true; const current = captureApiRequestScope();
    apiService.getTerms(yearId).then(response => { if (live && current()) { const rows = list(response, 'Terms'); setTerms(rows); setTermId(rows.find(row => row.isCurrent)?.id || rows[0]?.id || ''); } }).catch(e => { if (live && current()) setError(e.message); });
    return () => { live = false; };
  }, [yearId]);
  useEffect(() => {
    setClasses([]); if (!yearId || !termId) return;
    let live = true; const current = captureApiRequestScope();
    apiService.getClasses(undefined, {academicYearId: yearId, termId}).then(response => { if (live && current()) setClasses(list(response, 'Classes')); }).catch(e => { if (live && current()) setError(e.message); });
    return () => { live = false; };
  }, [yearId, termId]);
  useEffect(() => {
    setStreams([]); setAreas([]); setAreaId(''); setLearners([]); invalidate();
    if (!classId || !yearId || !termId) return;
    let live = true; const current = captureApiRequestScope();
    apiService.getStreamsByClass(classId, {academicYearId: yearId, termId}).then(response => { if (live && current()) setStreams(list(response, 'Streams')); }).catch(e => { if (live && current()) setError(e.message); });
    return () => { live = false; };
  }, [classId, yearId, termId]);
  useEffect(() => {
    setAreas([]); setAreaId(''); setLearners([]); setEntries({}); invalidate();
    if (!classId || !yearId || !termId) return;
    let live = true; const current = captureApiRequestScope(); setLoadingRoster(true);
    Promise.all([
      apiService.getLearningAreas({classroomId: classId, streamId: streamId || undefined, academicYearId: yearId, termId}),
      apiService.getAssessmentRoster({classroomId: classId, streamId: streamId || undefined, academicYearId: yearId, termId}),
    ]).then(([areaResponse, rosterResponse]) => {
      if (!live || !current()) return;
      setAreas(list(areaResponse, 'Learning areas')); setLearners(list(rosterResponse, 'Learners').filter(learner => learner.status === 'ACTIVE'));
    }).catch(e => { if (live && current()) setError(e.message); }).finally(() => { if (live && current()) setLoadingRoster(false); });
    return () => { live = false; };
  }, [classId, streamId, yearId, termId]);
  useEffect(() => {
    setStrands([]); setStrandId(''); setSubs([]); setSubId(''); setOutcome(''); setCustomStrand(false); setCustomSubStrand(false); setCustomStrandTitle(''); setCustomSubStrandTitle('');
    if (type !== 'FORMATIVE' || !areaId) return;
    let live = true; const current = captureApiRequestScope();
    const grade = classes.find(row => row.id === classId)?.gradeLevel;
    apiService.getStrandsByLearningArea(areaId, grade).then(response => { if (live && current()) { const rows = list(response, 'Strands'); setStrands(rows); if (!rows.length) setCustomStrand(true); } }).catch(e => { if (live && current()) { setCustomStrand(true); setError(e.message); } });
    return () => { live = false; };
  }, [areaId, type, classId, classes]);
  useEffect(() => {
    setSubs([]); setSubId(''); setOutcome(''); setLoadingSubs(Boolean(strandId)); if (!strandId) return;
    let live = true; const current = captureApiRequestScope();
    apiService.getSubStrandsByStrand(strandId).then(response => { if (live && current()) { const rows = list(response, 'Sub-strands'); setSubs(rows); setCustomSubStrand(rows.length === 0); } }).catch(e => { if (live && current()) { setCustomSubStrand(true); setError(e.message); } }).finally(() => { if (live && current()) setLoadingSubs(false); });
    return () => { live = false; };
  }, [strandId]);

  const formative = type === 'FORMATIVE';
  const strandReady = customStrand ? Boolean(customStrandTitle.trim()) : Boolean(strandId);
  const subStrandReady = customSubStrand || customStrand || subs.length === 0 ? Boolean(customSubStrandTitle.trim()) : Boolean(subId);
  const scopeReady = Boolean(yearId && termId && classId && areaId && date && Number(maxScore) > 0 && (!formative || (strandReady && subStrandReady && !loadingSubs && outcome.trim())));
  const selected = learners.filter(learner => !selectedLearner || learner.id === selectedLearner);
  const rows: AssessmentImportRow[] = mode === 'import' ? importRows : selected.flatMap(learner => {
    const entry = entries[learner.id];
    return entry && (entry.score !== '' || entry.performanceLevel) ? [{admissionNumber: learner.admissionNumber || learner.admNo, learnerName: learner.fullName || learner.name, ...entry}] : [];
  });
  const payload = (formativeSubId = subId) => ({academicYearId: yearId, termId, classRoomId: classId, streamId: streamId || undefined, learningAreaId: areaId, maxScore: Number(maxScore), assessmentType: type, assessmentDate: date, ...(formative ? {subStrandId: formativeSubId, specificOutcomeTested: outcome.trim(), assessmentMethod: method} : {}), rows});
  const createCustomCurriculumContext = async () => {
    if (!formative) return '';
    const grade = classes.find(row => row.id === classId)?.gradeLevel || '';
    let targetStrandId = strandId;
    if (customStrand || !targetStrandId) {
      const title = customStrandTitle.trim();
      const response = await apiService.createStrand({learningAreaId: areaId, gradeLevel: grade, code: title.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'CUSTOM', title});
      if (!response.success || !response.data?.id) throw new Error(response.message || 'Could not save the typed strand.');
      targetStrandId = response.data.id;
    }
    let targetSubId = subId;
    if (customSubStrand || customStrand || !targetSubId) {
      const title = customSubStrandTitle.trim();
      const response = await apiService.createSubStrand({strandId: targetStrandId, code: title.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'CUSTOM', title, specificLearningOutcomes: outcome.trim() ? [outcome.trim()] : []});
      if (!response.success || !response.data?.id) throw new Error(response.message || 'Could not save the typed sub-strand.');
      targetSubId = response.data.id;
      setSubId(targetSubId); setCustomSubStrand(false);
    }
    return targetSubId;
  };
  async function validate() {
    setError(''); setMessage(''); setBusy(true); const version = revision.current, current = captureApiRequestScope();
    try { const formativeSubId = await createCustomCurriculumContext(); const response = await apiService.validateMarksUpload(payload(formativeSubId)); if (version !== revision.current || !current()) return; if (!response.success || !response.data) throw new Error(response.message || 'Validation failed.'); setPreview(response.data); setReviewed(false); }
    catch (e: any) { if (current()) setError(e.message); } finally { setBusy(false); }
  }
  async function save() {
    if (!preview || preview.invalidRows || !reviewed) return;
    setBusy(true); setError(''); const current = captureApiRequestScope();
    try {
      const response = await apiService.commitMarksUpload(payload());
      if (!current()) return;
      if (!response.success || !response.data) throw new Error(response.message || 'Assessments could not be saved.');
      setEntries({}); setImportRows([]); setFilename(''); setPreview(null); setReviewed(false);
      setMessage(response.data.message); onMarksUploaded?.(response.data.message);
    } catch (e: any) { if (current()) { setError(e.message); setPreview(null); setReviewed(false); } } finally { setBusy(false); }
  }
  async function readFile(file?: File) {
    if (!file) return; invalidate(); setImportRows([]); setFilename(''); setError(''); const version = revision.current;
    try { if (!file.name.toLowerCase().endsWith('.csv') || file.size > 2 * 1024 * 1024) throw new Error('Choose a CSV file smaller than 2 MB. Export Excel sheets as CSV first.'); const parsed = parseAssessmentCSV(await file.text()); if (version !== revision.current) return; setImportRows(parsed); setFilename(file.name); }
    catch (e: any) { if (version === revision.current) setError(e.message); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  }
  function downloadTemplate() {
    const escape = (value: string) => '"' + value.replace(/"/g, '""') + '"';
    const header = ['Admission Number','Learner Name','Score','Max Score','Performance Level','Teacher Remarks'];
    const content = [header, ...learners.map(learner => [learner.admissionNumber || learner.admNo, learner.fullName || learner.name || '', '', maxScore, '', ''])].map(row => row.map(value => escape(String(value ?? ''))).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + content], {type: 'text/csv;charset=utf-8'}));
    const link = document.createElement('a'); link.href = url; link.download = `${type.toLowerCase()}-assessment-template.csv`; link.click(); URL.revokeObjectURL(url);
  }
  const selectField = (label: string, value: string, options: any[], onChange: (id: string) => void, placeholder: string, disabled = false) => <label className="text-xs font-semibold">{label}<select className="ui-field mt-1 w-full" value={value} disabled={busy || disabled} onChange={e => change(() => onChange(e.target.value))}><option value="">{placeholder}</option>{options.map(row => <option key={row.id} value={row.id}>{row.name || row.title}</option>)}</select></label>;
  if (!isOpen) return null;
  return <div className="ui-dialog-backdrop z-[70]"><section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="assessment-entry-title" className="ui-dialog max-w-4xl">
    <header className="ui-dialog-header bg-primary text-white"><div><h2 id="assessment-entry-title" className="text-lg font-bold text-white">Record {formative ? 'formative' : 'summative'} assessments</h2><p className="mt-1 text-xs text-rose-100">{formative ? 'Choose a curriculum outcome, then enter a level or score.' : 'Enter class scores or import a completed CSV template.'}</p></div><button type="button" className="ui-button" onClick={close} disabled={busy} aria-label="Close assessment entry">Close</button></header>
    <div className="ui-dialog-body space-y-4">
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      {message && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{message}</p>}
      <fieldset disabled={busy} className="space-y-3">
        <details className="rounded-lg border border-outline-variant p-3"><summary className="cursor-pointer text-sm font-semibold">Academic period: {years.find(row=>row.id===yearId)?.name || 'Choose year'} · {terms.find(row=>row.id===termId)?.name || 'Choose term'}</summary><div className="mt-3 grid gap-3 sm:grid-cols-3">{selectField('Assessment',type,[{id:'FORMATIVE',name:'Formative'},{id:'SUMMATIVE',name:'Summative'}],id=>{if(id)setType(id as AssessmentType);},'Choose type')}{selectField('Academic year',yearId,years,id=>{setYearId(id);setClassId('');setStreamId('');},'Choose year')}{selectField('Term',termId,terms,id=>{setTermId(id);setClassId('');setStreamId('');},'Choose term',!yearId)}</div></details>
        <div className="grid gap-3 sm:grid-cols-3">{selectField('Class',classId,classes,id=>{setClassId(id);setStreamId('');setSelectedLearner('');},'Choose class',!termId)}{selectField('Stream',streamId,streams,id=>{setStreamId(id);setSelectedLearner('');},'Whole class',!classId)}{selectField('Learning area',areaId,areas,setAreaId,'Choose learning area',!classId)}</div>
        {formative && <><div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-semibold">Strand
            {strands.length > 0 && !customStrand ? <select className="ui-field mt-1 w-full" value={strandId} disabled={!areaId} onChange={e=>change(()=>{if(e.target.value==='__custom__'){setCustomStrand(true);setCustomSubStrand(true);setCustomStrandTitle('');setCustomSubStrandTitle('');setStrandId('');setSubId('');}else{setStrandId(e.target.value);setSubId('');setCustomSubStrand(false);}})}><option value="">Choose strand</option>{strands.map(row=><option key={row.id} value={row.id}>{row.title}</option>)}<option value="__custom__">+ Type a strand</option></select> : <><input className="ui-field mt-1 w-full" value={customStrandTitle} disabled={!areaId} onChange={e=>{invalidate();setCustomStrandTitle(e.target.value);}} placeholder={areaId ? 'Type a strand' : 'Choose a learning area first'}/>{strands.length > 0 && <button type="button" className="mt-1 text-xs font-semibold text-primary" onClick={()=>{setCustomStrand(false);setCustomStrandTitle('');}}>Choose from strand list</button>}</>}
          </label>
          <label className="block text-xs font-semibold">Sub-strand
            {loadingSubs ? <span className="mt-1 block rounded-lg border border-outline-variant p-2.5 text-xs text-on-surface-variant">Loading sub-strands…</span> : subs.length > 0 && !customSubStrand && !customStrand ? <select className="ui-field mt-1 w-full" value={subId} disabled={!strandId} onChange={e=>change(()=>{if(e.target.value==='__custom__'){setCustomSubStrand(true);setCustomSubStrandTitle('');setSubId('');}else{setSubId(e.target.value);setOutcome('');}})}><option value="">Choose sub-strand</option>{subs.map(row=><option key={row.id} value={row.id}>{row.title}</option>)}<option value="__custom__">+ Type a sub-strand</option></select> : <input className="ui-field mt-1 w-full" value={customSubStrandTitle} disabled={!areaId || (!strandId && !customStrandTitle.trim())} onChange={e=>{invalidate();setCustomSubStrandTitle(e.target.value);}} placeholder="Type a sub-strand"/>}
            {subs.length > 0 && customSubStrand && !customStrand && <button type="button" className="mt-1 text-xs font-semibold text-primary" onClick={()=>{setCustomSubStrand(false);setCustomSubStrandTitle('');}}>Choose from sub-strand list</button>}
          </label>
        </div><label className="block text-xs font-semibold">Learning outcome<input className="ui-field mt-1 w-full" list="assessment-outcomes" value={outcome} onChange={e=>{invalidate();setOutcome(e.target.value);}} placeholder="Choose or enter the outcome assessed"/><datalist id="assessment-outcomes">{(subs.find(row=>row.id===subId)?.specificLearningOutcomes || []).map((text: string)=><option key={text} value={text}/>)}</datalist></label></>}
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold">Assessment date<input className="ui-field mt-1 w-full" type="date" value={date} onChange={e=>change(()=>setDate(e.target.value))}/></label><label className="text-xs font-semibold">Maximum score<input className="ui-field mt-1 w-full" type="number" min="0.01" step="any" value={maxScore} onChange={e=>{invalidate();setMaxScore(e.target.value);}}/></label></div>
        {formative && <details className="rounded-lg border border-outline-variant p-3"><summary className="cursor-pointer text-sm font-semibold">Assessment method</summary><select aria-label="Assessment method" className="ui-field mt-2 w-full" value={method} onChange={e=>{invalidate();setMethod(e.target.value as typeof method);}}>{methods.map(value=><option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}</select></details>}
        <div role="group" aria-label="Assessment entry method" className="flex gap-2"><button type="button" className={`ui-button ${mode==='entry'?'ui-button-primary':'ui-button-secondary'}`} aria-pressed={mode==='entry'} onClick={()=>{invalidate();setMode('entry');}}>Enter results</button><button type="button" className={`ui-button ${mode==='import'?'ui-button-primary':'ui-button-secondary'}`} aria-pressed={mode==='import'} onClick={()=>{invalidate();setMode('import');}}>Import CSV</button></div>
        {mode==='import' ? <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4 space-y-3"><p className="text-sm">Download the class template, fill it in Excel, then save and upload it as CSV. {formative ? 'Enter EE, ME, AE or BE, or a numeric score.' : 'Enter a score for each assessed learner.'} Blank results are skipped.</p><div className="flex flex-wrap gap-2"><button type="button" className="ui-button ui-button-secondary" disabled={loadingRoster || !learners.length} onClick={downloadTemplate}>Download template</button><label className="ui-button ui-button-primary cursor-pointer">Choose CSV<input ref={fileRef} aria-label="Import assessment CSV" type="file" accept=".csv,text/csv" className="sr-only" disabled={!scopeReady || busy} onChange={e=>void readFile(e.target.files?.[0])}/></label></div>{filename && <p className="text-sm">{filename} · {importRows.length} learner rows</p>}</div> : <>
          <div className="flex flex-wrap items-end gap-3"><label className="min-w-48 flex-1 text-xs font-semibold">Learners<select className="ui-field mt-1 w-full" value={selectedLearner} onChange={e=>{invalidate();setSelectedLearner(e.target.value);}}><option value="">Whole class</option>{learners.map(learner=><option key={learner.id} value={learner.id}>{learner.fullName || learner.name}</option>)}</select></label><label className="flex-1 text-xs font-semibold">Search<input className="ui-field mt-1 w-full" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name or admission number"/></label><label className="flex items-center gap-2 py-2 text-sm"><input type="checkbox" checked={showComments} onChange={e=>setShowComments(e.target.checked)}/>Comments</label></div>
          {loadingRoster ? <p role="status" className="text-sm">Loading learners…</p> : <div className="ui-table-scroll"><table className="w-full text-sm"><thead><tr><th className="p-2 text-left">Learner</th><th className="p-2">Score</th>{formative && <th className="p-2">Level</th>}{showComments && <th className="p-2">Comment</th>}</tr></thead><tbody>{selected.filter(learner=>(`${learner.fullName || learner.name} ${learner.admissionNumber || learner.admNo}`).toLowerCase().includes(search.toLowerCase())).map(learner=>{const entry=entries[learner.id] || emptyEntry();const update=(field:keyof Entry,value:string)=>{invalidate();setEntries(previous=>({...previous,[learner.id]:{...(previous[learner.id] || emptyEntry()),[field]:value}}));};return <tr key={learner.id} className="border-t border-outline-variant"><td className="p-2"><strong>{learner.fullName || learner.name}</strong><small className="block text-on-surface-variant">{learner.admissionNumber || learner.admNo}</small></td><td className="p-2"><input aria-label={`Score for ${learner.fullName || learner.name}`} className="ui-field w-24" type="number" min="0" max={maxScore} step="any" value={entry.score} onChange={e=>update('score',e.target.value)}/></td>{formative && <td className="p-2"><select aria-label={`Level for ${learner.fullName || learner.name}`} className="ui-field" value={entry.performanceLevel} onChange={e=>update('performanceLevel',e.target.value)}><option value="">Unassessed</option>{levels.map(level=><option key={level}>{level}</option>)}</select></td>}{showComments && <td className="p-2"><input aria-label={`Comment for ${learner.fullName || learner.name}`} className="ui-field" value={entry.teacherRemarks} onChange={e=>update('teacherRemarks',e.target.value)}/></td>}</tr>;})}</tbody></table>{!learners.length && <p className="p-4 text-sm text-on-surface-variant">Choose a class and stream to load enrolled learners.</p>}</div>}
        </>}
      </fieldset>
      {preview && <section aria-label="Assessment import preview" className="rounded-lg border border-outline-variant p-3 space-y-3"><p className="text-sm font-semibold">{preview.validRows} ready · {preview.missingRows} blank · {preview.unchangedRows || 0} already saved · {preview.invalidRows} errors · {preview.updatesCount} existing results to update</p><div className="ui-table-scroll max-h-64 overflow-y-auto"><table className="w-full text-sm"><thead><tr><th className="p-2 text-left">Learner</th><th className="p-2">Result</th><th className="p-2 text-left">Review</th></tr></thead><tbody>{preview.previewRows.map(row=><tr key={row.rowNumber} className="border-t border-outline-variant"><td className="p-2">{row.learnerName || row.admissionNumber}<small className="block">{row.admissionNumber}</small></td><td className="p-2">{row.score === undefined ? row.performanceLevel || '—' : `${row.score}/${row.maxScore} · ${row.performanceLevel}`}</td><td className={`p-2 ${row.status==='INVALID'?'text-red-800':''}`}>{row.error || row.note || (row.action==='UPDATE'?'Update existing result':'New assessment')}</td></tr>)}</tbody></table></div><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={reviewed} disabled={busy || preview.invalidRows>0} onChange={e=>setReviewed(e.target.checked)}/>I reviewed the learners, results and any updates to existing assessments.</label></section>}
    </div>
    <footer className="ui-dialog-footer flex flex-wrap justify-end gap-2"><button type="button" className="ui-button ui-button-secondary" disabled={busy} onClick={close}>Cancel</button><button type="button" className="ui-button ui-button-secondary" disabled={busy || loadingRoster || !scopeReady || !rows.length} onClick={()=>void validate()}>{busy?'Working…':'Preview & validate'}</button><button type="button" className="ui-button ui-button-primary" disabled={busy || !preview || preview.invalidRows>0 || !preview.validRows || !reviewed} onClick={()=>void save()}>Save {formative?'formative drafts':'summative results'}</button></footer>
  </section></div>;
}
