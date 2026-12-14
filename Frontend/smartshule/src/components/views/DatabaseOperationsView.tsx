import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Cloud,
  Database,
  ExternalLink,
  HardDriveDownload,
  KeyRound,
  LoaderCircle,
  PlugZap,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { ResponsiveTable } from '../common/ResponsiveData';
import {
  databaseOperationsApi,
  DatabaseOperationsStatus,
  DatabaseOperationJob,
} from '../../services/databaseOperationsApi';

const panelClass = 'rounded-3xl border border-outline-variant/50 bg-surface-container-lowest shadow-sm';
const fieldClass = 'ui-field mt-1 block w-full rounded-xl';

function StatusPill({ healthy, children }: { healthy: boolean; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${healthy ? 'bg-success-container text-on-success-container' : 'bg-error-container text-on-error-container'}`}>
      {healthy ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
      {children}
    </span>
  );
}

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
    setLoading(true);
    setError('');
    try {
      const data = await databaseOperationsApi(overrideKey ?? connectedKey).status();
      setStatus(data);
      if (data.jobs?.some((item) => item.status === 'RUNNING')) {
        setJob(data.jobs.find((item) => item.status === 'RUNNING')!);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load database controls.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!recovery) void refresh();
  }, [recovery]);

  useEffect(() => {
    if (!job || job.status !== 'RUNNING') return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const latest = await databaseOperationsApi(connectedKey).job(job.id);
        if (!live) return;
        setJob(latest);
        if (latest.status === 'FAILED') {
          await refresh();
          setError(latest.error || 'Operation failed.');
        } else if (latest.status === 'COMPLETED') {
          if (latest.result?.reloadRequired) {
            window.location.hash = '';
            window.location.reload();
            return;
          }
          setNotice('Operation completed. Your backup list is up to date.');
          await refresh();
        } else {
          timer = setTimeout(poll, 1500);
        }
      } catch (e) {
        if (live) setError(e instanceof Error ? e.message : 'Could not check the operation. Refresh to reconnect.');
      }
    };
    timer = setTimeout(poll, 750);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [job?.id, job?.status, connectedKey, pollAttempt]);

  const action = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const running = busy || job?.status === 'RUNNING' || loading;
  const active = status?.profiles?.find((profile) => profile.id === status.activeId);
  const neon = status?.profiles?.find((profile) => profile.id.toLowerCase() === 'neon' || profile.label.toLowerCase().includes('neon'));
  const otherProfiles = status?.profiles?.filter((profile) => profile.id !== status.activeId) || [];

  useEffect(() => {
    if (neon && !restoreTarget) setRestoreTarget(neon.id);
  }, [neon?.id, restoreTarget]);

  const startBackup = (toDrive: boolean) => action(async () => {
    setJob(await api.backup(toDrive));
  });

  const changeDatabase = (id: string, name: string) => action(async () => {
    if (!window.confirm(`Switch the working database to ${name}? The app will use the data already in that database. It does not copy recent changes from the current database. Current requests will finish before switching.`)) return;
    setJob(await api.switch(id));
  });

  const pageHeader = (
    <header className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-primary via-primary to-maroon-light px-5 py-6 text-white shadow-lg sm:px-8 sm:py-8">
      <div className="pointer-events-none absolute -right-10 -top-24 -z-10 h-72 w-72 rounded-full border-[36px] border-white/10" />
      <div className="pointer-events-none absolute -bottom-36 right-28 -z-10 h-72 w-72 rounded-full bg-white/5 blur-2xl" />
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex min-w-0 items-start gap-4">
          <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 sm:flex">
            <Database size={27} strokeWidth={1.8} />
          </div>
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[.14em]">Super Admin</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-white/80"><ShieldCheck size={14} /> Protected operations</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Database backup &amp; recovery</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/80">Create a verified snapshot of the working database, restore it to Neon, or switch to another prepared database.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onExit && <button type="button" className="rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/20" onClick={onExit}>Back to portal</button>}
        </div>
      </div>
      {!recovery && (
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/15 pt-4 text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-300" /> Source: {active?.label || 'Checking…'}</span>
          <ArrowRight size={14} />
          <span className="inline-flex items-center gap-1.5"><Database size={14} /> Destination: {neon?.label || 'Neon not configured'}</span>
        </div>
      )}
    </header>
  );

  return (
    <div className={`${recovery ? 'min-h-screen bg-surface p-3 sm:p-8' : ''} mx-auto max-w-7xl space-y-6 pb-12`}>
      {pageHeader}

      {recovery && (
        <form className={`${panelClass} space-y-4 p-5 sm:p-6`} onSubmit={(e) => { e.preventDefault(); setConnectedKey(key); void refresh(key); }}>
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-primary/10 p-2.5 text-primary"><KeyRound size={20} /></div>
            <div><h2 className="font-bold">Emergency access</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-on-surface-variant">When the working database is unavailable, enter the recovery key configured by the server administrator. The key is used for this session only.</p></div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block w-full max-w-xl text-sm font-medium">Database recovery key<input type="password" autoComplete="off" className={fieldClass} required value={key} onChange={(e) => setKey(e.target.value)} /></label>
            <button className="ui-button ui-button-primary inline-flex items-center justify-center gap-2" disabled={loading}><KeyRound size={16} /> Open recovery controls</button>
          </div>
        </form>
      )}

      {!recovery && (
        <a className="inline-flex items-center gap-2 rounded-xl border border-outline-variant/50 bg-surface-container-lowest px-4 py-3 text-sm font-semibold text-primary transition hover:border-primary/40 hover:shadow-sm" href="#/database-recovery">
          <ShieldCheck size={17} /> Emergency recovery access <ArrowRight size={15} />
        </a>
      )}

      {error && <div role="alert" className="flex items-start gap-3 rounded-2xl border border-error/20 bg-error-container p-4 text-sm text-on-error-container"><AlertTriangle size={18} className="mt-0.5 shrink-0" /><span>{error}</span></div>}
      {notice && <div role="status" className="flex items-start gap-3 rounded-2xl border border-success/20 bg-success-container p-4 text-sm text-on-success-container"><CheckCircle2 size={18} className="mt-0.5 shrink-0" /><span>{notice}</span></div>}

      {loading && <div role="status" className="flex items-center gap-2 text-sm text-on-surface-variant"><LoaderCircle size={16} className="animate-spin" /> Checking database connectivity…</div>}

      {job && (
        <div role="status" className={`${panelClass} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between`}>
          <div className="flex items-start gap-3">
            <div className={`rounded-xl p-2.5 ${job.status === 'FAILED' ? 'bg-error-container text-on-error-container' : job.status === 'COMPLETED' ? 'bg-success-container text-on-success-container' : 'bg-primary/10 text-primary'}`}>
              {job.status === 'RUNNING' ? <LoaderCircle size={19} className="animate-spin" /> : job.status === 'FAILED' ? <XCircle size={19} /> : <CheckCircle2 size={19} />}
            </div>
            <div><p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">{job.type.replace(/_/g, ' ')}</p><p className="mt-1 text-sm font-semibold">{job.stage}</p>{job.status === 'RUNNING' && <p className="mt-1 text-xs text-on-surface-variant">The operation continues on the server. Refresh to reconnect.</p>}</div>
          </div>
          {job.status === 'RUNNING' && <span className="inline-flex items-center gap-2 self-start rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary sm:self-center"><Activity size={14} /> In progress</span>}
        </div>
      )}

      {status && !status.supported && <div className={`${panelClass} p-5 text-sm`}>{status.message}</div>}

      {status?.supported && <>
        <section className="grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
          <article className={`${panelClass} p-5 sm:p-6`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="rounded-2xl bg-primary/10 p-3 text-primary"><Database size={22} /></div>
                <div><p className="text-xs font-bold uppercase tracking-[.12em] text-on-surface-variant">Working database</p><h2 className="mt-1 text-xl font-bold">{active?.label || 'No active database'}</h2><p className="mt-1 break-all text-sm text-on-surface-variant">{active ? `${active.host} · ${active.database}` : 'Waiting for status'}</p></div>
              </div>
              {status.healthy ? <StatusPill healthy>Connected</StatusPill> : <StatusPill healthy={false}>Unavailable</StatusPill>}
            </div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-outline-variant/40 pt-4">
              <button className="ui-button inline-flex items-center gap-2" disabled={loading || busy} onClick={() => { setPollAttempt((n) => n + 1); void refresh(); }}><RefreshCw size={15} /> Refresh status</button>
              <span className="inline-flex items-center gap-2 rounded-xl bg-surface-container-low px-3 py-2 text-xs text-on-surface-variant"><ShieldCheck size={15} /> All school data is included</span>
            </div>
          </article>

          <article className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary-fixed/80 via-surface-container-low to-surface-container-lowest p-5 shadow-sm sm:p-6">
            <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/5" />
            <div className="relative">
              <div className="flex items-center justify-between gap-3">
                <div className="rounded-2xl bg-white/80 p-3 text-primary shadow-sm"><RotateCcw size={21} /></div>
                {neon && <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-primary">Neon ready</span>}
              </div>
              <h2 className="mt-4 text-lg font-bold">Copy Supabase to Neon</h2>
              <p className="mt-1 text-sm leading-6 text-on-surface-variant">Create a verified backup, then restore it into Neon. The restore replaces Neon’s current application data.</p>
              <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
                <span className="rounded-lg bg-white/75 px-2.5 py-1.5">{active?.label || 'Source'}</span><ArrowRight size={14} /><span className="rounded-lg bg-white/75 px-2.5 py-1.5">{neon?.label || 'Neon not configured'}</span>
              </div>
              <p className="mt-4 text-xs leading-5 text-on-surface-variant">Use the steps below: create the backup first, then choose Neon under Restore.</p>
              <button type="button" disabled={!neon || running || !status.healthy} className="ui-button ui-button-primary mt-4 inline-flex items-center gap-2" onClick={() => {
                if (neon) setRestoreTarget(neon.id);
                document.getElementById('backup-workflow')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}><HardDriveDownload size={15} /> Start backup workflow</button>
            </div>
          </article>
        </section>

        {!status.persistentStorageConfigured && <div className="flex items-start gap-3 rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-950"><AlertTriangle size={18} className="mt-0.5 shrink-0" /><p><strong>Render storage is temporary.</strong> Complete the restore to Neon before a server restart; the completed Neon copy remains in its database, but the server-side dump may be cleared on restart.</p></div>}
        {!status.recoveryConfigured && <div className="flex items-start gap-3 rounded-2xl border border-outline-variant/50 bg-surface-container-lowest p-4 text-sm text-on-surface-variant"><CircleHelp size={18} className="mt-0.5 shrink-0" /><p>Outage recovery key is not configured. Set <code className="rounded bg-surface-container-low px-1.5 py-0.5">DATABASE_RECOVERY_KEY</code> on the server to enable emergency access.</p></div>}

        <section id="backup-workflow" className={`${panelClass} scroll-mt-24 overflow-hidden`}>
          <div className="border-b border-outline-variant/40 px-5 py-5 sm:px-6">
            <div className="flex items-start gap-3">
              <div className="rounded-2xl bg-primary/10 p-3 text-primary"><HardDriveDownload size={21} /></div>
              <div><h2 className="text-lg font-bold">Create a verified backup</h2><p className="mt-1 text-sm text-on-surface-variant">Step 1 of 2 · Export the working database and verify its checksum.</p></div>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <button disabled={running || !status.healthy} onClick={() => startBackup(false)} className="ui-button ui-button-primary inline-flex items-center gap-2"><HardDriveDownload size={16} /> Create server backup</button>
              <button disabled={running || !status.healthy || !status.drive.connected} onClick={() => startBackup(true)} className="ui-button inline-flex items-center gap-2"><Cloud size={16} /> Back up to Google Drive</button>
            </div>
            <p className="mt-3 text-xs leading-5 text-on-surface-variant">Backups include PostgreSQL application data and the document registry. Uploaded photos and attachments need a separate file backup.</p>
          </div>

          <div className="grid gap-0 lg:grid-cols-2">
            <div className="border-b border-outline-variant/40 p-5 lg:border-b-0 lg:border-r sm:p-6">
              <div className="flex items-center gap-3"><div className={`rounded-xl p-2.5 ${status.drive.connected ? 'bg-success-container text-on-success-container' : 'bg-surface-container-low text-on-surface-variant'}`}><Cloud size={18} /></div><div><h3 className="font-semibold">Google Drive</h3><p className="text-xs text-on-surface-variant">{status.drive.connected ? 'Offsite copy connected' : 'Optional offsite backup'}</p></div></div>
              {status.drive.connected ? <div className="mt-4 flex flex-wrap items-center gap-3"><a className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline" target="_blank" rel="noreferrer" href={`https://drive.google.com/drive/folders/${encodeURIComponent(status.drive.folderId || '')}`}>Open backup folder <ExternalLink size={14} /></a><button disabled={running} className="ui-button" onClick={() => action(async () => { await api.disconnectDrive(); await refresh(); })}>Disconnect</button></div> : <div className="mt-4"><button disabled={running || !status.drive.configured} className="ui-button inline-flex items-center gap-2" onClick={() => {
                const popup = window.open('about:blank', '_blank');
                void action(async () => { try { const result = await api.connectDrive(); if (popup) popup.location.href = result.url; else window.location.href = result.url; } catch (e) { popup?.close(); throw e; } });
              }}><Cloud size={15} /> Connect Google Drive</button>{!status.drive.configured && <p className="mt-2 text-xs leading-5 text-on-surface-variant">The server needs a Google OAuth client ID, client secret and redirect URI.</p>}</div>}
            </div>

            <div className="p-5 sm:p-6">
              <div className="flex items-center gap-3"><div className="rounded-xl bg-primary/10 p-2.5 text-primary"><ArrowDownToLine size={18} /></div><div><h3 className="font-semibold">Step 2 · Restore into Neon</h3><p className="text-xs text-on-surface-variant">Copies the selected snapshot to an inactive database.</p></div></div>
              <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
                e.preventDefault();
                if (!window.confirm('Replace the application data in the selected inactive database with this backup? The destination’s current application data will be overwritten.')) return;
                void action(async () => { setJob(await api.restore(restoreBackup, restoreTarget)); });
              }}>
                <label className="text-sm font-medium">Backup<select required className={fieldClass} value={restoreBackup} onChange={(e) => setRestoreBackup(e.target.value)}><option value="">Select backup</option>{status.backups.map((backup) => <option key={backup.id} value={backup.id}>{new Date(backup.createdAt).toLocaleString()}</option>)}</select></label>
                <label className="text-sm font-medium">Destination<select required className={fieldClass} value={restoreTarget} onChange={(e) => setRestoreTarget(e.target.value)}><option value="">Select database</option>{otherProfiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.label}</option>)}</select></label>
                <button className="ui-button ui-button-primary inline-flex items-center justify-center gap-2 sm:col-span-2 sm:justify-self-start" disabled={running || !status.healthy}><ArrowDownToLine size={15} /> Restore backup</button>
              </form>
              <p className="mt-3 text-xs leading-5 text-on-surface-variant">Restoring overwrites the destination’s application tables. Supabase stays active and unchanged.</p>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-lg font-bold">Configured databases</h2><p className="mt-1 text-sm text-on-surface-variant">Check reachability here. Schema and account compatibility are validated after restoring a backup or before switching.</p></div>
            <span className="rounded-full bg-surface-container-low px-3 py-1 text-xs font-semibold text-on-surface-variant">{status.profiles.length} configured</span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{status.profiles.map((profile) => {
            const isActive = profile.id === status.activeId;
            const isNeon = profile.id === neon?.id;
            return <article key={profile.id} className={`${panelClass} relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-md`}>
              <div className={`absolute inset-x-0 top-0 h-1 ${isActive ? 'bg-success' : isNeon ? 'bg-primary' : 'bg-outline-variant'}`} />
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3"><div className={`rounded-xl p-2.5 ${isActive ? 'bg-success-container text-on-success-container' : 'bg-surface-container-low text-on-surface-variant'}`}><Database size={18} /></div><div className="min-w-0"><h3 className="font-bold">{profile.label}</h3><p className="mt-1 break-all text-xs leading-5 text-on-surface-variant">{profile.host}<br />{profile.database}</p></div></div>
                {isActive ? <span className="shrink-0 rounded-full bg-success-container px-2.5 py-1 text-[11px] font-bold text-on-success-container">Active</span> : isNeon ? <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">Backup target</span> : null}
              </div>
              {tests[profile.id] && <p className="mt-4 rounded-xl bg-success-container px-3 py-2 text-xs font-medium text-on-success-container">{tests[profile.id]}</p>}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-outline-variant/40 pt-4">
                <button disabled={running} className="ui-button inline-flex items-center gap-2" onClick={() => action(async () => { const result = await api.test(profile.id); const schemaStatus = result.coreTablesPresent ? `Core tables present · ${result.students} learners` : 'Core SmartShule tables missing'; setTests((previous) => ({ ...previous, [profile.id]: `${result.connected ? 'Reachable' : 'Unavailable'} · ${result.writable ? 'writable' : 'read-only'} · ${schemaStatus} · ${new Date(result.checkedAt).toLocaleString()}` })); })}><PlugZap size={15} /> Test connection</button>
                {!isActive && <button disabled={running} className="ui-button ui-button-primary inline-flex items-center gap-2" onClick={() => changeDatabase(profile.id, profile.label)}><ArrowRight size={15} /> Switch to this DB</button>}
              </div>
            </article>;
          })}</div>
        </section>

        <section className={`${panelClass} overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/40 px-5 py-4 sm:px-6">
            <div><h2 className="font-bold">Saved backups</h2><p className="mt-1 text-xs text-on-surface-variant">Verified snapshots available on this server.</p></div>
            <span className="rounded-full bg-surface-container-low px-3 py-1 text-xs font-semibold text-on-surface-variant">{status.backups.length} {status.backups.length === 1 ? 'backup' : 'backups'}</span>
          </div>
          {!status.backups.length ? <div className="flex flex-col items-center px-5 py-10 text-center"><div className="rounded-2xl bg-surface-container-low p-4 text-on-surface-variant"><HardDriveDownload size={24} /></div><p className="mt-3 font-semibold">No completed backups yet</p><p className="mt-1 max-w-md text-sm text-on-surface-variant">Create a verified backup above, then restore it to Neon or download a copy.</p></div> : <ResponsiveTable className="ui-table-scroll"><table className="w-full min-w-[46rem] text-left text-sm"><thead className="bg-surface-container-low text-xs uppercase tracking-wider text-on-surface-variant"><tr><th className="px-4 py-3">Created</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Size</th><th className="px-4 py-3">Copies</th><th className="px-4 py-3">Actions</th></tr></thead><tbody>{status.backups.map((backup) => <tr key={backup.id} className="border-t border-outline-variant/30 align-top hover:bg-surface-container-low/50">
            <td className="px-4 py-4">{new Date(backup.createdAt).toLocaleString()}<details className="mt-1 text-xs"><summary className="cursor-pointer text-primary">Checksum</summary><code className="ui-long-value mt-1 block">{backup.sha256}</code></details></td>
            <td className="px-4 py-4">{status.profiles.find((profile) => profile.id === backup.profileId)?.label || backup.profileId}</td><td className="px-4 py-4">{(backup.bytes / 1048576).toFixed(2)} MB</td><td className="px-4 py-4">Server{backup.driveFileId ? ' + Drive' : ''}</td>
            <td className="px-4 py-4"><div className="flex flex-wrap gap-2"><button disabled={running} className="ui-button inline-flex items-center gap-1.5" onClick={() => action(() => api.download(backup))}><ArrowDownToLine size={14} /> Download</button><button disabled={running || !status.drive.connected} className="ui-button inline-flex items-center gap-1.5" onClick={() => action(async () => { setJob(await api.upload(backup.id)); })}><Cloud size={14} /> Copy to Drive</button></div></td>
          </tr>)}</tbody></table></ResponsiveTable>}
        </section>

        <details className={`${panelClass} group`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 sm:px-6"><span className="flex items-center gap-3"><span className="rounded-xl bg-surface-container-low p-2.5 text-on-surface-variant"><PlugZap size={18} /></span><span><span className="block font-semibold">Add a database connection</span><span className="mt-0.5 block text-xs text-on-surface-variant">Optional · Environment-configured Neon is already listed above.</span></span></span><ChevronDown size={18} className="shrink-0 text-on-surface-variant transition group-open:rotate-180" /></summary>
          <form className="grid gap-4 border-t border-outline-variant/40 p-5 sm:grid-cols-2 sm:px-6" onSubmit={(e) => { e.preventDefault(); void action(async () => { await api.addProfile({ label, url, directUrl: direct || undefined }); setLabel(''); setUrl(''); setDirect(''); await refresh(); }); }}>
            <label className="text-sm font-medium">Display name<input required maxLength={80} className={fieldClass} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Database name" /></label>
            <label className="text-sm font-medium">PostgreSQL connection URL<input required type="password" autoComplete="new-password" className={fieldClass} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="postgresql://user:password@host/database" /></label>
            <label className="text-sm font-medium sm:col-span-2">Direct connection URL for backups <span className="font-normal text-on-surface-variant">(optional)</span><input type="password" autoComplete="new-password" className={fieldClass} value={direct} onChange={(e) => setDirect(e.target.value)} /></label>
            <p className="text-xs leading-5 text-on-surface-variant sm:col-span-2">Credentials are encrypted in the server’s private recovery storage and are never returned to the browser.</p>
            <button disabled={running} className="ui-button ui-button-primary inline-flex items-center justify-center gap-2 sm:col-span-2 sm:justify-self-start"><PlugZap size={15} /> Save connection</button>
          </form>
        </details>
      </>}
    </div>
  );
}
