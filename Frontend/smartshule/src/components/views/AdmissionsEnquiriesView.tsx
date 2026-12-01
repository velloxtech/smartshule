import { EnquiryReplyComposer, EnquiryHistory } from '../admissions/EnquiryReplyComposer';
import { useAuth } from '../../context/AuthContext';
import React, { useEffect, useRef, useState } from 'react';
import { apiService, captureApiRequestScope } from '../../services/api';
import type { AdmissionEnquiry, AdmissionEnquiryStatus, EnquiryInbox } from '../../types';
import { ENQUIRY_STATUS_OPTIONS, enquiryStatus } from '../../utils/enquiries';

const field = 'mt-1.5 w-full rounded-xl border border-outline-variant/40 bg-surface px-3 py-2.5 text-sm text-on-surface focus:outline-primary';
const date = (value: string) => new Date(value).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' });
const badge = (status: AdmissionEnquiryStatus) => <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${enquiryStatus(status).style}`}>{enquiryStatus(status).label}</span>;

const EnquiryInboxView: React.FC = () => {
  const [inbox, setInbox] = useState<EnquiryInbox | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<AdmissionEnquiryStatus | ''>('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [active, setActive] = useState<AdmissionEnquiry | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [nextStatus, setNextStatus] = useState<AdmissionEnquiryStatus>('NEW');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [replySending, setReplySending] = useState(false);
  const busy = saving || replySending;
  const [saved, setSaved] = useState(false);
  const detailRequest = useRef(0);
  useEffect(() => () => { detailRequest.current++; }, []);
  useEffect(() => {
    let live = true;
    const scope = captureApiRequestScope();
    setLoading(true); setError('');
    const timer = window.setTimeout(async () => {
      try {
        const response = await apiService.getAdmissionsEnquiries({ page, limit: 20, status: status || undefined, search: search.trim() || undefined });
        if (!response.success || !response.data) throw new Error(response.message || 'Enquiries could not be loaded.');
        if (!live || !scope()) return;
        const lastPage = Math.max(1, Math.ceil(response.data.total / 20));
        if (page > lastPage) { setPage(lastPage); return; }
        setInbox(response.data);
      } catch (caught: any) { if (live && scope()) setError(caught.message || 'Enquiries could not be loaded.'); }
      finally { if (live && scope()) setLoading(false); }
    }, search.trim() ? 250 : 0);
    return () => { live = false; window.clearTimeout(timer); };
  }, [page, search, status, refresh]);
  const loadDetail = async (id: string, preserveNote = false) => {
    const request = ++detailRequest.current;
    const scope = captureApiRequestScope();
    setDetailId(id); setActive(null); setDetailLoading(true); setDetailError(''); setSaved(false);
    if (!preserveNote) setNote('');
    try {
      const response = await apiService.getAdmissionsEnquiry(id);
      if (!response.success || !response.data) throw new Error(response.message || 'The enquiry could not be loaded.');
      if (request !== detailRequest.current || !scope()) return;
      setActive(response.data); setNextStatus(response.data.status);
    } catch (caught: any) { if (request === detailRequest.current && scope()) setDetailError(caught.message || 'The enquiry could not be loaded.'); }
    finally { if (request === detailRequest.current && scope()) setDetailLoading(false); }
  };
  const save = async () => {
    if (!active || busy || (!note.trim() && nextStatus === active.status)) return;
    const request = detailRequest.current;
    const scope = captureApiRequestScope();
    setSaving(true); setDetailError(''); setSaved(false);
    try {
      const response = await apiService.updateAdmissionsEnquiry(active.id, { version: active.version, status: nextStatus, note: note.trim() || undefined });
      if (!response.success || !response.data) throw new Error(response.message || 'The update could not be saved.');
      if (request !== detailRequest.current || !scope()) return;
      setActive(response.data); setNextStatus(response.data.status); setNote(''); setSaved(true); setRefresh(value => value + 1);
    } catch (caught: any) { if (request === detailRequest.current && scope()) setDetailError(caught.message || 'The update could not be saved.'); }
    finally { if (request === detailRequest.current && scope()) setSaving(false); }
  };
  const close = () => { if (!busy) { detailRequest.current++; setDetailId(null); setActive(null); } };
  const pages = Math.max(1, Math.ceil((inbox?.total || 0) / 20));
  return <div className="space-y-5 pb-12">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Admissions &amp; Enrolment</p><h1 className="mt-1 text-2xl sm:text-3xl font-bold text-on-surface">Enquiries</h1><p className="mt-2 text-sm text-on-surface-variant">Manage messages from the school website, record follow-ups, and track each conversation.</p></div><button type="button" disabled={loading} onClick={() => setRefresh(value => value + 1)} className="rounded-xl border border-outline-variant/40 bg-surface-container-lowest px-4 py-2.5 text-sm font-semibold text-primary disabled:opacity-50 cursor-pointer">{loading ? 'Loading…' : 'Refresh enquiries'}</button></header>
    <div className="grid grid-cols-2 xl:grid-cols-5 gap-3">{ENQUIRY_STATUS_OPTIONS.map(option => <button key={option.value} type="button" aria-pressed={status === option.value} onClick={() => { setStatus(current => current === option.value ? '' : option.value); setPage(1); }} className={`rounded-2xl border bg-surface-container-lowest p-4 text-left cursor-pointer ${status === option.value ? 'border-primary ring-1 ring-primary' : 'border-outline-variant/30 hover:border-primary/50'}`}><span className="text-xs font-semibold text-on-surface-variant">{option.label}</span><p className="mt-2 text-2xl font-bold tabular-nums text-on-surface">{inbox ? inbox.counts[option.value] : '—'}</p></button>)}</div>
    <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 sm:p-5 space-y-4" aria-label="Enquiry inbox">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_230px] gap-3"><label className="text-xs font-semibold text-on-surface-variant">Search enquiries<input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} maxLength={200} placeholder="Name, email, phone or message" className={field} /></label><label className="text-xs font-semibold text-on-surface-variant">Status<select value={status} onChange={event => { setStatus(event.target.value as typeof status); setPage(1); }} className={field}><option value="">All statuses</option>{ENQUIRY_STATUS_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label></div>
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}<button type="button" onClick={() => setRefresh(value => value + 1)} className="ml-3 font-bold underline cursor-pointer">Retry</button></div>}
      {loading && <p role="status" className="text-sm text-on-surface-variant">{inbox ? 'Refreshing enquiries…' : 'Loading enquiries…'}</p>}
      {!loading && !error && inbox?.items.length === 0 && <div className="py-14 text-center"><span className="material-symbols-outlined text-4xl text-primary/60" aria-hidden="true">forum</span><h2 className="mt-3 text-lg font-bold text-on-surface">{search || status ? 'No enquiries match these filters' : 'No enquiries received yet'}</h2><p className="mt-2 text-sm text-on-surface-variant">{search || status ? 'Try another search or select all statuses.' : 'Messages submitted through the website enquiry form will appear here.'}</p>{(search || status) && <button type="button" onClick={() => { setSearch(''); setStatus(''); setPage(1); }} className="mt-4 text-sm font-bold text-primary cursor-pointer">Clear filters</button>}</div>}
      {!loading && !error && !!inbox?.items.length && <div className="divide-y divide-outline-variant/25" aria-busy={loading}>{inbox.items.map(entry => <article key={entry.id} className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-4"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-bold text-on-surface">{entry.name}</h2>{badge(entry.status)}</div><p className="mt-1 text-xs text-on-surface-variant break-all">{entry.email}{entry.phone ? ` · ${entry.phone}` : ''}</p><p className="mt-2 line-clamp-2 text-sm leading-relaxed text-on-surface">{entry.message}</p><p className="mt-2 text-[11px] text-on-surface-variant">Received {date(entry.createdAt)} · {entry.notes.length} follow-up{entry.notes.length === 1 ? '' : 's'}</p></div><button type="button" onClick={() => { void loadDetail(entry.id); }} aria-label={`Review enquiry from ${entry.name}`} className="self-start shrink-0 rounded-xl border border-primary/25 bg-primary/5 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/10 cursor-pointer">Review &amp; update</button></article>)}</div>}
      {!loading && !error && inbox && inbox.total > 0 && <div className="flex flex-wrap justify-between items-center gap-3 border-t border-outline-variant/30 pt-4 text-xs text-on-surface-variant"><p>Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, inbox.total)} of {inbox.total} enquiries</p><div className="flex items-center gap-3"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage(current => current - 1)} className="rounded-lg border border-outline-variant/30 px-3 py-2 disabled:opacity-40 cursor-pointer">Previous</button><span>{page} / {pages}</span><button type="button" disabled={page >= pages || loading} onClick={() => setPage(current => current + 1)} className="rounded-lg border border-outline-variant/30 px-3 py-2 disabled:opacity-40 cursor-pointer">Next</button></div></div>}
    </section>
    {detailId && <dialog ref={element => { if (element && !element.open) element.showModal(); }} onCancel={event => { if (busy) event.preventDefault(); else close(); }} aria-labelledby="enquiry-review-title" className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 sm:p-7 text-on-surface shadow-xl backdrop:bg-black/50">
      <div className="flex items-start justify-between gap-3"><div><h2 id="enquiry-review-title" className="text-xl font-bold">Review enquiry</h2><p className="mt-1 text-xs text-on-surface-variant">Status updates and notes are visible to authorised admissions staff.</p></div><button type="button" onClick={close} disabled={busy} aria-label="Close enquiry" className="rounded-lg border border-outline-variant/30 px-3 py-2 text-xs disabled:opacity-40 cursor-pointer">Close</button></div>
      {detailLoading && <p role="status" className="py-8 text-sm">Loading enquiry…</p>}
      {detailError && <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{detailError}<button type="button" disabled={busy} onClick={() => { void loadDetail(detailId, true); }} className="ml-2 font-bold underline cursor-pointer">Reload enquiry</button></div>}
      {active && <div className="mt-5 space-y-5">
        <section className="rounded-xl border border-outline-variant/30 bg-surface p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-bold">{active.name}</h3>{badge(active.status)}</div><div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm"><a href={`mailto:${active.email}`} className="break-all font-medium text-primary hover:underline">Email: {active.email}</a>{active.phone && <a href={`tel:${active.phone}`} className="font-medium text-primary hover:underline">Call: {active.phone}</a>}</div><p className="mt-3 text-xs text-on-surface-variant">Received {date(active.createdAt)}</p><p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed">{active.message}</p></section>
        {active.notificationStatus !== 'SENT' && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">This enquiry is saved. {active.notificationStatus === 'PENDING' ? 'The school email notification is pending.' : 'The school email notification was not delivered; please follow up from this page.'}</p>}
        <EnquiryReplyComposer key={active.id} enquiry={active} disabled={saving} onBusyChange={setReplySending} onUpdated={updated => { setActive(updated); setNextStatus(updated.status); setSaved(false); setRefresh(value => value + 1); }} />
        <section><h3 className="font-bold">Update &amp; follow up</h3><label className="mt-3 block text-xs font-semibold text-on-surface-variant">Status<select value={nextStatus} disabled={busy} onChange={event => { setNextStatus(event.target.value as AdmissionEnquiryStatus); setSaved(false); }} className={field}>{ENQUIRY_STATUS_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label><label className="mt-3 block text-xs font-semibold text-on-surface-variant">Internal follow-up note<textarea rows={4} maxLength={3000} disabled={busy} value={note} onChange={event => { setNote(event.target.value); setSaved(false); }} placeholder="Record a call, information provided, or the next action…" className={field} /></label><p className="mt-2 text-xs text-on-surface-variant">These notes stay inside the school system. Use Reply to enquirer above to send an email response, or the phone link to call them.</p><div className="mt-4 flex flex-wrap items-center justify-between gap-3">{saved ? <p role="status" className="text-sm font-semibold text-emerald-700">Update saved</p> : <span />}<button type="button" disabled={busy || (!note.trim() && nextStatus === active.status)} onClick={() => { void save(); }} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">{saving ? 'Saving…' : 'Save update'}</button></div></section>
        <section className="border-t border-outline-variant/30 pt-4"><h3 className="font-bold">Conversation &amp; follow-up history</h3><EnquiryHistory notes={active.notes} /></section>
      </div>}
    </dialog>}
  </div>;
};

export const AdmissionsEnquiriesView: React.FC = () => {
  const { user, activeViewMode } = useAuth();
  return <EnquiryInboxView key={`${user?.id}:${user?.schoolId}:${user?.role}:${activeViewMode}`} />;
};
