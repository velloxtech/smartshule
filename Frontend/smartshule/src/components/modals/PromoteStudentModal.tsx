import React, { useState, useEffect, useRef } from 'react';
import { Student, AcademicYear, AcademicTerm, FeeStructure } from '../../types';
import { apiService } from '../../services/api';

interface PromoteStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  student?: Student | null;
  selectedStudents?: Student[];
  onPromoted: (result: any) => void;
}

const CBC_PROGRESSION: Record<string, string> = {
  PLAYGROUP: 'PP1',
  PP1: 'PP2',
  PP2: 'GRADE_1',
  GRADE_1: 'GRADE_2',
  GRADE_2: 'GRADE_3',
  GRADE_3: 'GRADE_4',
  GRADE_4: 'GRADE_5',
  GRADE_5: 'GRADE_6',
  GRADE_6: 'GRADE_7',
  GRADE_7: 'GRADE_8',
  GRADE_8: 'GRADE_9',
  GRADE_9: 'SENIOR_1',
  SENIOR_1: 'SENIOR_2',
  SENIOR_2: 'SENIOR_3',
  SENIOR_3: 'GRADUATED',
};

const ALL_GRADES = [
  { value: 'PLAYGROUP', label: 'Playgroup' },
  { value: 'PP1', label: 'PP1' },
  { value: 'PP2', label: 'PP2' },
  { value: 'GRADE_1', label: 'Grade 1' },
  { value: 'GRADE_2', label: 'Grade 2' },
  { value: 'GRADE_3', label: 'Grade 3' },
  { value: 'GRADE_4', label: 'Grade 4' },
  { value: 'GRADE_5', label: 'Grade 5' },
  { value: 'GRADE_6', label: 'Grade 6' },
  { value: 'GRADE_7', label: 'Grade 7 (JSS)' },
  { value: 'GRADE_8', label: 'Grade 8 (JSS)' },
  { value: 'GRADE_9', label: 'Grade 9 (JSS)' },
  { value: 'SENIOR_1', label: 'Senior 1' },
  { value: 'SENIOR_2', label: 'Senior 2' },
  { value: 'SENIOR_3', label: 'Senior 3' },
  { value: 'GRADUATED', label: 'Graduated / Alumni' },
];

function normalizeGrade(grade: string | undefined): string {
  if (!grade) return 'GRADE_7';
  const clean = grade.toUpperCase().replace(/\s+/g, '_');
  if (clean.startsWith('GRADE')) return clean;
  if (clean.startsWith('PP')) return clean;
  if (clean.includes('PLAYGROUP')) return 'PLAYGROUP';
  return clean;
}

export const PromoteStudentModal: React.FC<PromoteStudentModalProps> = ({
  isOpen,
  onClose,
  student,
  selectedStudents = [],
  onPromoted,
}) => {
  const isBulk = !student && selectedStudents.length > 0;
  const currentGrade = student ? normalizeGrade(student.grade) : (selectedStudents.length > 0 ? normalizeGrade(selectedStudents[0].grade) : 'GRADE_7');
  const defaultNextGrade = CBC_PROGRESSION[currentGrade] || 'GRADE_8';

  const [targetGradeLevel, setTargetGradeLevel] = useState(defaultNextGrade);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [selectedYearId, setSelectedYearId] = useState('');
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [selectedTermId, setSelectedTermId] = useState('');
  const [availableTargetClasses, setAvailableTargetClasses] = useState<{ id: string; name: string }[]>([]);
  const [targetClassroomId, setTargetClassroomId] = useState('');
  const [availableStreams, setAvailableStreams] = useState<{ id: string; name: string }[]>([]);
  const [targetStreamId, setTargetStreamId] = useState('');
  const [carryForwardBalance, setCarryForwardBalance] = useState(true);
  const [teacherContinuityMode, setTeacherContinuityMode] = useState<'FOLLOW_COHORT' | 'DESTINATION_DEFAULT' | 'LEAVE_PENDING'>('DESTINATION_DEFAULT');
  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const submitInFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Total balance computation
  const totalOutstandingBalance = student
    ? (student.feeBalance || 0)
    : selectedStudents.reduce((acc, s) => acc + (s.feeBalance || 0), 0);

  useEffect(() => {
    if (!isOpen) return;
    setTargetGradeLevel(defaultNextGrade);
    setError(null);
    setSuccess(null);
    setCarryForwardBalance(true);
    setAvailableTargetClasses([]);
    setTargetClassroomId('');
    setAvailableStreams([]);
    setTargetStreamId('');

    async function loadAcademicData() {
      try {
        const [contextRes, yearsRes, classesRes, feesRes] = await Promise.all([
          apiService.getCurrentContext().catch(() => null),
          apiService.getYears().catch(() => null),
          apiService.getClasses().catch(() => null),
          apiService.getFeeStructures().catch(() => null),
        ]);

        if (feesRes?.success && Array.isArray(feesRes.data)) {
          setFeeStructures(feesRes.data);
        }

        if (yearsRes?.success && yearsRes.data && yearsRes.data.length > 0) {
          setAcademicYears(yearsRes.data);
          const activeYear = contextRes?.data?.currentYear || yearsRes.data.find(y => y.isCurrent) || yearsRes.data[0];
          setSelectedYearId(activeYear.id);

          const termsRes = await apiService.getTerms(activeYear.id);
          if (termsRes?.success && termsRes.data) {
            setTerms(termsRes.data);
            const activeTerm = contextRes?.data?.currentTerm || termsRes.data.find(t => t.isCurrent) || termsRes.data[0];
            if (activeTerm) setSelectedTermId(activeTerm.id);
          }
        }

        if (classesRes?.success && classesRes.data) {
          const targetClasses = classesRes.data
            .filter(c => c.gradeLevel === defaultNextGrade)
            .map(c => ({ id: c.id, name: c.name }));
          setAvailableTargetClasses(targetClasses);
          const defaultClassId = targetClasses.length === 1 ? targetClasses[0].id : '';
          setTargetClassroomId(defaultClassId);
          if (defaultClassId) {
            const streamsRes = await apiService.getStreamsByClass(defaultClassId);
            if (streamsRes?.success && streamsRes.data) {
              setAvailableStreams(streamsRes.data.map(st => ({ id: st.id, name: st.name })));
            }
          } else {
            setAvailableStreams([]);
          }
        }
      } catch (err) {
        console.error('Failed to load academic data for promotion:', err);
      }
    }
    loadAcademicData();
  }, [isOpen, defaultNextGrade]);

  const handleYearChange = async (yearId: string) => {
    setSelectedYearId(yearId);
    try {
      const res = await apiService.getTerms(yearId);
      if (res.success && res.data) {
        setTerms(res.data);
        if (res.data.length > 0) setSelectedTermId(res.data[0].id);
        else setSelectedTermId('');
      }
    } catch {
      setTerms([]);
      setSelectedTermId('');
    }
  };

  const handleGradeChange = async (newGrade: string) => {
    setTargetGradeLevel(newGrade);
    setTargetStreamId('');
    setTargetClassroomId('');
    setAvailableTargetClasses([]);
    setAvailableStreams([]);
    if (newGrade === 'GRADUATED') return;
    try {
      const classesRes = await apiService.getClasses();
      if (classesRes.success && classesRes.data) {
        const targetClasses = classesRes.data
          .filter(c => c.gradeLevel === newGrade)
          .map(c => ({ id: c.id, name: c.name }));
        setAvailableTargetClasses(targetClasses);
        const defaultClassId = targetClasses.length === 1 ? targetClasses[0].id : '';
        setTargetClassroomId(defaultClassId);
        if (defaultClassId) {
          const streamsRes = await apiService.getStreamsByClass(defaultClassId);
          if (streamsRes.success && streamsRes.data) {
            setAvailableStreams(streamsRes.data.map(st => ({ id: st.id, name: st.name })));
          }
        }
      }
    } catch {
      setAvailableStreams([]);
    }
  };

  const handleClassChange = async (classroomId: string) => {
    setTargetClassroomId(classroomId);
    setTargetStreamId('');
    setAvailableStreams([]);
    if (!classroomId) return;
    try {
      const streamsRes = await apiService.getStreamsByClass(classroomId);
      if (streamsRes.success && streamsRes.data) {
        setAvailableStreams(streamsRes.data.map(stream => ({ id: stream.id, name: stream.name })));
      }
    } catch {
      setAvailableStreams([]);
    }
  };

  // Target class fee calculation
  const targetTermObj = terms.find((t) => t.id === selectedTermId);
  const termNum = targetTermObj?.name?.toLowerCase().includes('2') || targetTermObj?.id?.toLowerCase().includes('t2') || targetTermObj?.id?.toLowerCase().includes('term-2')
    ? 2
    : (targetTermObj?.name?.toLowerCase().includes('3') || targetTermObj?.id?.toLowerCase().includes('t3') || targetTermObj?.id?.toLowerCase().includes('term-3')
      ? 3
      : 1);

  const matchedFeeStructure = feeStructures.find((fs) => fs.gradeLevel === targetGradeLevel);

  const calculateNewGradeFee = (): number => {
    if (targetGradeLevel === 'GRADUATED') return 0;

    if (matchedFeeStructure && Array.isArray(matchedFeeStructure.items) && matchedFeeStructure.items.length > 0) {
      const isWholeYear = !matchedFeeStructure.termId || matchedFeeStructure.termId === 'ALL' || matchedFeeStructure.termId === 'ANNUAL';
      let total = 0;
      for (const it of matchedFeeStructure.items) {
        if (it.category === 'ADMISSION' || it.name.toLowerCase().includes('admission')) {
          continue;
        }
        if (isWholeYear && it.termBreakdown) {
          if (termNum === 1 && it.termBreakdown.term1 !== undefined) total += Number(it.termBreakdown.term1) || 0;
          else if (termNum === 2 && it.termBreakdown.term2 !== undefined) total += Number(it.termBreakdown.term2) || 0;
          else if (termNum === 3 && it.termBreakdown.term3 !== undefined) total += Number(it.termBreakdown.term3) || 0;
          else total += Number(it.amount) || 0;
        } else {
          total += Number(it.amount) || 0;
        }
      }
      return total;
    }

    const isUpperPrimary = ['GRADE_4', 'GRADE_5', 'GRADE_6'].includes(targetGradeLevel);
    const isLowerPrimary = ['GRADE_1', 'GRADE_2', 'GRADE_3'].includes(targetGradeLevel);
    const isPrePrimary = ['PLAYGROUP', 'PP1', 'PP2'].includes(targetGradeLevel);

    const tuitionTerm = isUpperPrimary ? 5700 : (isLowerPrimary ? 5000 : (isPrePrimary ? 4500 : 5000));
    const activityTerm = (termNum === 3) ? 0 : ((isUpperPrimary || isLowerPrimary) ? 500 : (isPrePrimary ? 300 : 500));
    const assessmentTerm = 300;

    return tuitionTerm + activityTerm + assessmentTerm;
  };

  const newGradeFee = calculateNewGradeFee();
  const arrearsToCarry = carryForwardBalance ? totalOutstandingBalance : 0;
  const totalProjectedPayable = isBulk
    ? (newGradeFee * selectedStudents.length + arrearsToCarry)
    : (newGradeFee + arrearsToCarry);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitInFlight.current) return;
    submitInFlight.current = true;
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (isBulk) {
        const studentIds = selectedStudents.map(s => s.id);
        const res = await apiService.promoteStudentsBulk({
          studentIds,
          targetGradeLevel,
          targetAcademicYearId: selectedYearId || undefined,
          targetTermId: selectedTermId || undefined,
          targetClassroomId: targetClassroomId || undefined,
          targetStreamId: targetStreamId || undefined,
          carryForwardBalance,
          teacherContinuityMode,
        });

        if (res.success && (res.data?.failedCount || 0) === 0 && res.data?.promotedCount === studentIds.length) {
          setSuccess(res.message || `Successfully promoted ${res.data?.promotedCount || studentIds.length} learner(s).`);
          setTimeout(() => {
            onPromoted(res.data);
            onClose();
          }, 1200);
        } else {
          setError(res.message || 'Promotion did not complete for every selected learner. No successful completion was reported.');
        }
      } else if (student) {
        const res = await apiService.promoteStudent(student.id, {
          targetGradeLevel,
          targetAcademicYearId: selectedYearId || undefined,
          targetTermId: selectedTermId || undefined,
          targetClassroomId: targetClassroomId || undefined,
          targetStreamId: targetStreamId || undefined,
          carryForwardBalance,
          teacherContinuityMode,
        });

        if (res.success) {
          setSuccess(res.message || `Successfully promoted ${student.name} to ${targetGradeLevel}.`);
          setTimeout(() => {
            onPromoted(res.data);
            onClose();
          }, 1200);
        } else {
          setError(res.message || 'Failed to promote learner');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Error occurred while promoting learner');
    } finally {
      submitInFlight.current = false;
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto overscroll-contain">
      <div className="bg-surface-container-lowest rounded-2xl shadow-2xl max-w-lg w-full max-h-[calc(100vh-1.5rem)] sm:max-h-[calc(100vh-2rem)] flex flex-col overflow-hidden border border-outline-variant/30 my-auto">
        {/* Header */}
        <div className="bg-primary text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-fixed text-on-primary-fixed flex items-center justify-center font-bold shrink-0">
              <span className="material-symbols-outlined text-[24px]">upgrade</span>
            </div>
            <div>
              <h3 className="font-semibold text-base leading-tight">
                {isBulk ? `Bulk Promote Learners (${selectedStudents.length})` : 'Promote Learner'}
              </h3>
              <p className="text-xs text-rose-100">
                {isBulk
                  ? `Cohort promotion for ${selectedStudents.length} selected learners`
                  : `Advance ${student?.name} (Adm: ${student?.admNo}) to next grade`}
              </p>
            </div>
          </div>
          <button aria-label="Close" title="Close"
            onClick={onClose}
            className="p-1 rounded-lg text-rose-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto min-h-0 flex-1 overscroll-contain text-xs sm:text-sm">
          {error && (
            <div className="p-3 rounded-lg bg-error/10 border border-error/20 text-error text-xs font-medium flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">error</span>
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 text-xs font-medium flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              <span>{success}</span>
            </div>
          )}

          {/* Current vs Target Grade Summary Card */}
          <div className="bg-surface-container-low p-3.5 rounded-xl border border-outline-variant/30 flex items-center justify-between gap-3">
            <div className="flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant block mb-1">
                Current Level
              </span>
              <div className="text-sm font-bold text-on-surface">
                {isBulk ? `${selectedStudents.length} Learners (${currentGrade.replace('_', ' ')})` : (student?.grade || currentGrade)}
              </div>
              <span className="text-[11px] text-outline">
                {isBulk ? 'Multi-student batch' : (student?.stream ? `${student.stream} Stream` : 'Standard Cohort')}
              </span>
            </div>

            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
            </div>

            <div className="flex-1 text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary block mb-1">
                Target Progression
              </span>
              <div className="text-sm font-bold text-primary">
                {targetGradeLevel.replace('_', ' ')}
              </div>
              <span className="text-[11px] text-outline">
                {targetGradeLevel === 'GRADUATED' ? 'Mark as Graduated' : 'Next CBE Stage'}
              </span>
            </div>
          </div>

          {/* Target Grade Selector */}
          <div>
            <label className="block text-xs font-semibold uppercase text-on-surface-variant mb-1">
              Target CBE Grade Level
            </label>
            <select
              value={targetGradeLevel}
              onChange={(e) => handleGradeChange(e.target.value)}
              required
              className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-sm text-on-surface focus:outline-primary font-medium"
            >
              {ALL_GRADES.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label} {g.value === defaultNextGrade ? '(Next CBE Grade)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Target Academic Year & Term */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase text-on-surface-variant mb-1">
                Target Academic Year
              </label>
              <select
                value={selectedYearId}
                onChange={(e) => handleYearChange(e.target.value)}
                className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-xs text-on-surface focus:outline-primary"
              >
                {academicYears.length > 0 ? (
                  academicYears.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name} {y.isCurrent ? '(Active)' : ''}
                    </option>
                  ))
                ) : (
                  <option value="">Default (2026)</option>
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-on-surface-variant mb-1">
                Target Term
              </label>
              <select
                value={selectedTermId}
                onChange={(e) => setSelectedTermId(e.target.value)}
                className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-xs text-on-surface focus:outline-primary"
              >
                {terms.length > 0 ? (
                  terms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))
                ) : (
                  <option value="">Term 1</option>
                )}
              </select>
            </div>
          </div>

          {targetGradeLevel !== 'GRADUATED' && availableTargetClasses.length > 1 && (
            <div>
              <label className="block text-xs font-semibold uppercase text-on-surface-variant mb-1" htmlFor="promotion-target-classroom">
                Target Classroom
              </label>
              <select
                id="promotion-target-classroom"
                value={targetClassroomId}
                onChange={(e) => void handleClassChange(e.target.value)}
                required
                className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-sm text-on-surface focus:outline-primary font-medium"
              >
                <option value="">Choose a classroom for {targetGradeLevel.replace(/_/g, ' ')}</option>
                {availableTargetClasses.map(classroom => (
                  <option key={classroom.id} value={classroom.id}>{classroom.name}</option>
                ))}
              </select>
            </div>
          )}

          {targetGradeLevel !== 'GRADUATED' && availableTargetClasses.length === 0 && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              No classroom is configured for {targetGradeLevel.replace(/_/g, ' ')}. The learner can be promoted, but will remain unassigned until a classroom is set up.
            </p>
          )}

          {/* Stream Assignment */}
          {availableStreams.length > 0 && targetGradeLevel !== 'GRADUATED' && (
            <div>
              <label className="block text-xs font-semibold uppercase text-on-surface-variant mb-1">
                Target Stream (Optional)
              </label>
              <select
                value={targetStreamId}
                onChange={(e) => setTargetStreamId(e.target.value)}
                className="w-full bg-surface-container-low border border-outline-variant/40 rounded-lg p-2.5 text-xs text-on-surface focus:outline-primary"
              >
                <option value="">-- Keep Current / Automatic Cohort --</option>
                {availableStreams.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} Stream
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Class Teacher Continuity Policy */}
          {targetGradeLevel !== 'GRADUATED' && (
            <div className="border border-outline-variant/30 rounded-xl p-3.5 bg-surface-container-lowest space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[18px] text-primary">school</span>
                  Class Teacher Continuity Option
                </span>
                <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-full">
                  Explicit Policy
                </span>
              </div>
              <p className="text-[11px] text-on-surface-variant">
                Determine how the class teacher assignment is handled when promoting this cohort into {targetGradeLevel.replace('_', ' ')}.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <label
                  className={`p-2.5 rounded-lg border cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                    teacherContinuityMode === 'DESTINATION_DEFAULT'
                      ? 'bg-primary/5 border-primary shadow-xs'
                      : 'bg-surface-container-low border-outline-variant/20 hover:border-outline-variant'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-on-surface">Destination Default</span>
                    <input
                      type="radio"
                      name="teacherContinuity"
                      value="DESTINATION_DEFAULT"
                      checked={teacherContinuityMode === 'DESTINATION_DEFAULT'}
                      onChange={() => setTeacherContinuityMode('DESTINATION_DEFAULT')}
                      className="text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
                    />
                  </div>
                  <p className="text-[10px] text-on-surface-variant leading-relaxed">
                    Keep the teacher already assigned to destination class.
                  </p>
                </label>

                <label
                  className={`p-2.5 rounded-lg border cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                    teacherContinuityMode === 'FOLLOW_COHORT'
                      ? 'bg-primary/5 border-primary shadow-xs'
                      : 'bg-surface-container-low border-outline-variant/20 hover:border-outline-variant'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-on-surface">Follow Cohort</span>
                    <input
                      type="radio"
                      name="teacherContinuity"
                      value="FOLLOW_COHORT"
                      checked={teacherContinuityMode === 'FOLLOW_COHORT'}
                      onChange={() => setTeacherContinuityMode('FOLLOW_COHORT')}
                      className="text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
                    />
                  </div>
                  <p className="text-[10px] text-on-surface-variant leading-relaxed">
                    Move cohort's current class teacher into the new grade.
                  </p>
                </label>

                <label
                  className={`p-2.5 rounded-lg border cursor-pointer transition-all flex flex-col justify-between gap-1.5 ${
                    teacherContinuityMode === 'LEAVE_PENDING'
                      ? 'bg-primary/5 border-primary shadow-xs'
                      : 'bg-surface-container-low border-outline-variant/20 hover:border-outline-variant'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-on-surface">Leave Pending</span>
                    <input
                      type="radio"
                      name="teacherContinuity"
                      value="LEAVE_PENDING"
                      checked={teacherContinuityMode === 'LEAVE_PENDING'}
                      onChange={() => setTeacherContinuityMode('LEAVE_PENDING')}
                      className="text-primary focus:ring-primary h-3.5 w-3.5 cursor-pointer"
                    />
                  </div>
                  <p className="text-[10px] text-on-surface-variant leading-relaxed">
                    Leave destination class unassigned for administrator review.
                  </p>
                </label>
              </div>
            </div>
          )}

          {/* Fee Structure Charging & Arrears Rollover Section */}
          <div className="border border-outline-variant/30 rounded-xl p-3.5 bg-surface-container-lowest space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-on-surface flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-primary">payments</span>
                New Class Fee & Invoicing Preview
              </span>
              {matchedFeeStructure && (
                <span className="text-[10px] bg-success/10 text-success font-bold px-2 py-0.5 rounded-full">
                  Fee Schedule Linked
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="bg-surface-container-low p-2.5 rounded-lg border border-outline-variant/20">
                <div className="text-[10px] font-semibold text-on-surface-variant uppercase">
                  {targetGradeLevel === 'GRADUATED' ? 'Alumni / Exit' : `${targetGradeLevel.replace('_', ' ')} Term Fee`}
                </div>
                <div className="text-sm font-bold text-on-surface font-data-mono mt-0.5">
                  KES {newGradeFee.toLocaleString()}
                </div>
                <div className="text-[10px] text-outline mt-0.5">
                  {targetGradeLevel === 'GRADUATED' ? 'No new tuition' : 'Tuition & levies (excl. adm)'}
                </div>
              </div>

              <div className="bg-surface-container-low p-2.5 rounded-lg border border-outline-variant/20">
                <div className="text-[10px] font-semibold text-on-surface-variant uppercase">
                  Arrears to Rollover
                </div>
                <div className={`text-sm font-bold font-data-mono mt-0.5 ${arrearsToCarry > 0 ? 'text-error' : 'text-on-surface'}`}>
                  KES {arrearsToCarry.toLocaleString()}
                </div>
                <div className="text-[10px] text-outline mt-0.5">
                  {carryForwardBalance ? (totalOutstandingBalance > 0 ? 'Will be appended' : 'No prior balance') : 'Excluded from new invoice'}
                </div>
              </div>

              <div className="bg-primary/5 p-2.5 rounded-lg border border-primary/20">
                <div className="text-[10px] font-semibold text-primary uppercase">
                  {isBulk ? 'Cohort Total Billed' : 'Total Target Invoice'}
                </div>
                <div className="text-sm font-bold text-primary font-data-mono mt-0.5">
                  KES {totalProjectedPayable.toLocaleString()}
                </div>
                <div className="text-[10px] text-primary/70 mt-0.5">
                  {isBulk ? `For ${selectedStudents.length} learners` : 'New class fee + arrears'}
                </div>
              </div>
            </div>

            {/* Checkbox for carry-forward */}
            <div className="flex items-start gap-2.5 pt-1.5 border-t border-outline-variant/20">
              <input
                id="carryForwardCheckbox"
                type="checkbox"
                checked={carryForwardBalance}
                onChange={(e) => setCarryForwardBalance(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded text-primary focus:ring-primary border-outline-variant/50 cursor-pointer"
              />
              <div className="flex-1">
                <label htmlFor="carryForwardCheckbox" className="font-semibold text-on-surface block cursor-pointer text-xs">
                  Carry Forward Outstanding Balance into Next Grade Invoice
                </label>
                <p className="text-[11px] text-on-surface-variant mt-0.5">
                  When enabled, any unpaid balance (KES {totalOutstandingBalance.toLocaleString()}) will be rolled over as an arrears line item on the {targetGradeLevel.replace('_', ' ')} invoice, and prior invoices will be ratified as carried forward.
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2.5 bg-primary text-white font-semibold rounded-lg hover:bg-primary-container text-xs shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">
                {isLoading ? 'sync' : 'upgrade'}
              </span>
              <span>
                {isLoading
                  ? 'Promoting...'
                  : isBulk
                  ? `Promote ${selectedStudents.length} Learners`
                  : 'Confirm Promotion'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
