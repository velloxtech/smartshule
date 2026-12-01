import React, { useEffect, useState } from 'react';
import { apiService } from '../../services/api';

export function ArchiveRetentionSettings({ onSaved }: { onSaved: () => void | Promise<void> }) {
  const [days, setDays] = useState('2557');
  const [automatic, setAutomatic] = useState(false);
  const [applyExisting, setApplyExisting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true); setLoaded(false); setError('');
    apiService.getArchiveRetentionPolicy().then(res => {
      if (!res.success || !res.data) throw new Error(res.message || 'Unable to load the archive policy.');
      if (live) { setLoaded(true); setDays(String(res.data.retentionDays)); setAutomatic(res.data.autoDeleteEnabled); }
    }).catch(err => { if (live) setError(err.message || 'Unable to load the archive policy.'); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [attempt]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!loaded) return;
    const retentionDays = Number(days);
    if (!Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 36500) { setError('Enter between 1 and 36500 whole days.'); return; }
    if (automatic && !window.confirm(`Enable automatic permanent deletion after ${retentionDays} days in the archive? ${applyExisting ? 'Existing archives will receive new expiry dates based on their original archive date. Archives already past that date will be deleted at the next hourly check.' : 'Existing archives keep their recorded expiry dates and will also be deleted when those dates pass.'} Deleted dossiers cannot be restored.`)) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const res = await apiService.saveArchiveRetentionPolicy({ retentionDays, autoDeleteEnabled: automatic, applyToExisting: applyExisting });
      if (!res.success) throw new Error(res.message || 'Unable to save the archive policy.');
      setApplyExisting(false); setNotice('Archive policy saved.'); await onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save the archive policy.'); }
    finally { setSaving(false); }
  };
  return <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-3" aria-labelledby="archive-policy-title">
    <h2 id="archive-policy-title" className="text-lg font-bold">Archive retention policy</h2>
    <p className="text-sm text-on-surface-variant">Choose how long this school keeps archived learner dossiers. Automatic deletion runs hourly and on server startup. Manual Delete permanently removes a selected archive after confirmation.</p>
    {loading ? <p role="status">Loading archive policy…</p> : <form onSubmit={save} className="space-y-4">
      <label className="block text-sm font-semibold">Keep archived data for (days)
        <input type="number" min="1" max="36500" step="1" required value={days} onChange={e => setDays(e.target.value)} disabled={saving} className="ui-field block mt-1 max-w-xs" />
      </label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={automatic} onChange={e => setAutomatic(e.target.checked)} disabled={saving} className="mt-1" />Automatically delete expired archives</label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={applyExisting} onChange={e => setApplyExisting(e.target.checked)} disabled={saving} className="mt-1" />Apply this retention duration to existing archives, measured from their original archive dates</label>
      <p className="text-xs text-on-surface-variant">Without the last option, the duration applies to future archives. The automatic deletion switch applies to all expired archives in this school. Turning it off keeps expired archives available for viewing and restoration.</p>
      <button type="submit" disabled={saving || !loaded} className="ui-button ui-button-primary">{saving ? 'Saving…' : 'Save policy'}</button>
    </form>}
    {error && <div role="alert" className="text-sm text-error">{error}<button type="button" className="ui-button ml-2" onClick={() => setAttempt(n => n + 1)}>Reload policy</button></div>}
    {notice && <p role="status" className="text-sm text-success">{notice}</p>}
  </section>;
}
