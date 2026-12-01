import React, { useEffect, useId, useState } from 'react';

export interface CurriculumActivityItem {
  id: string;
  title: string;
  className: string;
  learningAreaName: string;
  period: string;
  status: string;
  statusLabel?: string;
  detail?: string;
  teacherName?: string;
  createdAt?: string;
}

export function CurriculumActivityOverview({ title, description, items, loading, error, onView, onRefresh, requiresReview = true }: {
  title: string;
  description: string;
  items: CurriculumActivityItem[];
  loading: boolean;
  error?: string;
  onView: (id: string) => void;
  onRefresh: () => void;
  requiresReview?: boolean;
}) {
  const headingId = useId();
  const searchId = useId();
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  useEffect(() => { setShowAll(false); }, [search]);
  const query = search.trim().toLocaleLowerCase();
  const recentItems = [...items].sort((a, b) => (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0));
  const matches = recentItems.filter(item => [item.title, item.className, item.learningAreaName, item.period, item.statusLabel || item.status, item.teacherName].join(' ').toLocaleLowerCase().includes(query));
  const visible = showAll ? matches : matches.slice(0, 6);
  const pending = items.filter(item => item.status === 'SUBMITTED').length;
  const approved = items.filter(item => item.status === 'APPROVED').length;
  const classCount = new Set(items.map(item => item.className)).size;
  const metrics: Array<[string, number]> = requiresReview
    ? [['Created', items.length], ['Classes', classCount], ['Awaiting review', pending], ['Approved', approved]]
    : [['Created', items.length], ['Classes', classCount], ['Saved drafts', items.filter(item => item.status === 'SAVED').length], ['Locked & saved', items.filter(item => item.status === 'LOCKED').length]];
  return (
    <section aria-labelledby={headingId} className="no-print rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 id={headingId} className="text-lg font-bold text-on-surface">{title}</h2><p className="text-sm text-on-surface-variant mt-1">{description}</p></div>
        <button type="button" onClick={onRefresh} disabled={loading} className="ui-button">Refresh overview</button>
      </div>
      {loading ? <p role="status" className="text-sm text-on-surface-variant">Loading curriculum activity…</p> : error ? <p role="alert" className="rounded-xl bg-error-container text-on-error-container p-3 text-sm">{error}</p> : <>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {metrics.map(([label, count]) => (
            <div key={label} className="rounded-xl bg-surface-container-low border border-outline-variant/20 p-3"><p className="text-xl font-bold text-primary">{count}</p><p className="text-xs text-on-surface-variant">{label}</p></div>
          ))}
        </div>
        {items.length ? <>
          <label htmlFor={searchId} className="block text-xs font-semibold">Find created work by class or learning area
            <input id={searchId} type="search" className="ui-field mt-1 w-full" value={search} onChange={e => setSearch(e.target.value)} placeholder="Class, learning area, term or status" />
          </label>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {visible.map(item => <article key={item.id} className="min-w-0 rounded-xl border border-outline-variant/30 p-4 space-y-3">
              <div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-bold text-primary">{item.className}</p><span className="rounded-full bg-surface-container-low px-2 py-1 text-xs font-semibold">{item.statusLabel || (typeof item.status==='string'&&item.status?item.status.replace(/_/g, ' '):'Status unavailable')}</span></div>
              <div><h3 className="font-bold text-sm">{item.learningAreaName}</h3><p className="text-xs text-on-surface-variant mt-1">{item.title}</p></div>
              <p className="text-xs text-on-surface-variant">{item.period}</p>
              {item.teacherName && <p className="text-xs">Prepared by {item.teacherName}</p>}
              {item.detail && <p className="text-xs text-on-surface-variant">{item.detail}</p>}
              <button type="button" className="ui-button text-primary" onClick={() => onView(item.id)} aria-label={`View ${item.title} for ${item.className}, ${item.learningAreaName}`}>View details <span aria-hidden="true">→</span></button>
            </article>)}
          </div>
          {!matches.length && <p className="text-sm text-on-surface-variant">No created work matches your search.</p>}
          <div className="flex flex-wrap justify-between items-center gap-2 text-xs text-on-surface-variant"><p>Showing {visible.length} of {matches.length}</p>{matches.length > 6 && <button type="button" className="ui-button" onClick={() => setShowAll(value => !value)}>{showAll ? 'Show fewer' : 'Show all created work'}</button>}</div>
        </> : <p className="rounded-xl bg-surface-container-low p-4 text-sm text-on-surface-variant">No saved work is available in this view yet. New plans will appear here after they are saved.</p>}
      </>}
    </section>
  );
}
