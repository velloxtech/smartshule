import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  apiService,
  captureApiRequestScope,
  TeacherAuthorizedContext,
} from '../../services/api';
import {
  AcademicTerm,
  AcademicYear,
  AssessmentToolIndicator,
  AssessmentToolLearnerEntry,
  AssessmentToolSession,
  AssessmentToolType,
  AssessmentWorkflowStatus,
  BackendLearningArea,
  BackendStrand,
  BackendSubStrand,
  CBCRubric,
  ClassRoom,
  StreamItem,
} from '../../types';
import {
  buildDraftStorageKey,
  clearLocalAssessmentDraft,
  getAssessmentToolMeta,
  KICD_CORE_COMPETENCIES,
  KICD_CORE_VALUES,
  loadLocalAssessmentDraft,
  OBSERVATION_CATEGORIES,
  PERFORMANCE_LEVEL_MAP,
  PERFORMANCE_LEVELS,
  saveLocalAssessmentDraft,
  WORKFLOW_STATUS_META,
} from '../../utils/assessmentTools';
import { resolveGradeName, resolveStreamName } from '../../utils/formatters';

interface RosterStudent {
  id: string;
  fullName: string;
  admissionNumber: string;
  profilePhotoUrl?: string;
  streamId?: string;
}

export interface WorkspacePrefillMetadata {
  title?: string;
  classRoomId?: string;
  streamId?: string;
  learningAreaId?: string;
  strandId?: string;
  strandTitle?: string;
  assessmentDate?: string;
  academicYearId?: string;
  termId?: string;
  activityDescription?: string;
  instructions?: string;
}

interface AssessmentToolWorkspaceProps {
  initialToolType: AssessmentToolType;
  initialSession?: AssessmentToolSession | null;
  isCustomInitial?: boolean;
  prefillMetadata?: WorkspacePrefillMetadata;
  isLeadership: boolean;
  onBack: () => void;
  onSaved: (session: AssessmentToolSession) => void;
}

const todayIso = () => new Date().toISOString().split('T')[0];

const hasEntryContent = (entry?: AssessmentToolLearnerEntry): boolean => {
  if (!entry) return false;
  if (Object.keys(entry.indicatorRatings || {}).length > 0) return true;
  if (entry.overallLevel) return true;
  return Boolean(
    entry.generalObservations?.trim() ||
      entry.strengths?.trim() ||
      entry.areasRequiringSupport?.trim() ||
      entry.recommendedIntervention?.trim() ||
      entry.evidenceOfLearning?.trim() ||
      entry.teacherRemarks?.trim()
  );
};

export const AssessmentToolWorkspace: React.FC<AssessmentToolWorkspaceProps> = ({
  initialToolType,
  initialSession,
  isCustomInitial = false,
  prefillMetadata,
  isLeadership,
  onBack,
  onSaved,
}) => {
  const { user } = useAuth();
  const toolType = initialSession?.toolType || initialToolType;
  const toolMeta = getAssessmentToolMeta(toolType);
  const isCustom = initialSession ? Boolean(initialSession.isCustom) : isCustomInitial;
  const isLockedForTeacher = !isLeadership && initialSession?.status === 'APPROVED';

  // Form Metadata State
  const [sessionId, setSessionId] = useState<string | undefined>(initialSession?.id);
  const [status, setStatus] = useState<AssessmentWorkflowStatus>(initialSession?.status || 'DRAFT');
  const [parentVisible, setParentVisible] = useState<boolean>(Boolean(initialSession?.parentVisible));
  const [title, setTitle] = useState<string>(
    initialSession?.title ||
      prefillMetadata?.title ||
      `${toolMeta.defaultTitlePrefix} - ${todayIso()}`
  );
  const [assessmentDate, setAssessmentDate] = useState<string>(
    initialSession?.assessmentDate || prefillMetadata?.assessmentDate || todayIso()
  );
  const [academicYearId, setAcademicYearId] = useState<string>(
    initialSession?.academicYearId || prefillMetadata?.academicYearId || ''
  );
  const [termId, setTermId] = useState<string>(
    initialSession?.termId || prefillMetadata?.termId || ''
  );
  const [classRoomId, setClassRoomId] = useState<string>(
    initialSession?.classRoomId || prefillMetadata?.classRoomId || ''
  );
  const [streamId, setStreamId] = useState<string>(
    initialSession?.streamId || prefillMetadata?.streamId || ''
  );
  const [learningAreaId, setLearningAreaId] = useState<string>(
    initialSession?.learningAreaId || prefillMetadata?.learningAreaId || ''
  );
  const [strandId, setStrandId] = useState<string>(
    initialSession?.strandId || prefillMetadata?.strandId || ''
  );
  const [subStrandId, setSubStrandId] = useState<string>(initialSession?.subStrandId || '');
  const [specificLearningOutcome, setSpecificLearningOutcome] = useState<string>(
    initialSession?.specificLearningOutcome || ''
  );
  const [activityDescription, setActivityDescription] = useState<string>(
    initialSession?.activityDescription || prefillMetadata?.activityDescription || ''
  );
  const [instructions, setInstructions] = useState<string>(
    initialSession?.instructions || prefillMetadata?.instructions || ''
  );

  const [indicators, setIndicators] = useState<AssessmentToolIndicator[]>(
    initialSession?.indicators?.length
      ? initialSession.indicators
      : toolMeta.defaultIndicators.map((ind) => ({ ...ind }))
  );
  const [newIndicatorTitle, setNewIndicatorTitle] = useState('');
  const [newIndicatorCategory, setNewIndicatorCategory] = useState('');

  // Entries keyed by studentId
  const [entriesByStudent, setEntriesByStudent] = useState<Record<string, AssessmentToolLearnerEntry>>(
    () => {
      const map: Record<string, AssessmentToolLearnerEntry> = {};
      (initialSession?.entries || []).forEach((e) => {
        map[e.studentId] = e;
      });
      return map;
    }
  );

  // Reference Data
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [authorizedCtx, setAuthorizedCtx] = useState<TeacherAuthorizedContext | null>(null);
  const [allClasses, setAllClasses] = useState<ClassRoom[]>([]);
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [allLearningAreas, setAllLearningAreas] = useState<BackendLearningArea[]>([]);
  const [strands, setStrands] = useState<BackendStrand[]>([]);
  const [subStrands, setSubStrands] = useState<BackendSubStrand[]>([]);
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [loadingContext, setLoadingContext] = useState(true);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [rosterError, setRosterError] = useState('');

  // Learner selection & table pagination
  const [assessmentScope, setAssessmentScope] = useState<'WHOLE_CLASS' | 'INDIVIDUAL'>('WHOLE_CLASS');
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(() => {
    if (initialSession?.entries?.length) {
      return new Set(initialSession.entries.map((e) => e.studentId));
    }
    return new Set();
  });
  const [learnerSearch, setLearnerSearch] = useState('');
  const [completionFilter, setCompletionFilter] = useState<'ALL' | 'ASSESSED' | 'PENDING'>('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Slide-over drawer for detailed learner feedback
  const [activeLearnerId, setActiveLearnerId] = useState<string | null>(null);

  // Save / Review / Draft state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [reviewComments, setReviewComments] = useState(initialSession?.reviewComments || '');
  const [reviewParentVisible, setReviewParentVisible] = useState(
    initialSession?.parentVisible ?? true
  );
  const [pendingDraft, setPendingDraft] = useState<{ savedAt: string; payload: any } | null>(null);

  const draftKey = useMemo(
    () => buildDraftStorageKey(user?.schoolId, user?.id || user?.userId, toolType, sessionId),
    [user?.schoolId, user?.id, user?.userId, toolType, sessionId]
  );

  // Check local draft on mount (only for unsaved recovery)
  useEffect(() => {
    const saved = loadLocalAssessmentDraft(draftKey);
    if (saved?.payload && !isLockedForTeacher) {
      setPendingDraft(saved);
    }
  }, [draftKey, isLockedForTeacher]);

  // Auto-save local draft when form changes (debounced)
  useEffect(() => {
    if (isLockedForTeacher || !classRoomId) return;
    const timer = window.setTimeout(() => {
      saveLocalAssessmentDraft(draftKey, {
        title,
        assessmentDate,
        academicYearId,
        termId,
        classRoomId,
        streamId,
        learningAreaId,
        strandId,
        subStrandId,
        specificLearningOutcome,
        activityDescription,
        instructions,
        indicators,
        entriesByStudent,
      });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [
    draftKey,
    isLockedForTeacher,
    title,
    assessmentDate,
    academicYearId,
    termId,
    classRoomId,
    streamId,
    learningAreaId,
    strandId,
    subStrandId,
    specificLearningOutcome,
    activityDescription,
    instructions,
    indicators,
    entriesByStudent,
  ]);

  // 1. Load Academic Years & Current Context
  useEffect(() => {
    let live = true;
    const isCurrentScope = captureApiRequestScope();
    setLoadingContext(true);
    Promise.all([
      apiService.getYears().catch(() => ({ success: false, data: [] as AcademicYear[] })),
      apiService.getCurrentContext().catch(() => ({ success: false, data: null as any })),
    ])
      .then(([yearsRes, ctxRes]) => {
        if (!live || !isCurrentScope()) return;
        const yrList = yearsRes?.data || [];
        setYears(yrList);
        const defaultYearId =
          academicYearId ||
          ctxRes?.data?.currentYear?.id ||
          yrList.find((y) => y.isCurrent)?.id ||
          yrList[0]?.id ||
          '';
        if (defaultYearId && !academicYearId) setAcademicYearId(defaultYearId);
        const defaultTermId = termId || ctxRes?.data?.currentTerm?.id || '';
        if (defaultTermId && !termId) setTermId(defaultTermId);
      })
      .finally(() => {
        if (live && isCurrentScope()) setLoadingContext(false);
      });
    return () => {
      live = false;
    };
  }, []);

  // 2. Load Terms when Academic Year changes
  useEffect(() => {
    if (!academicYearId) {
      setTerms([]);
      return;
    }
    let live = true;
    const isCurrentScope = captureApiRequestScope();
    apiService
      .getTerms(academicYearId)
      .then((res) => {
        if (!live || !isCurrentScope()) return;
        const list = res?.data || [];
        setTerms(list);
        if (list.length > 0 && !list.some((t) => t.id === termId)) {
          const current = list.find((t) => t.isCurrent) || list[0];
          setTermId(current.id);
        }
      })
      .catch(() => {
        if (live && isCurrentScope()) setTerms([]);
      });
    return () => {
      live = false;
    };
  }, [academicYearId]);

  // 3. Load Authorized Classes & Learning Areas for selected Year/Term
  useEffect(() => {
    if (!academicYearId) return;
    let live = true;
    const isCurrentScope = captureApiRequestScope();
    if (isLeadership) {
      Promise.all([
        apiService.getClasses(undefined, { academicYearId, termId: termId || undefined }),
        apiService.getLearningAreas({ academicYearId, termId: termId || undefined }),
      ])
        .then(([clsRes, areaRes]) => {
          if (!live || !isCurrentScope()) return;
          const classesList = clsRes?.data || [];
          setAllClasses(classesList);
          setAllLearningAreas(areaRes?.data || []);
          if (!classRoomId && classesList.length > 0) {
            setClassRoomId(classesList[0].id);
          }
        })
        .catch(() => {});
    } else {
      apiService
        .getTeacherAuthorizedContext(academicYearId, termId || undefined)
        .then((res) => {
          if (!live || !isCurrentScope()) return;
          if (res.success && res.data) {
            setAuthorizedCtx(res.data);
            const firstClass = res.data.assignedClasses?.[0];
            if (!classRoomId && firstClass) {
              setClassRoomId(firstClass.id);
            }
          }
        })
        .catch(() => {});
    }
    return () => {
      live = false;
    };
  }, [academicYearId, termId, isLeadership]);

  // Available Classes
  const classOptions = useMemo(() => {
    if (isLeadership) {
      return allClasses.map((c) => ({
        id: c.id,
        name: c.name || resolveGradeName(c.gradeLevel),
        gradeLevel: c.gradeLevel,
      }));
    }
    return (authorizedCtx?.assignedClasses || []).map((c) => ({
      id: c.id,
      name: c.name || resolveGradeName(c.gradeLevel),
      gradeLevel: c.gradeLevel,
    }));
  }, [isLeadership, allClasses, authorizedCtx]);

  const selectedClassObj = useMemo(
    () => classOptions.find((c) => c.id === classRoomId) || null,
    [classOptions, classRoomId]
  );

  // 4. Load Streams for selected Class
  useEffect(() => {
    if (!classRoomId) {
      setStreams([]);
      return;
    }
    if (!isLeadership && authorizedCtx) {
      const authCls = authorizedCtx.assignedClasses.find((c) => c.id === classRoomId);
      const authStreams = (authCls?.streams || []).map((s) => ({
        id: s.id,
        classRoomId,
        name: s.name,
        capacity: 0,
      }));
      setStreams(authStreams);
      if (streamId && !authStreams.some((s) => s.id === streamId)) {
        setStreamId('');
      }
      return;
    }
    let live = true;
    const isCurrentScope = captureApiRequestScope();
    apiService
      .getStreamsByClass(classRoomId, { academicYearId, termId })
      .then((res) => {
        if (!live || !isCurrentScope()) return;
        const list = res?.data || [];
        setStreams(list);
        if (streamId && !list.some((s) => s.id === streamId)) {
          setStreamId('');
        }
      })
      .catch(() => {
        if (live && isCurrentScope()) setStreams([]);
      });
    return () => {
      live = false;
    };
  }, [classRoomId, academicYearId, termId, isLeadership, authorizedCtx]);

  // Available Learning Areas for selected Class & Stream
  const learningAreaOptions = useMemo(() => {
    if (!classRoomId) return [];
    if (isLeadership) {
      const grade = selectedClassObj?.gradeLevel;
      return allLearningAreas.filter((a) => !grade || a.gradeLevel === grade);
    }
    if (!authorizedCtx) return [];
    const authCls = authorizedCtx.assignedClasses.find((c) => c.id === classRoomId);
    const byStream =
      streamId && authCls?.subjectsByStream?.[streamId]
        ? authCls.subjectsByStream[streamId]
        : undefined;
    const list = byStream || authorizedCtx.authorizedSubjectsByClass?.[classRoomId] || [];
    return list.map((s) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      gradeLevel: s.gradeLevel || selectedClassObj?.gradeLevel || '',
    }));
  }, [classRoomId, streamId, isLeadership, selectedClassObj, allLearningAreas, authorizedCtx]);

  // Auto-select first learning area if required and none chosen
  useEffect(() => {
    if (
      toolMeta.requiresLearningArea &&
      learningAreaOptions.length > 0 &&
      !learningAreaOptions.some((a) => a.id === learningAreaId)
    ) {
      setLearningAreaId(learningAreaOptions[0].id);
    } else if (!toolMeta.requiresLearningArea && learningAreaId && !learningAreaOptions.some((a) => a.id === learningAreaId)) {
      setLearningAreaId('');
    }
  }, [learningAreaOptions, toolMeta.requiresLearningArea, learningAreaId]);

  // 5. Load Strands when Learning Area changes
  useEffect(() => {
    if (!learningAreaId) {
      setStrands([]);
      setStrandId('');
      setSubStrands([]);
      setSubStrandId('');
      return;
    }
    let live = true;
    const isCurrentScope = captureApiRequestScope();
    apiService
      .getStrandsByLearningArea(learningAreaId, selectedClassObj?.gradeLevel, {
        academicYearId,
        termId,
      })
      .then((res) => {
        if (!live || !isCurrentScope()) return;
        const list = res?.data || [];
        setStrands(list);
        if (strandId && !list.some((s) => s.id === strandId)) {
          setStrandId('');
        }
      })
      .catch(() => {
        if (live && isCurrentScope()) setStrands([]);
      });
    return () => {
      live = false;
    };
  }, [learningAreaId, selectedClassObj?.gradeLevel, academicYearId, termId]);

  // 6. Load Sub-strands when Strand changes
  useEffect(() => {
    if (!strandId) {
      setSubStrands([]);
      setSubStrandId('');
      return;
    }
    let live = true;
    const isCurrentScope = captureApiRequestScope();
    apiService
      .getSubStrandsByStrand(strandId, { academicYearId, termId })
      .then((res) => {
        if (!live || !isCurrentScope()) return;
        const list = res?.data || [];
        setSubStrands(list);
        if (subStrandId && !list.some((ss) => ss.id === subStrandId)) {
          setSubStrandId('');
        }
      })
      .catch(() => {
        if (live && isCurrentScope()) setSubStrands([]);
      });
    return () => {
      live = false;
    };
  }, [strandId, academicYearId, termId]);

  const selectedStrand = useMemo(
    () => strands.find((s) => s.id === strandId) || null,
    [strands, strandId]
  );
  const selectedSubStrand = useMemo(
    () => subStrands.find((ss) => ss.id === subStrandId) || null,
    [subStrands, subStrandId]
  );

  // 7. Load Enrolled Learner Roster whenever Class / Stream / Period changes
  const fetchRoster = useCallback(async () => {
    if (!classRoomId) {
      setRoster([]);
      return;
    }
    setLoadingRoster(true);
    setRosterError('');
    try {
      const res = await apiService.getAssessmentRoster({
        classroomId: classRoomId,
        streamId: streamId || undefined,
        academicYearId: academicYearId || undefined,
        termId: termId || undefined,
        learningAreaId: learningAreaId || undefined,
      });
      let rows: any[] = Array.isArray(res?.data) ? res.data : [];
      if (rows.length === 0) {
        const fallback = await apiService.getStudents({
          classroomId: classRoomId,
          streamId: streamId || undefined,
          academicYearId: academicYearId || undefined,
          limit: 200,
        });
        rows = Array.isArray(fallback?.data) ? fallback.data : [];
      }
      const mapped: RosterStudent[] = rows
        .map((s) => ({
          id: s.id,
          fullName:
            s.fullName ||
            s.name ||
            [s.firstName, s.middleName, s.lastName].filter(Boolean).join(' ') ||
            'Unnamed Learner',
          admissionNumber: s.admissionNumber || s.admNo || '—',
          profilePhotoUrl: s.profilePhotoUrl,
          streamId: s.streamId,
        }))
        .sort((a, b) => a.fullName.localeCompare(b.fullName));
      setRoster(mapped);
    } catch (err: any) {
      setRoster([]);
      setRosterError(err?.message || 'Unable to load enrolled learners for the selected class.');
    } finally {
      setLoadingRoster(false);
    }
  }, [classRoomId, streamId, academicYearId, termId, learningAreaId]);

  useEffect(() => {
    void fetchRoster();
  }, [fetchRoster]);

  // Filtered & paginated roster
  const filteredRoster = useMemo(() => {
    const q = learnerSearch.trim().toLowerCase();
    return roster.filter((student) => {
      if (assessmentScope === 'INDIVIDUAL' && selectedStudentIds.size > 0 && !selectedStudentIds.has(student.id)) {
        return false;
      }
      if (q) {
        const matches =
          student.fullName.toLowerCase().includes(q) ||
          student.admissionNumber.toLowerCase().includes(q);
        if (!matches) return false;
      }
      const assessed = hasEntryContent(entriesByStudent[student.id]);
      if (completionFilter === 'ASSESSED' && !assessed) return false;
      if (completionFilter === 'PENDING' && assessed) return false;
      return true;
    });
  }, [roster, assessmentScope, selectedStudentIds, learnerSearch, completionFilter, entriesByStudent]);

  const totalPages = Math.max(1, Math.ceil(filteredRoster.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRoster = useMemo(
    () => filteredRoster.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredRoster, safePage, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [learnerSearch, completionFilter, assessmentScope, classRoomId, streamId]);

  const assessedCount = useMemo(
    () => roster.filter((s) => hasEntryContent(entriesByStudent[s.id])).length,
    [roster, entriesByStudent]
  );

  // Entry Helpers
  const getOrInitEntry = (student: RosterStudent): AssessmentToolLearnerEntry => {
    return (
      entriesByStudent[student.id] || {
        studentId: student.id,
        studentName: student.fullName,
        admissionNumber: student.admissionNumber,
        profilePhotoUrl: student.profilePhotoUrl,
        indicatorRatings: {},
      }
    );
  };

  const updateStudentEntry = (
    student: RosterStudent,
    updater: (current: AssessmentToolLearnerEntry) => AssessmentToolLearnerEntry
  ) => {
    if (isLockedForTeacher) return;
    setEntriesByStudent((prev) => {
      const current = prev[student.id] || {
        studentId: student.id,
        studentName: student.fullName,
        admissionNumber: student.admissionNumber,
        profilePhotoUrl: student.profilePhotoUrl,
        indicatorRatings: {},
      };
      const next = updater({ ...current, assessedAt: new Date().toISOString() });
      return { ...prev, [student.id]: next };
    });
  };

  const setIndicatorRating = (student: RosterStudent, indicatorId: string, level: CBCRubric) => {
    updateStudentEntry(student, (curr) => {
      const existing = curr.indicatorRatings?.[indicatorId];
      const nextRatings = { ...(curr.indicatorRatings || {}) };
      if (existing === level) {
        delete nextRatings[indicatorId];
      } else {
        nextRatings[indicatorId] = level;
      }
      return { ...curr, indicatorRatings: nextRatings };
    });
  };

  // Indicator Management
  const handleAddIndicator = (customTitle?: string, customCat?: string, outcomeRef?: string) => {
    const t = (customTitle ?? newIndicatorTitle).trim();
    if (!t) return;
    const id = `ind-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setIndicators((prev) => [
      ...prev,
      {
        id,
        title: t,
        category: (customCat ?? newIndicatorCategory).trim() || undefined,
        outcomeRef,
      },
    ]);
    if (!customTitle) {
      setNewIndicatorTitle('');
      setNewIndicatorCategory('');
    }
  };

  const handleRemoveIndicator = (id: string) => {
    if (indicators.length <= 1) return;
    setIndicators((prev) => prev.filter((ind) => ind.id !== id));
  };

  const handleRestoreDraft = () => {
    if (!pendingDraft?.payload) return;
    const p = pendingDraft.payload;
    if (p.title) setTitle(p.title);
    if (p.assessmentDate) setAssessmentDate(p.assessmentDate);
    if (p.academicYearId) setAcademicYearId(p.academicYearId);
    if (p.termId) setTermId(p.termId);
    if (p.classRoomId) setClassRoomId(p.classRoomId);
    if (p.streamId !== undefined) setStreamId(p.streamId);
    if (p.learningAreaId !== undefined) setLearningAreaId(p.learningAreaId);
    if (p.strandId !== undefined) setStrandId(p.strandId);
    if (p.subStrandId !== undefined) setSubStrandId(p.subStrandId);
    if (p.specificLearningOutcome !== undefined) setSpecificLearningOutcome(p.specificLearningOutcome);
    if (p.activityDescription !== undefined) setActivityDescription(p.activityDescription);
    if (p.instructions !== undefined) setInstructions(p.instructions);
    if (Array.isArray(p.indicators) && p.indicators.length > 0) setIndicators(p.indicators);
    if (p.entriesByStudent) setEntriesByStudent(p.entriesByStudent);
    setPendingDraft(null);
  };

  // Save or Submit
  const handlePersist = async (targetStatus: AssessmentWorkflowStatus) => {
    setSaveError('');
    setSaveSuccess('');

    if (!title.trim()) {
      setSaveError('Please enter an assessment title.');
      return;
    }
    if (!classRoomId) {
      setSaveError('Please select an authorized class.');
      return;
    }
    if (toolMeta.requiresLearningArea && !learningAreaId) {
      setSaveError(`Learning area is required for ${toolMeta.name}.`);
      return;
    }
    if (!assessmentDate) {
      setSaveError('Please select the assessment date.');
      return;
    }
    if (indicators.length === 0) {
      setSaveError('Add at least one assessment indicator before saving.');
      return;
    }

    const entriesList = roster
      .map((s) => entriesByStudent[s.id])
      .filter((e): e is AssessmentToolLearnerEntry => hasEntryContent(e));

    if (
      ['SUBMITTED', 'PENDING_APPROVAL', 'APPROVED'].includes(targetStatus) &&
      entriesList.length === 0
    ) {
      setSaveError('Record performance levels or observations for at least one learner before submitting.');
      return;
    }

    const payload: Partial<AssessmentToolSession> = {
      toolType,
      title: title.trim(),
      isCustom,
      academicYearId: academicYearId || undefined,
      termId: termId || undefined,
      classRoomId,
      streamId: streamId || undefined,
      learningAreaId: learningAreaId || undefined,
      strandId: strandId || undefined,
      strandTitle: selectedStrand?.title || undefined,
      subStrandId: subStrandId || undefined,
      subStrandTitle: selectedSubStrand?.title || undefined,
      specificLearningOutcome: specificLearningOutcome || undefined,
      assessmentDate,
      activityDescription: activityDescription.trim() || undefined,
      instructions: instructions.trim() || undefined,
      indicators,
      entries: entriesList,
      status: targetStatus,
    };

    setSaving(true);
    try {
      const res = sessionId
        ? await apiService.updateAssessmentToolSession(sessionId, payload)
        : await apiService.createAssessmentToolSession(payload);

      if (!res.success || !res.data) {
        throw new Error(res.message || 'Unable to save assessment record.');
      }

      clearLocalAssessmentDraft(draftKey);
      setSessionId(res.data.id);
      setStatus(res.data.status);
      setParentVisible(res.data.parentVisible);
      setSaveSuccess(
        res.data.status === 'PENDING_APPROVAL'
          ? 'Assessment submitted for leadership approval and linked to learner digital portfolios.'
          : 'Assessment saved and synchronized with learner digital portfolios.'
      );
      onSaved(res.data);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save assessment. Please review your selections and try again.');
    } finally {
      setSaving(false);
    }
  };

  // Leadership Review Decision
  const handleReviewDecision = async (decision: 'APPROVE' | 'RETURN_FOR_REVISION') => {
    if (!sessionId) return;
    setSaving(true);
    setSaveError('');
    setSaveSuccess('');
    try {
      const res = await apiService.reviewAssessmentToolSession(sessionId, {
        decision,
        parentVisible: decision === 'APPROVE' ? reviewParentVisible : false,
        reviewComments: reviewComments.trim() || undefined,
      });
      if (!res.success || !res.data) {
        throw new Error(res.message || 'Unable to submit review decision.');
      }
      setStatus(res.data.status);
      setParentVisible(res.data.parentVisible);
      setSaveSuccess(
        decision === 'APPROVE'
          ? `Assessment approved${res.data.parentVisible ? ' and released to parent portal' : ' (internal school record only)'}.`
          : 'Assessment returned to the teacher for revision.'
      );
      onSaved(res.data);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to record leadership review.');
    } finally {
      setSaving(false);
    }
  };

  // Active drawer learner & navigation
  const activeLearnerIndex = useMemo(
    () => filteredRoster.findIndex((s) => s.id === activeLearnerId),
    [filteredRoster, activeLearnerId]
  );
  const activeLearner =
    activeLearnerIndex >= 0
      ? filteredRoster[activeLearnerIndex]
      : roster.find((s) => s.id === activeLearnerId) || null;
  const activeEntry = activeLearner ? getOrInitEntry(activeLearner) : null;

  const statusMeta = WORKFLOW_STATUS_META[status] || WORKFLOW_STATUS_META.DRAFT;

  return (
    <div className="space-y-5 pb-12">
      {/* Top Workspace Header */}
      <div className="rounded-2xl border border-primary/20 bg-surface-container-lowest p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onBack}
              className="mt-0.5 px-3 py-2 rounded-xl border border-outline-variant/40 bg-white hover:bg-rose-50 text-on-surface text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Tools Hub</span>
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-primary/10 text-primary text-xs font-extrabold">
                  <span className="material-symbols-outlined text-[15px]">{toolMeta.icon}</span>
                  <span>{toolMeta.name}</span>
                </span>
                {isCustom && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-primary text-[11px] font-bold">
                    Custom Assessment
                  </span>
                )}
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${statusMeta.badgeClass}`}>
                  <span className="material-symbols-outlined text-[13px]">{statusMeta.icon}</span>
                  <span>{statusMeta.label}</span>
                </span>
                {status === 'APPROVED' && (
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                    {parentVisible ? 'Released to Parents' : 'Approved (Internal Only)'}
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-black text-on-surface mt-1.5 truncate">
                {title || toolMeta.name}
              </h2>
              <p className="text-xs text-on-surface-variant">{toolMeta.description}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="px-3 py-2 rounded-xl bg-rose-50/70 border border-rose-200 text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-primary">
                Learners Assessed
              </div>
              <div className="text-sm font-black font-data-mono text-primary">
                {assessedCount} / {roster.length}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Draft Recovery Banner */}
      {pendingDraft && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-amber-950">
            <span className="material-symbols-outlined text-amber-800 mt-0.5">restore</span>
            <div className="text-xs">
              <p className="font-bold">Unsaved local progress found</p>
              <p className="text-amber-900">
                Recovered from {new Date(pendingDraft.savedAt).toLocaleString('en-KE')}. Restore to continue where you left off.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="px-3 py-1.5 rounded-lg bg-amber-800 hover:bg-amber-900 text-white text-xs font-bold cursor-pointer"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={() => {
                clearLocalAssessmentDraft(draftKey);
                setPendingDraft(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-950 text-xs font-bold cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Returned for revision / Locked notice */}
      {status === 'RETURNED_FOR_REVISION' && initialSession?.reviewComments && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900 space-y-1">
          <p className="font-extrabold flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px]">assignment_return</span>
            <span>Returned by Leadership for Revision ({initialSession.reviewedByName || 'Reviewer'})</span>
          </p>
          <p>{initialSession.reviewComments}</p>
        </div>
      )}
      {isLockedForTeacher && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950 flex items-center gap-2">
          <span className="material-symbols-outlined text-emerald-700">verified</span>
          <span>
            This assessment has been approved by school leadership and is read-only. Contact the Head Teacher or Deputy Head Teacher if revisions are required.
          </span>
        </div>
      )}

      {/* SECTION 1: Assessment Information & Curriculum Selection */}
      <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-outline-variant/20 pb-2.5">
          <h3 className="text-sm font-extrabold text-primary uppercase tracking-wide flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">tune</span>
            <span>1. Assessment Information & Curriculum Scope</span>
          </h3>
          {loadingContext && (
            <span className="text-xs text-on-surface-variant">Loading academic context...</span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="lg:col-span-2">
            <label htmlFor="tool-assess-title" className="block text-xs font-bold text-on-surface mb-1">
              Assessment Title <span className="text-red-700">*</span>
            </label>
            <input
              id="tool-assess-title"
              type="text"
              disabled={isLockedForTeacher}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g. ${toolMeta.defaultTitlePrefix}`}
              className="ui-field w-full text-sm"
            />
          </div>

          <div>
            <label htmlFor="tool-assess-date" className="block text-xs font-bold text-on-surface mb-1">
              Assessment Date <span className="text-red-700">*</span>
            </label>
            <input
              id="tool-assess-date"
              type="date"
              disabled={isLockedForTeacher}
              value={assessmentDate}
              onChange={(e) => setAssessmentDate(e.target.value)}
              className="ui-field w-full text-sm"
            />
          </div>

          <div>
            <label htmlFor="tool-assess-year" className="block text-xs font-bold text-on-surface mb-1">
              Academic Year <span className="text-red-700">*</span>
            </label>
            <select
              id="tool-assess-year"
              disabled={isLockedForTeacher || Boolean(sessionId)}
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              className="ui-field w-full text-sm"
            >
              <option value="">Select Academic Year</option>
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name} {y.isCurrent ? '(Current)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tool-assess-term" className="block text-xs font-bold text-on-surface mb-1">
              Term <span className="text-red-700">*</span>
            </label>
            <select
              id="tool-assess-term"
              disabled={isLockedForTeacher || Boolean(sessionId)}
              value={termId}
              onChange={(e) => setTermId(e.target.value)}
              className="ui-field w-full text-sm"
            >
              <option value="">Select Term</option>
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} {t.isCurrent ? '(Active)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tool-assess-class" className="block text-xs font-bold text-on-surface mb-1">
              Class <span className="text-red-700">*</span>
            </label>
            <select
              id="tool-assess-class"
              disabled={isLockedForTeacher || Boolean(sessionId)}
              value={classRoomId}
              onChange={(e) => {
                setClassRoomId(e.target.value);
                setStreamId('');
                setLearningAreaId('');
                setStrandId('');
                setSubStrandId('');
                setSpecificLearningOutcome('');
              }}
              className="ui-field w-full text-sm"
            >
              <option value="">Select Assigned Class</option>
              {classOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tool-assess-stream" className="block text-xs font-bold text-on-surface mb-1">
              Stream
            </label>
            <select
              id="tool-assess-stream"
              disabled={isLockedForTeacher || Boolean(sessionId)}
              value={streamId}
              onChange={(e) => setStreamId(e.target.value)}
              className="ui-field w-full text-sm"
            >
              <option value="">All Streams in Class</option>
              {streams.map((s) => (
                <option key={s.id} value={s.id}>
                  {resolveStreamName(s.id, s.name)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tool-assess-area" className="block text-xs font-bold text-on-surface mb-1">
              Learning Area {toolMeta.requiresLearningArea && <span className="text-red-700">*</span>}
            </label>
            <select
              id="tool-assess-area"
              disabled={isLockedForTeacher}
              value={learningAreaId}
              onChange={(e) => {
                setLearningAreaId(e.target.value);
                setStrandId('');
                setSubStrandId('');
                setSpecificLearningOutcome('');
              }}
              className="ui-field w-full text-sm"
            >
              <option value="">
                {toolMeta.requiresLearningArea ? 'Select Learning Area' : 'General / Cross-Curricular'}
              </option>
              {learningAreaOptions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tool-assess-strand" className="block text-xs font-bold text-on-surface mb-1">
              Strand
            </label>
            <select
              id="tool-assess-strand"
              disabled={isLockedForTeacher || !learningAreaId}
              value={strandId}
              onChange={(e) => {
                setStrandId(e.target.value);
                setSubStrandId('');
                setSpecificLearningOutcome('');
              }}
              className="ui-field w-full text-sm"
            >
              <option value="">
                {learningAreaId ? (strands.length ? 'Select Strand (Optional)' : 'No strands configured') : 'Select learning area first'}
              </option>
              {strands.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.code ? `${st.code}: ` : ''}
                  {st.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tool-assess-substrand" className="block text-xs font-bold text-on-surface mb-1">
              Sub-strand
            </label>
            <select
              id="tool-assess-substrand"
              disabled={isLockedForTeacher || !strandId}
              value={subStrandId}
              onChange={(e) => {
                setSubStrandId(e.target.value);
                setSpecificLearningOutcome('');
              }}
              className="ui-field w-full text-sm"
            >
              <option value="">
                {strandId ? (subStrands.length ? 'Select Sub-strand (Optional)' : 'No sub-strands configured') : 'Select strand first'}
              </option>
              {subStrands.map((ss) => (
                <option key={ss.id} value={ss.id}>
                  {ss.code ? `${ss.code}: ` : ''}
                  {ss.title}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="tool-assess-slo" className="block text-xs font-bold text-on-surface mb-1">
              Specific Learning Outcome (From Curriculum)
            </label>
            <select
              id="tool-assess-slo"
              disabled={isLockedForTeacher || !selectedSubStrand?.specificLearningOutcomes?.length}
              value={specificLearningOutcome}
              onChange={(e) => setSpecificLearningOutcome(e.target.value)}
              className="ui-field w-full text-sm"
            >
              <option value="">
                {selectedSubStrand?.specificLearningOutcomes?.length
                  ? 'Select a specific learning outcome'
                  : 'Select a sub-strand with KICD outcomes'}
              </option>
              {(selectedSubStrand?.specificLearningOutcomes || []).map((outcome, idx) => (
                <option key={idx} value={outcome}>
                  {outcome}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="tool-assess-activity" className="block text-xs font-bold text-on-surface mb-1">
              Assessment Activity
            </label>
            <input
              id="tool-assess-activity"
              type="text"
              disabled={isLockedForTeacher}
              value={activityDescription}
              onChange={(e) => setActivityDescription(e.target.value)}
              placeholder="Describe the classroom task, oral reading, project, or practical observation..."
              className="ui-field w-full text-sm"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="tool-assess-instructions" className="block text-xs font-bold text-on-surface mb-1">
              Assessment Instructions / Notes
            </label>
            <input
              id="tool-assess-instructions"
              type="text"
              disabled={isLockedForTeacher}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Criteria, materials, or teacher guidance for conducting this assessment..."
              className="ui-field w-full text-sm"
            />
          </div>
        </div>
      </section>

      {/* SECTION 2: Assessment Indicators */}
      <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/20 pb-2.5">
          <div>
            <h3 className="text-sm font-extrabold text-primary uppercase tracking-wide flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">checklist</span>
              <span>2. Assessment Indicators ({indicators.length})</span>
            </h3>
            <p className="text-xs text-on-surface-variant">
              Each learner is evaluated individually per indicator using the four CBC performance levels (EE, ME, AE, BE).
            </p>
          </div>
          {specificLearningOutcome && !isLockedForTeacher && (
            <button
              type="button"
              onClick={() =>
                handleAddIndicator(specificLearningOutcome, 'Learning Outcome', specificLearningOutcome)
              }
              className="px-3 py-1.5 rounded-lg bg-rose-50 text-primary border border-primary/25 hover:bg-rose-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">add_circle</span>
              <span>Add Selected Outcome as Indicator</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {indicators.map((ind, idx) => (
            <div
              key={ind.id}
              className="flex items-start justify-between gap-2 rounded-xl border border-outline-variant/30 bg-surface-container-low p-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black text-primary font-data-mono">
                    I{idx + 1}
                  </span>
                  {ind.category && (
                    <span className="px-2 py-0.5 rounded bg-white border border-outline-variant/30 text-[10px] font-bold text-on-surface-variant">
                      {ind.category}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  disabled={isLockedForTeacher}
                  value={ind.title}
                  onChange={(e) =>
                    setIndicators((prev) =>
                      prev.map((item) =>
                        item.id === ind.id ? { ...item, title: e.target.value } : item
                      )
                    )
                  }
                  aria-label={`Indicator ${idx + 1} title`}
                  className="w-full bg-transparent text-xs font-bold text-on-surface border-b border-transparent focus:border-primary focus:outline-none py-0.5"
                />
                {ind.description && (
                  <p className="text-[11px] text-on-surface-variant">{ind.description}</p>
                )}
              </div>
              {!isLockedForTeacher && indicators.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveIndicator(ind.id)}
                  aria-label={`Remove indicator ${ind.title}`}
                  className="p-1 rounded-lg text-on-surface-variant hover:text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </div>
          ))}
        </div>

        {!isLockedForTeacher && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
            <input
              type="text"
              value={newIndicatorTitle}
              onChange={(e) => setNewIndicatorTitle(e.target.value)}
              placeholder="Add custom assessment indicator (e.g. Solves two-step word problems accurately)"
              className="ui-field flex-1 text-xs"
            />
            <input
              type="text"
              value={newIndicatorCategory}
              onChange={(e) => setNewIndicatorCategory(e.target.value)}
              placeholder="Category (optional)"
              className="ui-field sm:w-44 text-xs"
            />
            <button
              type="button"
              onClick={() => handleAddIndicator()}
              disabled={!newIndicatorTitle.trim()}
              className="px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              <span>Add Indicator</span>
            </button>
          </div>
        )}
      </section>

      {/* SECTION 3: Performance Scale Legend & Learner Selection Controls */}
      <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-outline-variant/25 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-primary uppercase tracking-wide flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">table_chart</span>
                <span>3. Learner Assessment Recording Grid</span>
              </h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Click an indicator level to record performance inline, or open <strong>Comments &amp; Evidence</strong> to capture detailed observations and interventions.
              </p>
            </div>

            {/* Scope Toggle: Whole Class vs Individual Learners */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-outline-variant/40 bg-surface-container p-0.5">
                <button
                  type="button"
                  onClick={() => setAssessmentScope('WHOLE_CLASS')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    assessmentScope === 'WHOLE_CLASS'
                      ? 'bg-primary text-white shadow-2xs'
                      : 'text-on-surface hover:text-primary'
                  }`}
                >
                  Entire Class ({roster.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAssessmentScope('INDIVIDUAL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    assessmentScope === 'INDIVIDUAL'
                      ? 'bg-primary text-white shadow-2xs'
                      : 'text-on-surface hover:text-primary'
                  }`}
                >
                  Selected Learners ({selectedStudentIds.size})
                </button>
              </div>
            </div>
          </div>

          {/* Semantic Rubric Legend */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {PERFORMANCE_LEVELS.map((lvl) => (
              <div
                key={lvl.code}
                className={`rounded-xl border px-3 py-2 flex items-center gap-2 ${lvl.badgeClass}`}
              >
                <span className="font-black text-xs shrink-0">{lvl.code}</span>
                <span className="text-[11px] font-semibold truncate" title={lvl.description}>
                  {lvl.label}
                </span>
              </div>
            ))}
          </div>

          {/* Roster Filters & Individual Selector */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <input
                type="search"
                value={learnerSearch}
                onChange={(e) => setLearnerSearch(e.target.value)}
                placeholder="Search learner by name or admission number..."
                className="ui-field text-xs w-full sm:w-64"
              />
              <select
                aria-label="Filter learners by completion status"
                value={completionFilter}
                onChange={(e) => setCompletionFilter(e.target.value as any)}
                className="ui-field text-xs w-auto"
              >
                <option value="ALL">All Learners ({roster.length})</option>
                <option value="ASSESSED">Assessed ({assessedCount})</option>
                <option value="PENDING">Pending ({Math.max(0, roster.length - assessedCount)})</option>
              </select>
              <select
                aria-label="Rows per page"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="ui-field text-xs w-auto"
              >
                <option value={15}>15 per page</option>
                <option value={30}>30 per page</option>
                <option value={50}>50 per page</option>
              </select>
            </div>

            {assessmentScope === 'INDIVIDUAL' && roster.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedStudentIds(new Set(roster.map((s) => s.id)))}
                  className="px-2.5 py-1.5 rounded-lg border border-outline-variant/40 bg-white text-xs font-bold text-on-surface hover:bg-rose-50 cursor-pointer"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedStudentIds(new Set())}
                  className="px-2.5 py-1.5 rounded-lg border border-outline-variant/40 bg-white text-xs font-bold text-on-surface hover:bg-rose-50 cursor-pointer"
                >
                  Clear Selection
                </button>
              </div>
            )}
          </div>

          {/* Individual Learner Picker Chips when in INDIVIDUAL mode and no filter applied */}
          {assessmentScope === 'INDIVIDUAL' && roster.length > 0 && (
            <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 space-y-2">
              <div className="text-[11px] font-bold text-on-surface-variant">
                Select learners to include in this focused assessment (leave empty to show all while choosing):
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {roster.map((s) => {
                  const active = selectedStudentIds.has(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedStudentIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(s.id)) next.delete(s.id);
                          else next.add(s.id);
                          return next;
                        });
                      }}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-primary text-white border-primary'
                          : 'bg-white text-on-surface border-outline-variant/40 hover:border-primary'
                      }`}
                    >
                      {s.fullName} ({s.admissionNumber})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Table Content */}
        {loadingRoster ? (
          <div className="p-10 text-center space-y-2">
            <div className="w-7 h-7 border-3 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-semibold text-on-surface-variant">
              Loading enrolled learners from class register...
            </p>
          </div>
        ) : rosterError ? (
          <div role="alert" className="p-6 text-center space-y-2">
            <p className="text-sm font-semibold text-red-800">{rosterError}</p>
            <button
              type="button"
              onClick={() => void fetchRoster()}
              className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold cursor-pointer"
            >
              Retry Loading Learners
            </button>
          </div>
        ) : !classRoomId ? (
          <div className="p-10 text-center text-xs text-on-surface-variant">
            Select an authorized class above to load its learner roster.
          </div>
        ) : filteredRoster.length === 0 ? (
          <div className="p-10 text-center text-xs text-on-surface-variant space-y-1">
            <span className="material-symbols-outlined text-3xl text-outline">group_off</span>
            <p className="font-bold text-on-surface">No learners match the current filters</p>
            <p>Check the selected class, stream, or learner search filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[64vh]">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-20 bg-[#f9ecee] text-primary border-b border-primary/20">
                <tr>
                  <th scope="col" className="p-3 font-extrabold w-12">#</th>
                  <th scope="col" className="p-3 font-extrabold min-w-[210px]">Learner Name</th>
                  <th scope="col" className="p-3 font-extrabold w-28">Adm. No.</th>
                  <th scope="col" className="p-3 font-extrabold min-w-[380px]">
                    Assessment Indicators &amp; Performance Level
                  </th>
                  <th scope="col" className="p-3 font-extrabold min-w-[180px]">Teacher&apos;s Comment</th>
                  <th scope="col" className="p-3 font-extrabold text-right w-40">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20">
                {paginatedRoster.map((student, idx) => {
                  const serial = (safePage - 1) * pageSize + idx + 1;
                  const entry = entriesByStudent[student.id];
                  const assessed = hasEntryContent(entry);
                  const initials = student.fullName
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((p) => p[0] || '')
                    .join('')
                    .toUpperCase();

                  return (
                    <tr
                      key={student.id}
                      className={`transition-colors ${
                        assessed ? 'bg-white hover:bg-rose-50/30' : 'bg-slate-50/40 hover:bg-rose-50/30'
                      }`}
                    >
                      <td className="p-3 font-data-mono font-bold text-on-surface-variant align-top">
                        {serial}
                      </td>
                      <td className="p-3 align-top">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center justify-center font-bold text-[11px] shrink-0 overflow-hidden">
                            {student.profilePhotoUrl ? (
                              <img
                                src={student.profilePhotoUrl}
                                alt={student.fullName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              initials
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-on-surface truncate">
                              {student.fullName}
                            </div>
                            <span
                              className={`inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-bold ${
                                assessed
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}
                            >
                              {assessed ? 'Assessed' : 'Pending'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 font-data-mono text-on-surface-variant align-top">
                        {student.admissionNumber}
                      </td>
                      <td className="p-3 align-top">
                        <div className="space-y-1.5">
                          {indicators.map((ind, iIdx) => {
                            const selected = entry?.indicatorRatings?.[ind.id];
                            return (
                              <div
                                key={ind.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-outline-variant/25 bg-surface-container-low/60 px-2.5 py-1.5"
                              >
                                <span
                                  className="text-[11px] font-semibold text-on-surface truncate max-w-[220px]"
                                  title={ind.title}
                                >
                                  <strong className="text-primary mr-1">I{iIdx + 1}:</strong>
                                  {ind.title}
                                </span>
                                <div className="flex items-center gap-1 shrink-0" role="group" aria-label={`${student.fullName} - ${ind.title}`}>
                                  {PERFORMANCE_LEVELS.map((lvl) => {
                                    const active = selected === lvl.code;
                                    return (
                                      <button
                                        key={lvl.code}
                                        type="button"
                                        disabled={isLockedForTeacher}
                                        title={`${lvl.code} · ${lvl.label}`}
                                        aria-pressed={active}
                                        onClick={() => setIndicatorRating(student, ind.id, lvl.code)}
                                        className={`px-2 py-0.5 rounded border text-[11px] font-extrabold transition-all cursor-pointer disabled:opacity-60 ${
                                          active ? lvl.selectedButtonClass : lvl.unselectedButtonClass
                                        }`}
                                      >
                                        {lvl.code}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                      <td className="p-3 align-top">
                        <div className="space-y-1">
                          {entry?.overallLevel && (
                            <span
                              className={`inline-block px-2 py-0.5 rounded border text-[10px] font-extrabold ${
                                PERFORMANCE_LEVEL_MAP[entry.overallLevel].badgeClass
                              }`}
                            >
                              Overall: {entry.overallLevel} · {PERFORMANCE_LEVEL_MAP[entry.overallLevel].shortLabel}
                            </span>
                          )}
                          <p className="text-[11px] text-on-surface-variant line-clamp-2">
                            {entry?.generalObservations ||
                              entry?.teacherRemarks ||
                              entry?.areasRequiringSupport ||
                              'No comments recorded yet'}
                          </p>
                        </div>
                      </td>
                      <td className="p-3 text-right align-top">
                        <button
                          type="button"
                          onClick={() => setActiveLearnerId(student.id)}
                          className="px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary hover:text-white text-primary font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <span className="material-symbols-outlined text-[15px]">rate_review</span>
                          <span>Comments &amp; Evidence</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {filteredRoster.length > 0 && (
          <div className="px-4 py-3 border-t border-outline-variant/25 bg-surface-container-low flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-on-surface-variant font-medium">
              Showing {(safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, filteredRoster.length)} of {filteredRoster.length} learners
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg border border-outline-variant/40 bg-white text-on-surface font-bold disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <span className="px-2 font-data-mono font-bold">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-lg border border-outline-variant/40 bg-white text-on-surface font-bold disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 4: Feedback Messages & Persistence Controls */}
      {saveError && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs font-semibold text-red-900 flex items-center gap-2">
          <span className="material-symbols-outlined text-red-700">error</span>
          <span>{saveError}</span>
        </div>
      )}
      {saveSuccess && (
        <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <span className="material-symbols-outlined text-emerald-700">check_circle</span>
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* Save & Workflow Action Bar */}
      <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="text-xs text-on-surface-variant">
          <p className="font-bold text-on-surface">
            Portfolio &amp; Parent Release Policy
          </p>
          <p>
            Saved entries immediately update each learner&apos;s digital assessment portfolio. Parents only view records after school leadership approves and releases them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isLockedForTeacher && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handlePersist(assessedCount > 0 ? 'IN_PROGRESS' : 'DRAFT')}
                className="px-4 py-2.5 rounded-xl border border-primary/35 bg-white hover:bg-rose-50 text-primary font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[17px]">save</span>
                <span>{saving ? 'Saving...' : 'Save Draft / Progress'}</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handlePersist('PENDING_APPROVAL')}
                className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[17px]">send</span>
                <span>{saving ? 'Submitting...' : 'Save & Submit for Approval'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Leadership Review Panel (when editing/inspecting a saved session as Head Teacher / Admin) */}
      {isLeadership && sessionId && (
        <section className="rounded-2xl border border-primary/25 bg-[#fdf5f6] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-primary flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">verified_user</span>
              <span>Leadership Approval &amp; Parent Release Controls</span>
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-bold text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={reviewParentVisible}
                onChange={(e) => setReviewParentVisible(e.target.checked)}
                className="rounded border-primary text-primary"
              />
              <span>Make visible on Parent Portal upon approval</span>
            </label>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={reviewComments}
              onChange={(e) => setReviewComments(e.target.value)}
              placeholder="Optional leadership review comments or revision feedback..."
              className="ui-field flex-1 text-xs bg-white"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleReviewDecision('RETURN_FOR_REVISION')}
                className="px-3.5 py-2 rounded-xl border border-red-300 bg-white hover:bg-red-50 text-red-800 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Return for Revision
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleReviewDecision('APPROVE')}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Approve Assessment
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Slide-over Drawer: Per-Learner Detailed Observations, Evidence & Interventions */}
      {activeLearner && activeEntry && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-2xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Assessment details for ${activeLearner.fullName}`}
            className="w-full max-w-2xl bg-white h-full flex flex-col shadow-2xl border-l border-outline-variant/30"
          >
            {/* Drawer Header */}
            <div className="p-4 sm:p-5 border-b border-outline-variant/25 bg-[#f9ecee] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary">
                  {toolMeta.shortName} · Learner Feedback Drawer
                </span>
                <h3 className="text-base font-black text-on-surface truncate">
                  {activeLearner.fullName}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  Adm. {activeLearner.admissionNumber} · Learner {Math.max(1, activeLearnerIndex + 1)} of {filteredRoster.length || roster.length}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={activeLearnerIndex <= 0}
                  onClick={() => {
                    if (activeLearnerIndex > 0) {
                      setActiveLearnerId(filteredRoster[activeLearnerIndex - 1].id);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-outline-variant/40 text-xs font-bold text-on-surface disabled:opacity-40 cursor-pointer"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  disabled={activeLearnerIndex < 0 || activeLearnerIndex >= filteredRoster.length - 1}
                  onClick={() => {
                    if (activeLearnerIndex >= 0 && activeLearnerIndex < filteredRoster.length - 1) {
                      setActiveLearnerId(filteredRoster[activeLearnerIndex + 1].id);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-outline-variant/40 text-xs font-bold text-on-surface disabled:opacity-40 cursor-pointer"
                >
                  Next →
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLearnerId(null)}
                  aria-label="Close learner drawer"
                  className="p-1.5 rounded-lg bg-white border border-outline-variant/40 text-on-surface hover:bg-rose-50 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* Indicators with full descriptive labels */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-primary">
                  Indicator Performance Levels
                </h4>
                {indicators.map((ind, iIdx) => {
                  const selected = activeEntry.indicatorRatings?.[ind.id];
                  return (
                    <div
                      key={ind.id}
                      className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 space-y-2"
                    >
                      <div className="text-xs font-bold text-on-surface">
                        I{iIdx + 1}. {ind.title}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {PERFORMANCE_LEVELS.map((lvl) => {
                          const active = selected === lvl.code;
                          return (
                            <button
                              key={lvl.code}
                              type="button"
                              disabled={isLockedForTeacher}
                              onClick={() => setIndicatorRating(activeLearner, ind.id, lvl.code)}
                              className={`px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer disabled:opacity-60 ${
                                active ? lvl.selectedButtonClass : lvl.unselectedButtonClass
                              }`}
                            >
                              <div className="text-xs font-black">{lvl.code}</div>
                              <div className="text-[10px] font-semibold leading-tight">
                                {lvl.label}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Overall Competency Achievement (for Summative & Summary) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold uppercase tracking-wider text-primary">
                  Overall Competency Achievement Level (Optional)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  <button
                    type="button"
                    disabled={isLockedForTeacher}
                    onClick={() =>
                      updateStudentEntry(activeLearner, (c) => ({ ...c, overallLevel: undefined }))
                    }
                    className={`px-2.5 py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                      !activeEntry.overallLevel
                        ? 'bg-primary text-white border-primary'
                        : 'bg-white text-on-surface border-outline-variant/40'
                    }`}
                  >
                    Not Set
                  </button>
                  {PERFORMANCE_LEVELS.map((lvl) => {
                    const active = activeEntry.overallLevel === lvl.code;
                    return (
                      <button
                        key={lvl.code}
                        type="button"
                        disabled={isLockedForTeacher}
                        onClick={() =>
                          updateStudentEntry(activeLearner, (c) => ({ ...c, overallLevel: lvl.code }))
                        }
                        className={`px-2.5 py-2 rounded-lg border text-xs font-extrabold cursor-pointer ${
                          active ? lvl.selectedButtonClass : lvl.unselectedButtonClass
                        }`}
                      >
                        {lvl.code} · {lvl.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tool-specific fields */}
              {toolType === 'LEARNER_OBSERVATION' && (
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Observation Category
                  </label>
                  <select
                    disabled={isLockedForTeacher}
                    value={activeEntry.observationCategory || ''}
                    onChange={(e) =>
                      updateStudentEntry(activeLearner, (c) => ({
                        ...c,
                        observationCategory: e.target.value || undefined,
                      }))
                    }
                    className="ui-field w-full text-xs"
                  >
                    <option value="">Select category</option>
                    {OBSERVATION_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {toolType === 'READING' && (
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Reading Activity / Passage
                  </label>
                  <input
                    type="text"
                    disabled={isLockedForTeacher}
                    value={activeEntry.readingActivity || ''}
                    onChange={(e) =>
                      updateStudentEntry(activeLearner, (c) => ({
                        ...c,
                        readingActivity: e.target.value,
                      }))
                    }
                    placeholder="e.g. Guided oral reading passage, storybook retelling..."
                    className="ui-field w-full text-xs"
                  />
                </div>
              )}

              {(toolType === 'COMPETENCY_CHECKLIST' || toolType === 'SOCIAL_EMOTIONAL') && (
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-bold text-on-surface mb-1.5">
                      Core Competencies Observed
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {KICD_CORE_COMPETENCIES.map((comp) => {
                        const selected = activeEntry.targetedCompetencies?.includes(comp.code);
                        return (
                          <button
                            key={comp.code}
                            type="button"
                            disabled={isLockedForTeacher}
                            onClick={() =>
                              updateStudentEntry(activeLearner, (c) => {
                                const list = new Set(c.targetedCompetencies || []);
                                if (list.has(comp.code)) list.delete(comp.code);
                                else list.add(comp.code);
                                return { ...c, targetedCompetencies: Array.from(list) };
                              })
                            }
                            className={`px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer ${
                              selected
                                ? 'bg-primary text-white border-primary'
                                : 'bg-white text-on-surface border-outline-variant/40'
                            }`}
                          >
                            {comp.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-on-surface mb-1.5">
                      KICD Core Values Demonstrated
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {KICD_CORE_VALUES.map((val) => {
                        const selected = activeEntry.valuesObserved?.includes(val.code);
                        return (
                          <button
                            key={val.code}
                            type="button"
                            disabled={isLockedForTeacher}
                            onClick={() =>
                              updateStudentEntry(activeLearner, (c) => {
                                const list = new Set(c.valuesObserved || []);
                                if (list.has(val.code)) list.delete(val.code);
                                else list.add(val.code);
                                return { ...c, valuesObserved: Array.from(list) };
                              })
                            }
                            className={`px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer ${
                              selected
                                ? 'bg-primary text-white border-primary'
                                : 'bg-white text-on-surface border-outline-variant/40'
                            }`}
                          >
                            {val.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Qualitative Feedback Fields */}
              <div className="grid grid-cols-1 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    General Observations
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLockedForTeacher}
                    value={activeEntry.generalObservations || ''}
                    onChange={(e) =>
                      updateStudentEntry(activeLearner, (c) => ({
                        ...c,
                        generalObservations: e.target.value,
                      }))
                    }
                    placeholder="Constructive classroom observations of learner performance and engagement..."
                    className="ui-field w-full text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Evidence of Learning
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLockedForTeacher}
                    value={activeEntry.evidenceOfLearning || ''}
                    onChange={(e) =>
                      updateStudentEntry(activeLearner, (c) => ({
                        ...c,
                        evidenceOfLearning: e.target.value,
                      }))
                    }
                    placeholder="Oral response, classwork artefact, practical demonstration, or portfolio work sample..."
                    className="ui-field w-full text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-900 mb-1">
                    Strengths Demonstrated
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLockedForTeacher}
                    value={activeEntry.strengths || ''}
                    onChange={(e) =>
                      updateStudentEntry(activeLearner, (c) => ({
                        ...c,
                        strengths: e.target.value,
                      }))
                    }
                    placeholder="Specific competencies or skills demonstrated confidently..."
                    className="ui-field w-full text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-amber-900 mb-1">
                    Areas Requiring Support
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLockedForTeacher}
                    value={activeEntry.areasRequiringSupport || ''}
                    onChange={(e) =>
                      updateStudentEntry(activeLearner, (c) => ({
                        ...c,
                        areasRequiringSupport: e.target.value,
                      }))
                    }
                    placeholder="Concepts or skills where guided practice is needed..."
                    className="ui-field w-full text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-blue-900 mb-1">
                    Recommended Intervention
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLockedForTeacher}
                    value={activeEntry.recommendedIntervention || ''}
                    onChange={(e) =>
                      updateStudentEntry(activeLearner, (c) => ({
                        ...c,
                        recommendedIntervention: e.target.value,
                      }))
                    }
                    placeholder="Actionable scaffolding, peer support, or home practice recommendation..."
                    className="ui-field w-full text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Additional Remarks
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLockedForTeacher}
                    value={activeEntry.teacherRemarks || ''}
                    onChange={(e) =>
                      updateStudentEntry(activeLearner, (c) => ({
                        ...c,
                        teacherRemarks: e.target.value,
                      }))
                    }
                    placeholder="Any additional teacher notes for the learner portfolio..."
                    className="ui-field w-full text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-outline-variant/25 bg-surface-container-low flex items-center justify-between gap-2">
              <span className="text-[11px] text-on-surface-variant">
                Changes are held in workspace draft until you save or submit.
              </span>
              <button
                type="button"
                onClick={() => setActiveLearnerId(null)}
                className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
