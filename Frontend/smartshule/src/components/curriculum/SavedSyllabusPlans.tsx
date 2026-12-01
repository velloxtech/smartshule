import React, { useEffect, useState } from 'react';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { rememberPlanningScope } from '../../utils/planningPeriod';
import { SchemeOfWork } from '../../types';
import { hasSavedSyllabusPlan, syllabusPlanStatus } from '../../utils/curriculumActivity';
import { CurriculumActivityOverview } from './CurriculumActivityOverview';
import { TermCoveragePlanner } from './TermCoveragePlanner';

export function SavedSyllabusPlans({ year, term, yearName, termName, classes, refreshKey, monitoring, onNavigateTab }: {
  year: string; term: string; yearName: string; termName: string;
  classes: Array<{ id: string; name: string; planningStreams?: Array<{ id: string; name: string }> }>;
  refreshKey?: unknown; monitoring?: boolean; onNavigateTab?: (tab: string) => void;
}) {
  const { user } = useAuth();
  const [schemes, setSchemes] = useState<SchemeOfWork[]>([]);
  const [areas, setAreas] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<SchemeOfWork | null>(null);
  useEffect(() => {
    let live = true;
    setSelected(null); setSchemes([]); setError(''); setLoading(true);
    if (!year || !term) return () => { live = false; };
    Promise.all([apiService.getSchemes({ academicYearId: year, termId: term }), apiService.getLearningAreas()]).then(([plans, names]) => {
      if (!plans.success || !names.success) throw new Error('The saved plan overview could not be loaded. Refresh to try again.');
      if (live) { setSchemes((plans.data || []).filter(hasSavedSyllabusPlan)); setAreas(names.data || []); }
    }).catch(err => { if (live) setError(err.message || 'Unable to load saved plans.'); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [year, term, attempt, refreshKey]);
  const className = (scheme: SchemeOfWork) => {
    const cls = classes.find(c => c.id === scheme.classRoomId);
    const stream = cls?.planningStreams?.find(s => s.id === scheme.streamId);
    return [cls?.name || 'Class name unavailable', stream?.name].filter(Boolean).join(' · ');
  };
  const areaName = (scheme: SchemeOfWork) => areas.find(a => a.id === scheme.learningAreaId)?.name || 'Learning area name unavailable';
  return <>
    <CurriculumActivityOverview title={monitoring ? 'Plans available for monitoring' : 'Created syllabus plans'}
      description={`Saved plans across all classes for ${termName || 'the selected term'}${yearName ? ` · ${yearName}` : ''}. Open a card to inspect its allocations.`}
      requiresReview={false} loading={loading} error={error} onRefresh={() => setAttempt(n => n + 1)}
      items={schemes.map(s => ({ id: s.id, title: s.title, createdAt: s.createdAt, className: className(s), learningAreaName: areaName(s),
        period: `${termName} · ${yearName}`, status: s.planningState?.locked ? 'LOCKED' : 'SAVED', statusLabel: syllabusPlanStatus(s),
        detail: `${s.planningState?.allocations?.reduce((n, a) => n + Number(a.lessons || 0), 0) || 0} allocated lessons` }))}
      onView={id => {
        const scheme = schemes.find(s => s.id === id);
        if (!scheme) return;
        rememberPlanningScope(user, { academicYearId: scheme.academicYearId, termId: scheme.termId, classRoomId: scheme.classRoomId, streamId: scheme.streamId || '', learningAreaId: scheme.learningAreaId });
        setSelected(scheme);
      }} />
    {selected && <div className="fixed inset-0 z-50 bg-black/60 p-3 sm:p-6 flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="saved-syllabus-title">
      <div className="bg-surface-container-lowest rounded-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-outline-variant/30 flex justify-between items-start gap-3"><div><h2 id="saved-syllabus-title" className="font-bold">{className(selected)} · {areaName(selected)}</h2><p className="text-sm text-on-surface-variant">{termName} · {yearName}</p></div><button type="button" className="ui-button" onClick={() => setSelected(null)}>Close</button></div>
        <div className="overflow-y-auto p-4 sm:p-6">
          <TermCoveragePlanner scope={{ academicYearId: selected.academicYearId, termId: selected.termId, classRoomId: selected.classRoomId, streamId: selected.streamId, learningAreaId: selected.learningAreaId }}
            area={{ schemeId: selected.id, name: areaName(selected) }} className={className(selected)} streamName="" termName={termName} yearName={yearName}
            presentation="web" readOnly onRefresh={async () => {}} onNavigateTab={onNavigateTab} />
        </div>
      </div>
    </div>}
  </>;
}
