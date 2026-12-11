import React, { useEffect, useMemo, useRef, useState } from 'react';
import { apiService, captureApiRequestScope } from '../../services/api';
import {
  AssessmentToolType,
  CBCRubric,
  LearnerAssessmentPortfolio,
} from '../../types';
import {
  ASSESSMENT_TOOL_TEMPLATES,
  KICD_CORE_COMPETENCIES,
  KICD_CORE_VALUES,
  PERFORMANCE_LEVEL_MAP,
  WORKFLOW_STATUS_META,
  getAssessmentToolMeta,
} from '../../utils/assessmentTools';
import { resolveGradeName } from '../../utils/formatters';
import { printSchoolDocument } from '../../utils/documents/printSchoolDocument';

interface LearnerAssessmentPortfolioPanelProps {
  studentId: string;
  isParentView?: boolean;
  compact?: boolean;
  onOpenToolsHub?: () => void;
}

const competencyLabel = (code: string) =>
  KICD_CORE_COMPETENCIES.find((c) => c.code === code)?.label || code.replace(/_/g, ' ');

const valueLabel = (code: string) =>
  KICD_CORE_VALUES.find((v) => v.code === code)?.label || code.replace(/_/g, ' ');

const formatDate = (value?: string) => {
  if (!value) return '—';
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return value;
  return new Date(parsed).toLocaleDateString('en-KE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const LearnerAssessmentPortfolioPanel: React.FC<LearnerAssessmentPortfolioPanelProps> = ({
  studentId,
  isParentView = false,
  compact = false,
  onOpenToolsHub,
}) => {
  const [portfolio, setPortfolio] = useState<LearnerAssessmentPortfolio | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toolFilter, setToolFilter] = useState<'ALL' | AssessmentToolType>('ALL');
  const [termFilter, setTermFilter] = useState<string>('ALL');
  const [activeSubTab, setActiveSubTab] = useState<'tools' | 'formative' | 'summative'>('tools');
  const [retryCount, setRetryCount] = useState(0);
  const printableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    const isCurrentScope = captureApiRequestScope();
    if (!studentId) {
      setPortfolio(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    apiService
      .getLearnerAssessmentPortfolio(studentId)
      .then((res) => {
        if (!live || !isCurrentScope()) return;
        if (!res.success || !res.data) {
          throw new Error(res.message || 'Unable to load learner assessment portfolio.');
        }
        setPortfolio(res.data);
      })
      .catch((err: any) => {
        if (!live || !isCurrentScope()) return;
        setError(err?.message || 'Unable to load learner assessment portfolio.');
      })
      .finally(() => {
        if (live && isCurrentScope()) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [studentId, retryCount]);

  const termOptions = useMemo(() => {
    if (!portfolio) return [];
    const map = new Map<string, string>();
    portfolio.toolAssessments.forEach((item) => {
      map.set(item.termId, `${item.academicYearName} · ${item.termName}`);
    });
    return Array.from(map.entries());
  }, [portfolio]);

  const filteredTools = useMemo(() => {
    if (!portfolio) return [];
    return portfolio.toolAssessments.filter((item) => {
      if (toolFilter !== 'ALL' && item.toolType !== toolFilter) return false;
      if (termFilter !== 'ALL' && item.termId !== termFilter) return false;
      return true;
    });
  }, [portfolio, toolFilter, termFilter]);

  const levelSummary = useMemo(() => {
    const counts: Record<CBCRubric, number> = { EE: 0, ME: 0, AE: 0, BE: 0 };
    filteredTools.forEach((item) => {
      const ratings = Object.values(item.entry?.indicatorRatings || {});
      if (ratings.length > 0) {
        ratings.forEach((lvl) => {
          if (lvl === 'EE' || lvl === 'ME' || lvl === 'AE' || lvl === 'BE') counts[lvl]++;
        });
      } else if (item.entry?.overallLevel && item.entry.overallLevel in counts) {
        counts[item.entry.overallLevel]++;
      }
    });
    return counts;
  }, [filteredTools]);

  const handlePrintPortfolio = async () => {
    if (!printableRef.current || !portfolio) return;
    await printSchoolDocument(
      printableRef.current,
      `${portfolio.student.fullName} - CBC Assessment Portfolio`
    );
  };

  if (loading) {
    return (
      <div className="p-6 rounded-xl border border-outline-variant/30 bg-surface-container-lowest flex items-center gap-3">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-on-surface-variant font-medium">
          Loading learner assessment portfolio...
        </span>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-900 space-y-2">
        <p className="text-sm font-semibold">{error}</p>
        <button
          type="button"
          onClick={() => setRetryCount((n) => n + 1)}
          className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-bold cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!portfolio) return null;

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container-lowest border border-outline-variant/30 rounded-xl p-4">
        <div>
          <h3 className="text-base font-bold text-primary flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px]">folder_shared</span>
            <span>Digital Assessment Portfolio · {portfolio.student.fullName}</span>
          </h3>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Adm. {portfolio.student.admissionNumber || '—'} ·{' '}
            {resolveGradeName(portfolio.student.gradeLevel)} ·{' '}
            {isParentView
              ? 'Showing school-approved records released to parents'
              : 'Integrated across all 7 CBC assessment tools, formative, and summative records'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {onOpenToolsHub && !isParentView && (
            <button
              type="button"
              onClick={onOpenToolsHub}
              className="px-3 py-1.5 rounded-lg bg-rose-50 text-primary border border-primary/25 hover:bg-rose-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">add_task</span>
              <span>Record New Assessment</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handlePrintPortfolio()}
            className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">print</span>
            <span>Print Portfolio Report</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'tools', label: `Tool Assessments (${portfolio.toolAssessments.length})`, icon: 'assignment_turned_in' },
            { id: 'formative', label: `Formative CATs (${portfolio.formativeAssessments.length})`, icon: 'fact_check' },
            { id: 'summative', label: `Summative Exams (${portfolio.summativeAssessments.length})`, icon: 'military_tech' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                activeSubTab === tab.id
                  ? 'bg-primary text-white border-primary'
                  : 'bg-white text-on-surface border-outline-variant/40 hover:bg-rose-50/60'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {activeSubTab === 'tools' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter portfolio by assessment tool"
              value={toolFilter}
              onChange={(e) => setToolFilter(e.target.value as any)}
              className="ui-field text-xs py-1.5 w-auto"
            >
              <option value="ALL">All 7 Assessment Tools</option>
              {ASSESSMENT_TOOL_TEMPLATES.map((t) => (
                <option key={t.type} value={t.type}>
                  {t.name}
                </option>
              ))}
            </select>

            {termOptions.length > 0 && (
              <select
                aria-label="Filter portfolio by academic term"
                value={termFilter}
                onChange={(e) => setTermFilter(e.target.value)}
                className="ui-field text-xs py-1.5 w-auto"
              >
                <option value="ALL">All Terms</option>
                {termOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {/* Printable Portfolio Body */}
      <div ref={printableRef} data-print-document="true" className="space-y-4">
        {/* Summary Snapshot Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {(['EE', 'ME', 'AE', 'BE'] as CBCRubric[]).map((lvl) => {
            const meta = PERFORMANCE_LEVEL_MAP[lvl];
            return (
              <div
                key={lvl}
                className={`rounded-xl border p-3 ${meta.badgeClass}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">{lvl}</span>
                  <span className="text-lg font-black">{levelSummary[lvl]}</span>
                </div>
                <div className="text-[11px] font-semibold mt-0.5 truncate">{meta.label}</div>
              </div>
            );
          })}
        </div>

        {/* Tool Assessments Timeline */}
        {activeSubTab === 'tools' && (
          filteredTools.length === 0 ? (
            <div className="p-8 rounded-xl border border-outline-variant/30 bg-surface-container-lowest text-center space-y-1.5">
              <span className="material-symbols-outlined text-3xl text-outline">inventory_2</span>
              <p className="text-sm font-bold text-on-surface">
                {isParentView
                  ? 'No approved assessment tool records are published yet'
                  : 'No assessment tool records recorded for this filter'}
              </p>
              <p className="text-xs text-on-surface-variant">
                {isParentView
                  ? 'Records appear here once assessed by the teacher and approved for parent release by school leadership.'
                  : 'Assessments saved using any of the seven CBC assessment tools automatically populate this learner portfolio.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTools.map((item) => {
                const toolMeta = getAssessmentToolMeta(item.toolType);
                const statusMeta = WORKFLOW_STATUS_META[item.status] || WORKFLOW_STATUS_META.DRAFT;
                const overallMeta = item.entry?.overallLevel
                  ? PERFORMANCE_LEVEL_MAP[item.entry.overallLevel]
                  : null;

                return (
                  <article
                    key={item.sessionId}
                    className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-4 space-y-3 shadow-2xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-outline-variant/20 pb-2.5">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[11px] font-bold">
                            <span className="material-symbols-outlined text-[14px]">{toolMeta.icon}</span>
                            <span>{toolMeta.shortName}</span>
                          </span>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-bold ${statusMeta.badgeClass}`}>
                            {statusMeta.label}
                          </span>
                          {overallMeta && (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-extrabold ${overallMeta.badgeClass}`}>
                              {overallMeta.code} · {overallMeta.label}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-on-surface">{item.title}</h4>
                        <p className="text-xs text-on-surface-variant">
                          {formatDate(item.assessmentDate)} · {item.academicYearName} ({item.termName})
                          {item.learningAreaName ? ` · ${item.learningAreaName}` : ''}
                          {item.strandTitle ? ` · ${item.strandTitle}` : ''}
                          {item.subStrandTitle ? ` › ${item.subStrandTitle}` : ''}
                        </p>
                      </div>
                      <div className="text-xs text-on-surface-variant sm:text-right shrink-0">
                        <div className="font-semibold text-on-surface">{item.teacherName}</div>
                        {!isParentView && (
                          <div className="text-[11px]">
                            {item.parentVisible ? 'Visible to Parent' : 'Internal / Awaiting Release'}
                          </div>
                        )}
                      </div>
                    </div>

                    {item.specificLearningOutcome && (
                      <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        <span className="font-bold text-slate-700">Learning Outcome: </span>
                        <span className="text-slate-800">{item.specificLearningOutcome}</span>
                      </div>
                    )}

                    {/* Indicators Breakdown */}
                    {item.indicators && item.indicators.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {item.indicators.map((ind) => {
                          const rating = item.entry?.indicatorRatings?.[ind.id];
                          const ratingMeta = rating ? PERFORMANCE_LEVEL_MAP[rating] : null;
                          return (
                            <div
                              key={ind.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-outline-variant/25 bg-surface-container-low px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-on-surface truncate" title={ind.title}>
                                  {ind.title}
                                </div>
                                {ind.category && (
                                  <div className="text-[10px] text-on-surface-variant">{ind.category}</div>
                                )}
                              </div>
                              {ratingMeta ? (
                                <span
                                  className={`shrink-0 px-2 py-0.5 rounded border text-[11px] font-extrabold ${ratingMeta.badgeClass}`}
                                  title={ratingMeta.label}
                                >
                                  {ratingMeta.code}
                                </span>
                              ) : (
                                <span className="shrink-0 text-[11px] text-on-surface-variant">—</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Qualitative Observations, Evidence & Recommendations */}
                    {!compact && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                        {item.entry?.observationCategory && (
                          <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                            <span className="font-bold text-slate-700">Observation Category: </span>
                            <span>{item.entry.observationCategory}</span>
                          </div>
                        )}
                        {item.entry?.readingActivity && (
                          <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                            <span className="font-bold text-slate-700">Reading Activity: </span>
                            <span>{item.entry.readingActivity}</span>
                          </div>
                        )}
                        {item.entry?.generalObservations && (
                          <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                            <div className="font-bold text-slate-700 mb-0.5">General Observations</div>
                            <p className="text-slate-800 whitespace-pre-wrap">{item.entry.generalObservations}</p>
                          </div>
                        )}
                        {item.entry?.evidenceOfLearning && (
                          <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                            <div className="font-bold text-slate-700 mb-0.5">Evidence of Learning</div>
                            <p className="text-slate-800 whitespace-pre-wrap">{item.entry.evidenceOfLearning}</p>
                          </div>
                        )}
                        {item.entry?.strengths && (
                          <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-2.5">
                            <div className="font-bold text-emerald-900 mb-0.5">Strengths Demonstrated</div>
                            <p className="text-emerald-950 whitespace-pre-wrap">{item.entry.strengths}</p>
                          </div>
                        )}
                        {item.entry?.areasRequiringSupport && (
                          <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-2.5">
                            <div className="font-bold text-amber-900 mb-0.5">Areas Requiring Support</div>
                            <p className="text-amber-950 whitespace-pre-wrap">{item.entry.areasRequiringSupport}</p>
                          </div>
                        )}
                        {item.entry?.recommendedIntervention && (
                          <div className="rounded-lg bg-blue-50/70 border border-blue-200 p-2.5">
                            <div className="font-bold text-blue-900 mb-0.5">Recommended Intervention</div>
                            <p className="text-blue-950 whitespace-pre-wrap">{item.entry.recommendedIntervention}</p>
                          </div>
                        )}
                        {item.entry?.teacherRemarks && (
                          <div className="rounded-lg bg-rose-50/60 border border-rose-200 p-2.5">
                            <div className="font-bold text-primary mb-0.5">Teacher Remarks</div>
                            <p className="text-on-surface whitespace-pre-wrap">{item.entry.teacherRemarks}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Competencies & Values Chips */}
                    {((item.entry?.targetedCompetencies?.length || 0) > 0 ||
                      (item.entry?.valuesObserved?.length || 0) > 0) && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.entry?.targetedCompetencies?.map((c) => (
                          <span
                            key={c}
                            className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold"
                          >
                            {competencyLabel(c)}
                          </span>
                        ))}
                        {item.entry?.valuesObserved?.map((v) => (
                          <span
                            key={v}
                            className="px-2 py-0.5 rounded-full bg-rose-50 text-primary border border-rose-200 text-[10px] font-bold"
                          >
                            Value: {valueLabel(v)}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )
        )}

        {/* Legacy / Direct Formative CATs */}
        {activeSubTab === 'formative' && (
          portfolio.formativeAssessments.length === 0 ? (
            <div className="p-8 rounded-xl border border-outline-variant/30 bg-surface-container-lowest text-center text-xs text-on-surface-variant">
              No direct formative CAT records recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto bg-surface-container-lowest rounded-xl border border-outline-variant/30">
              <table className="w-full text-xs text-left">
                <thead className="bg-surface-container text-on-surface-variant font-bold uppercase text-[11px]">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Learning Area</th>
                    <th className="p-3">Method</th>
                    <th className="p-3">Level</th>
                    <th className="p-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {portfolio.formativeAssessments.map((f: any) => {
                    const meta = PERFORMANCE_LEVEL_MAP[f.performanceLevel as CBCRubric];
                    return (
                      <tr key={f.id}>
                        <td className="p-3 whitespace-nowrap">{formatDate(f.assessmentDate)}</td>
                        <td className="p-3 font-semibold">{f.learningAreaName || f.learningAreaId}</td>
                        <td className="p-3">{String(f.assessmentMethod || 'OBSERVATION').replace(/_/g, ' ')}</td>
                        <td className="p-3">
                          {meta ? (
                            <span className={`px-2 py-0.5 rounded border font-bold ${meta.badgeClass}`}>
                              {meta.code} · {meta.shortLabel}
                            </span>
                          ) : (
                            f.performanceLevel
                          )}
                        </td>
                        <td className="p-3 text-on-surface-variant">{f.teacherRemarks || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* Summative Exams */}
        {activeSubTab === 'summative' && (
          portfolio.summativeAssessments.length === 0 ? (
            <div className="p-8 rounded-xl border border-outline-variant/30 bg-surface-container-lowest text-center text-xs text-on-surface-variant">
              No summative exam records recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto bg-surface-container-lowest rounded-xl border border-outline-variant/30">
              <table className="w-full text-xs text-left">
                <thead className="bg-surface-container text-on-surface-variant font-bold uppercase text-[11px]">
                  <tr>
                    <th className="p-3">Term</th>
                    <th className="p-3">Learning Area</th>
                    <th className="p-3">Exam</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Level</th>
                    <th className="p-3">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {portfolio.summativeAssessments.map((s: any) => {
                    const meta = PERFORMANCE_LEVEL_MAP[s.overallPerformanceLevel as CBCRubric];
                    return (
                      <tr key={s.id}>
                        <td className="p-3 whitespace-nowrap">
                          {s.academicYearName} · {s.termName}
                        </td>
                        <td className="p-3 font-semibold">{s.learningAreaName || s.learningAreaId}</td>
                        <td className="p-3">{s.examName || 'Terminal Assessment'}</td>
                        <td className="p-3 font-data-mono">
                          {s.totalScore != null && s.maxScore != null ? `${s.totalScore}/${s.maxScore}` : '—'}
                        </td>
                        <td className="p-3">
                          {meta ? (
                            <span className={`px-2 py-0.5 rounded border font-bold ${meta.badgeClass}`}>
                              {meta.code} · {meta.shortLabel}
                            </span>
                          ) : (
                            s.overallPerformanceLevel
                          )}
                        </td>
                        <td className="p-3 text-on-surface-variant">{s.teacherRemarks || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
    </div>
  );
};
