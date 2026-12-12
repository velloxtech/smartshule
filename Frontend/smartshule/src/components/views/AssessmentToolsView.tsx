import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  apiService,
  captureApiRequestScope,
  TeacherAuthorizedContext,
} from '../../services/api';
import {
  AcademicTerm,
  AcademicYear,
  AssessmentToolSession,
  AssessmentReportRecord,
  AssessmentToolsSummaryData,
  AssessmentToolType,
  BackendLearningArea,
  BackendStrand,
  ClassRoom,
  StreamItem,
  UserRole,
} from '../../types';
import {
  ASSESSMENT_TOOL_TEMPLATES,
  getAssessmentToolMeta,
  WORKFLOW_STATUS_META,
} from '../../utils/assessmentTools';
import { resolveGradeName, resolveStreamName } from '../../utils/formatters';
import { AssessmentToolReports } from '../assessments/AssessmentToolReports';
import {
  AssessmentToolWorkspace,
  WorkspacePrefillMetadata,
} from '../assessments/AssessmentToolWorkspace';

type HubTab = 'templates' | 'my-assessments' | 'records' | 'analysis';

const LEADERSHIP_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.HEAD_TEACHER,
  UserRole.DEPUTY_HEAD_TEACHER,
];

export const AssessmentToolsView: React.FC = () => {
  const { user } = useAuth();
  const isLeadership = Boolean(user?.role && LEADERSHIP_ROLES.includes(user.role));

  // Period context
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [selectedYearId, setSelectedYearId] = useState<string>('');
  const [selectedTermId, setSelectedTermId] = useState<string>('');

  // Data state
  const [summary, setSummary] = useState<AssessmentToolsSummaryData | null>(null);
  const [sessions, setSessions] = useState<AssessmentToolSession[]>([]);
  const [allYearRecords, setAllYearRecords] = useState<AssessmentReportRecord[]>([]);
  const loadRevision = useRef(0);
  const reportRecords = useMemo(() => allYearRecords.filter(record => record.termId.replace(/-t([1-3])$/, '-$1') === selectedTermId.replace(/-t([1-3])$/, '-$1')), [allYearRecords, selectedTermId]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [contextRevision, setContextRevision] = useState(0);

  // Navigation & Active Workspace
  const [activeTab, setActiveTab] = useState<HubTab>('templates');
  const [workspaceState, setWorkspaceState] = useState<{
    open: boolean;
    toolType: AssessmentToolType;
    session?: AssessmentToolSession | null;
    isCustom?: boolean;
    prefill?: WorkspacePrefillMetadata;
  }>({ open: false, toolType: 'FORMATIVE' });

  // My Assessments filters & delete confirmation
  const [listSearch, setListSearch] = useState('');
  const [listToolFilter, setListToolFilter] = useState<string>('ALL');
  const [listStatusFilter, setListStatusFilter] = useState<string>('ALL');
  const [deleteTarget, setDeleteTarget] = useState<AssessmentToolSession | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Create Custom Assessment Modal state
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customToolType, setCustomToolType] = useState<AssessmentToolType>('FORMATIVE');
  const [customTermId, setCustomTermId] = useState('');
  const [customClassId, setCustomClassId] = useState('');
  const [customStreamId, setCustomStreamId] = useState('');
  const [customAreaId, setCustomAreaId] = useState('');
  const [customStrandId, setCustomStrandId] = useState('');
  const [customDate, setCustomDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [customInstructions, setCustomInstructions] = useState('');
  const [customError, setCustomError] = useState('');

  // Catalog for custom modal
  const [authCtx, setAuthCtx] = useState<TeacherAuthorizedContext | null>(null);
  const [allClasses, setAllClasses] = useState<ClassRoom[]>([]);
  const [customStreams, setCustomStreams] = useState<StreamItem[]>([]);
  const [allAreas, setAllAreas] = useState<BackendLearningArea[]>([]);
  const [customStrands, setCustomStrands] = useState<BackendStrand[]>([]);

  // Load academic years & current context once
  useEffect(() => {
    let live = true;
    const isCurrentScope = captureApiRequestScope();
    Promise.all([
      apiService.getYears(),
      apiService.getCurrentContext().catch(() => ({ success: false, data: null as any })),
    ]).then(([yearsRes, ctxRes]) => {
      if (!live || !isCurrentScope()) return;
      if (!yearsRes.success || !Array.isArray(yearsRes.data)) throw new Error(yearsRes.message || 'Academic years could not be loaded.');
      const list = yearsRes.data;
      if (!list.length) {setError('No academic years are configured. Add an academic year before recording assessments.'); setLoading(false);}
      setYears(list);
      const yr =
        ctxRes?.data?.currentYear?.id ||
        list.find((y) => y.isCurrent)?.id ||
        list[0]?.id ||
        '';
      setSelectedYearId(yr);
      if (ctxRes?.data?.currentTerm?.id) {
        setSelectedTermId(ctxRes.data.currentTerm.id);
      }
    }).catch(err => {if (live && isCurrentScope()) {setError(err.message || 'Academic context could not be loaded.'); setLoading(false);}});
    return () => {
      live = false; loadRevision.current++;
    };
  }, [contextRevision]);

  // Resolve a term belonging to the selected year before fetching any metrics.
  useEffect(() => {
    setTerms([]); setSelectedTermId(''); setSummary(null); setAllYearRecords([]); setSessions([]);
    if (!selectedYearId) return;
    let live = true;
    const isCurrentScope = captureApiRequestScope(); setLoading(true); setError('');
    apiService.getTerms(selectedYearId).then(res => {
      if (!live || !isCurrentScope()) return;
      if (!res.success || !Array.isArray(res.data)) throw new Error(res.message || 'Academic terms could not be loaded.');
      const list = res.data;
      setTerms(list);
      if (!list.length) {setError('No terms are configured for this academic year.'); setLoading(false); return;}
      setSelectedTermId((list.find(term => term.isCurrent) || list[0]).id);
    }).catch(err => {if (live && isCurrentScope()) {setError(err.message || 'Academic terms could not be loaded.'); setLoading(false);}});
    return () => {live = false; loadRevision.current++;};
  }, [selectedYearId, contextRevision]);

  // Fetch summary + sessions for selected year/term
  const loadHubData = useCallback(async () => {
    const revision = ++loadRevision.current;
    const currentScope = captureApiRequestScope();
    if (!selectedYearId || !selectedTermId || !terms.some(t => t.id === selectedTermId)) return;
    setLoading(true); setError(''); setSummary(null); setAllYearRecords([]); setSessions([]);
    try {
      const [sumRes, sessRes, recordsRes] = await Promise.all([
        apiService.getAssessmentToolsSummary({academicYearId: selectedYearId, termId: selectedTermId}),
        apiService.listAssessmentToolSessions({academicYearId: selectedYearId, termId: selectedTermId}),
        apiService.getAssessmentReportingRecords({academicYearId: selectedYearId}),
      ]);
      if (!currentScope() || revision !== loadRevision.current) return;
      if (!sumRes.success || !sumRes.data) throw new Error(sumRes.message || 'Assessment summary could not be loaded.');
      if (!sessRes.success || !Array.isArray(sessRes.data)) throw new Error(sessRes.message || 'Tool sessions could not be loaded.');
      if (!recordsRes.success || !Array.isArray(recordsRes.data)) throw new Error(recordsRes.message || 'Recorded CBC results could not be loaded.');
      setSummary(sumRes.data); setSessions(sessRes.data); setAllYearRecords(recordsRes.data);
    } catch (err: any) {
      if (currentScope() && revision === loadRevision.current) setError(err.message || 'Unable to load assessment data.');
    } finally {
      if (currentScope() && revision === loadRevision.current) setLoading(false);
    }
  }, [selectedYearId, selectedTermId, terms]);

  useEffect(() => {void loadHubData(); return () => {loadRevision.current++;};}, [loadHubData]);

  // Load classes & learning areas when Custom Modal opens
  useEffect(() => {
    if (!customModalOpen || !selectedYearId) return;
    let live = true;
    setCustomTermId((prev) => prev || selectedTermId);
    if (isLeadership) {
      Promise.all([
        apiService.getClasses(undefined, { academicYearId: selectedYearId, termId: selectedTermId }),
        apiService.getLearningAreas({ academicYearId: selectedYearId, termId: selectedTermId }),
      ]).then(([clsRes, areaRes]) => {
        if (!live) return;
        setAllClasses(clsRes?.data || []);
        setAllAreas(areaRes?.data || []);
      });
    } else {
      apiService
        .getTeacherAuthorizedContext(selectedYearId, selectedTermId || undefined)
        .then((res) => {
          if (!live || !res.success || !res.data) return;
          setAuthCtx(res.data);
        });
    }
    return () => {
      live = false;
    };
  }, [customModalOpen, selectedYearId, selectedTermId, isLeadership]);

  const customClassOptions = useMemo(() => {
    if (isLeadership) {
      return allClasses.map((c) => ({
        id: c.id,
        name: c.name || resolveGradeName(c.gradeLevel),
        gradeLevel: c.gradeLevel,
      }));
    }
    return (authCtx?.assignedClasses || []).map((c) => ({
      id: c.id,
      name: c.name || resolveGradeName(c.gradeLevel),
      gradeLevel: c.gradeLevel,
    }));
  }, [isLeadership, allClasses, authCtx]);

  // Load streams for custom modal class
  useEffect(() => {
    if (!customModalOpen || !customClassId) {
      setCustomStreams([]);
      return;
    }
    if (!isLeadership && authCtx) {
      const cls = authCtx.assignedClasses.find((c) => c.id === customClassId);
      setCustomStreams(
        (cls?.streams || []).map((s) => ({
          id: s.id,
          classRoomId: customClassId,
          name: s.name,
          capacity: 0,
        }))
      );
      return;
    }
    apiService
      .getStreamsByClass(customClassId, { academicYearId: selectedYearId, termId: selectedTermId })
      .then((res) => setCustomStreams(res?.data || []))
      .catch(() => setCustomStreams([]));
  }, [customModalOpen, customClassId, isLeadership, authCtx, selectedYearId, selectedTermId]);

  const customAreaOptions = useMemo(() => {
    if (!customClassId) return [];
    const cls = customClassOptions.find((c) => c.id === customClassId);
    if (isLeadership) {
      return allAreas.filter((a) => !cls?.gradeLevel || a.gradeLevel === cls.gradeLevel);
    }
    if (!authCtx) return [];
    const authCls = authCtx.assignedClasses.find((c) => c.id === customClassId);
    const byStream =
      customStreamId && authCls?.subjectsByStream?.[customStreamId]
        ? authCls.subjectsByStream[customStreamId]
        : undefined;
    return byStream || authCtx.authorizedSubjectsByClass?.[customClassId] || [];
  }, [customClassId, customStreamId, customClassOptions, isLeadership, allAreas, authCtx]);

  // Load strands for custom modal area
  useEffect(() => {
    if (!customModalOpen || !customAreaId) {
      setCustomStrands([]);
      return;
    }
    const cls = customClassOptions.find((c) => c.id === customClassId);
    apiService
      .getStrandsByLearningArea(customAreaId, cls?.gradeLevel, {
        academicYearId: selectedYearId,
        termId: customTermId || selectedTermId,
      })
      .then((res) => setCustomStrands(res?.data || []))
      .catch(() => setCustomStrands([]));
  }, [customModalOpen, customAreaId, customClassId, customClassOptions, selectedYearId, customTermId, selectedTermId]);

  const handleLaunchCustomAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError('');
    const meta = getAssessmentToolMeta(customToolType);
    if (!customTitle.trim()) {
      setCustomError('Enter an assessment name.');
      return;
    }
    if (!customClassId) {
      setCustomError('Select a class.');
      return;
    }
    if (meta.requiresLearningArea && !customAreaId) {
      setCustomError(`Select a learning area for ${meta.name}.`);
      return;
    }
    const strand = customStrands.find((s) => s.id === customStrandId);
    setCustomModalOpen(false);
    setWorkspaceState({
      open: true,
      toolType: customToolType,
      isCustom: true,
      session: null,
      prefill: {
        title: customTitle.trim(),
        classRoomId: customClassId,
        streamId: customStreamId || undefined,
        learningAreaId: customAreaId || undefined,
        strandId: customStrandId || undefined,
        strandTitle: strand?.title,
        assessmentDate: customDate,
        academicYearId: selectedYearId,
        termId: customTermId || selectedTermId,
        instructions: customInstructions.trim() || undefined,
      },
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiService.deleteAssessmentToolSession(deleteTarget.id);
      if (!res.success) throw new Error(res.message || 'Unable to delete assessment.');
      setSessions((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      setDeleteTarget(null);
      void loadHubData();
    } catch (err: any) {
      window.alert(err?.message || 'Unable to delete assessment session.');
    } finally {
      setDeleting(false);
    }
  };

  const filteredMySessions = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return sessions.filter((s) => {
      if (listToolFilter !== 'ALL' && s.toolType !== listToolFilter) return false;
      if (listStatusFilter !== 'ALL' && s.status !== listStatusFilter) return false;
      if (q) {
        const hit =
          s.title.toLowerCase().includes(q) ||
          (s.className || '').toLowerCase().includes(q) ||
          (s.learningAreaName || '').toLowerCase().includes(q) ||
          (s.teacherName || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [sessions, listSearch, listToolFilter, listStatusFilter]);

  // If workspace is active, render the interactive recording workspace
  if (workspaceState.open) {
    return (
      <AssessmentToolWorkspace
        initialToolType={workspaceState.toolType}
        initialSession={workspaceState.session}
        isCustomInitial={workspaceState.isCustom}
        prefillMetadata={workspaceState.prefill}
        isLeadership={isLeadership}
        onBack={() => {
          setWorkspaceState({ open: false, toolType: 'FORMATIVE' });
          void loadHubData();
        }}
        onSaved={(saved) => {
          setSessions((prev) => {
            const exists = prev.some((s) => s.id === saved.id);
            return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev];
          });
        }}
      />
    );
  }

  return (
    <div className="reference-assessments space-y-6 pb-12">
      {/* Top Grace Seeds School Header */}
      <header className="rounded-2xl bg-gradient-to-r from-[#5d0c1f] via-primary to-[#8c1934] text-white p-5 sm:p-6 shadow-md border border-primary/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-extrabold uppercase tracking-wider">
                Grace Seeds School · CBC / CBE
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] font-bold">
                {summary?.academicYearName || years.find(year => year.id === selectedYearId)?.name || 'Select academic year'} · {summary?.termName || terms.find(term => term.id === selectedTermId)?.name || 'Select term'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[26px]">assignment_turned_in</span>
              <span>Assessment Tools Suite</span>
            </h1>
            <p className="text-xs sm:text-sm text-rose-100 mt-1 max-w-2xl">
              Conduct continuous formative, summative, literacy, numeracy, competency checklist, observation, and social-emotional assessments linked directly to learner portfolios.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <select
              aria-label="Academic year"
              value={selectedYearId}
              onChange={(e) => setSelectedYearId(e.target.value)}
              className="rounded-xl bg-white text-on-surface px-3 py-2 text-xs font-bold border border-white/40 cursor-pointer"
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name} {y.isCurrent ? '(Current)' : ''}
                </option>
              ))}
            </select>
            <select
              aria-label="Academic term"
              value={selectedTermId}
              onChange={(e) => setSelectedTermId(e.target.value)}
              className="rounded-xl bg-white text-on-surface px-3 py-2 text-xs font-bold border border-white/40 cursor-pointer"
            >
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setCustomTitle('');
                setCustomInstructions('');
                setCustomError('');
                setCustomModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-white text-primary hover:bg-rose-50 text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add_circle</span>
              <span>Create Custom Assessment</span>
            </button>
          </div>
        </div>
      </header>

      {/* Error State */}
      {error && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-red-900">{error}</span>
          <button
            type="button"
            onClick={() => {if (!selectedYearId || !selectedTermId) setContextRevision(value => value + 1); else void loadHubData();}}
            className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* A. Summary Dashboard */}
      <section aria-label="Assessment summary metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-2xl border border-rose-200 bg-primary-fixed p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Assigned Learners
            </span>
            <span className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">groups</span>
            </span>
          </div>
          <div className="text-2xl font-black font-data-mono text-primary mt-2">
            {loading || !summary ? '—' : summary.totalLearners}
          </div>
          <p className="text-[11px] text-on-primary-fixed mt-1">
            {loading || !summary ? 'Loading learner coverage…' : `${summary.assessedLearners} assessed this term`}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
              Recorded Assessments
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">fact_check</span>
            </span>
          </div>
          <div className="text-2xl font-black font-data-mono text-emerald-900 mt-2">
            {loading || !summary ? '—' : summary.assessmentsConducted}
          </div>
          <p className="text-[11px] text-emerald-800 mt-1">
            {loading || !summary ? 'Loading recorded results…' : `${summary.formativeRecords} formative · ${summary.summativeRecords} summative · ${summary.toolSessionsConducted} tool sessions`}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-950">
              Assessments Pending
            </span>
            <span className="w-8 h-8 rounded-lg bg-amber-700 text-white flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">pending_actions</span>
            </span>
          </div>
          <div className="text-2xl font-black font-data-mono text-amber-950 mt-2">
            {loading || !summary ? '—' : summary.assessmentsPending}
          </div>
          <p className="text-[11px] text-amber-900 mt-1">
            Drafts, in-progress, or awaiting review
          </p>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-950">
              Completion Rate
            </span>
            <span className="w-8 h-8 rounded-lg bg-sky-700 text-white flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">donut_large</span>
            </span>
          </div>
          <div className="text-2xl font-black font-data-mono text-sky-900 mt-2">
            {loading || !summary ? '—' : summary.completionPercentage === null ? 'No learners' : `${summary.completionPercentage}%`}
          </div>
          <div className="w-full h-1.5 rounded-full bg-white mt-2 overflow-hidden">
            <div
              className="h-full bg-sky-700 rounded-full"
              style={{ width: `${summary?.completionPercentage ?? 0}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-950">
              Competency Progress
            </span>
            <span className="w-8 h-8 rounded-lg bg-purple-700 text-white flex items-center justify-center">
              <span className="material-symbols-outlined text-[18px]">trending_up</span>
            </span>
          </div>
          <div className="text-2xl font-black font-data-mono text-purple-950 mt-2">
            {loading || !summary ? '—' : summary.competencyProgressPercentage === null ? 'Not assessed' : `${summary.competencyProgressPercentage}%`}
          </div>
          <p className="text-[11px] text-purple-900 mt-1">
            EE + ME ratings share across class
          </p>
        </div>
      </section>

      {/* B. Navigation Tabs */}
      <nav aria-label="Assessment Tools views" className="flex flex-wrap items-center gap-2 border-b border-outline-variant/30 pb-3">
        {[
          { id: 'templates', label: 'Assessment Templates', icon: 'grid_view' },
          {
            id: 'my-assessments',
            label: `My Assessments (${sessions.length})`,
            icon: 'folder_open',
          },
          { id: 'records', label: 'Assessment Records', icon: 'description' },
          { id: 'analysis', label: 'Performance Analysis', icon: 'monitoring' },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as HubTab)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 border transition-all cursor-pointer ${
                active
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-white text-on-surface border-outline-variant/40 hover:bg-rose-50/70'
              }`}
            >
              <span className="material-symbols-outlined text-[17px]">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: ASSESSMENT TEMPLATES + RECENT ASSESSMENTS */}
      {activeTab === 'templates' && (
        <div className="space-y-6">
          {/* Leadership Approval & Monitoring Banner when pending items exist */}
          {isLeadership && (summary?.pendingApprovalSessions?.length || 0) > 0 && (
            <section className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-amber-950">
                  <span className="material-symbols-outlined text-amber-800">approval</span>
                  <h2 className="text-sm font-extrabold">
                    Pending Leadership Approval ({summary?.pendingApprovalSessions.length})
                  </h2>
                </div>
                <span className="text-xs text-amber-900">
                  Review submitted teacher assessments before releasing to the Parent Portal.
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {summary?.pendingApprovalSessions.slice(0, 6).map((sess) => (
                  <div
                    key={sess.id}
                    className="rounded-xl border border-amber-200 bg-white p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-on-surface truncate">{sess.title}</div>
                      <div className="text-[11px] text-on-surface-variant truncate">
                        {sess.teacherName} · {sess.className} · {sess.entries.length} learners
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setWorkspaceState({
                          open: true,
                          toolType: sess.toolType,
                          session: sess,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-primary text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      Review
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* C. 7 Available Assessment Templates */}
          <section className="assessment-template-list space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-primary">
                  Available Assessment Templates (7 CBC Tools)
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Select a structured template to load enrolled learners, indicators, and portfolio recording.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {ASSESSMENT_TOOL_TEMPLATES.map((tpl) => (
                <article
                  key={tpl.type}
                  className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 flex flex-col justify-between gap-4 hover:border-primary/50 hover:shadow-sm transition-all"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 text-primary flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[24px]">{tpl.icon}</span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-container text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">
                        {tpl.category}
                      </span>
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-on-surface">{tpl.name}</h3>
                      <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                        {tpl.description}
                      </p>
                    </div>
                    <div className="text-[11px] text-on-surface-variant font-medium">
                      {tpl.defaultIndicators.length} preloaded indicators ·{' '}
                      {tpl.requiresLearningArea ? 'Subject-linked' : 'Holistic / Cross-curricular'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setWorkspaceState({
                        open: true,
                        toolType: tpl.type,
                        session: null,
                        isCustom: false,
                        prefill: {
                          academicYearId: selectedYearId,
                          termId: selectedTermId,
                        },
                      })
                    }
                    className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]">play_arrow</span>
                    <span>Use Template</span>
                  </button>
                </article>
              ))}
            </div>
          </section>

          {/* E. Recent Assessments */}
          <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest overflow-hidden">
            <div className="bg-primary px-4 py-3 text-white flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-white">Recent Assessments</h2>
                <p className="text-xs text-rose-100">
                  Latest recorded assessment tool sessions in the selected term.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('my-assessments')}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary-fixed cursor-pointer"
              >
                View All Assessments →
              </button>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-on-surface-variant">
                Loading recent assessments...
              </div>
            ) : sessions.length === 0 ? (
              <div className="p-8 text-center text-xs text-on-surface-variant space-y-1.5">
                <span className="material-symbols-outlined text-3xl text-outline">assignment</span>
                <p className="font-bold text-on-surface">No assessments recorded yet for this term</p>
                <p>Select any template above or click Create Custom Assessment to begin.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#f9ecee] text-primary font-extrabold uppercase text-[11px]">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Assessment Name</th>
                      <th className="p-3">Learning Area</th>
                      <th className="p-3">Class</th>
                      <th className="p-3">Completion Status</th>
                      <th className="p-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {sessions.slice(0, 8).map((sess) => {
                      const stMeta = WORKFLOW_STATUS_META[sess.status] || WORKFLOW_STATUS_META.DRAFT;
                      const tMeta = getAssessmentToolMeta(sess.toolType);
                      return (
                        <tr key={sess.id} className="hover:bg-rose-50/30">
                          <td className="p-3 whitespace-nowrap font-data-mono">
                            {sess.assessmentDate}
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-on-surface">{sess.title}</div>
                            <div className="text-[11px] text-on-surface-variant">
                              {tMeta.shortName} · {sess.entries.length} learner(s) assessed
                            </div>
                          </td>
                          <td className="p-3">{sess.learningAreaName || 'Cross-Curricular'}</td>
                          <td className="p-3">
                            {sess.className || sess.classRoomId}
                            {sess.streamName ? ` · ${sess.streamName}` : ''}
                          </td>
                          <td className="p-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${stMeta.badgeClass}`}
                            >
                              {stMeta.label}
                            </span>
                          </td>
                          <td className="p-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setWorkspaceState({
                                  open: true,
                                  toolType: sess.toolType,
                                  session: sess,
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary hover:text-white text-primary font-bold text-[11px] cursor-pointer transition-colors"
                            >
                              {sess.status === 'APPROVED' && !isLeadership ? 'View' : 'View / Edit'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: MY ASSESSMENTS + LEADERSHIP MONITORING */}
      {activeTab === 'my-assessments' && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="search"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Search by title, class, teacher, or learning area..."
              className="ui-field text-xs"
            />
            <select
              aria-label="Filter by assessment tool"
              value={listToolFilter}
              onChange={(e) => setListToolFilter(e.target.value)}
              className="ui-field text-xs"
            >
              <option value="ALL">All 7 Tools</option>
              {ASSESSMENT_TOOL_TEMPLATES.map((t) => (
                <option key={t.type} value={t.type}>
                  {t.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by workflow status"
              value={listStatusFilter}
              onChange={(e) => setListStatusFilter(e.target.value)}
              className="ui-field text-xs"
            >
              <option value="ALL">All Statuses</option>
              {Object.entries(WORKFLOW_STATUS_META).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sessions Table */}
          <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest overflow-hidden">
            {filteredMySessions.length === 0 ? (
              <div className="p-10 text-center text-xs text-on-surface-variant space-y-1">
                <p className="font-bold text-on-surface">No assessment sessions match your filters</p>
                <p>Use an assessment template or create a custom assessment to record learner progress.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#f9ecee] text-primary font-extrabold uppercase text-[11px]">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Assessment</th>
                      <th className="p-3">Tool</th>
                      <th className="p-3">Class &amp; Area</th>
                      <th className="p-3">Teacher</th>
                      <th className="p-3">Status</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {filteredMySessions.map((sess) => {
                      const tMeta = getAssessmentToolMeta(sess.toolType);
                      const stMeta = WORKFLOW_STATUS_META[sess.status] || WORKFLOW_STATUS_META.DRAFT;
                      const canDelete = isLeadership || sess.status !== 'APPROVED';
                      return (
                        <tr key={sess.id} className="hover:bg-rose-50/30">
                          <td className="p-3 whitespace-nowrap font-data-mono">
                            {sess.assessmentDate}
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-on-surface">{sess.title}</div>
                            <div className="text-[11px] text-on-surface-variant">
                              {sess.entries.length} learner(s) · {sess.indicators.length} indicator(s)
                            </div>
                          </td>
                          <td className="p-3">{tMeta.shortName}</td>
                          <td className="p-3">
                            <div className="font-semibold">{sess.className || sess.classRoomId}</div>
                            <div className="text-[11px] text-on-surface-variant">
                              {sess.learningAreaName || 'Cross-Curricular'}
                            </div>
                          </td>
                          <td className="p-3">{sess.teacherName || '—'}</td>
                          <td className="p-3">
                            <span className={`inline-flex px-2 py-0.5 rounded border text-[11px] font-bold ${stMeta.badgeClass}`}>
                              {stMeta.label}
                            </span>
                            {sess.status === 'APPROVED' && (
                              <div className="text-[10px] text-on-surface-variant mt-0.5">
                                {sess.parentVisible ? 'Parent visible' : 'Internal only'}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() =>
                                setWorkspaceState({
                                  open: true,
                                  toolType: sess.toolType,
                                  session: sess,
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-primary text-white text-[11px] font-bold cursor-pointer"
                            >
                              {sess.status === 'APPROVED' && !isLeadership ? 'View' : 'Open / Edit'}
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(sess)}
                                className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-800 text-[11px] font-bold cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Leadership Teacher Activity & Class Monitoring */}
          {isLeadership && summary && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-primary">
                  Teacher Assessment Activity Oversight
                </h3>
                {summary.teacherActivity.length === 0 ? (
                  <p className="text-xs text-on-surface-variant">No teacher assessment activity recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-surface-container text-on-surface-variant font-bold">
                        <tr>
                          <th className="p-2.5">Teacher</th>
                          <th className="p-2.5">Recorded outcomes</th>
                          <th className="p-2.5">Approved/Sub</th>
                          <th className="p-2.5">Pending Review</th>
                          <th className="p-2.5">Drafts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/20">
                        {summary.teacherActivity.map((t) => (
                          <tr key={t.teacherId}>
                            <td className="p-2.5 font-bold">{t.teacherName}</td>
                            <td className="p-2.5 font-data-mono">{t.assessmentCount}</td>
                            <td className="p-2.5 font-data-mono text-emerald-800">{t.submittedOrApproved}</td>
                            <td className="p-2.5 font-data-mono text-amber-900">{t.pendingApproval}</td>
                            <td className="p-2.5 font-data-mono">{t.drafts}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 sm:p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-primary">
                  Classes with Outstanding Assessments
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-surface-container text-on-surface-variant font-bold">
                      <tr>
                        <th className="p-2.5">Class</th>
                        <th className="p-2.5">Assessed</th>
                        <th className="p-2.5">Completion</th>
                        <th className="p-2.5">Pending Sessions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/20">
                      {summary.classMonitoring.map((c) => (
                        <tr key={c.classRoomId}>
                          <td className="p-2.5 font-bold">{c.className}</td>
                          <td className="p-2.5 font-data-mono">
                            {c.assessedLearners}/{c.totalLearners}
                          </td>
                          <td className="p-2.5 font-data-mono font-bold text-primary">
                            {c.completionPercentage === null ? 'No learners' : `${c.completionPercentage}%`}
                          </td>
                          <td className="p-2.5 font-data-mono">{c.pendingCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ASSESSMENT RECORDS & PRINTABLE REPORTS */}
      {activeTab === 'records' && (
        <AssessmentToolReports
          mode="records"
          sessions={reportRecords}
          allYearSessions={allYearRecords}
          loading={loading}
          error={error}
          summary={summary}
          years={years}
          terms={terms}
          onOpenSession={(sess) =>
            setWorkspaceState({ open: true, toolType: sess.toolType, session: sess })
          }
        />
      )}

      {/* TAB 4: PERFORMANCE ANALYSIS */}
      {activeTab === 'analysis' && (
        <AssessmentToolReports
          mode="analytics"
          sessions={reportRecords}
          allYearSessions={allYearRecords}
          loading={loading}
          error={error}
          summary={summary}
          years={years}
          terms={terms}
          onOpenSession={(sess) =>
            setWorkspaceState({ open: true, toolType: sess.toolType, session: sess })
          }
        />
      )}

      {/* Create Custom Assessment Modal */}
      {customModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Create Custom Assessment"
            className="w-full max-w-2xl rounded-2xl bg-white border border-outline-variant/30 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#f9ecee] border-b border-primary/20 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-primary">Create Custom Assessment</h2>
                <p className="text-xs text-on-surface-variant">
                  Configure assessment details using supported school curriculum and class structures.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg bg-white text-on-surface border border-outline-variant/30 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <form onSubmit={handleLaunchCustomAssessment} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {customError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-900">
                  {customError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Assessment Name <span className="text-red-700">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="e.g. Grade 3 Fractions Practical Assessment"
                    className="ui-field w-full text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Assessment Type <span className="text-red-700">*</span>
                  </label>
                  <select
                    value={customToolType}
                    onChange={(e) => setCustomToolType(e.target.value as AssessmentToolType)}
                    className="ui-field w-full text-sm"
                  >
                    {ASSESSMENT_TOOL_TEMPLATES.map((t) => (
                      <option key={t.type} value={t.type}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Assessment Date <span className="text-red-700">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="ui-field w-full text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">Term</label>
                  <select
                    value={customTermId || selectedTermId}
                    onChange={(e) => setCustomTermId(e.target.value)}
                    className="ui-field w-full text-sm"
                  >
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Class <span className="text-red-700">*</span>
                  </label>
                  <select
                    required
                    value={customClassId}
                    onChange={(e) => {
                      setCustomClassId(e.target.value);
                      setCustomStreamId('');
                      setCustomAreaId('');
                      setCustomStrandId('');
                    }}
                    className="ui-field w-full text-sm"
                  >
                    <option value="">Select Class</option>
                    {customClassOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">Stream</label>
                  <select
                    value={customStreamId}
                    onChange={(e) => setCustomStreamId(e.target.value)}
                    className="ui-field w-full text-sm"
                  >
                    <option value="">All Streams</option>
                    {customStreams.map((s) => (
                      <option key={s.id} value={s.id}>
                        {resolveStreamName(s.id, s.name)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Learning Area{' '}
                    {getAssessmentToolMeta(customToolType).requiresLearningArea && (
                      <span className="text-red-700">*</span>
                    )}
                  </label>
                  <select
                    value={customAreaId}
                    onChange={(e) => {
                      setCustomAreaId(e.target.value);
                      setCustomStrandId('');
                    }}
                    className="ui-field w-full text-sm"
                  >
                    <option value="">Select Learning Area</option>
                    {customAreaOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-on-surface mb-1">Strand</label>
                  <select
                    disabled={!customAreaId}
                    value={customStrandId}
                    onChange={(e) => setCustomStrandId(e.target.value)}
                    className="ui-field w-full text-sm"
                  >
                    <option value="">Select Strand (Optional)</option>
                    {customStrands.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.code ? `${st.code}: ` : ''}
                        {st.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-on-surface mb-1">
                    Description / Instructions
                  </label>
                  <textarea
                    rows={3}
                    value={customInstructions}
                    onChange={(e) => setCustomInstructions(e.target.value)}
                    placeholder="Instructions, assessment context, or evidence expectations..."
                    className="ui-field w-full text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-outline-variant/25">
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-outline-variant/40 bg-white text-on-surface text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold cursor-pointer"
                >
                  Launch Assessment Workspace
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm assessment deletion"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4 border border-outline-variant/30"
          >
            <h3 className="text-base font-black text-red-900">Delete Assessment Session?</h3>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Are you sure you want to permanently remove <strong>{deleteTarget.title}</strong> ({deleteTarget.assessmentDate})? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-outline-variant/40 bg-white text-on-surface text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete Session'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
