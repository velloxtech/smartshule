import React, { useState, useEffect, useMemo, useRef } from 'react';
import { apiService } from '../../services/api';
import { AcademicYear, AcademicTerm, FeeStructure } from '../../types';
import { resolveAcademicYearName, resolveGradeName } from '../../utils/formatters';

interface CreateFeeStructureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (structure?: any) => void;
  initialData?: FeeStructure | null;
  defaultTerm?: 'ALL' | 'TERM_1' | 'TERM_2' | 'TERM_3';
  defaultGrade?: string;
}

export interface FeeLineItemState {
  id: string;
  name: string;
  category: 'TUITION' | 'ASSESSMENT' | 'ACTIVITY' | 'BOARDING' | 'MEALS' | 'TRANSPORT' | 'ADMISSION' | 'OTHER';
  isOptional: boolean;
  amount: string;
  expectedAmount?: string;
}

const GRADE_OPTIONS = [
  { group: 'Pre-Primary', items: [{ id: 'PLAYGROUP', name: 'Playgroup' }, { id: 'PP1', name: 'PP1' }, { id: 'PP2', name: 'PP2' }] },
  { group: 'Lower Primary', items: [{ id: 'GRADE_1', name: 'Grade 1' }, { id: 'GRADE_2', name: 'Grade 2' }, { id: 'GRADE_3', name: 'Grade 3' }] },
  { group: 'Upper Primary', items: [{ id: 'GRADE_4', name: 'Grade 4' }, { id: 'GRADE_5', name: 'Grade 5' }, { id: 'GRADE_6', name: 'Grade 6' }] },
  { group: 'Junior Secondary', items: [{ id: 'GRADE_7', name: 'Grade 7' }, { id: 'GRADE_8', name: 'Grade 8' }, { id: 'GRADE_9', name: 'Grade 9' }] },
];

export const CreateFeeStructureModal: React.FC<CreateFeeStructureModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  initialData,
  defaultTerm,
  defaultGrade,
}) => {
  const [schoolId, setSchoolId] = useState('');
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [selectedYearId, setSelectedYearId] = useState('');
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [selectedTermId, setSelectedTermId] = useState('');
  const [termLabel, setTermLabel] = useState('Term 1');
  const [gradeLevel, setGradeLevel] = useState('GRADE_1');
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [items, setItems] = useState<FeeLineItemState[]>([]);
  const [includePreviousBalancePolicy, setIncludePreviousBalancePolicy] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCustomTitleEdited = useRef(false);

  // Strict term number parser that will not be confused by year numbers like "2026" or "2027"
  const parseTermNumber = (labelOrId: string): 1 | 2 | 3 | 'ALL' => {
    const s = String(labelOrId).toLowerCase().trim();
    if (s === 'all' || s === 'annual') return 'ALL';
    if (/(?:term[-_\s]*3|\bt[-_\s]*3\b)/i.test(s) || s.endsWith('-3') || s.endsWith('_3')) return 3;
    if (/(?:term[-_\s]*2|\bt[-_\s]*2\b)/i.test(s) || s.endsWith('-2') || s.endsWith('_2')) return 2;
    if (/(?:term[-_\s]*1|\bt[-_\s]*1\b)/i.test(s) || s.endsWith('-1') || s.endsWith('_1')) return 1;
    return 1;
  };

  const generateDefaultItems = (): FeeLineItemState[] => {
    return [
      { id: `tuition-${Date.now()}`, name: 'Tuition Fee', category: 'TUITION', isOptional: false, amount: '' },
      { id: `assessment-${Date.now() + 1}`, name: 'Assessment & Exam Fee', category: 'ASSESSMENT', isOptional: false, amount: '' },
      { id: `activity-${Date.now() + 2}`, name: 'Activity & Sports Fee', category: 'ACTIVITY', isOptional: false, amount: '' },
    ];
  };

  // Synchronize terms and pre-fill data whenever modal opens
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;

    async function initializeModal() {
      try {
        const [schoolRes, contextRes, yearsRes] = await Promise.all([
          apiService.getSchool().catch(() => null),
          apiService.getCurrentContext().catch(() => null),
          apiService.getYears().catch(() => null),
        ]);

        if (!isMounted) return;

        if (schoolRes?.success && schoolRes.data) {
          setSchoolId(schoolRes.data.id || '');
        }

        let loadedYears: AcademicYear[] = [];
        let loadedTerms: AcademicTerm[] = [];
        let activeYId = '';
        let activeTId = '';
        let activeTName = 'Term 1';

        if (yearsRes?.success && Array.isArray(yearsRes.data) && yearsRes.data.length > 0) {
          loadedYears = yearsRes.data;
          setAcademicYears(loadedYears);

          const activeYear = contextRes?.data?.currentYear || loadedYears.find((y) => y.isCurrent) || loadedYears[0];
          activeYId = initialData?.academicYearId || activeYear.id;
          setSelectedYearId(activeYId);

          const termsRes = await apiService.getTerms(activeYId).catch(() => null);
          if (termsRes?.success && Array.isArray(termsRes.data) && termsRes.data.length > 0) {
            loadedTerms = termsRes.data;
            setTerms(loadedTerms);

            const targetTermId = initialData?.termId || (defaultTerm === 'ALL' ? 'ALL' : undefined);

            if (targetTermId === 'ALL') {
              activeTId = 'ALL';
              activeTName = 'All Terms';
            } else if (targetTermId) {
              const matchedTerm = loadedTerms.find(
                (t) => t.id === targetTermId || parseTermNumber(t.id) === parseTermNumber(targetTermId)
              );
              if (matchedTerm) {
                activeTId = matchedTerm.id;
                activeTName = matchedTerm.name || `Term ${parseTermNumber(matchedTerm.id)}`;
              } else {
                activeTId = targetTermId;
                activeTName = targetTermId === 'ALL' ? 'All Terms' : `Term ${parseTermNumber(targetTermId)}`;
              }
            } else if (defaultTerm && defaultTerm !== 'ALL') {
              const termNum = defaultTerm === 'TERM_1' ? 1 : defaultTerm === 'TERM_2' ? 2 : 3;
              const matchedTerm = loadedTerms.find((t) => parseTermNumber(t.name || t.id) === termNum);
              if (matchedTerm) {
                activeTId = matchedTerm.id;
                activeTName = matchedTerm.name || `Term ${termNum}`;
              } else {
                activeTId = defaultTerm;
                activeTName = `Term ${termNum}`;
              }
            } else {
              const matchedTerm = contextRes?.data?.currentTerm || loadedTerms.find((t) => t.isCurrent) || loadedTerms[0];
              if (matchedTerm) {
                activeTId = matchedTerm.id;
                activeTName = matchedTerm.name || `Term ${parseTermNumber(matchedTerm.id)}`;
              } else {
                activeTId = loadedTerms[0].id;
                activeTName = loadedTerms[0].name || 'Term 1';
              }
            }
          } else {
            if (initialData?.termId === 'ALL' || defaultTerm === 'ALL') {
              activeTId = 'ALL';
              activeTName = 'All Terms';
            } else if (defaultTerm) {
              activeTId = defaultTerm;
              activeTName = defaultTerm === 'TERM_1' ? 'Term 1' : defaultTerm === 'TERM_2' ? 'Term 2' : 'Term 3';
            }
          }
        }

        const g = initialData?.gradeLevel || defaultGrade || 'GRADE_1';
        const tNum = parseTermNumber(activeTName || activeTId);
        const resolvedTLabel = tNum === 'ALL' ? 'All Terms' : `Term ${tNum}`;

        setGradeLevel(g);
        setSelectedTermId(activeTId);
        setTermLabel(resolvedTLabel);
        setDueDate(initialData?.dueDate || '');

        const gradeDisplay = resolveGradeName(g);
        if (initialData?.title) {
          setTitle(initialData.title);
          isCustomTitleEdited.current = true;
        } else {
          setTitle(tNum === 'ALL' ? `${gradeDisplay} Annual Fee Schedule` : `${gradeDisplay} ${resolvedTLabel} Fee Schedule`);
          isCustomTitleEdited.current = false;
        }

        if (initialData?.items && Array.isArray(initialData.items) && initialData.items.length > 0) {
          let loadedItems: FeeLineItemState[] = initialData.items.map((it: any, idx: number) => {
            const val = Number(it.amount);
            return {
              id: it.id || `item-${Date.now()}-${idx}`,
              name: it.name || '',
              category: it.category || 'TUITION',
              isOptional: !!it.isOptional,
              amount: val > 0 ? String(val) : '',
            };
          });
          setItems(loadedItems);
        } else {
          setItems(generateDefaultItems());
        }
      } catch (err) {
        console.error('Failed to initialize fee schedule modal:', err);
      }
    }

    initializeModal();

    return () => {
      isMounted = false;
    };
  }, [isOpen, initialData]);

  // Handle changing Academic Year: immediately reload valid terms for that year
  const handleYearChange = async (newYearId: string) => {
    setSelectedYearId(newYearId);
    try {
      const res = await apiService.getTerms(newYearId);
      if (res?.success && Array.isArray(res.data) && res.data.length > 0) {
        setTerms(res.data);
        const firstTerm = res.data.find((t) => t.isCurrent) || res.data[0];
        const tNum = parseTermNumber(firstTerm.name || firstTerm.id);
        const newTermLabel = `Term ${tNum}`;

        setSelectedTermId(firstTerm.id);
        setTermLabel(newTermLabel);

        const gradeDisplay = resolveGradeName(gradeLevel);
        if (!isCustomTitleEdited.current) {
          setTitle(`${gradeDisplay} ${newTermLabel} Fee Schedule`);
        }
      } else {
        setTerms([]);
      }
    } catch {
      setTerms([]);
    }
  };

  // Handle changing Academic Term: sync label and title
  const handleTermSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newTermId = e.target.value;
    const selectedOptionText = e.target.options[e.target.selectedIndex]?.text || '';
    const tNum = parseTermNumber(selectedOptionText || newTermId);
    const newTermLabel = tNum === 'ALL' ? 'All Terms' : `Term ${tNum}`;

    setSelectedTermId(newTermId);
    setTermLabel(newTermLabel);

    const gradeDisplay = resolveGradeName(gradeLevel);
    if (!isCustomTitleEdited.current) {
      setTitle(tNum === 'ALL' ? `${gradeDisplay} Annual Fee Schedule` : `${gradeDisplay} ${newTermLabel} Fee Schedule`);
    } else {
      setTitle((prev) => {
        if (tNum === 'ALL') {
          return `${gradeDisplay} Annual Fee Schedule`;
        }
        if (/Term\s+[1-3]/i.test(prev)) {
          return prev.replace(/Term\s+[1-3]/i, newTermLabel);
        }
        return `${gradeDisplay} ${newTermLabel} Fee Schedule`;
      });
    }
  };

  const handleGradeSelect = (newGrade: string) => {
    setGradeLevel(newGrade);
    const gradeDisplay = resolveGradeName(newGrade);
    if (!isCustomTitleEdited.current) {
      setTitle(`${gradeDisplay} ${termLabel} Fee Schedule`);
    }
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      { id: `item-${Date.now()}`, name: '', category: 'ACTIVITY', isOptional: false, amount: '' },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) {
      alert('At least one fee line item is required.');
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const totalTermlyAmount = useMemo(() => {
    return items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
  }, [items]);

  const mandatoryTotal = useMemo(() => {
    return items.filter((it) => !it.isOptional).reduce((sum, it) => sum + (Number(it.amount) || 0), 0);
  }, [items]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please provide a schedule title.');
      return;
    }
    if (totalTermlyAmount <= 0) {
      setError('Total fee amount must be greater than zero.');
      return;
    }

    const unNamedItems = items.filter((it) => !it.name.trim());
    if (unNamedItems.length > 0) {
      setError('Please provide a valid description for all line items.');
      return;
    }

    const invalidAmountItem = items.find((it) => !it.isOptional && (isNaN(Number(it.amount)) || Number(it.amount) <= 0));
    if (invalidAmountItem) {
      setError(`Please specify a valid amount for required component: "${invalidAmountItem.name || 'Untitled item'}".`);
      return;
    }

    setIsLoading(true);
    setError(null);

    // Format valid YYYY-MM-DD due date
    const fallbackDueDate = `${new Date().getFullYear()}-12-31`;
    const formattedDueDate = dueDate && dueDate.trim() !== '' ? dueDate : fallbackDueDate;

    const payload = {
      schoolId: schoolId || 'school-001',
      academicYearId: selectedYearId,
      termId: selectedTermId,
      gradeLevel,
      title: title.trim(),
      dueDate: formattedDueDate,
      totalAmount: totalTermlyAmount,
      items: items.map((it) => ({
        name: it.name.trim(),
        amount: Number(it.amount) || 0,
        isOptional: it.isOptional,
        category: it.category,
      })),
    };

    try {
      let res;
      if (initialData?.id) {
        res = await apiService.updateFeeStructure(initialData.id, payload);
      } else {
        res = await apiService.createFeeStructure(payload);
      }

      if (res?.success) {
        onCreated(res.data);
        onClose();
      } else {
        setError(res?.message || 'Failed to save fee structure in the database.');
      }
    } catch (err: any) {
      setError(err?.message || 'Network error while updating fee structure.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in">
      <div className="bg-surface-container-lowest rounded-2xl shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-outline-variant/30 my-auto">
        {/* Header */}
        <div className="bg-primary text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[22px]">payments</span>
            <div>
              <h2 className="font-bold text-sm tracking-tight">
                {initialData ? 'Edit Database Fee Schedule' : 'New Fee Schedule'}
              </h2>
              <p className="text-[11px] text-rose-200">
                Saves directly to system database for student invoices
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="font-mono font-bold text-sm bg-white/15 px-3 py-1 rounded-lg border border-white/20">
              KES {totalTermlyAmount.toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-rose-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </div>

        {/* Body */}
        {!isPreviewMode ? (
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-red-600">error</span>
              <span>{error}</span>
            </div>
          )}

          {/* Schedule Parameters */}
          <div className="bg-surface/80 rounded-xl p-3.5 border border-outline-variant/30 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-on-surface-variant block mb-1">Academic Year</label>
              <select
                value={selectedYearId}
                onChange={(e) => handleYearChange(e.target.value)}
                className="w-full bg-surface border border-outline-variant/30 rounded-lg px-2.5 py-1.5 font-semibold text-on-surface focus:outline-primary"
              >
                {academicYears.length > 0 ? (
                  academicYears.map((y) => (
                    <option key={y.id} value={y.id}>
                      {resolveAcademicYearName(y.name || y.id)} {y.isCurrent ? '(Active)' : ''}
                    </option>
                  ))
                ) : (
                  <option value="2026">2026 (Active)</option>
                )}
              </select>
            </div>

            <div>
              <label className="font-bold text-on-surface-variant block mb-1">Academic Term</label>
              <select
                value={selectedTermId}
                onChange={handleTermSelect}
                className="w-full bg-surface border border-outline-variant/30 rounded-lg px-2.5 py-1.5 font-semibold text-on-surface focus:outline-primary"
              >
                <option value="ALL">All Terms (Annual Schedule)</option>
                {terms.length > 0 ? (
                  terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name || `Term ${parseTermNumber(t.id)}`}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="TERM_1">Term 1</option>
                    <option value="TERM_2">Term 2</option>
                    <option value="TERM_3">Term 3</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="font-bold text-on-surface-variant block mb-1">Class / Grade Level</label>
              <select
                value={gradeLevel}
                onChange={(e) => handleGradeSelect(e.target.value)}
                className="w-full bg-surface border border-outline-variant/30 rounded-lg px-2.5 py-1.5 font-semibold text-on-surface focus:outline-primary"
              >
                {GRADE_OPTIONS.map((grp) => (
                  <optgroup key={grp.group} label={grp.group}>
                    {grp.items.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="font-bold text-on-surface-variant block mb-1">Schedule Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  isCustomTitleEdited.current = true;
                  setTitle(e.target.value);
                }}
                placeholder="e.g. Grade 1 Term 1 Fee Schedule"
                className="w-full bg-surface border border-outline-variant/30 rounded-lg px-2.5 py-1.5 font-semibold text-on-surface focus:outline-primary"
                required
              />
            </div>

            <div>
              <label className="font-bold text-on-surface-variant block mb-1">Term Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-surface border border-outline-variant/30 rounded-lg px-2.5 py-1.5 font-semibold text-on-surface focus:outline-primary"
              />
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border border-outline-variant/30 rounded-xl overflow-hidden shadow-2xs">
            <div className="px-3.5 py-2 bg-surface border-b border-outline-variant/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-bold text-on-surface">Fee Components ({items.length})</span>
                <span className="text-[10px] text-on-surface-variant">Configure amounts per school fee schedule</span>
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">add</span>
                <span>Add Item</span>
              </button>
            </div>

            <div className="divide-y divide-gray-100 max-h-56 overflow-y-auto bg-surface-container-lowest p-1">
              {items.map((it, idx) => (
                <div key={it.id} className="flex items-center gap-2 p-1.5 hover:bg-surface rounded-lg">
                  <span className="font-mono text-gray-400 text-[11px] w-4 text-center">{idx + 1}</span>

                  <input
                    type="text"
                    value={it.name}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((item) => (item.id === it.id ? { ...item, name: e.target.value } : item))
                      )
                    }
                    placeholder="Description (e.g. Tuition Fee)"
                    className="flex-1 bg-surface border border-outline-variant/30 rounded-md px-2 py-1 text-xs font-semibold text-on-surface"
                    required
                  />

                  <select
                    value={it.category}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((item) => (item.id === it.id ? { ...item, category: e.target.value as any } : item))
                      )
                    }
                    className="w-32 bg-surface border border-outline-variant/30 rounded-md px-1.5 py-1 text-[11px] text-on-surface-variant font-medium"
                  >
                    <option value="TUITION">Tuition</option>
                    <option value="ASSESSMENT">Assessment / CBC</option>
                    <option value="ACTIVITY">Activity / Sports</option>
                    <option value="MEALS">Meals / Lunch</option>
                    <option value="ADMISSION">Admission (Once)</option>
                    <option value="TRANSPORT">Transport</option>
                    <option value="OTHER">Other Levy</option>
                  </select>

                  <div className="relative w-24">
                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] text-on-surface-variant font-bold">
                      KES
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={it.amount}
                      placeholder="0"
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((item) => (item.id === it.id ? { ...item, amount: e.target.value } : item))
                        )
                      }
                      className="w-full bg-surface border border-outline-variant/30 rounded-md pl-8 pr-1 py-1 text-xs font-mono font-bold text-on-surface text-right placeholder:text-gray-400 placeholder:font-normal focus:outline-primary"
                    />
                  </div>

                  <label className="flex items-center gap-1 text-[11px] text-on-surface-variant cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={it.isOptional}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((item) => (item.id === it.id ? { ...item, isOptional: e.target.checked } : item))
                        )
                      }
                      className="rounded text-primary focus:ring-primary"
                    />
                    <span>Opt</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => handleRemoveItem(it.id)}
                    className="p-1 text-gray-400 hover:text-rose-600 rounded cursor-pointer"
                    title="Remove item"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Optional Previous Balance / Brought-Forward Arrears Policy */}
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[18px]">account_balance_wallet</span>
                <span className="font-bold text-amber-950">Dynamic Previous Balance / Arrears Inclusion</span>
              </div>
              <label className="flex items-center gap-1.5 cursor-pointer font-bold text-amber-900 select-none">
                <input
                  type="checkbox"
                  checked={includePreviousBalancePolicy}
                  onChange={(e) => setIncludePreviousBalancePolicy(e.target.checked)}
                  className="rounded text-primary focus:ring-primary"
                />
                <span>Include in Billing</span>
              </label>
            </div>
            <p className="text-[11px] text-amber-800 mt-1">
              When enabled, learner invoices generated from this schedule will automatically bring forward each student&apos;s verified prior ledger balance. Learners without arrears are charged <strong>KSh 0</strong>.
            </p>
          </div>
        </form>
        ) : (
          /* Preview Mode Card before saving */
          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs animate-in fade-in">
            <div className="p-4 rounded-xl bg-surface border border-outline-variant/30 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-on-surface-variant">Previewing Fee Schedule</span>
                  <h3 className="text-base font-bold text-on-surface">{title}</h3>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-primary/10 text-primary">
                  {resolveGradeName(gradeLevel)} · {termLabel}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-outline-variant/30 text-[11px]">
                <div>Academic Year: <strong>2026</strong></div>
                <div>Due Date: <strong>{dueDate || 'End of Term'}</strong></div>
                <div>Components: <strong>{items.length} Vote Heads</strong></div>
                <div>Arrears Policy: <strong>{includePreviousBalancePolicy ? 'Dynamic Carried-Forward' : 'Current Term Only'}</strong></div>
              </div>
            </div>

            {/* Schedule Table Preview */}
            <div className="border border-outline-variant/30 rounded-xl overflow-hidden shadow-2xs">
              <div className="px-3.5 py-2 bg-surface-container-low border-b border-outline-variant/30 font-bold text-on-surface">
                Vote Head Component Breakdown
              </div>
              <table className="w-full text-left text-xs">
                <thead className="bg-surface text-on-surface-variant font-bold uppercase text-[10px] border-b border-outline-variant/30">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Vote Head Description</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2 text-center">Type</th>
                    <th className="px-3 py-2 text-right">Term Amount (KES)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-mono text-[11px]">
                  {items.map((it, idx) => (
                    <tr key={it.id} className="hover:bg-surface">
                      <td className="px-3 py-2 text-gray-400 font-normal">{idx + 1}</td>
                      <td className="px-3 py-2 font-sans font-semibold text-on-surface">{it.name || 'Untitled Item'}</td>
                      <td className="px-3 py-2 font-sans text-on-surface-variant">{it.category}</td>
                      <td className="px-3 py-2 text-center font-sans">
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${it.isOptional ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                          {it.isOptional ? 'Optional' : 'Mandatory'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-on-surface">
                        {(Number(it.amount) || 0).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-surface/80 font-bold text-on-surface">
                    <td colSpan={4} className="px-3 py-2 text-right font-sans">Mandatory Subtotal:</td>
                    <td className="px-3 py-2 text-right text-emerald-800">KES {mandatoryTotal.toLocaleString()}</td>
                  </tr>
                  <tr className="bg-surface-container-low font-black text-on-surface border-t border-outline-variant/30">
                    <td colSpan={4} className="px-3 py-2 text-right font-sans text-sm text-primary">Total Termly Fee Payable:</td>
                    <td className="px-3 py-2 text-right text-base text-primary">KES {totalTermlyAmount.toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 bg-surface border-t border-outline-variant/30 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 text-xs">
            <span className="text-on-surface-variant">
              Mandatory: <strong className="text-on-surface font-mono">KES {mandatoryTotal.toLocaleString()}</strong>
            </span>
            <span className="text-gray-300">|</span>
            <span className="font-bold text-primary text-sm font-mono">
              Total: KES {totalTermlyAmount.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isPreviewMode ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsPreviewMode(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-outline-variant/30 bg-white hover:bg-surface-container-low text-on-surface-variant font-semibold text-xs cursor-pointer"
                >
                  Back to Edit
                </button>
                <button
                  type="button"
                  onClick={handleSubmit as any}
                  disabled={isLoading || totalTermlyAmount <= 0}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-container text-white font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  )}
                  <span>{initialData?.id ? 'Confirm & Update Schedule' : 'Confirm & Save Schedule'}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isLoading}
                  className="px-3.5 py-1.5 rounded-xl border border-outline-variant/30 bg-white hover:bg-surface-container-low text-on-surface-variant font-semibold text-xs cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setIsPreviewMode(true)}
                  disabled={totalTermlyAmount <= 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-outline-variant/30 bg-white hover:bg-surface-container-low text-on-surface font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px] text-primary">visibility</span>
                  <span>Preview Schedule</span>
                </button>
                <button
                  type="button"
                  onClick={handleSubmit as any}
                  disabled={isLoading || totalTermlyAmount <= 0}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-container text-white font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? (
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  )}
                  <span>{initialData?.id ? 'Update Schedule' : 'Save to Database'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateFeeStructureModal;