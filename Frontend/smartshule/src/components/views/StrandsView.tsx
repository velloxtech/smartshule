import {CurriculumProposalReview} from '../curriculum/CurriculumProposalReview';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { apiService } from '../../services/api';
import { BackendLearningArea, BackendStrand, BackendSubStrand } from '../../types';
import { matchGradeLevels } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { CBC_GRADE_LEVELS } from '../../utils/gradeLevels';

export const StrandsView: React.FC = () => {
  const { user } = useAuth();
  const [editableAreaIds, setEditableAreaIds] = useState<string[]>([]);
  const [proposalVersion,setProposalVersion]=useState(0);
  const [learningAreas, setLearningAreas] = useState<BackendLearningArea[]>([]);
  const [selectedGrade, setSelectedGrade] = useState<string>('GRADE_1');
  const [selectedAreaId, setSelectedAreaId] = useState<string>('');
  const isAdmin = ['SUPER_ADMIN', 'ADMIN', 'SCHOOL_ADMIN', 'HEAD_TEACHER', 'DEPUTY_HEAD_TEACHER'].includes(user?.role || '');
  const canEdit = isAdmin || (user?.role === 'TEACHER' && editableAreaIds.includes(selectedAreaId));

  const strandRequest = useRef(0);
  const [strands, setStrands] = useState<BackendStrand[]>([]);
  const [subStrandsMap, setSubStrandsMap] = useState<Record<string, BackendSubStrand[]>>({});
  const [loading, setLoading] = useState(false);
  const [areasError, setAreasError] = useState('');
  const [areasAttempt, setAreasAttempt] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Add Strand Modal
  const [isAddStrandOpen, setIsAddStrandOpen] = useState(false);
  const [strandCode, setStrandCode] = useState('');
  const [strandTitle, setStrandTitle] = useState('');
  const [strandDesc, setStrandDesc] = useState('');
  const [strandGradeLevel, setStrandGradeLevel] = useState('GRADE_4');

  // Edit Strand Modal
  const [isEditStrandOpen, setIsEditStrandOpen] = useState(false);
  const [editingStrand, setEditingStrand] = useState<BackendStrand | null>(null);
  const [editStrandCode, setEditStrandCode] = useState('');
  const [editStrandTitle, setEditStrandTitle] = useState('');
  const [editStrandDesc, setEditStrandDesc] = useState('');

  // Add Sub-strand Modal
  const [isAddSubStrandOpen, setIsAddSubStrandOpen] = useState(false);
  const [selectedStrandId, setSelectedStrandId] = useState<string>('');
  const [subCode, setSubCode] = useState('');
  const [subTitle, setSubTitle] = useState('');
  const [outcomesText, setOutcomesText] = useState('');

  // Edit Sub-strand Modal
  const [isEditSubStrandOpen, setIsEditSubStrandOpen] = useState(false);
  const [editingSubStrand, setEditingSubStrand] = useState<BackendSubStrand | null>(null);
  const [editSubCode, setEditSubCode] = useState('');
  const [editSubTitle, setEditSubTitle] = useState('');
  const [editOutcomesText, setEditOutcomesText] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function loadAreas() {
      try {
        setEditableAreaIds([]);
        setLearningAreas([]);
        setAreasError('');
        const [res, context] = await Promise.all([
          apiService.getLearningAreas(),
          user?.role === 'TEACHER' ? apiService.getTeacherAuthorizedContext().catch(() => null) : Promise.resolve(null)
        ]);
        if (cancelled) return;
        if (!res.success || !Array.isArray(res.data)) throw new Error(res.message || 'Learning areas could not be loaded.');
        setEditableAreaIds(context?.data?.editableLearningAreaIds || []);
        if (res.success && res.data?.length) {
          setLearningAreas(res.data);
          if (res.data.length > 0) {
            setSelectedAreaId(res.data[0].id);
            setSelectedGrade(res.data[0].gradeLevel);
            setStrandGradeLevel(res.data[0].gradeLevel);
          }
        }
      } catch (error: any) {
        if (!cancelled) {setLearningAreas([]);setAreasError(error.message || 'Learning areas could not be loaded.');}
      }
    }
    loadAreas();
    return () => { cancelled = true; };
  }, [user?.id, user?.role, areasAttempt]);

  // Filter available learning areas strictly by the selected grade level
  const availableAreas = useMemo(() => {
    if (!selectedGrade) return learningAreas;
    const filtered = learningAreas.filter(a => matchGradeLevels(a.gradeLevel, selectedGrade));
    return filtered;
  }, [learningAreas, selectedGrade]);

  // Keep selectedAreaId valid
  useEffect(() => {
    if (availableAreas.length > 0) {
      if (!availableAreas.some(a => a.id === selectedAreaId)) {
        setSelectedAreaId(availableAreas[0].id);
      }
    } else {
      setSelectedAreaId('');
      setStrands([]);
      setSubStrandsMap({});
    }
  }, [availableAreas, selectedAreaId]);

  const loadStrands = async (areaId: string, grade: string) => {
    const request = ++strandRequest.current;
    if (!areaId) {
      setStrands([]);
      setSubStrandsMap({});
      return;
    }
    setLoading(true);
    setStrands([]);
    setSubStrandsMap({});
    try {
      const res = await apiService.getStrandsByLearningArea(areaId, grade);
      if (request !== strandRequest.current) return;
      if (res.success && res.data) {
        const effectiveStrands = res.data.filter(s => s.learningAreaId === areaId && (!s.gradeLevel || matchGradeLevels(s.gradeLevel, grade)));

        // Deduplicate strands by title so no duplicates are ever displayed
        const seen = new Set<string>();
        const uniqueStrands: BackendStrand[] = [];
        for (const s of effectiveStrands) {
          const k = (s.title || '').trim().toLowerCase();
          if (!k || seen.has(k)) continue;
          seen.add(k);
          uniqueStrands.push(s);
        }
        setStrands(uniqueStrands);

        const subMap: Record<string, BackendSubStrand[]> = {};
        for (const st of uniqueStrands) {
          const subRes = await apiService.getSubStrandsByStrand(st.id);
          if (subRes.success && subRes.data) {
            // Deduplicate sub-strands as well
            const seenSub = new Set<string>();
            const uniqueSubs: BackendSubStrand[] = [];
            for (const sub of subRes.data) {
              if (sub.strandId !== st.id) continue;
              const sk = (sub.title || '').trim().toLowerCase();
              if (!sk || seenSub.has(sk)) continue;
              seenSub.add(sk);
              uniqueSubs.push(sub);
            }
            subMap[st.id] = uniqueSubs;
          }
        }
        if (request === strandRequest.current) setSubStrandsMap(subMap);
      } else {
        setStrands([]);
        setSubStrandsMap({});
      }
    } catch {
      if (request === strandRequest.current) { setStrands([]); setSubStrandsMap({}); }
    } finally {
      if (request === strandRequest.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedAreaId) {
      loadStrands(selectedAreaId, selectedGrade);
    }
  }, [selectedAreaId, selectedGrade]);

  const handleDeleteStrand = async (strandId: string, title: string) => {
    if (!canEdit) return;
    if (window.confirm(`Are you sure you want to delete strand "${title}"? This will also remove associated sub-strands.`)) {
      try {
        const res = await apiService.deleteStrand(strandId);
        if (res.success) {
        if ((res.data as any)?.reviewStatus==='SUBMITTED') {setProposalVersion(value=>value+1);alert('Proposal submitted for leadership approval. Published curriculum remains unchanged until approved.');}
          setStrands((prev) => prev.filter((s) => s.id !== strandId));
          const updated = { ...subStrandsMap };
          delete updated[strandId];
          setSubStrandsMap(updated);
        }
      } catch (err: any) {
        alert(err.message || 'Failed to delete strand');
      }
    }
  };

  const handleDeleteSubStrand = async (subStrandId: string, title: string, strandId: string) => {
    if (!canEdit) return;
    if (window.confirm(`Are you sure you want to delete sub-strand "${title}"?`)) {
      try {
        const res = await apiService.deleteSubStrand(subStrandId);
        if (res.success) {
        if ((res.data as any)?.reviewStatus==='SUBMITTED') {setProposalVersion(value=>value+1);alert('Proposal submitted for leadership approval. Published curriculum remains unchanged until approved.');}
          setSubStrandsMap((prev) => ({
            ...prev,
            [strandId]: (prev[strandId] || []).filter((sub) => sub.id !== subStrandId),
          }));
        }
      } catch (err: any) {
        alert(err.message || 'Failed to delete sub-strand');
      }
    }
  };

  const currentArea = availableAreas.find((a) => a.id === selectedAreaId);
  const currentStrand = strands.find((s) => s.id === selectedStrandId);

  const handleOpenAddStrand = () => {
    if (!canEdit) return;
    const areaPrefix = currentArea?.code ? currentArea.code.substring(0, 3).toUpperCase() : 'STR';
    const nextNumber = strands.length + 1;
    setStrandCode(`${areaPrefix}-${nextNumber.toString().padStart(2, '0')}`);
    setStrandTitle('');
    setStrandDesc('');
    setStrandGradeLevel(selectedGrade);
    setIsAddStrandOpen(true);
  };

  const handleOpenEditStrand = (st: BackendStrand) => {
    if (!canEdit) return;
    setEditingStrand(st);
    setEditStrandCode(st.code);
    setEditStrandTitle(st.title);
    setEditStrandDesc(st.description || '');
    setIsEditStrandOpen(true);
  };

  const handleUpdateStrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!editingStrand) return;
    setIsSubmitting(true);
    try {
      const res = await apiService.updateStrand(editingStrand.id, {
        code: editStrandCode,
        title: editStrandTitle,
        description: editStrandDesc,
      });
      if (res.success) {
        if ((res.data as any)?.reviewStatus==='SUBMITTED') {setProposalVersion(value=>value+1);alert('Proposal submitted for leadership approval. Published curriculum remains unchanged until approved.');}
        setIsEditStrandOpen(false);
        setEditingStrand(null);
        loadStrands(selectedAreaId, selectedGrade);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update strand');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateStrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setIsSubmitting(true);
    try {
      const res = await apiService.createStrand({
        learningAreaId: selectedAreaId,
        gradeLevel: strandGradeLevel,
        code: strandCode,
        title: strandTitle,
        description: strandDesc,
      });
      if (res.success) {
        if ((res.data as any)?.reviewStatus==='SUBMITTED') {setProposalVersion(value=>value+1);alert('Proposal submitted for leadership approval. Published curriculum remains unchanged until approved.');}
        setIsAddStrandOpen(false);
        setSelectedGrade(strandGradeLevel);
        loadStrands(selectedAreaId, strandGradeLevel);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to create strand');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenAddSubStrand = (st: BackendStrand) => {
    if (!canEdit) return;
    setSelectedStrandId(st.id);
    const existingCount = (subStrandsMap[st.id] || []).length;
    setSubCode(`${st.code}.${existingCount + 1}`);
    setSubTitle('');
    setOutcomesText('');
    setIsAddSubStrandOpen(true);
  };

  const handleOpenEditSubStrand = (sub: BackendSubStrand, strandId: string) => {
    if (!canEdit) return;
    setEditingSubStrand(sub);
    setSelectedStrandId(strandId);
    setEditSubCode(sub.code);
    setEditSubTitle(sub.title);
    setEditOutcomesText(sub.specificLearningOutcomes?.join('\n') || '');
    setIsEditSubStrandOpen(true);
  };

  const handleUpdateSubStrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!editingSubStrand) return;
    setIsSubmitting(true);

    const outcomesArray = editOutcomesText.split('\n').map(o => o.trim()).filter(o => o.length > 0);
    if (outcomesArray.length === 0) {
      alert('Please enter at least one learning outcome.');
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await apiService.updateSubStrand(editingSubStrand.id, {
        code: editSubCode,
        title: editSubTitle,
        specificLearningOutcomes: outcomesArray,
      });
      if (res.success) {
        if ((res.data as any)?.reviewStatus==='SUBMITTED') {setProposalVersion(value=>value+1);alert('Proposal submitted for leadership approval. Published curriculum remains unchanged until approved.');}
        setIsEditSubStrandOpen(false);
        setEditingSubStrand(null);
        loadStrands(selectedAreaId, selectedGrade);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update sub-strand');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateSubStrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setIsSubmitting(true);

    const outcomesArray = outcomesText.split('\n').map(o => o.trim()).filter(o => o.length > 0);
    if (outcomesArray.length === 0) {
      alert('Please enter at least one learning outcome.');
      setIsSubmitting(false);
      return;
    }

    try {
      const res = await apiService.createSubStrand({
        strandId: selectedStrandId,
        code: subCode,
        title: subTitle,
        specificLearningOutcomes: outcomesArray,
      });
      if (res.success) {
        if ((res.data as any)?.reviewStatus==='SUBMITTED') {setProposalVersion(value=>value+1);alert('Proposal submitted for leadership approval. Published curriculum remains unchanged until approved.');}
        setIsAddSubStrandOpen(false);
        loadStrands(selectedAreaId, selectedGrade);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to create sub-strand');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-on-surface">Strands &amp; Outcomes</h1>
        {canEdit&&<button type="button" onClick={handleOpenAddStrand} disabled={!selectedAreaId} className="ui-button ui-button-primary"><span className="material-symbols-outlined text-lg" aria-hidden="true">add</span>Add strand</button>}
      </header>
      <div className="grid items-end gap-3 rounded-xl border border-outline-variant bg-white p-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,24rem)_1fr]">
        <label className="text-sm font-semibold">Grade<select aria-label="Curriculum grade" value={selectedGrade} onChange={event=>setSelectedGrade(event.target.value)} className="ui-field mt-1">
          {[...new Set([...CBC_GRADE_LEVELS,...learningAreas.map(area=>area.gradeLevel).filter(Boolean)])].map(grade=><option key={grade} value={grade}>{String(grade).replace(/_/g,' ')}</option>)}
        </select></label>
        <label className="text-sm font-semibold">Learning area<select aria-label="Curriculum learning area" value={selectedAreaId} onChange={event=>setSelectedAreaId(event.target.value)} disabled={!availableAreas.length} className="ui-field mt-1">
          {!availableAreas.length&&<option value="">No learning areas available</option>}{availableAreas.map(area=><option key={area.id} value={area.id}>{area.name}</option>)}
        </select></label>
        {selectedAreaId&&!canEdit&&<span className="justify-self-start rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-on-surface-variant">View only</span>}
      </div>
      {areasError&&<div role="alert" className="rounded-xl bg-error-container p-3 text-sm text-on-error-container"><p>{areasError}</p><button type="button" onClick={()=>setAreasAttempt(value=>value+1)} className="ui-button mt-2">Retry loading learning areas</button></div>}
      {!availableAreas.length&&!areasError&&<p className="text-sm text-on-surface-variant">No learning areas are available for {selectedGrade.replace(/_/g,' ')}.</p>}
      {(isAdmin||canEdit)&&<CurriculumProposalReview areaId={selectedAreaId} admin={isAdmin} refreshToken={proposalVersion} onPublished={()=>loadStrands(selectedAreaId,selectedGrade)}/>}

      {/* Main Content Area */}
      {loading ? (
        <div className="p-8 text-center text-xs text-outline italic">Loading curriculum strands...</div>
      ) : strands.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {strands.map((st) => {
            const subs = subStrandsMap[st.id] || [];
            return (
              <div key={st.id} className="bg-surface-container-lowest p-4 rounded-xl border border-outline-variant/30 space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-outline-variant/20 pb-2">
                    <div>
                      <div className="flex items-center gap-2">

                        <h3 className="font-bold text-sm text-on-surface">{st.title}</h3>
                      </div>
                      {(st.description||st.code)&&<details className="mt-1 text-xs text-on-surface-variant"><summary className="cursor-pointer">Strand details</summary><p className="mt-2">{st.code}{st.description?` · ${st.description}`:''}</p></details>}
                    </div>
                    <button
                      disabled={!canEdit}
                      onClick={() => handleOpenAddSubStrand(st)}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-surface-container hover:bg-surface-container-high rounded text-on-surface-variant hover:text-on-surface flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <span className="material-symbols-outlined text-[14px]">add</span>
                      <span>Sub-strand</span>
                    </button>
                  </div>

                  <div className="pt-2">
                    <span className="text-[10px] uppercase font-bold text-outline tracking-wider block mb-1.5">
                      {subs.length} {subs.length===1?'sub-strand':'sub-strands'}
                    </span>
                    {subs.length > 0 ? (
                      <ul className="space-y-2">
                        {subs.map((sub) => (
                          <li key={sub.id} className="p-2.5 rounded bg-surface-container-low space-y-1">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">

                                <span className="font-semibold text-on-surface text-sm">{sub.title}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  disabled={!canEdit}
                                  onClick={() => handleOpenEditSubStrand(sub, st.id)}
                                  className="p-1 rounded text-outline hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Edit sub-strand"
                                >
                                  <span className="material-symbols-outlined text-[14px]">edit</span>
                                </button>
                                {isAdmin&&<button
                                  disabled={!isAdmin}
                                  onClick={() => handleDeleteSubStrand(sub.id, sub.title, st.id)}
                                  className="p-1 rounded text-outline hover:text-error hover:bg-error/10 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                  title="Delete sub-strand"
                                >
                                  <span className="material-symbols-outlined text-[14px]">delete</span>
                                </button>}
                              </div>
                            </div>
                            {sub.specificLearningOutcomes?.map((outcome, idx) => (
                              <div key={idx} className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-on-surface-variant">
                                <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-success"/>
                                <span>{outcome}</span>
                              </div>
                            ))}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="p-3 text-center text-xs text-outline italic bg-surface-container-low rounded">
                        No sub-strands recorded yet.
                      </div>
                    )}
                  </div>
                </div>
                <div className="pt-2 border-t border-surface-container flex items-center justify-between">
                  <button
                    disabled={!canEdit}
                    onClick={() => handleOpenEditStrand(st)}
                    className="text-xs text-primary hover:underline flex items-center gap-1 cursor-pointer font-sans disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[14px]">edit</span>
                    <span>Edit Strand</span>
                  </button>
                  {isAdmin&&<button
                    disabled={!isAdmin}
                    onClick={() => handleDeleteStrand(st.id, st.title)}
                    className="text-xs text-error hover:underline flex items-center gap-1 cursor-pointer font-sans disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span className="material-symbols-outlined text-[14px]">delete</span>
                    <span>Delete Strand</span>
                  </button>}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-surface-container-lowest p-8 rounded-xl border border-outline-variant/30 text-center space-y-2">
          <span className="material-symbols-outlined text-outline text-[32px]">folder_open</span>
          <div className="font-bold text-sm text-on-surface">No Strands Found For {currentArea?.name || 'Selected Subject'}</div>
          <p className="text-xs text-on-surface-variant">{canEdit ? 'Add a strand to begin.' : 'No curriculum content has been recorded for this learning area yet.'}</p>
        </div>
      )}

      {/* Add Strand Modal */}
      {isAddStrandOpen && (
        <div className="ui-dialog-backdrop z-50">
          <div role="dialog" aria-modal="true" aria-label="Create curriculum strand" className="ui-dialog max-w-2xl">
            <div className="ui-dialog-header">
              <div>
                <h3 className="text-lg font-bold">Create Curriculum Strand</h3>
                <p className="text-xs text-on-surface-variant">Learning Area: {currentArea?.name}</p>
              </div>
              <button aria-label="Close" title="Close" onClick={() => setIsAddStrandOpen(false)} className="ui-button"><span className="material-symbols-outlined text-[20px]">close</span></button>
            </div>

            <form onSubmit={handleCreateStrand} className="ui-dialog-body text-sm">
              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface">Target Grade Level *</label>
                <select value={strandGradeLevel} onChange={(e) => setStrandGradeLevel(e.target.value)} className="ui-field">
                  {[...new Set(learningAreas.map(a=>a.gradeLevel))].map(grade=><option key={grade} value={grade}>{String(grade).replace(/_/g," ")}</option>)}
                </select>
              </div>

              <div className="ui-editor-grid">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-on-surface">Strand Code</label>
                  <input type="text" required value={strandCode} onChange={(e) => setStrandCode(e.target.value.toUpperCase())} className="ui-field" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-on-surface">Strand Title</label>
                  <input type="text" required value={strandTitle} onChange={(e) => setStrandTitle(e.target.value)} placeholder="e.g. Algebra" className="ui-field" />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface">Description (Optional)</label>
                <textarea rows={2} value={strandDesc} onChange={(e) => setStrandDesc(e.target.value)} placeholder="Overview of the strand content..." className="ui-field" />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-outline-variant/20 mt-2">
                <button type="button" onClick={() => setIsAddStrandOpen(false)} className="ui-button">Cancel</button>
                <button type="submit" disabled={isSubmitting || !canEdit} className="ui-button ui-button-primary">
                  <span className="material-symbols-outlined text-[18px]">save</span>
                  <span>Create Strand</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Strand Modal */}
      {isEditStrandOpen && (
        <div className="ui-dialog-backdrop z-50">
          <div role="dialog" aria-modal="true" aria-label="Edit curriculum strand" className="ui-dialog max-w-2xl">
            <div className="ui-dialog-header">
              <div>
                <h3 className="text-lg font-bold">Edit Curriculum Strand</h3>
                <p className="text-xs text-on-surface-variant">Learning Area: {currentArea?.name}</p>
              </div>
              <button aria-label="Close" title="Close" onClick={() => setIsEditStrandOpen(false)} className="ui-button"><span className="material-symbols-outlined text-[20px]">close</span></button>
            </div>

            <form onSubmit={handleUpdateStrand} className="ui-dialog-body text-sm">
              <div className="ui-editor-grid">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-on-surface">Strand Code</label>
                  <input type="text" required value={editStrandCode} onChange={(e) => setEditStrandCode(e.target.value.toUpperCase())} className="ui-field" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-on-surface">Strand Title</label>
                  <input type="text" required value={editStrandTitle} onChange={(e) => setEditStrandTitle(e.target.value)} className="ui-field" />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface">Description (Optional)</label>
                <textarea rows={2} value={editStrandDesc} onChange={(e) => setEditStrandDesc(e.target.value)} className="ui-field" />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-outline-variant/20 mt-2">
                <button type="button" onClick={() => setIsEditStrandOpen(false)} className="ui-button">Cancel</button>
                <button type="submit" disabled={isSubmitting || !canEdit} className="ui-button ui-button-primary">
                  <span className="material-symbols-outlined text-[18px]">save</span>
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Sub-strand Modal */}
      {isAddSubStrandOpen && (
        <div className="ui-dialog-backdrop z-50">
          <div role="dialog" aria-modal="true" aria-label="Add sub-strand and outcomes" className="ui-dialog max-w-2xl">
            <div className="ui-dialog-header">
              <div>
                <h3 className="text-lg font-bold">Add Sub-strand &amp; Outcomes</h3>
                <p className="text-[10px] text-on-surface-variant">Strand: {currentStrand?.title}</p>
              </div>
              <button aria-label="Close" title="Close" onClick={() => setIsAddSubStrandOpen(false)} className="ui-button"><span className="material-symbols-outlined text-[20px]">close</span></button>
            </div>
            <form onSubmit={handleCreateSubStrand} className="ui-dialog-body text-sm">
              <div className="ui-editor-grid">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-on-surface">Code</label>
                  <input type="text" required value={subCode} onChange={(e) => setSubCode(e.target.value.toUpperCase())} className="ui-field" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-on-surface">Title</label>
                  <input type="text" required value={subTitle} onChange={(e) => setSubTitle(e.target.value)} className="ui-field" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface">Specific Learning Outcomes (One per line)</label>
                <textarea rows={4} required value={outcomesText} onChange={(e) => setOutcomesText(e.target.value)} placeholder="e.g. Count whole numbers up to 100&#10;Identify place value of digits" className="ui-field" />
              </div>
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-outline-variant/20">
                <button type="button" onClick={() => setIsAddSubStrandOpen(false)} className="px-4 py-2 font-medium hover:bg-surface-container rounded-lg cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSubmitting || !canEdit} className="ui-button ui-button-primary">Save Sub-strand</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Sub-strand Modal */}
      {isEditSubStrandOpen && (
        <div className="ui-dialog-backdrop z-50">
          <div role="dialog" aria-modal="true" aria-label="Edit sub-strand and outcomes" className="ui-dialog max-w-2xl">
            <div className="ui-dialog-header">
              <div>
                <h3 className="text-lg font-bold">Edit Sub-strand &amp; Outcomes</h3>
                <p className="text-[10px] text-on-surface-variant">Strand: {currentStrand?.title}</p>
              </div>
              <button aria-label="Close" title="Close" onClick={() => setIsEditSubStrandOpen(false)} className="ui-button"><span className="material-symbols-outlined text-[20px]">close</span></button>
            </div>
            <form onSubmit={handleUpdateSubStrand} className="ui-dialog-body text-sm">
              <div className="ui-editor-grid">
                <div>
                  <label className="mb-1 block text-sm font-semibold text-on-surface">Code</label>
                  <input type="text" required value={editSubCode} onChange={(e) => setEditSubCode(e.target.value.toUpperCase())} className="ui-field" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-on-surface">Title</label>
                  <input type="text" required value={editSubTitle} onChange={(e) => setEditSubTitle(e.target.value)} className="ui-field" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-sm font-semibold text-on-surface">Specific Learning Outcomes (One per line)</label>
                <textarea rows={4} required value={editOutcomesText} onChange={(e) => setEditOutcomesText(e.target.value)} className="ui-field" />
              </div>
              <div className="pt-2 flex items-center justify-end gap-2 border-t border-outline-variant/20">
                <button type="button" onClick={() => setIsEditSubStrandOpen(false)} className="px-4 py-2 font-medium hover:bg-surface-container rounded-lg cursor-pointer">Cancel</button>
                <button type="submit" disabled={isSubmitting || !canEdit} className="ui-button ui-button-primary">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
