import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiService, captureApiRequestScope } from '../../services/api';
import { createRequestGate } from '../../utils/pageData';

/** Optional planning continuity, scoped to the currently opened syllabus. */
export function PlanningRoadmap({ scope, admin, onNavigate, onRefresh }: {
  scope: any;
  admin: boolean;
  onNavigate?: (tab: string) => void;
  onRefresh: () => Promise<void>;
}) {
  const [state, setState] = useState<any>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [reason, setReason] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const requests = useRef(createRequestGate());
  const query = new URLSearchParams(Object.entries(scope).filter(([, value]) => value !== undefined && value !== '').map(([key, value]) => [key, String(value)])).toString();
  const load = useCallback(async () => {
    const latest = requests.current.begin();
    const currentScope = captureApiRequestScope();
    const response = await apiService.planning(`readiness?${query}`);
    if (latest() && currentScope()) {
      if (!response.success || !response.data?.continuity) throw new Error('Previous-term options could not be loaded.');
      setState(response.data);
      setSelected(response.data.continuity.unfinishedEntries.map((entry: any) => entry.sourceEntryId));
      setError('');
    }
  }, [query]);
  useEffect(() => {
    let live = true;
    setState(undefined); setError(''); setNotice(''); setReason(''); setSelected([]);
    void load().catch(error => { if (live) setError(error.message); });
    return () => { live = false; requests.current.invalidate(); };
  }, [load]);
  const act = async (fn: () => Promise<void>, message: string) => {
    setBusy(true); setError(''); setNotice('');
    try { await fn(); await load(); await onRefresh(); setNotice(message); }
    catch (error) { setError(error instanceof Error ? error.message : 'The request could not be completed.'); }
    finally { setBusy(false); }
  };
  const continuity = state?.continuity;
  const hasUnfinished = continuity?.status === 'PRIOR_APPROVED' && continuity.unfinishedEntries.length > 0;
  if (!error && !notice && !hasUnfinished && !continuity?.requiresAdminFollowUp && continuity?.status !== 'PRIOR_PENDING') return null;
  return <details className="rounded-xl border border-outline-variant/50 bg-white px-4 py-3">
    <summary className="cursor-pointer text-sm font-semibold">Previous-term planning</summary>
    <div className="mt-3 space-y-3 text-sm">
      {error && <p role="alert" className="text-error">{error} <button type="button" className="ui-button" onClick={() => void load().catch(error => setError(error.message))}>Retry</button></p>}
      {notice && <p role="status" className="text-success">{notice}</p>}
      {continuity?.status === 'PRIOR_PENDING' && <p>{continuity.message}</p>}
      {continuity?.requiresAdminFollowUp && <>
        <p>{continuity.message}</p>
        {admin && continuity.status === 'NEEDS_FIRST_TERM_DECISION' && <button type="button" className="ui-button" onClick={() => onNavigate?.('school-calendar-plan')}>Set up the first term</button>}
        {admin && continuity.status === 'MISSING_PRIOR' && <>
          <button type="button" className="ui-button" onClick={() => onNavigate?.('schemes-lesson-plans')}>Review previous schemes</button>
          <label className="block">Reason for starting from published curriculum<textarea className="ui-field mt-1" value={reason} onChange={event => setReason(event.target.value)} /></label>
          <button type="button" disabled={busy || reason.trim().length < 5} className="ui-button" onClick={() => void act(async () => {
            await apiService.planning(`start?${query}`, { method: 'POST', body: JSON.stringify({ decision: 'MISSING_PRIOR', reason, revision: 0 }) });
          }, 'Previous-term decision saved.')}>Save planning decision</button>
        </>}
      </>}
      {hasUnfinished && <>
        <p>Select unfinished work to include in this plan. Previous records stay unchanged.</p>
        {continuity.unfinishedEntries.map((entry: any) => <label key={entry.sourceEntryId} className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={selected.includes(entry.sourceEntryId)} onChange={event => setSelected(ids => event.target.checked ? [...ids, entry.sourceEntryId] : ids.filter(id => id !== entry.sourceEntryId))} />
          <span>{entry.strandTitle} · {entry.subStrandTitle}</span>
        </label>)}
        {!admin && <button type="button" disabled={busy || !selected.length} className="ui-button" onClick={() => void act(async () => {
          const workspace = (await apiService.planning(`workspace?${query}`)).data;
          const area = workspace.areas.find((area: any) => area.learningAreaId === scope.learningAreaId);
          await apiService.planning(`carry-forward?${query}`, { method: 'POST', body: JSON.stringify({ entryIds: selected, revision: area?.scheme?.planningState?.revision || 0 }) });
        }, 'Unfinished work added to the coverage draft.')}>Add selected work to this plan</button>}
      </>}
    </div>
  </details>;
}
