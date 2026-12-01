import React from 'react';
import { CoverageProgressBar } from './CoverageProgressBar';

export interface SubjectCoverageSummary {
  schemeId: string;
  teacherName?: string;
  totalOutcomes: number;
  recordedOutcomes: number;
  confirmedOutcomes: number;
}

export function SubjectCoverageProgress({ subject, progress }: { subject: string; progress?: SubjectCoverageSummary[] }) {
  if (!Array.isArray(progress)) return <div className="space-y-2 text-xs text-on-surface-variant"><p>Coverage is unavailable. Refresh the page to load verified progress.</p><div role="progressbar" aria-label={`${subject} verified syllabus coverage`} aria-valuetext="Coverage unavailable" className="h-3 rounded-full border border-outline-variant/30 bg-surface-container" /></div>;
  if (!progress.length) return <div className="space-y-2"><CoverageProgressBar confirmed={0} total={0} unit="outcomes" label={`${subject} verified coverage`} /><p className="text-xs text-on-surface-variant">No saved syllabus plan for this subject and period yet.</p></div>;
  return <div className="space-y-3">{progress.map(row => <div key={row.schemeId} className="space-y-1.5">
    <CoverageProgressBar confirmed={row.confirmedOutcomes} total={row.totalOutcomes} unit="outcomes" label={progress.length > 1 ? `${subject} · ${row.teacherName || 'Subject teacher'}` : `${subject} verified coverage`} />
    <p className="text-[11px] text-on-surface-variant">{Math.max(0, Number(row.recordedOutcomes) || 0)} outcomes teacher-recorded · Only approved teaching evidence counts as verified.</p>
  </div>)}</div>;
}
