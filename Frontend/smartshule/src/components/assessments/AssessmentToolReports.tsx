import React, { useMemo, useRef, useState } from 'react';
import {
  AcademicTerm,
  AcademicYear,
  AssessmentToolSession,
  AssessmentReportRecord,
  AssessmentToolsSummaryData,
  CBCRubric,
} from '../../types';
import {
  ASSESSMENT_TOOL_TEMPLATES,
  PERFORMANCE_LEVEL_MAP,
  PERFORMANCE_LEVELS,
  WORKFLOW_STATUS_META,
  getAssessmentToolMeta,
} from '../../utils/assessmentTools';
import { downloadSchoolCSV } from '../../utils/documents/downloadSchoolCSV';
import { printSchoolDocument } from '../../utils/documents/printSchoolDocument';

interface AssessmentReportsAndAnalyticsProps {
  mode: 'records' | 'analytics';
  sessions: AssessmentReportRecord[];
  allYearSessions?: AssessmentReportRecord[];
  loading?: boolean;
  error?: string;
  summary: AssessmentToolsSummaryData | null;
  years: AcademicYear[];
  terms: AcademicTerm[];
  onOpenSession: (session: AssessmentToolSession) => void;
}

const LEVELS: CBCRubric[] = ['EE', 'ME', 'AE', 'BE'];

const emptyDist = (): Record<CBCRubric, number> => ({ EE: 0, ME: 0, AE: 0, BE: 0 });

const countSessionEntryRatings = (
  entry: AssessmentToolSession['entries'][number]
): Record<CBCRubric, number> => {
  const counts = emptyDist();
  const ratings = Object.values(entry.indicatorRatings || {});
  if (ratings.length > 0) {
    ratings.forEach((lvl) => {
      if (lvl in counts) counts[lvl]++;
    });
  } else if (entry.overallLevel && entry.overallLevel in counts) {
    counts[entry.overallLevel]++;
  }
  return counts;
};

export const AssessmentToolReports: React.FC<AssessmentReportsAndAnalyticsProps> = ({
  mode,
  sessions,
  allYearSessions,
  loading = false,
  error = '',
  summary,
  years,
  terms,
  onOpenSession,
}) => {
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [toolFilter, setToolFilter] = useState<string>('ALL');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedLearnerId, setSelectedLearnerId] = useState<string>('');
  const [reportView, setReportView] = useState<'class' | 'learner'>('class');

  const classReportRef = useRef<HTMLDivElement>(null);
  const learnerReportRef = useRef<HTMLDivElement>(null);

  const yearMap = useMemo(() => new Map(years.map((y) => [y.id, y.name])), [years]);
  const termMap = useMemo(() => new Map(terms.map((t) => [t.id, t.name])), [terms]);

  const classOptions = useMemo(() => {
    const map = new Map<string, string>();
    sessions.forEach((s) => map.set(s.classRoomId, s.className || s.classRoomId));
    return Array.from(map.entries());
  }, [sessions]);

  const areaOptions = useMemo(() => {
    const map = new Map<string, string>();
    sessions.forEach((s) => {
      if (s.learningAreaId) map.set(s.learningAreaId, s.learningAreaName || s.learningAreaId);
    });
    return Array.from(map.entries());
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (classFilter !== 'ALL' && s.classRoomId !== classFilter) return false;
      if (toolFilter !== 'ALL' && s.toolType !== toolFilter) return false;
      if (areaFilter !== 'ALL' && s.learningAreaId !== areaFilter) return false;
      if (q) {
        const hitTitle = s.title.toLowerCase().includes(q);
        const hitLearner = s.entries.some(
          (e) =>
            e.studentName.toLowerCase().includes(q) ||
            e.admissionNumber.toLowerCase().includes(q)
        );
        if (!hitTitle && !hitLearner) return false;
      }
      return true;
    });
  }, [sessions, classFilter, toolFilter, areaFilter, searchQuery]);

  // Aggregate learner directory across filtered sessions
  const learnersDirectory = useMemo(() => {
    const map = new Map<
      string,
      {
        studentId: string;
        studentName: string;
        admissionNumber: string;
        className: string;
        streamName?: string;
        records: Array<{ session: AssessmentReportRecord; entry: AssessmentToolSession['entries'][number] }>;
        dist: Record<CBCRubric, number>;
        supportItems: Array<{ title: string; area?: string; support?: string; intervention?: string }>;
      }
    >();

    filteredSessions.forEach((sess) => {
      (sess.entries || []).forEach((entry) => {
        const current = map.get(entry.studentId) || {
          studentId: entry.studentId,
          studentName: entry.studentName,
          admissionNumber: entry.admissionNumber,
          className: sess.className || '',
          streamName: sess.streamName,
          records: [],
          dist: emptyDist(),
          supportItems: [],
        };
        current.records.push({ session: sess, entry });
        const c = countSessionEntryRatings(entry);
        LEVELS.forEach((lvl) => {
          current.dist[lvl] += c[lvl];
        });
        const needsSupport =
          c.BE > 0 ||
          c.AE > 0 ||
          Boolean(entry.areasRequiringSupport?.trim()) ||
          Boolean(entry.recommendedIntervention?.trim());
        if (needsSupport) {
          current.supportItems.push({
            title: sess.title,
            area: sess.learningAreaName,
            support: entry.areasRequiringSupport,
            intervention: entry.recommendedIntervention,
          });
        }
        map.set(entry.studentId, current);
      });
    });

    return Array.from(map.values()).sort((a, b) => a.studentName.localeCompare(b.studentName));
  }, [filteredSessions]);

  const activeLearnerRecord = useMemo(
    () =>
      learnersDirectory.find((l) => l.studentId === selectedLearnerId) ||
      learnersDirectory[0] ||
      null,
    [learnersDirectory, selectedLearnerId]
  );

  // Overall distribution for filtered sessions
  const aggregateDistribution = useMemo(() => {
    const dist = emptyDist();
    filteredSessions.forEach((s) => {
      (s.entries || []).forEach((e) => {
        const c = countSessionEntryRatings(e);
        LEVELS.forEach((lvl) => {
          dist[lvl] += c[lvl];
        });
      });
    });
    return dist;
  }, [filteredSessions]);

  const totalRatings =
    aggregateDistribution.EE +
    aggregateDistribution.ME +
    aggregateDistribution.AE +
    aggregateDistribution.BE;

  // Learning Area Breakdown
  const learningAreaBreakdown = useMemo(() => {
    const map = new Map<string, { name: string; sessions: number; dist: Record<CBCRubric, number>; scoreTotal: number; scoredCount: number }>();
    filteredSessions.forEach((s) => {
      const key = s.learningAreaName || s.learningAreaId || 'GENERAL';
      const name = s.learningAreaName || 'Cross-Curricular / Observation';
      const row = map.get(key) || { name, sessions: 0, dist: emptyDist(), scoreTotal: 0, scoredCount: 0 };
      row.sessions++;
      if (typeof s.scorePercentage === 'number' && Number.isFinite(s.scorePercentage)) {row.scoreTotal += s.scorePercentage; row.scoredCount++;}
      (s.entries || []).forEach((e) => {
        const c = countSessionEntryRatings(e);
        LEVELS.forEach((lvl) => {
          row.dist[lvl] += c[lvl];
        });
      });
      map.set(key, row);
    });
    return Array.from(map.values()).sort((a, b) => b.sessions - a.sessions);
  }, [filteredSessions]);

  // Tool Type Breakdown
  const toolBreakdown = useMemo(() => {
    return ASSESSMENT_TOOL_TEMPLATES.map((tpl) => {
      const list = filteredSessions.filter((s) => s.toolType === tpl.type);
      const dist = emptyDist();
      const learners = new Set<string>();
      list.forEach((s) => {
        (s.entries || []).forEach((e) => {
          learners.add(e.studentId);
          const c = countSessionEntryRatings(e);
          LEVELS.forEach((lvl) => {
            dist[lvl] += c[lvl];
          });
        });
      });
      return {
        meta: tpl,
        sessionsCount: list.length,
        learnersCount: learners.size,
        dist,
      };
    });
  }, [filteredSessions]);

  // Term-to-term comparison across allYearSessions
  const termComparison = useMemo(() => {
    const source = allYearSessions && allYearSessions.length > 0 ? allYearSessions : sessions;
    const byTerm = new Map<
      string,
      { termId: string; termName: string; sessions: number; dist: Record<CBCRubric, number> }
    >();
    source.filter(s => (classFilter === 'ALL' || s.classRoomId === classFilter) && (toolFilter === 'ALL' || s.toolType === toolFilter) && (areaFilter === 'ALL' || s.learningAreaId === areaFilter) && (!searchQuery.trim() || `${s.title} ${s.entries.map(e => `${e.studentName} ${e.admissionNumber}`).join(' ')}`.toLowerCase().includes(searchQuery.trim().toLowerCase()))).forEach((s) => {
      const name = termMap.get(s.termId) || s.termId;
      const row = byTerm.get(s.termId) || {
        termId: s.termId,
        termName: name,
        sessions: 0,
        dist: emptyDist(),
      };
      row.sessions++;
      (s.entries || []).forEach((e) => {
        const c = countSessionEntryRatings(e);
        LEVELS.forEach((lvl) => {
          row.dist[lvl] += c[lvl];
        });
      });
      byTerm.set(s.termId, row);
    });
    return Array.from(byTerm.values()).sort((a, b) => a.termName.localeCompare(b.termName));
  }, [allYearSessions, sessions, termMap, classFilter, toolFilter, areaFilter, searchQuery]);

  const learnersNeedingSupport = useMemo(
    () => learnersDirectory.filter((l) => l.dist.BE > 0 || l.dist.AE > 0 || l.supportItems.length > 0),
    [learnersDirectory]
  );

  const handleExportCSV = async () => {
    const headers = [
      'Date',
      'Tool',
      'Assessment Title',
      'Class',
      'Learning Area',
      'Learner Name',
      'Admission No',
      'Overall Level',
      'EE Count',
      'ME Count',
      'AE Count',
      'BE Count',
      'Areas Requiring Support',
      'Recommended Intervention',
      'Status',
      'Record source',
      'Recorded mark (%)',
      'Verification note',
      'Repeated import copies',
    ];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows: string[] = [headers.map(esc).join(',')];

    filteredSessions.forEach((s) => {
      const meta = getAssessmentToolMeta(s.toolType);
      (s.entries || []).forEach((e) => {
        const c = countSessionEntryRatings(e);
        rows.push(
          [
            s.assessmentDate,
            meta.shortName,
            s.title,
            s.className || s.classRoomId,
            s.learningAreaName || 'Cross-Curricular',
            e.studentName,
            e.admissionNumber,
            e.overallLevel || '—',
            c.EE,
            c.ME,
            c.AE,
            c.BE,
            e.areasRequiringSupport || '',
            e.recommendedIntervention || '',
            s.status,
            s.source === 'TOOL_SESSION' ? 'Assessment tool session' : s.source === 'CBC_FORMATATIVE' ? 'Saved CBC formative result' : 'Saved CBC summative result',
            s.scorePercentage ?? '',
            s.scoreIssue || '',
            s.duplicateIds?.length || 1,
          ]
            .map(esc)
            .join(',')
        );
      });
    });

    await downloadSchoolCSV(
      rows.join('\n'),
      `grace-seeds-assessment-records-${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  const handlePrintClassReport = async () => {
    if (!classReportRef.current) return;
    await printSchoolDocument(classReportRef.current, 'Class Assessment Report');
  };

  const handlePrintLearnerReport = async () => {
    if (!learnerReportRef.current || !activeLearnerRecord) return;
    await printSchoolDocument(
      learnerReportRef.current,
      `${activeLearnerRecord.studentName} - Individual Assessment Report`
    );
  };

  // Shared Filter Bar
  const renderFilters = () => (
    <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
      <div>
        <label className="block text-[11px] font-bold text-on-surface-variant mb-1">Class</label>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="ui-field w-full text-xs"
        >
          <option value="ALL">All Classes in Scope</option>
          {classOptions.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[11px] font-bold text-on-surface-variant mb-1">Assessment Tool</label>
        <select
          value={toolFilter}
          onChange={(e) => setToolFilter(e.target.value)}
          className="ui-field w-full text-xs"
        >
          <option value="ALL">All Assessment Types</option>
          {ASSESSMENT_TOOL_TEMPLATES.map((t) => (
            <option key={t.type} value={t.type}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[11px] font-bold text-on-surface-variant mb-1">Learning Area</label>
        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="ui-field w-full text-xs"
        >
          <option value="ALL">All Learning Areas</option>
          {areaOptions.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-[11px] font-bold text-on-surface-variant mb-1">Search Learner / Assessment</label>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Name, adm no, or title..."
          className="ui-field w-full text-xs"
        />
      </div>
    </div>
  );

  if (loading || error) return <div role={error ? 'alert' : 'status'} className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-8 text-center text-sm text-on-surface-variant">{error ? 'Assessment records could not be loaded. Use Retry above to load the saved results.' : 'Loading recorded assessment results…'}</div>;

  // ANALYTICS MODE
  if (mode === 'analytics') {
    const proficientCount = aggregateDistribution.EE + aggregateDistribution.ME;
    const proficientPct = totalRatings > 0 ? Math.round((proficientCount / totalRatings) * 100) : null;

    return (
      <div className="space-y-5">
        {renderFilters()}
        <p className="text-xs text-on-surface-variant">Includes saved CBC formative and summative results, plus submitted assessment-tool ratings for the selected period.</p>

        {filteredSessions.some(record => record.scoreIssue) && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{filteredSessions.filter(record => record.scoreIssue).length} records need score verification. Unverified marks are excluded from numeric means; conflicting rubric outcomes are excluded from proficiency.</p>}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4">
            <div className="text-[11px] font-bold uppercase text-on-surface-variant">
              Recorded Assessments
            </div>
            <div className="text-2xl font-black font-data-mono text-primary mt-1">
              {filteredSessions.length}
            </div>
            <div className="text-xs text-on-surface-variant mt-0.5">
              {learnersDirectory.length} unique learners recorded
            </div>
          </div>

          <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4">
            <div className="text-[11px] font-bold uppercase text-on-surface-variant">
              Recorded Rubric Outcomes
            </div>
            <div className="text-2xl font-black font-data-mono text-on-surface mt-1">
              {totalRatings}
            </div>
            <div className="text-xs text-on-surface-variant mt-0.5">
              Saved CBC results and submitted tool ratings
            </div>
          </div>

          <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4">
            <div className="text-[11px] font-bold uppercase text-on-surface-variant">
              EE + ME Proficiency Share
            </div>
            <div className="text-2xl font-black font-data-mono text-emerald-700 mt-1">
              {proficientPct === null ? 'Not assessed' : `${proficientPct}%`}
            </div>
            <div className="text-xs text-on-surface-variant mt-0.5">
              {proficientCount} of {totalRatings} ratings meeting/exceeding
            </div>
          </div>

          <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4">
            <div className="text-[11px] font-bold uppercase text-on-surface-variant">
              Learners Needing Support
            </div>
            <div className="text-2xl font-black font-data-mono text-amber-800 mt-1">
              {learnersNeedingSupport.length}
            </div>
            <div className="text-xs text-on-surface-variant mt-0.5">
              Flagged with AE/BE indicators or intervention notes
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-4" aria-label="Recorded marks by learning area">
          <div><h3 className="text-sm font-extrabold text-primary">Learning-Area Recorded Marks</h3><p className="text-xs text-on-surface-variant">Means use saved numeric marks and their maximum scores. Rubric-only observations remain in the distribution below.</p></div>
          {learningAreaBreakdown.some(area => area.scoredCount > 0) ? <div className="space-y-3">{learningAreaBreakdown.filter(area => area.scoredCount > 0).map(area => {
            const mean = Math.round(area.scoreTotal / area.scoredCount * 100) / 100;
            return <div key={area.name}><div className="mb-1 flex flex-wrap justify-between gap-2 text-xs"><span className="font-bold">{area.name}</span><span>{mean}% · {area.scoredCount} scored {area.scoredCount === 1 ? 'result' : 'results'}</span></div><div className="h-3 rounded-full bg-surface-container" role="meter" aria-label={`${area.name} mean recorded mark`} aria-valuenow={mean} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-blue-600" style={{width: `${mean}%`}}/></div></div>;
          })}</div> : <p className="py-5 text-center text-xs text-on-surface-variant">No numeric marks were recorded for this selection. Saved rubric outcomes are still shown below.</p>}
        </section>

        {/* Row 1: Performance Distribution & Class Completion */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Performance Distribution Chart */}
          <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-primary">
                Performance Level Distribution
              </h3>
              <p className="text-xs text-on-surface-variant">
                Breakdown of actual recorded indicator levels across EE, ME, AE, and BE.
              </p>
            </div>
            {totalRatings === 0 ? (
              <p className="text-xs text-on-surface-variant py-8 text-center">
                No indicator ratings recorded yet for this filter.
              </p>
            ) : (
              <div className="space-y-3">
                {PERFORMANCE_LEVELS.map((lvl) => {
                  const count = aggregateDistribution[lvl.code];
                  const pct = Math.round((count / totalRatings) * 100);
                  return (
                    <div key={lvl.code} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-on-surface">
                          {lvl.code} · {lvl.label}
                        </span>
                        <span className="font-data-mono font-bold text-on-surface">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-3 rounded-full bg-surface-container overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, backgroundColor: lvl.barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Assessment Completion by Class */}
          <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-primary">
                Assessment Completion by Class
              </h3>
              <p className="text-xs text-on-surface-variant">
                Proportion of enrolled learners assessed this term per assigned class.
              </p>
            </div>
            {!summary?.classMonitoring?.length ? (
              <p className="text-xs text-on-surface-variant py-8 text-center">
                No class monitoring records available for the selected term.
              </p>
            ) : (
              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {summary.classMonitoring.map((cls) => (
                  <div key={cls.classRoomId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-on-surface">{cls.className}</span>
                      <span className="font-data-mono font-bold text-primary">
                        {cls.assessedLearners}/{cls.totalLearners} learners ({cls.completionPercentage === null ? 'No learners' : `${cls.completionPercentage ?? 0}%`})
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-rose-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${cls.completionPercentage === null ? 'No learners' : `${cls.completionPercentage ?? 0}%`}` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Row 2: Learning Area Comparisons & Competency / Tool Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-primary">
                Learning-Area Competency Comparison
              </h3>
              <p className="text-xs text-on-surface-variant">
                Stacked performance-level distribution per learning area.
              </p>
            </div>
            {learningAreaBreakdown.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-8 text-center">
                No learning-area assessment records yet.
              </p>
            ) : (
              <div className="space-y-3">
                {learningAreaBreakdown.map((area) => {
                  const tot = area.dist.EE + area.dist.ME + area.dist.AE + area.dist.BE;
                  return (
                    <div key={area.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-on-surface truncate">{area.name}</span>
                        <span className="text-[11px] text-on-surface-variant shrink-0">
                          {area.sessions} records · {tot} outcomes
                        </span>
                      </div>
                      <div className="w-full h-3.5 rounded-full bg-surface-container overflow-hidden flex">
                        {tot > 0 &&
                          PERFORMANCE_LEVELS.map((lvl) => {
                            const w = (area.dist[lvl.code] / tot) * 100;
                            if (w <= 0) return null;
                            return (
                              <div
                                key={lvl.code}
                                title={`${lvl.code}: ${area.dist[lvl.code]}`}
                                style={{ width: `${w}%`, backgroundColor: lvl.barColor }}
                                className="h-full"
                              />
                            );
                          })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Tool Coverage & Term-to-Term Comparison */}
          <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-4">
            <div>
              <h3 className="text-sm font-extrabold text-primary">
                Assessment Types &amp; Term-to-Term Progress
              </h3>
              <p className="text-xs text-on-surface-variant">
                Saved results by assessment type and term. Types with no records remain unassessed.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {toolBreakdown.map((item) => (
                <div
                  key={item.meta.type}
                  className="rounded-xl border border-outline-variant/25 bg-surface-container-low px-3 py-2 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="material-symbols-outlined text-[16px] text-primary">
                      {item.meta.icon}
                    </span>
                    <span className="font-bold truncate">{item.meta.shortName}</span>
                  </div>
                  <span className="font-data-mono font-bold text-primary shrink-0">
                    {item.sessionsCount || 'No records'}
                  </span>
                </div>
              ))}
            </div>

            {termComparison.length > 0 && (
              <div className="pt-2 border-t border-outline-variant/20 space-y-2">
                <div className="text-xs font-bold text-on-surface">Term-to-Term Comparison</div>
                {termComparison.map((t) => {
                  const tot = t.dist.EE + t.dist.ME + t.dist.AE + t.dist.BE;
                  const prof = tot > 0 ? Math.round(((t.dist.EE + t.dist.ME) / tot) * 100) : null;
                  return (
                    <div key={t.termId} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-2">
                      <span className="font-bold">{t.termName}</span>
                      <span className="text-on-surface-variant">
                        {t.sessions} records · <strong className="text-emerald-800">{prof === null ? 'Not assessed' : `${prof}% EE/ME`}</strong>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Learners Requiring Additional Support */}
        <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-primary">
                Learners Requiring Additional Support &amp; Interventions
              </h3>
              <p className="text-xs text-on-surface-variant">
                Automatically compiled from recorded AE/BE ratings and teacher support notes.
              </p>
            </div>
          </div>
          {learnersNeedingSupport.length === 0 ? (
            <p className="text-xs text-on-surface-variant py-4">
              No learners flagged for additional support in the current filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-surface-container text-on-surface-variant uppercase text-[11px] font-bold">
                  <tr>
                    <th className="p-2.5">Learner</th>
                    <th className="p-2.5">Class</th>
                    <th className="p-2.5">AE / BE Counts</th>
                    <th className="p-2.5">Support &amp; Intervention Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {learnersNeedingSupport.slice(0, 20).map((l) => (
                    <tr key={l.studentId}>
                      <td className="p-2.5 font-bold">
                        {l.studentName}{' '}
                        <span className="font-data-mono font-normal text-on-surface-variant">
                          ({l.admissionNumber})
                        </span>
                      </td>
                      <td className="p-2.5">{l.className || '—'}</td>
                      <td className="p-2.5">
                        <span className="inline-flex gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-bold">
                            AE: {l.dist.AE}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-800 font-bold">
                            BE: {l.dist.BE}
                          </span>
                        </span>
                      </td>
                      <td className="p-2.5 text-on-surface-variant">
                        {l.supportItems
                          .map((it) => [it.area, it.support, it.intervention].filter(Boolean).join(': '))
                          .filter(Boolean)
                          .slice(0, 2)
                          .join(' | ') || 'Targeted follow-up recommended'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  // ASSESSMENT RECORDS & PRINTABLE REPORTS MODE
  return (
    <div className="space-y-5">
      {renderFilters()}

      {/* Report Mode Switcher & Exports */}
      <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setReportView('class')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              reportView === 'class'
                ? 'bg-primary text-white border-primary'
                : 'bg-white text-on-surface border-outline-variant/40'
            }`}
          >
            Class Assessment Report
          </button>
          <button
            type="button"
            onClick={() => setReportView('learner')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              reportView === 'learner'
                ? 'bg-primary text-white border-primary'
                : 'bg-white text-on-surface border-outline-variant/40'
            }`}
          >
            Individual Learner Report
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportCSV()}
            disabled={filteredSessions.length === 0}
            className="px-3.5 py-2 rounded-xl border border-outline-variant/40 bg-white hover:bg-rose-50 text-on-surface text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() =>
              void (reportView === 'class' ? handlePrintClassReport() : handlePrintLearnerReport())
            }
            disabled={
              reportView === 'class' ? filteredSessions.length === 0 : !activeLearnerRecord
            }
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <span className="material-symbols-outlined text-[16px]">print</span>
            <span>
              Print / Save PDF ({reportView === 'class' ? 'Class Report' : 'Learner Report'})
            </span>
          </button>
        </div>
      </div>

      {/* CLASS REPORT VIEW */}
      {reportView === 'class' && (
        <div
          ref={classReportRef}
          data-print-document="true"
          className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 sm:p-6 space-y-5"
        >
          <div className="border-b border-outline-variant/25 pb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-primary">
                Grace Seeds School · Class Assessment Summary Report
              </h3>
              <p className="text-xs text-on-surface-variant">
                {summary?.academicYearName || 'Academic Year'} · {summary?.termName || 'Current Term'} ·{' '}
                {classFilter === 'ALL'
                  ? 'All Classes in Scope'
                  : classOptions.find(([id]) => id === classFilter)?.[1] || classFilter}
              </p>
            </div>
            <div className="text-xs font-bold text-on-surface">
              {learnersDirectory.length} Learners Assessed · {filteredSessions.length} Assessment Records
            </div>
          </div>

          {/* Distribution Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {PERFORMANCE_LEVELS.map((lvl) => (
              <div key={lvl.code} className={`rounded-xl border p-3 ${lvl.badgeClass}`}>
                <div className="flex justify-between items-center">
                  <span className="text-xs font-black">{lvl.code}</span>
                  <span className="text-lg font-black font-data-mono">
                    {aggregateDistribution[lvl.code]}
                  </span>
                </div>
                <div className="text-[11px] font-semibold">{lvl.label}</div>
              </div>
            ))}
          </div>

          {/* Learning Area Analysis Table */}
          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-primary mb-2">
              Learning-Area Performance Breakdown
            </h4>
            {learningAreaBreakdown.length === 0 ? (
              <p className="text-xs text-on-surface-variant">No assessment records match this filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border border-outline-variant/25">
                  <thead className="bg-[#f9ecee] text-primary font-bold">
                    <tr>
                      <th className="p-2.5 border-b border-outline-variant/25">Learning Area</th>
                      <th className="p-2.5 border-b border-outline-variant/25">Records</th>
                      <th className="p-2.5 border-b border-outline-variant/25">Mean recorded mark</th>
                      <th className="p-2.5 border-b border-outline-variant/25">EE</th>
                      <th className="p-2.5 border-b border-outline-variant/25">ME</th>
                      <th className="p-2.5 border-b border-outline-variant/25">AE</th>
                      <th className="p-2.5 border-b border-outline-variant/25">BE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {learningAreaBreakdown.map((area) => (
                      <tr key={area.name}>
                        <td className="p-2.5 font-bold">{area.name}</td>
                        <td className="p-2.5 font-data-mono">{area.sessions}</td>
                        <td className="p-2.5 font-data-mono">{area.scoredCount ? `${Math.round(area.scoreTotal / area.scoredCount)}%` : 'Not scored'}</td>
                        <td className="p-2.5 font-data-mono text-emerald-800 font-bold">{area.dist.EE}</td>
                        <td className="p-2.5 font-data-mono text-blue-800 font-bold">{area.dist.ME}</td>
                        <td className="p-2.5 font-data-mono text-amber-900 font-bold">{area.dist.AE}</td>
                        <td className="p-2.5 font-data-mono text-red-800 font-bold">{area.dist.BE}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Session Records List */}
          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-primary mb-2">
              Recorded Assessment Results ({filteredSessions.length})
            </h4>
            {filteredSessions.length === 0 ? (
              <p className="text-xs text-on-surface-variant py-6 text-center">
                No saved assessment outcomes match this term and filter. Drafts without submitted ratings are excluded.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border border-outline-variant/25">
                  <thead className="bg-surface-container text-on-surface-variant font-bold">
                    <tr>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Assessment Title</th>
                      <th className="p-2.5">Tool</th>
                      <th className="p-2.5">Class</th>
                      <th className="p-2.5">Learning Area</th>
                      <th className="p-2.5">Learners</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 no-print text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {filteredSessions.map((s) => {
                      const tMeta = getAssessmentToolMeta(s.toolType);
                      const stMeta = s.status === 'RECORDED' ? {label: 'Recorded CBC result', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200'} : WORKFLOW_STATUS_META[s.status];
                      return (
                        <tr key={s.id}>
                          <td className="p-2.5 whitespace-nowrap font-data-mono">{s.assessmentDate}</td>
                          <td className="p-2.5 font-bold">{s.title}{s.scoreIssue && <p className="mt-1 text-[11px] font-normal text-amber-900">{s.scoreIssue}</p>}</td>
                          <td className="p-2.5">{tMeta.shortName}</td>
                          <td className="p-2.5">{s.className || s.classRoomId}</td>
                          <td className="p-2.5">{s.learningAreaName || 'Cross-Curricular'}</td>
                          <td className="p-2.5 font-data-mono">{s.entries?.length || 0}</td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${stMeta.badgeClass}`}>
                              {stMeta.label}
                            </span>
                          </td>
                          <td className="p-2.5 text-right no-print">
                            <button
                              type="button"
                              onClick={() => {if (s.source === 'TOOL_SESSION' && s.status !== 'RECORDED') onOpenSession(s as AssessmentToolSession); else {setSelectedLearnerId(s.entries[0]?.studentId || ''); setReportView('learner');}}}
                              className="text-primary font-bold hover:underline cursor-pointer"
                            >
                              {s.source === 'TOOL_SESSION' ? 'Open tool' : 'View result'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* INDIVIDUAL LEARNER REPORT VIEW */}
      {reportView === 'learner' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 flex flex-wrap items-center gap-3 no-print">
            <label htmlFor="report-learner-select" className="text-xs font-bold text-on-surface">
              Select Learner:
            </label>
            <select
              id="report-learner-select"
              value={activeLearnerRecord?.studentId || ''}
              onChange={(e) => setSelectedLearnerId(e.target.value)}
              className="ui-field text-xs w-full sm:w-80"
            >
              {learnersDirectory.length === 0 && <option value="">No assessed learners found</option>}
              {learnersDirectory.map((l) => (
                <option key={l.studentId} value={l.studentId}>
                  {l.studentName} ({l.admissionNumber}) · {l.records.length} record(s)
                </option>
              ))}
            </select>
          </div>

          {!activeLearnerRecord ? (
            <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-8 text-center text-xs text-on-surface-variant">
              No individual learner assessment records available for the current filter.
            </div>
          ) : (
            <div
              ref={learnerReportRef}
              data-print-document="true"
              className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 sm:p-6 space-y-5"
            >
              <div className="border-b border-outline-variant/25 pb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-primary">
                    Individual Learner CBC Assessment Report
                  </h3>
                  <p className="text-sm font-bold text-on-surface mt-1">
                    {activeLearnerRecord.studentName} · Adm. {activeLearnerRecord.admissionNumber}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    {activeLearnerRecord.className}
                    {activeLearnerRecord.streamName ? ` · ${activeLearnerRecord.streamName}` : ''} ·{' '}
                    {summary?.academicYearName || ''} {summary?.termName || ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {LEVELS.map((lvl) => (
                    <span
                      key={lvl}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${PERFORMANCE_LEVEL_MAP[lvl].badgeClass}`}
                    >
                      {lvl}: {activeLearnerRecord.dist[lvl]}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                {activeLearnerRecord.records.map(({ session, entry }) => {
                  const tMeta = getAssessmentToolMeta(session.toolType);
                  return (
                    <article
                      key={session.id}
                      className="rounded-xl border border-outline-variant/30 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/20 pb-2">
                        <div>
                          <span className="text-[11px] font-extrabold text-primary uppercase">
                            {tMeta.name}
                          </span>
                          <h4 className="text-sm font-bold text-on-surface">{session.title}</h4>
                          {session.scoreIssue && <p className="mt-1 text-xs font-semibold text-amber-900">{session.scoreIssue}</p>}
                          {typeof session.scorePercentage === 'number' && <p className="mt-1 text-xs font-bold text-primary">Recorded mark: {Math.round(session.scorePercentage * 100) / 100}%</p>}
                          <p className="text-xs text-on-surface-variant">
                            {session.assessmentDate} ·{' '}
                            {yearMap.get(session.academicYearId) || session.academicYearId} (
                            {termMap.get(session.termId) || session.termId})
                            {session.learningAreaName ? ` · ${session.learningAreaName}` : ''}
                          </p>
                        </div>
                        {entry.overallLevel && (
                          <span
                            className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${
                              PERFORMANCE_LEVEL_MAP[entry.overallLevel].badgeClass
                            }`}
                          >
                            {entry.overallLevel} · {PERFORMANCE_LEVEL_MAP[entry.overallLevel].label}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {session.indicators.map((ind) => {
                          const rating = entry.indicatorRatings?.[ind.id];
                          const rMeta = rating ? PERFORMANCE_LEVEL_MAP[rating] : null;
                          return (
                            <div
                              key={ind.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-1.5"
                            >
                              <span className="font-semibold">{ind.title}</span>
                              <span
                                className={`px-2 py-0.5 rounded border text-[11px] font-extrabold shrink-0 ${
                                  rMeta ? rMeta.badgeClass : 'bg-white text-slate-500 border-slate-200'
                                }`}
                              >
                                {rMeta ? `${rMeta.code} · ${rMeta.shortLabel}` : '—'}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {entry.generalObservations && (
                          <p>
                            <strong>Observations:</strong> {entry.generalObservations}
                          </p>
                        )}
                        {entry.strengths && (
                          <p>
                            <strong>Strengths:</strong> {entry.strengths}
                          </p>
                        )}
                        {entry.areasRequiringSupport && (
                          <p>
                            <strong>Areas Requiring Support:</strong> {entry.areasRequiringSupport}
                          </p>
                        )}
                        {entry.recommendedIntervention && (
                          <p>
                            <strong>Recommended Intervention:</strong> {entry.recommendedIntervention}
                          </p>
                        )}
                        {entry.teacherRemarks && (
                          <p className="sm:col-span-2">
                            <strong>Teacher Remarks:</strong> {entry.teacherRemarks}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
