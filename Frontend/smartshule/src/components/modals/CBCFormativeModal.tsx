import {CBC_CORE_COMPETENCIES,CBC_CORE_VALUES} from '../../utils/assessmentOptions';
import React, { useState, useEffect } from 'react';
import { Student, CBCRubric, LearningArea, AssessmentRecord, BackendStrand, BackendSubStrand } from '../../types';
import { apiService,captureApiRequestScope } from '../../services/api';
import { matchGradeLevels } from '../../utils/formatters';

interface CBCFormativeModalProps {
  isOpen: boolean;
  onClose: () => void | Promise<void>;
  students: Student[];
  initialStudent?: Student;
  learningAreas?: LearningArea[];
  onSave?: (record: Omit<AssessmentRecord, 'id' | 'date'>) => void | Promise<void>;
  onSaveAssessment?: (record: Omit<AssessmentRecord, 'id' | 'date'>) => void | Promise<void>;
}

export const CBCFormativeModal: React.FC<CBCFormativeModalProps> = ({
  isOpen,
  onClose,
  students = [],
  initialStudent,
  learningAreas = [],
  onSave,
  onSaveAssessment,
}) => {
  const [studentId, setStudentId] = useState<string>(
    initialStudent?.id || (students && students.length > 0 ? students[0].id : '')
  );
  
  const currentStudent = students.find((s) => s.id === studentId) || initialStudent || students[0];
  const studentGradeFormat = currentStudent?.gradeLevel || currentStudent?.grade?.toUpperCase().replace(' ', '_') || '';

  const [remoteAreas,setRemoteAreas]=useState<LearningArea[]>([]),[areaError,setAreaError]=useState('');
  const availableLearningAreas = learningAreas.length?learningAreas:remoteAreas;
  const [learningAreaId, setLearningAreaId] = useState<string>('');
  
  const [strands, setStrands] = useState<BackendStrand[]>([]);
  const [strandId, setStrandId] = useState('');
  const [strandTitle, setStrandTitle] = useState('');
  const [isCustomStrand, setIsCustomStrand] = useState(false);
  const [customStrandTitle, setCustomStrandTitle] = useState('');
  
  const [subStrands, setSubStrands] = useState<BackendSubStrand[]>([]);
  const [subStrandId, setSubStrandId] = useState('');
  const [subStrandTitle, setSubStrandTitle] = useState('');
  const [isCustomSubStrand, setIsCustomSubStrand] = useState(false);
  const [customSubStrandTitle, setCustomSubStrandTitle] = useState('');
  
  const [loadingStrands, setLoadingStrands] = useState(false);
  const [rating, setRating] = useState<CBCRubric>('ME');
  const [evidence, setEvidence] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving,setSaving]=useState(false),[saveError,setSaveError]=useState('');
  const [assessmentDate,setAssessmentDate]=useState(new Date().toISOString().slice(0,10)),[assessmentMethod,setAssessmentMethod]=useState('OBSERVATION'),[specificOutcome,setSpecificOutcome]=useState('');
  const [competencies,setCompetencies]=useState<string[]>([]),[values,setValues]=useState<string[]>([]),[rawScore,setRawScore]=useState(''),[maxScore,setMaxScore]=useState('');
  const [activity,setActivity]=useState(''),[improvement,setImprovement]=useState(''),[recommendations,setRecommendations]=useState('');

  useEffect(()=>{if(isOpen){setSaveError('');setSaved(false);setActivity('');setImprovement('');setRecommendations('');setEvidence('');setSpecificOutcome('');setCompetencies([]);setValues([]);setRawScore('');setMaxScore('');}},[isOpen,initialStudent?.id]);
  useEffect(() => {
    if (initialStudent) {
      setStudentId(initialStudent.id);
    } else if (students && students.length > 0 && !studentId) {
      setStudentId(students[0].id);
    }
  }, [initialStudent, students, isOpen]);

  useEffect(() => {
    if (availableLearningAreas.length > 0 && !learningAreaId) {
      setLearningAreaId(availableLearningAreas[0].id);
    }
  }, [availableLearningAreas, learningAreaId]);

  useEffect(()=>{
    if(!isOpen||learningAreas.length)return;let live=true;const scope=captureApiRequestScope();setRemoteAreas([]);setLearningAreaId('');setAreaError('');
    apiService.getLearningAreas({gradeLevel:studentGradeFormat,classroomId:currentStudent?.classroomId,streamId:currentStudent?.streamId}).then(result=>{if(live&&scope())setRemoteAreas((result.data||[]).map(area=>({...area,code:area.code||''})));}).catch(error=>{if(live&&scope())setAreaError(error.message||'Learning areas could not be loaded.');});return()=>{live=false;};
  },[isOpen,learningAreas.length,currentStudent?.id,currentStudent?.classroomId,currentStudent?.streamId,studentGradeFormat]);

  // SMART DB FETCHING: Fetch and match Strands by Grade and Learning Area
  useEffect(() => {
    if (!isOpen || !learningAreaId) {
      setStrands([]);
      setStrandId('');
      setStrandTitle('');
      return;
    }

    let live=true;const scope=captureApiRequestScope();
    setLoadingStrands(true);
    apiService.getStrandsByLearningArea(learningAreaId, studentGradeFormat)
      .then(res => {
        if(!live||!scope())return;
        if (res.success && res.data && res.data.length > 0) {
          const matchingStrands = res.data.filter(s => !s.gradeLevel || matchGradeLevels(s.gradeLevel, studentGradeFormat));
          const effectiveStrands = matchingStrands.length > 0 ? matchingStrands : res.data;

          const seen = new Set<string>();
          const uniqueStrands: BackendStrand[] = [];
          for (const s of effectiveStrands) {
            const k = (s.title || '').trim().toLowerCase();
            if (!k || seen.has(k)) continue;
            seen.add(k);
            uniqueStrands.push(s);
          }
          setStrands(uniqueStrands);
          
          if (uniqueStrands.length > 0) {
            setStrandId(uniqueStrands[0].id);
            setStrandTitle(uniqueStrands[0].title);
            setIsCustomStrand(false);
          } else {
            setIsCustomStrand(true);
          }
        } else {
          setStrands([]);
          setStrandId('');
          setStrandTitle('');
          setIsCustomStrand(true);
        }
      })
      .catch(() => {
        if(!live||!scope())return;
        setStrands([]);
        setStrandId('');
        setStrandTitle('');
        setIsCustomStrand(true);
      })
      .finally(() => {if(live&&scope())setLoadingStrands(false);});
    return()=>{live=false;};
  }, [learningAreaId, studentGradeFormat, isOpen]);

  useEffect(() => {
    if (!strandId || !isOpen || isCustomStrand) {
      setSubStrands([]);
      setSubStrandId('');
      setSubStrandTitle('');
      if (isCustomStrand) setIsCustomSubStrand(true);
      return;
    }

    let live=true;const scope=captureApiRequestScope();
    apiService.getSubStrandsByStrand(strandId)
      .then(res => {
        if(!live||!scope())return;
        if (res.success && res.data && res.data.length > 0) {
          const seen = new Set<string>();
          const uniqueSubs: BackendSubStrand[] = [];
          for (const sub of res.data) {
            const sk = (sub.title || '').trim().toLowerCase();
            if (!sk || seen.has(sk)) continue;
            seen.add(sk);
            uniqueSubs.push(sub);
          }
          setSubStrands(uniqueSubs);
          if (uniqueSubs.length > 0) {
            setSubStrandId(uniqueSubs[0].id);
            setSubStrandTitle(uniqueSubs[0].title);
            setIsCustomSubStrand(false);
          } else {
            setIsCustomSubStrand(true);
          }
        } else {
          setSubStrands([]);
          setSubStrandId('');
          setSubStrandTitle('');
          setIsCustomSubStrand(true);
        }
      })
      .catch(() => {
        if(!live||!scope())return;
        setSubStrands([]);
        setSubStrandId('');
        setSubStrandTitle('');
        setIsCustomSubStrand(true);
      });
    return()=>{live=false;};
  }, [strandId, isOpen, isCustomStrand]);

  useEffect(()=>{const selected=subStrands.find(sub=>sub.id===subStrandId);setSpecificOutcome(selected?.specificLearningOutcomes?.[0]||'');},[subStrandId,subStrands]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStudent) return;

    const selectedLa = availableLearningAreas.find(la => la.id === learningAreaId);
    const finalStrand = (isCustomStrand || strands.length === 0 ? customStrandTitle : strandTitle) || strands.find(s => s.id === strandId)?.title || customStrandTitle;
    const finalSubStrand = (isCustomSubStrand || isCustomStrand || subStrands.length === 0 ? customSubStrandTitle : subStrandTitle) || subStrands.find(s => s.id === subStrandId)?.title || customSubStrandTitle;

    // Auto-persist custom strand/sub-strand to database if entered on the fly
    if (isCustomStrand || strands.length === 0) {
      const grade = studentGradeFormat || 'GRADE_7';
      apiService.createStrand({
        learningAreaId: learningAreaId,
        gradeLevel: grade as any,
        code: `STR-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        title: finalStrand.trim(),
      }).then(res => {
        if (res.success && res.data && finalSubStrand) {
          apiService.createSubStrand({
            strandId: res.data.id,
            code: `${res.data.code}.1`,
            title: finalSubStrand.trim(),
            specificLearningOutcomes: ['Demonstrates expected competency level']
          }).catch(() => {});
        }
      }).catch(() => {});
    }

    const recordPayload = {
      studentId: currentStudent.id,
      studentName: currentStudent.name,
      admNo: currentStudent.admNo,
      grade: currentStudent.grade,
      learningAreaId: learningAreaId,
      learningArea: selectedLa?.name || 'Subject',
      strandId: isCustomStrand ? undefined : strandId,
      strand: finalStrand.trim(),
      subStrandId: isCustomSubStrand ? undefined : subStrandId,
      subStrand: finalSubStrand.trim(),
      rating,
      evidence,assessmentDate,assessmentMethod,specificOutcomeTested:specificOutcome||`${finalStrand} - ${finalSubStrand}`,
      targetedCompetencies:competencies,valuesObserved:values,
      learningDetails:{assessmentActivity:activity,areasForImprovement:improvement,recommendations,rawScore:rawScore!==''?Number(rawScore):undefined,maxScore:maxScore!==''?Number(maxScore):undefined},
    };

    setSaving(true);setSaveError('');
    try{if(onSave)await onSave(recordPayload as any);else if(onSaveAssessment)await onSaveAssessment(recordPayload as any);}catch(error:any){setSaveError(error.message||'Assessment could not be saved. Your entries remain available.');return;}finally{setSaving(false);}

    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-surface-container-lowest rounded-2xl shadow-2xl max-w-lg w-full max-h-[92vh] sm:max-h-[88vh] flex flex-col overflow-hidden border border-outline-variant/30 my-auto">
        <div className="bg-primary text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white shrink-0">
              <span className="material-symbols-outlined text-[24px]">rule</span>
            </div>
            <div>
              <h3 className="font-semibold text-base leading-tight">Record formative assessment</h3>
              <p className="text-xs text-rose-100">Record the learner’s outcome and assessment level.</p>
            </div>
          </div>
          <button aria-label="Close" title="Close" onClick={onClose} className="p-1 rounded-lg text-rose-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {saved ? (
          <div className="p-8 text-center space-y-3 overflow-y-auto flex-1">
            <div className="w-16 h-16 rounded-full bg-success-container flex items-center justify-center text-success mx-auto">
              <span className="material-symbols-outlined text-[36px]">check_circle</span>
            </div>
            <h4 className="font-bold text-lg text-on-surface">Assessment Recorded Successfully!</h4>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-on-surface-variant mb-1">Select Learner</label>
                <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-sm text-on-surface focus:outline-primary">
                  {(students || []).map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.grade})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-on-surface-variant mb-1">Learning area</label>
                <select value={learningAreaId} onChange={(e) => setLearningAreaId(e.target.value)} required className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-sm text-on-surface focus:outline-primary cursor-pointer">
                  {availableLearningAreas.map((la) => (
                    <option key={la.id} value={la.id}>{la.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold uppercase text-on-surface-variant">Strand *</label>
                  {strands.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomStrand(!isCustomStrand);
                        if (!isCustomStrand) {
                          setCustomStrandTitle(strandTitle || '');
                        }
                      }}
                      className="text-[10px] text-primary hover:underline font-bold"
                    >
                      {isCustomStrand ? 'Select From List' : '+ Enter Custom'}
                    </button>
                  )}
                </div>
                {loadingStrands ? (
                  <div className="p-2.5 text-xs text-on-surface-variant">Loading DB strands...</div>
                ) : isCustomStrand || strands.length === 0 ? (
                  <input
                    type="text"
                    required
                    placeholder="Enter strand title..."
                    value={customStrandTitle}
                    onChange={(e) => {
                      setCustomStrandTitle(e.target.value);
                      setStrandTitle(e.target.value);
                    }}
                    className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-sm text-on-surface focus:outline-primary"
                  />
                ) : (
                  <select
                    value={strandId}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setIsCustomStrand(true);
                        setCustomStrandTitle('');
                        setStrandTitle('');
                      } else {
                        setStrandId(e.target.value);
                        setStrandTitle(strands.find(s => s.id === e.target.value)?.title || '');
                      }
                    }}
                    required
                    className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-sm text-on-surface focus:outline-primary cursor-pointer truncate"
                  >
                    {strands.map(st => <option key={st.id} value={st.id}>{st.title}</option>)}
                    <option value="__custom__">+ Enter Custom Strand...</option>
                  </select>
                )}
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold uppercase text-on-surface-variant">Sub-Strand *</label>
                  {subStrands.length > 0 && !isCustomStrand && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomSubStrand(!isCustomSubStrand);
                        if (!isCustomSubStrand) {
                          setCustomSubStrandTitle(subStrandTitle || '');
                        }
                      }}
                      className="text-[10px] text-primary hover:underline font-bold"
                    >
                      {isCustomSubStrand ? 'Select From List' : '+ Enter Custom'}
                    </button>
                  )}
                </div>
                {isCustomSubStrand || isCustomStrand || subStrands.length === 0 ? (
                  <input
                    type="text"
                    required
                    placeholder="Enter sub-strand title..."
                    value={customSubStrandTitle}
                    onChange={(e) => {
                      setCustomSubStrandTitle(e.target.value);
                      setSubStrandTitle(e.target.value);
                    }}
                    className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-sm text-on-surface focus:outline-primary"
                  />
                ) : (
                  <select
                    value={subStrandId}
                    onChange={(e) => {
                      if (e.target.value === '__custom__') {
                        setIsCustomSubStrand(true);
                        setCustomSubStrandTitle('');
                        setSubStrandTitle('');
                      } else {
                        setSubStrandId(e.target.value);
                        setSubStrandTitle(subStrands.find(s => s.id === e.target.value)?.title || '');
                      }
                    }}
                    required
                    className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-sm text-on-surface focus:outline-primary cursor-pointer truncate"
                  >
                    {subStrands.map(sub => <option key={sub.id} value={sub.id}>{sub.title}</option>)}
                    <option value="__custom__">+ Enter Custom Sub-strand...</option>
                  </select>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-on-surface-variant mb-1.5">CBE Rubric Level</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { key: 'EE', label: 'Exceeding (EE)', desc: 'Mastery beyond expected standard', activeClass: 'bg-success text-white' },
                  { key: 'ME', label: 'Meeting (ME)', desc: 'Competently meets standard', activeClass: 'bg-primary text-white' },
                  { key: 'AE', label: 'Approaching (AE)', desc: 'Progressing with teacher guidance', activeClass: 'bg-[#653400] text-white' },
                  { key: 'BE', label: 'Below (BE)', desc: 'Urgent individual intervention required', activeClass: 'bg-error text-white' },
                ].map((btn) => {
                  const isSelected = rating === btn.key;
                  return (
                    <button key={btn.key} type="button" aria-pressed={isSelected} onClick={() => setRating(btn.key as any)} className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${isSelected ? btn.activeClass + ' shadow-md' : 'bg-surface-container-low border-outline-variant/30 text-on-surface hover:bg-surface-container'}`}>
                      <div className="font-bold text-xs flex items-center justify-between">
                        <span>{btn.label}</span>
                        {isSelected && <span className="material-symbols-outlined text-[16px]">check</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {areaError&&<p role="alert" className="text-sm text-red-800">{areaError}</p>}
            {saveError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{saveError}</p>}
            <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Assessment date<input className="ui-field mt-1 w-full" type="date" required value={assessmentDate} onChange={e=>setAssessmentDate(e.target.value)}/></label><label className="text-sm">Assessment method<select className="ui-field mt-1 w-full" value={assessmentMethod} onChange={e=>setAssessmentMethod(e.target.value)}>{['OBSERVATION','WRITTEN_TEST','PRACTICAL_WORK','PROJECT','PORTFOLIO','ORAL_QUESTIONING','SELF_PEER_ASSESSMENT'].map(method=><option key={method} value={method}>{method.replaceAll('_',' ')}</option>)}</select></label></div>
            <label className="block text-sm">Specific learning outcome<textarea required className="ui-field mt-1 w-full" value={specificOutcome} onChange={e=>setSpecificOutcome(e.target.value)} placeholder="Select or record the specific outcome assessed"/></label>
            <details className="rounded-xl border p-3"><summary className="cursor-pointer py-2 text-sm font-semibold">Competencies, values and activity scores</summary><div className="mt-2 grid gap-3 sm:grid-cols-2">{[['Competencies assessed',CBC_CORE_COMPETENCIES,competencies,setCompetencies],['Values observed',CBC_CORE_VALUES,values,setValues]].map(([title,options,selected,setSelected])=><fieldset key={String(title)}><legend className="text-sm font-semibold">{String(title)}</legend>{(options as typeof CBC_CORE_COMPETENCIES).map(option=><label className="flex min-h-11 items-center gap-2 text-sm" key={option.value}><input type="checkbox" checked={(selected as string[]).includes(option.value)} onChange={e=>(setSelected as React.Dispatch<React.SetStateAction<string[]>>)(previous=>e.target.checked?[...previous,option.value]:previous.filter(value=>value!==option.value))}/>{option.label}</label>)}</fieldset>)}</div><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm">Optional activity score<input className="ui-field mt-1 w-full" type="number" min="0" step="any" value={rawScore} onChange={e=>setRawScore(e.target.value)}/></label><label className="text-sm">Maximum score<input className="ui-field mt-1 w-full" type="number" min="0.01" step="any" required={rawScore!==''} value={maxScore} onChange={e=>setMaxScore(e.target.value)}/></label></div></details>
            <details className="rounded-xl border border-outline-variant p-3"><summary className="cursor-pointer py-1 text-sm font-semibold">Additional notes (optional)</summary><div className="mt-3 space-y-3">
            <label className="block text-sm">Assessment activity<textarea className="ui-field mt-1 w-full" value={activity} maxLength={2000} onChange={e=>setActivity(e.target.value)}/></label>
            <label className="block text-sm">Areas requiring improvement<textarea className="ui-field mt-1 w-full" value={improvement} maxLength={4000} onChange={e=>setImprovement(e.target.value)}/></label>
            <label className="block text-sm">Teacher recommendations<textarea className="ui-field mt-1 w-full" value={recommendations} maxLength={4000} onChange={e=>setRecommendations(e.target.value)}/></label>
            </div></details>
            <p className="text-xs">Saved assessments remain drafts. Attach supporting files and submit for publication from the learner’s Academic Portfolio.</p>
            <div>
              <label className="block text-xs font-semibold uppercase text-on-surface-variant mb-1">Teacher Observation Evidence</label>
              <textarea rows={2} value={evidence} onChange={(e) => setEvidence(e.target.value)} className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-sm text-on-surface focus:outline-primary" placeholder="Learner demonstrated exceptional problem-solving..." />
            </div>

            <div className="pt-3 flex items-center justify-end gap-2 shrink-0 border-t border-outline-variant/20 mt-2">
              <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium hover:bg-surface-container rounded-lg cursor-pointer">Cancel</button>
              <button type="submit" disabled={!learningAreaId||saving||loadingStrands} className="px-5 py-2.5 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary-container shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                <span className="material-symbols-outlined text-[18px]">save</span>
                <span>{saving?'Saving…':'Save draft assessment'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};