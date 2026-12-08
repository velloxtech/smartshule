import {ResponsiveTable} from '../common/ResponsiveData';
import React, { useEffect, useState } from 'react';
import { databaseOperationsApi, DatabaseOperationsStatus, DatabaseOperationJob } from '../../services/databaseOperationsApi';

export function DatabaseOperationsView({ recovery = false, onExit }: { recovery?: boolean; onExit?: () => void }) {
  const [status, setStatus] = useState<DatabaseOperationsStatus | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState('');
  const [connectedKey, setConnectedKey] = useState('');
  const [pollAttempt, setPollAttempt] = useState(0);
  const [job, setJob] = useState<DatabaseOperationJob | null>(null);
  const [tests, setTests] = useState<Record<string, string>>({});
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [direct, setDirect] = useState('');
  const [restoreBackup, setRestoreBackup] = useState('');
  const [restoreTarget, setRestoreTarget] = useState('');
  const api = databaseOperationsApi(connectedKey);
  const refresh = async (overrideKey?: string) => {
    setLoading(true); setError('');
    try { const data = await databaseOperationsApi(overrideKey ?? connectedKey).status(); setStatus(data); if (data.jobs?.some(j => j.status === 'RUNNING')) setJob(data.jobs.find(j => j.status === 'RUNNING')!); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to load database controls.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (!recovery) { void refresh(); } }, [recovery]);
  useEffect(() => {
    if (!job || job.status !== 'RUNNING') return;
    let live = true; let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const latest = await databaseOperationsApi(connectedKey).job(job.id);
        if (!live) return;
        setJob(latest);
        if (latest.status === 'FAILED') { await refresh(); setError(latest.error || 'Operation failed.'); }
        else if (latest.status === 'COMPLETED') {
          if (latest.result?.reloadRequired) { window.location.hash = ''; window.location.reload(); return; }
          setNotice('Operation completed. Your backup list is up to date.'); await refresh();
        } else timer = setTimeout(poll, 1500);
      } catch (e) { if (live) setError(e instanceof Error ? e.message : 'Could not check the operation. Refresh to reconnect.'); }
    };
    timer = setTimeout(poll, 750);
    return () => { live = false; clearTimeout(timer); };
  }, [job?.id, job?.status, connectedKey, pollAttempt]);
  const action = async (work: () => Promise<unknown>) => {
    setBusy(true); setError(''); setNotice('');
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : 'Operation failed.'); }
    finally { setBusy(false); }
  };
  const running = busy || job?.status === 'RUNNING' || loading;
  const active = status?.profiles?.find(p => p.id === status.activeId);
  const startBackup = (drive: boolean) => action(async () => { setJob(await api.backup(drive)); });
  const changeDatabase = (id: string, name: string) => action(async () => {
    if (!window.confirm(`Switch the working database to ${name}? The app will use the data already in that database. It does not copy recent changes from the current database. Current requests will finish before switching.`)) return;
    setJob(await api.switch(id));
  });
  return <div className={`${recovery ? 'min-h-screen bg-surface p-4 sm:p-8' : ''} space-y-6 pb-12`}>
    <div className="flex flex-wrap justify-between items-start gap-3"><div><h1 className="text-2xl font-bold">Database Backups &amp; Recovery</h1><p className="mt-1 text-sm text-on-surface-variant">Super Admin controls for database copies, offsite backups and switching the working database.</p></div>{onExit && <button type="button" className="ui-button" onClick={onExit}>Back to portal</button>}</div>
    {!recovery && <a className="inline-block text-primary text-sm font-semibold underline" href="#/database-recovery">Open emergency recovery if the working database is unavailable</a>}
    {recovery && <form className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 space-y-3" onSubmit={e => { e.preventDefault(); setConnectedKey(key); void refresh(key); }}>
      <h2 className="font-bold">Outage recovery access</h2><p className="text-sm text-on-surface-variant">When the working database is unavailable, enter the recovery key configured by the server administrator. The key is used for this session only.</p>
      <label className="block text-sm">Database recovery key<input type="password" autoComplete="off" className="ui-field block mt-1 w-full max-w-lg" required value={key} onChange={e => setKey(e.target.value)} /></label>
      <button className="ui-button ui-button-primary" disabled={loading}>Open recovery controls</button>
    </form>}
    {error && <p role="alert" className="rounded-xl bg-error-container p-4 text-on-error-container text-sm">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-success-container p-4 text-on-success-container text-sm">{notice}</p>}
    {loading && <p role="status">Checking database connectivity…</p>}
    {job && <div role="status" className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm"><strong>{job.type.replace(/_/g, ' ')}</strong> · {job.stage}{job.status === 'RUNNING' && <p className="mt-1">This continues on the server if you leave the page. Refresh to reconnect.</p>}</div>}
    {status && !status.supported && <p className="rounded-xl bg-surface-container-lowest p-5">{status.message}</p>}
    {status?.supported && <>
      <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-3">
        <div className="flex flex-wrap justify-between gap-3"><div><h2 className="font-bold text-lg">Working database: {active?.label}</h2><p className="text-sm text-on-surface-variant">{active?.host} / {active?.database}</p></div><button className="ui-button" disabled={loading || busy} onClick={() => { setPollAttempt(n => n + 1); void refresh(); }}>Refresh status</button></div>
        <p className={`text-sm font-semibold ${status.healthy ? 'text-success' : 'text-error'}`}>{status.healthy ? 'Database is reachable' : 'Database is unavailable — use a prepared standby to recover'}</p>
        <p className="text-xs text-on-surface-variant">Backups contain the application’s PostgreSQL data and document registry across all schools. Uploaded photos and other files need a separate file backup. A server-local PostgreSQL profile points to the backend server, not the computer using this browser.</p>
        <p className="text-sm text-on-surface-variant">Server copies and saved database selections survive deployments only when DATABASE_OPERATIONS_DIR is on persistent storage. Keep downloaded or offsite copies too.</p>
        {!status.recoveryConfigured && <p className="text-sm text-on-surface-variant">Outage recovery key is not configured. Set DATABASE_RECOVERY_KEY on the server to enable the emergency recovery page.</p>}
        <a className="text-sm font-semibold text-primary underline" href="#/database-recovery">Open emergency database recovery</a>
      </section>
      <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-4">
        <h2 className="font-bold text-lg">Back up the working database</h2>
        <div className="flex flex-wrap gap-3"><button disabled={running || !status.healthy} onClick={() => startBackup(false)} className="ui-button ui-button-primary">Create server backup</button><button disabled={running || !status.healthy || !status.drive.connected} onClick={() => startBackup(true)} className="ui-button">Back up to Google Drive</button></div>
        <p className="text-sm text-on-surface-variant">Create a verified snapshot, then download it to your computer. Each completed copy includes a SHA-256 checksum.</p>
        <div className="rounded-xl bg-surface-container-low p-4 space-y-2"><h3 className="font-semibold">Google Drive: {status.drive.connected ? 'Connected' : 'Not connected'}</h3>
          {status.drive.connected ? <><a className="text-primary text-sm underline" target="_blank" rel="noreferrer" href={`https://drive.google.com/drive/folders/${encodeURIComponent(status.drive.folderId || '')}`}>Open backup folder</a><button disabled={running} className="ui-button ml-3" onClick={() => action(async () => { await api.disconnectDrive(); await refresh(); })}>Disconnect Drive</button></> : <button disabled={running || !status.drive.configured} className="ui-button" onClick={() => {
            const popup = window.open('about:blank', '_blank');
            void action(async () => { try { const result = await api.connectDrive(); if (popup) popup.location.href = result.url; else window.location.href = result.url; } catch (e) { popup?.close(); throw e; } });
          }}>Connect Google Drive</button>}
          {!status.drive.configured && <p className="text-xs text-on-surface-variant">The server needs a Google OAuth client ID, client secret and registered redirect URI. Setup instructions are in documentation/database-recovery.md.</p>}
        </div>
      </section>
      <section className="space-y-3"><h2 className="text-lg font-bold">Database connections</h2><p className="text-sm text-on-surface-variant">Test a prepared destination before switching. The same Super Admin account and school must exist there. Continuous replication is configured separately.</p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{status.profiles.map(profile => <article key={profile.id} className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-3">
          <h3 className="font-bold">{profile.label}{profile.id === status.activeId ? ' · Active' : ''}</h3><p className="text-xs text-on-surface-variant break-all">{profile.host} / {profile.database}</p>{tests[profile.id] && <p className="text-sm text-success">{tests[profile.id]}</p>}
          <div className="flex flex-wrap gap-2"><button disabled={running} className="ui-button" onClick={() => action(async () => { const result = await api.test(profile.id); setTests(previous => ({ ...previous, [profile.id]: `Compatible · ${result.students} learners · ${new Date(result.checkedAt).toLocaleString()}` })); })}>Test connection</button><button disabled={running || profile.id === status.activeId} className="ui-button ui-button-primary" onClick={() => changeDatabase(profile.id, profile.label)}>Use this database</button></div>
        </article>)}</div>
        <details className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5"><summary className="font-semibold cursor-pointer">Add a database connection</summary><form className="mt-4 grid gap-3" onSubmit={e => { e.preventDefault(); void action(async () => { await api.addProfile({ label, url, directUrl: direct || undefined }); setLabel(''); setUrl(''); setDirect(''); await refresh(); }); }}>
          <label className="text-sm">Name<input required maxLength={80} className="ui-field block mt-1 w-full" value={label} onChange={e => setLabel(e.target.value)} placeholder="Neon standby" /></label>
          <label className="text-sm">PostgreSQL connection URL<input required type="password" autoComplete="new-password" className="ui-field block mt-1 w-full" value={url} onChange={e => setUrl(e.target.value)} placeholder="postgresql://user:password@host/database" /></label>
          <label className="text-sm">Direct connection URL for backups (optional)<input type="password" autoComplete="new-password" className="ui-field block mt-1 w-full" value={direct} onChange={e => setDirect(e.target.value)} /></label>
          <p className="text-xs text-on-surface-variant">Credentials are encrypted in the server’s private recovery storage and are never returned to the browser.</p><button disabled={running} className="ui-button ui-button-primary justify-self-start">Save connection</button>
        </form></details>
      </section>
      <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-4"><h2 className="text-lg font-bold">Saved backups</h2>
        {!status.backups.length ? <p className="text-sm text-on-surface-variant">No completed backups yet.</p> : <ResponsiveTable className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr><th className="p-2">Created</th><th className="p-2">Source</th><th className="p-2">Size</th><th className="p-2">Copies</th><th className="p-2">Actions</th></tr></thead><tbody>{status.backups.map(backup => <tr key={backup.id}>
          <td className="p-2">{new Date(backup.createdAt).toLocaleString()}<details className="text-xs mt-1"><summary className="cursor-pointer">Checksum</summary><code className="break-all">{backup.sha256}</code></details></td><td className="p-2">{status.profiles.find(p => p.id === backup.profileId)?.label || backup.profileId}</td><td className="p-2">{(backup.bytes / 1048576).toFixed(2)} MB</td><td className="p-2">Server{backup.driveFileId ? ' + Google Drive' : ''}</td>
          <td className="p-2"><div className="flex flex-wrap gap-2"><button disabled={running} className="ui-button" onClick={() => action(() => api.download(backup))}>Download to computer</button><button disabled={running || !status.drive.connected} className="ui-button" onClick={() => action(async () => { setJob(await api.upload(backup.id)); })}>Copy to Drive</button></div></td>
        </tr>)}</tbody></table></ResponsiveTable>}
      </section>
      <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-3"><h2 className="text-lg font-bold">Restore a saved backup to an inactive database</h2><p className="text-sm text-on-surface-variant">This replaces application data in the selected inactive destination. The working database must be reachable so the system can verify it is a separate destination. During an outage, switch to a previously prepared standby.</p>
        <form className="flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); if (!window.confirm('Replace the application data in the selected inactive database with this saved backup? The destination’s current application data will be overwritten.')) return; void action(async () => { setJob(await api.restore(restoreBackup, restoreTarget)); }); }}>
          <label className="text-sm">Backup<select required className="ui-field block mt-1" value={restoreBackup} onChange={e => setRestoreBackup(e.target.value)}><option value="">Select backup</option>{status.backups.map(b => <option key={b.id} value={b.id}>{new Date(b.createdAt).toLocaleString()} · {b.id.slice(0,8)}</option>)}</select></label>
          <label className="text-sm">Inactive destination<select required className="ui-field block mt-1" value={restoreTarget} onChange={e => setRestoreTarget(e.target.value)}><option value="">Select database</option>{status.profiles.filter(p => p.id !== status.activeId).map(p => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          <button className="ui-button self-end" disabled={running || !status.healthy}>Restore backup</button>
        </form>
      </section>
    </>}
  </div>;
}
