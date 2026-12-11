import { academicPrintHtml } from '../../utils/academicPrint';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { academicRequest, apiService, captureApiRequestScope, downloadAcademicFile } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const categories = ['DAILY', 'FORMATIVE', 'SUMMATIVE', 'PORTFOLIO', 'PROGRESS_REPORTS', 'REPORT_DOWNLOADS'];
const managers = ['SUPER_ADMIN', 'ADMIN', 'SCHOOL_ADMIN', 'HEAD_TEACHER', 'DEPUTY_HEAD_TEACHER'];
const label = (text: string) => text.toLowerCase().replaceAll('_', ' ');
const portfolioQuery = (values: Record<string, unknown>) =>
  new URLSearchParams(
    Object.fromEntries(
      Object.entries(values)
        .filter(([, value]) => value !== undefined && value !== '')
        .map(([key, value]) => [key, String(value)])
    )
  );
const levels: Record<string, string> = {
  EE: 'Exceeding Expectations',
  ME: 'Meeting Expectations',
  AE: 'Approaching Expectations',
  BE: 'Below Expectations',
};

const levelBadgeStyles: Record<string, string> = {
  EE: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  ME: 'border-primary/25 bg-primary-fixed text-primary',
  AE: 'border-amber-200 bg-amber-50 text-amber-900',
  BE: 'border-rose-200 bg-rose-50 text-rose-800',
};

const levelDotStyles: Record<string, string> = {
  EE: 'bg-emerald-600',
  ME: 'bg-primary',
  AE: 'bg-amber-600',
  BE: 'bg-rose-600',
};

const levelWeight: Record<string, number> = { EE: 100, ME: 75, AE: 50, BE: 25 };

export function AcademicRestrictedNotice({ contact }: { contact?: { name?: string; phone?: string; email?: string } }) {
  return (
    <section
      role="status"
      className="rounded-2xl border border-amber-300 bg-surface-container-lowest p-5 sm:p-6 shadow-xs space-y-4"
    >
      <div className="flex items-start gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800">
          <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
            lock
          </span>
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-on-surface">Academic Records Access Restricted</h3>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            Access to this learner’s academic records is currently restricted. Please contact the school administration for assistance and clearance.
          </p>
          {contact?.name && <p className="text-sm font-semibold text-on-surface">{contact.name}</p>}
        </div>
      </div>
      {(contact?.phone || contact?.email) && (
        <div className="flex flex-wrap gap-2.5 pt-1">
          {contact?.phone && (
            <a className="ui-button ui-button-secondary" href={`tel:${contact.phone}`}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">call</span>
              <span>Call school</span>
            </a>
          )}
          {contact?.email && (
            <a className="ui-button ui-button-secondary" href={`mailto:${contact.email}`}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">mail</span>
              <span>Email school</span>
            </a>
          )}
        </div>
      )}
    </section>
  );
}

export function AcademicAccessControl({ studentId }: { studentId: string }) {
  const [data, setData] = useState<any>(null);
  const [finance, setFinance] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [remarks, setRemarks] = useState('');
  const [expires, setExpires] = useState('');
  const [selected, setSelected] = useState(categories);
  const [confirm, setConfirm] = useState<boolean | null>(null);
  const { user } = useAuth();
  const allowed = managers.includes(user?.role || '');

  useEffect(() => {
    let live = true;
    const scope = captureApiRequestScope();
    setData(null);
    setFinance(null);
    setError('');
    if (!allowed) return;
    academicRequest(`/learners/${encodeURIComponent(studentId)}/access`)
      .then((r) => {
        if (live && scope()) setData(r.data);
      })
      .catch((e) => {
        if (live && scope()) setError(e.message);
      });
    apiService
      .getLearnerFeePosition(studentId)
      .then((r) => {
        if (live && scope()) setFinance(r.data?.financialPosition);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [studentId, allowed, user?.id]);

  async function save() {
    if (confirm === null) return;
    setBusy(true);
    setError('');
    try {
      const r = await academicRequest(`/learners/${encodeURIComponent(studentId)}/access`, {
        method: 'POST',
        body: JSON.stringify({
          categories: selected,
          locked: confirm,
          reason,
          internalRemarks: remarks,
          expiresAt: expires ? new Date(expires).toISOString() : undefined,
          revision: data.revision,
        }),
      });
      setData(r.data);
      setConfirm(null);
      setReason('');
      setRemarks('');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (!allowed) return null;
  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:p-5 shadow-xs space-y-4">
        <div>
          <h3 className="font-bold text-lg text-primary">Academic Access Control</h3>
          <p className="mt-0.5 text-sm text-on-surface-variant">
            Restrictions apply only to selected academic records for this learner. Fee services, attendance and school communications remain available.
          </p>
        </div>
        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
        {!data ? (
          <p role="status" className="text-sm text-on-surface-variant">Loading academic access…</p>
        ) : (
          <>
            {finance && (
              <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3.5 text-sm">
                Actual outstanding balance:{' '}
                <strong className="text-primary">KES {Number(finance.outstandingBalance || 0).toLocaleString()}</strong>
                <p className="mt-1 text-xs text-on-surface-variant">
                  Balance information supports a manual school decision. It does not automatically restrict access.
                </p>
              </div>
            )}
            <fieldset className="grid gap-2.5 sm:grid-cols-2">
              <legend className="mb-2 text-sm font-semibold text-on-surface">Resource categories</legend>
              {categories.map((category) => (
                <label
                  key={category}
                  className="flex min-h-11 items-center gap-2 rounded-xl border border-outline-variant/40 bg-surface-container-low px-3 py-2 text-sm capitalize"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(category)}
                    onChange={(e) =>
                      setSelected(e.target.checked ? [...selected, category] : selected.filter((c) => c !== category))
                    }
                  />
                  <span>{label(category)}</span>
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${
                      data.categories[category] ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {data.categories[category] ? 'Locked' : 'Available'}
                  </span>
                </label>
              ))}
            </fieldset>
            <label className="block text-sm font-medium text-on-surface">
              Reason (required)
              <textarea
                className="ui-field mt-1 w-full bg-white"
                value={reason}
                maxLength={2000}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-on-surface">
              Internal administrative remarks
              <textarea
                className="ui-field mt-1 w-full bg-white"
                value={remarks}
                maxLength={4000}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-on-surface">
              Optional restriction expiry
              <input
                className="ui-field mt-1 w-full bg-white"
                type="datetime-local"
                value={expires}
                onChange={(e) => setExpires(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                className="ui-button ui-button-primary"
                disabled={!selected.length || !reason.trim() || busy}
                onClick={() => setConfirm(true)}
              >
                Lock Assessment Access
              </button>
              <button
                className="ui-button ui-button-secondary"
                disabled={!selected.length || !reason.trim() || busy}
                onClick={() => setConfirm(false)}
              >
                Unlock Assessment Access
              </button>
            </div>
            {confirm !== null && (
              <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
                <p className="text-sm font-semibold text-amber-950">
                  {confirm ? 'Restrict' : 'Restore'} {selected.length} academic categories for this learner?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button className="ui-button ui-button-primary" disabled={busy} onClick={save}>
                    {busy ? 'Saving…' : 'Confirm'}
                  </button>
                  <button className="ui-button ui-button-secondary" disabled={busy} onClick={() => setConfirm(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
            <details className="rounded-xl border border-outline-variant/30 bg-surface-container-low px-3.5 py-2">
              <summary className="cursor-pointer py-2 text-sm font-semibold text-on-surface">
                Access audit history ({data.history?.length || 0})
              </summary>
              <ol className="mt-2 space-y-2.5 pb-2">
                {data.history?.map((event: any) => (
                  <li key={event.id} className="rounded-xl border border-outline-variant/30 bg-white p-3 text-sm">
                    <p className="font-semibold capitalize text-on-surface">{label(event.action)}</p>
                    <p className="text-xs text-on-surface-variant">
                      {new Date(event.at).toLocaleString()} · {event.actorId}
                    </p>
                    <p className="mt-1 text-on-surface">{event.details.reason}</p>
                    {event.details.internalRemarks && (
                      <p className="mt-1 text-xs text-on-surface-variant">Internal: {event.details.internalRemarks}</p>
                    )}
                  </li>
                ))}
              </ol>
            </details>
          </>
        )}
      </div>
    </section>
  );
}

/**
 * Consolidated learner academic portfolio and parent daily assessment feed.
 */
export const AcademicPortfolio: React.FC<{ studentId: string; daily?: boolean; embedded?: boolean }> = ({
  studentId,
  daily = false,
  embedded = false,
}) => {
  const { user, activeViewMode } = useAuth();
  const parent = ['PARENT', 'GUARDIAN'].includes(user?.role || '') || activeViewMode === 'PARENT';
  const manager = !parent && managers.includes(user?.role || '');
  const [data, setData] = useState<any>(null);
  const [access, setAccess] = useState<any>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [revision, setRevision] = useState(0);
  const [consultation, setConsultation] = useState(false);
  const [portfolioSection, setPortfolioSection] = useState('overview');
  const [filters, setFilters] = useState<Record<string, string>>({ type: daily ? 'formative' : '' });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<any>(null);
  const [feedback, setFeedback] = useState({ assessmentActivity: '', areasForImprovement: '', recommendations: '' });
  const generation = useRef(0);
  const timelineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPage(1);
    setPortfolioSection('overview');
    setFilters({ type: daily ? 'formative' : '' });
    setEditing(null);
  }, [studentId, daily]);

  useEffect(() => {
    let live = true;
    const scope = captureApiRequestScope();
    const request = ++generation.current;
    setLoading(true);
    setData(null);
    setAccess(null);
    setError('');
    const query = portfolioQuery({
      ...filters,
      section: daily ? 'daily' : 'portfolio',
      page: String(page),
      consultation: String(consultation),
    });
    academicRequest(`/learners/${encodeURIComponent(studentId)}/access`)
      .then((r) => {
        if (live && scope()) setAccess(r.data);
      })
      .catch(() => {});
    academicRequest(`/learners/${encodeURIComponent(studentId)}/portfolio?${query}`)
      .then((r) => {
        if (live && scope() && request === generation.current) setData(r.data);
      })
      .catch((e) => {
        if (live && scope()) setError(e.message);
      })
      .finally(() => {
        if (live && scope()) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [studentId, JSON.stringify(filters), page, consultation, revision, user?.id, activeViewMode]);

  const change = (key: string, value: string) => {
    setFilters((v) => ({ ...v, [key]: value }));
    setPage(1);
  };

  const selectPortfolioSection = (value: string) => {
    setPortfolioSection(value);
    setFilters((v) => ({
      ...v,
      type:
        value === 'daily'
          ? 'formative'
          : value === 'summative'
            ? 'summative'
            : value === 'reports'
              ? 'report'
              : '',
      evidenceOnly: value === 'work' ? 'true' : '',
    }));
    setPage(1);
  };

  const activeFilterCount = Object.entries(filters).filter(
    ([key, value]) => value && !(daily && key === 'type' && value === 'formative')
  ).length;

  const evidenceGallery = useMemo(() => {
    if (!data?.records) return [];
    const seen = new Set<string>();
    const items: Array<{ file: any; record: any }> = [];
    for (const record of data.records) {
      for (const file of record.evidence || []) {
        if (!seen.has(file.id)) {
          seen.add(file.id);
          items.push({ file, record });
        }
      }
    }
    return items;
  }, [data]);

  const termTrend = useMemo(() => {
    if (!data?.records?.length) return [];
    const map = new Map<string, { termName: string; count: number; totalWeight: number; weightedCount: number }>();
    for (const record of data.records) {
      const key = record.termId || record.termName || 'Current';
      const termName = record.termName || 'Term';
      const entry = map.get(key) || { termName, count: 0, totalWeight: 0, weightedCount: 0 };
      entry.count += 1;
      const lvl = record.performanceLevel || record.overallPerformanceLevel;
      if (lvl && levelWeight[lvl]) {
        entry.totalWeight += levelWeight[lvl];
        entry.weightedCount += 1;
      }
      map.set(key, entry);
    }
    return Array.from(map.values()).map((item) => ({
      ...item,
      avgScore: item.weightedCount > 0 ? Math.round(item.totalWeight / item.weightedCount) : null,
    }));
  }, [data]);

  const latestTeacherNote = useMemo(() => {
    if (!data?.records) return null;
    return data.records.find(
      (r: any) => r.teacherRemarks || r.classTeacherRemarks || r.details?.recommendations
    ) || null;
  }, [data]);

  async function publish(record: any, action: string, details?: any) {
    setBusy(record.id);
    setError('');
    try {
      await academicRequest(`/assessments/${record.type}/${encodeURIComponent(record.id)}/publication`, {
        method: 'POST',
        body: JSON.stringify({
          action,
          revision: record.metadataRevision,
          details,
          reason: action === 'RETURN' || action === 'UNPUBLISH' ? window.prompt('Review reason') || '' : undefined,
        }),
      });
      setEditing(null);
      setRevision((v) => v + 1);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  async function upload(record: any, file: File) {
    setBusy(record.id);
    setError('');
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const result = await academicRequest('/files', {
        method: 'POST',
        body: JSON.stringify({ studentId, purpose: 'EVIDENCE', name: file.name, base64 }),
      });
      await publish(record, 'SAVE_DETAILS', {
        ...record.details,
        evidenceIds: [...(record.details.evidenceIds || []), result.data.id],
      });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  async function share(file: any) {
    setBusy(file.id);
    try {
      await academicRequest(`/files/${file.id}/sharing`, {
        method: 'POST',
        body: JSON.stringify({ revision: file.revision, parentVisible: !file.parentVisible }),
      });
      setRevision((v) => v + 1);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  async function print() {
    if (!consultation && !parent) {
      setError('Open Parent Consultation View before printing or saving a PDF.');
      return;
    }
    setBusy('print');
    setError('');
    const currentScope = captureApiRequestScope();
    try {
      const query = portfolioQuery({
        ...filters,
        section: daily ? 'daily' : 'portfolio',
        consultation: 'true',
        export: 'true',
        pageSize: '100',
      });
      const first = await academicRequest(`/learners/${encodeURIComponent(studentId)}/portfolio?${query}`);
      const exportData = first.data;
      const records = [...exportData.records];
      for (let next = 2; next <= exportData.pagination.pages; next++) {
        query.set('page', String(next));
        const result = await academicRequest(`/learners/${encodeURIComponent(studentId)}/portfolio?${query}`);
        if (
          result.data.academicAccess.revision !== exportData.academicAccess.revision ||
          result.data.contentRevision !== exportData.contentRevision
        ) {
          throw new Error('Academic access changed. Reload before exporting.');
        }
        records.push(...result.data.records);
      }
      const final = await academicRequest(
        `/learners/${encodeURIComponent(studentId)}/portfolio?${portfolioQuery({
          ...filters,
          section: daily ? 'daily' : 'portfolio',
          consultation: 'true',
          export: 'true',
          pageSize: '1',
        })}`
      );
      if (
        !currentScope() ||
        final.data.academicAccess.revision !== exportData.academicAccess.revision ||
        final.data.contentRevision !== exportData.contentRevision
      ) {
        throw new Error('Academic access changed. Reload before exporting.');
      }
      const frame = document.createElement('iframe');
      frame.title = 'Academic consultation print';
      frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
      document.body.appendChild(frame);
      frame.srcdoc = academicPrintHtml({ ...exportData, records });
      frame.onload = () => {
        if (!frame.contentDocument?.querySelector('h1')) return;
        frame.onload = null;
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      };
      setTimeout(() => frame.remove(), 60000);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  const isRestricted =
    parent &&
    ((!daily && access?.categories.PORTFOLIO) ||
      (daily && (access?.categories.DAILY || access?.categories.FORMATIVE)) ||
      (filters.type === 'formative' && (access?.categories.DAILY || access?.categories.FORMATIVE)) ||
      (filters.type === 'summative' && access?.categories.SUMMATIVE) ||
      (filters.type === 'report' && access?.categories.PROGRESS_REPORTS));

  const formativeCount = data?.records
    ? data.records.filter((r: any) => r.type === 'formative').length
    : 0;
  const summativeCount = data?.records
    ? data.records.filter((r: any) => r.type === 'summative').length
    : 0;

  return (
    <section className="reference-portfolio min-w-0 space-y-4" aria-label={daily ? 'Daily Learning Assessment' : 'Academic Portfolio'}>
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary px-4 py-3.5 text-white shadow-sm sm:px-5">
          <div className="min-w-0 flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {daily ? 'fact_check' : 'folder_shared'}
              </span>
            </span>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold text-white truncate">
                {daily ? 'Daily Learning Assessment' : 'Academic Portfolio'}
                {data?.student?.name ? ` – ${data.student.name}` : ''}
              </h3>
              {data?.student && (
                <p className="text-xs text-rose-100 truncate">
                  Adm. {data.student.admissionNumber} ·{' '}
                  {data.student.className || data.student.gradeLevel?.replaceAll('_', ' ')}{' '}
                  {data.student.streamName || ''}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {!parent && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-primary hover:bg-primary-fixed transition-colors cursor-pointer"
                onClick={() => setConsultation((v) => !v)}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {consultation ? 'visibility_off' : 'visibility'}
                </span>
                <span>{consultation ? 'Staff View' : 'Parent Consultation View'}</span>
              </button>
            )}
            {(consultation || parent) && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-primary hover:bg-primary-fixed disabled:opacity-50 transition-colors cursor-pointer print:hidden"
                disabled={!data || loading || Boolean(busy) || (parent && Boolean(access?.categories.REPORT_DOWNLOADS))}
                onClick={print}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">print</span>
                <span>Print / Save PDF</span>
              </button>
            )}
          </div>
        </div>
      )}

      {isRestricted ? (
        <AcademicRestrictedNotice contact={access.contact} />
      ) : (
        <>
          {/* Hero Learner Card + 4 Pastel KPI Cards */}
          {data && (
            <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:p-5 shadow-xs space-y-4">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                {/* Learner Profile Summary */}
                <div className="xl:col-span-4 rounded-xl border border-outline-variant/30 bg-surface-container-low p-3.5 flex items-center gap-3.5">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-primary/20 bg-primary-fixed flex items-center justify-center font-bold text-xl text-primary">
                    <span>
                      {String(data.student.name || 'L')
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part: string) => part[0])
                        .join('')}
                    </span>
                    {data.student.profilePhotoUrl && (
                      <img
                        src={data.student.profilePhotoUrl}
                        alt={data.student.name}
                        className="absolute inset-0 h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                    <p className="text-sm font-extrabold text-primary truncate">{data.student.name}</p>
                    <p className="text-on-surface-variant">
                      Adm No: <strong className="font-data-mono text-on-surface">{data.student.admissionNumber}</strong>
                    </p>
                    <p className="text-on-surface-variant truncate">
                      Class: <strong className="text-on-surface">{data.student.className || data.student.gradeLevel?.replaceAll('_', ' ')}</strong>
                    </p>
                    {data.student.streamName && (
                      <p className="text-on-surface-variant truncate">
                        Stream: <strong className="text-on-surface">{data.student.streamName}</strong>
                      </p>
                    )}
                  </div>
                </div>

                {/* 4 Pastel KPI Tiles */}
                <div className="xl:col-span-8 grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex flex-col justify-between gap-2 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">school</span>
                      </span>
                      <span className="text-[11px] font-bold text-emerald-900">Assessments</span>
                      <span className="text-xl font-black text-emerald-900 font-data-mono">
                        {data.overview.totalAssessments}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => timelineRef.current?.scrollIntoView({ behavior: 'smooth' })}
                      className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      View Details
                    </button>
                  </div>

                  <div className="rounded-xl border border-purple-200 bg-purple-50 p-3 flex flex-col justify-between gap-2 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-700 text-white">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">menu_book</span>
                      </span>
                      <span className="text-[11px] font-bold text-purple-900">Learning areas assessed</span>
                      <span className="text-xl font-black text-purple-900 font-data-mono">
                        {data.overview.learningAreasAssessed}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!daily) selectPortfolioSection('daily');
                        timelineRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="rounded-lg bg-purple-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-purple-800 cursor-pointer"
                    >
                      {daily ? `${formativeCount} Formative` : 'Formative'}
                    </button>
                  </div>

                  <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 flex flex-col justify-between gap-2 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-700 text-white">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">star</span>
                      </span>
                      <span className="text-[11px] font-bold text-sky-900">Attendance</span>
                      <span className="text-xl font-black text-sky-900 font-data-mono">
                        {data.attendance?.marked > 0 ? `${data.attendance.attendancePercentage}%` : '—'}
                      </span>
                    </div>
                    <span className="rounded-lg bg-sky-700 px-2.5 py-1 text-[11px] font-bold text-white">
                      {data.attendance?.marked > 0
                        ? `${data.attendance.attending}/${data.attendance.marked} sessions`
                        : 'No sessions'}
                    </span>
                  </div>

                  <div className="rounded-xl border border-rose-200 bg-primary-fixed p-3 flex flex-col justify-between gap-2 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">description</span>
                      </span>
                      <span className="text-[11px] font-bold text-primary">Progress reports</span>
                      <span className="text-xl font-black text-primary font-data-mono">
                        {data.overview.reportCount}
                      </span>
                    </div>
                    {(consultation || parent) ? (
                      <button
                        type="button"
                        disabled={!data || loading || Boolean(busy) || (parent && Boolean(access?.categories.REPORT_DOWNLOADS))}
                        onClick={print}
                        className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white hover:bg-primary-container disabled:opacity-50 cursor-pointer print:hidden"
                      >
                        Print / Save PDF
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConsultation(true)}
                        className="rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white hover:bg-primary-container cursor-pointer"
                      >
                        Consultation View
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {data.attendance?.marked > 0 && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-950">
                  Attendance in the selected period: {data.attendance.attending} attended of {data.attendance.marked} recorded sessions ({data.attendance.attendancePercentage}%).
                </p>
              )}
            </div>
          )}

          {/* Horizontal Tab Strip + Academic Year Quick Filter */}
          {!daily && (
            <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-3 shadow-xs print:hidden flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Portfolio sections">
                {[
                  { id: 'overview', label: 'Termly Summary', icon: 'bar_chart' },
                  { id: 'daily', label: 'Formative Records', icon: 'fact_check' },
                  { id: 'summative', label: 'Summative Records', icon: 'military_tech' },
                  { id: 'work', label: 'Work Samples', icon: 'photo_library' },
                  { id: 'reports', label: 'Progress Reports', icon: 'description' },
                ].map((tab) => {
                  const active = portfolioSection === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => selectPortfolioSection(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'border-primary bg-primary text-white shadow-2xs'
                          : 'border-outline-variant/40 bg-white text-on-surface hover:bg-primary-fixed'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{tab.icon}</span>
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
                  <span>Year:</span>
                  <select
                    aria-label="Academic year filter"
                    className="ui-field bg-white py-1.5 text-xs font-semibold text-on-surface"
                    value={filters.academicYearId || ''}
                    onChange={(e) => change('academicYearId', e.target.value)}
                  >
                    <option value="">All years</option>
                    {data?.academicYears.map((y: any) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                </label>
                {embedded && (consultation || parent) && (
                  <button
                    type="button"
                    className="ui-button ui-button-primary print:hidden"
                    disabled={!data || loading || Boolean(busy) || (parent && Boolean(access?.categories.REPORT_DOWNLOADS))}
                    onClick={print}
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">print</span>
                    <span>Print / Save PDF</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {daily && embedded && (consultation || parent) && (
            <div className="flex justify-end print:hidden">
              <button
                type="button"
                className="ui-button ui-button-primary"
                disabled={!data || loading || Boolean(busy) || (parent && Boolean(access?.categories.REPORT_DOWNLOADS))}
                onClick={print}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">print</span>
                <span>Print / Save PDF</span>
              </button>
            </div>
          )}

          {/* Filter Drawer */}
          <details className="group rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-xs print:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-1 text-sm font-semibold text-on-surface">
              <span className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  tune
                </span>
                <span>Filter academic history and date range</span>
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-primary-fixed px-2 py-0.5 text-xs font-bold text-primary">
                    {activeFilterCount} active
                  </span>
                )}
              </span>
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant transition-transform group-open:rotate-180" aria-hidden="true">
                expand_more
              </span>
            </summary>
            <div className="mt-4 grid gap-3 border-t border-outline-variant/25 pt-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                Academic year
                <select
                  className="ui-field mt-1 w-full bg-white text-sm font-normal normal-case tracking-normal text-on-surface"
                  value={filters.academicYearId || ''}
                  onChange={(e) => change('academicYearId', e.target.value)}
                >
                  <option value="">All years</option>
                  {data?.academicYears.map((y: any) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                Term
                <select
                  className="ui-field mt-1 w-full bg-white text-sm font-normal normal-case tracking-normal text-on-surface"
                  value={filters.termId || ''}
                  onChange={(e) => change('termId', e.target.value)}
                >
                  <option value="">All terms</option>
                  {data?.terms
                    .filter((t: any) => !filters.academicYearId || t.academicYearId === filters.academicYearId)
                    .map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.academicYearId})
                      </option>
                    ))}
                </select>
              </label>
              <label className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                Learning area
                <select
                  className="ui-field mt-1 w-full bg-white text-sm font-normal normal-case tracking-normal text-on-surface"
                  value={filters.learningAreaId || ''}
                  onChange={(e) => change('learningAreaId', e.target.value)}
                >
                  <option value="">All learning areas</option>
                  {(data?.availableLearningAreas || data?.learningAreas)?.map((area: any) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </select>
              </label>
              {['from', 'to'].map((key) => (
                <label key={key} className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                  {key === 'from' ? 'From date' : 'To date'}
                  <input
                    className="ui-field mt-1 w-full bg-white text-sm font-normal normal-case tracking-normal text-on-surface"
                    type="date"
                    value={filters[key] || ''}
                    onChange={(e) => change(key, e.target.value)}
                  />
                </label>
              ))}
              <label className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                Strand
                <select
                  className="ui-field mt-1 w-full bg-white text-sm font-normal normal-case tracking-normal text-on-surface"
                  value={filters.strandId || ''}
                  onChange={(e) => change('strandId', e.target.value)}
                >
                  <option value="">All strands</option>
                  {data?.strands?.map((strand: any) => (
                    <option key={strand.id} value={strand.id}>
                      {strand.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                Performance
                <select
                  className="ui-field mt-1 w-full bg-white text-sm font-normal normal-case tracking-normal text-on-surface"
                  value={filters.performanceLevel || ''}
                  onChange={(e) => change('performanceLevel', e.target.value)}
                >
                  <option value="">All levels</option>
                  {Object.entries(levels).map(([key, value]) => (
                    <option key={key} value={key}>
                      {key} — {value}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
                Assessment method
                <select
                  className="ui-field mt-1 w-full bg-white text-sm font-normal normal-case tracking-normal text-on-surface"
                  value={filters.assessmentMethod || ''}
                  onChange={(e) => change('assessmentMethod', e.target.value)}
                >
                  <option value="">All methods</option>
                  {[
                    'OBSERVATION',
                    'WRITTEN_TEST',
                    'PRACTICAL_WORK',
                    'PROJECT',
                    'PORTFOLIO',
                    'ORAL_QUESTIONING',
                    'SELF_PEER_ASSESSMENT',
                  ].map((method) => (
                    <option key={method} value={method}>
                      {label(method)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </details>

          {loading && (
            <div
              role="status"
              className="flex items-center gap-3 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-5 text-sm font-medium text-on-surface-variant shadow-xs"
            >
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true" />
              <span>Loading recorded academic history…</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-xs"
            >
              <span>{error}</span>
              <button className="ui-button ui-button-secondary" onClick={() => setRevision((v) => v + 1)}>
                Retry
              </button>
            </div>
          )}

          {data && (
            <>
              {/* 2-Column Performance Overview + Progress Trend + Quick Actions / Teacher's Note */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-8 space-y-4">
                  {/* Performance Overview Table Card */}
                  {data.learningAreas.length > 0 && (
                    <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden">
                      <div className="bg-primary px-4 py-2.5 text-white flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold flex items-center gap-2">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">analytics</span>
                          <span>Performance Overview</span>
                        </h4>
                        <span className="text-xs text-rose-100">{data.learningAreas.length} learning area(s)</span>
                      </div>
                      <div className="sm:hidden divide-y divide-outline-variant/20">
                        {data.learningAreas.map((area: any) => {
                          const isSelectedArea = filters.learningAreaId === area.id;
                          return (
                            <div
                              key={area.id}
                              className={`p-3.5 space-y-2.5 ${isSelectedArea ? 'bg-primary-fixed/40' : ''}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-on-surface break-words">{area.name}</p>
                                  <p className="text-xs font-data-mono text-on-surface-variant">{area.count} recorded</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => change('learningAreaId', isSelectedArea ? '' : area.id)}
                                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                    isSelectedArea
                                      ? 'bg-primary text-white'
                                      : 'bg-surface-container text-on-surface hover:bg-primary-fixed'
                                  }`}
                                >
                                  {isSelectedArea ? 'Showing' : 'Focus'}
                                </button>
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {Object.entries(area.distribution).map(([level, count]) => (
                                  <span
                                    key={level}
                                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${
                                      levelBadgeStyles[level] || 'border-slate-200 bg-slate-50 text-slate-700'
                                    }`}
                                  >
                                    {level}: {String(count)}
                                  </span>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="hidden sm:block overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-outline-variant/30 bg-surface-container-low text-on-surface-variant font-bold uppercase text-[11px]">
                              <th className="px-4 py-2.5">Learning Area</th>
                              <th className="px-4 py-2.5">Assessments</th>
                              <th className="px-4 py-2.5">Breakdown</th>
                              <th className="px-4 py-2.5 text-right">Filter</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-outline-variant/20">
                            {data.learningAreas.map((area: any) => {
                              const isSelectedArea = filters.learningAreaId === area.id;
                              return (
                                <tr key={area.id} className={isSelectedArea ? 'bg-primary-fixed/40' : 'hover:bg-surface-container-low'}>
                                  <td className="px-4 py-2.5 font-bold text-on-surface">{area.name}</td>
                                  <td className="px-4 py-2.5 font-data-mono text-on-surface-variant">{area.count} recorded</td>
                                  <td className="px-4 py-2.5">
                                    <div className="flex flex-wrap gap-1">
                                      {Object.entries(area.distribution).map(([level, count]) => (
                                        <span
                                          key={level}
                                          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${
                                            levelBadgeStyles[level] || 'border-slate-200 bg-slate-50 text-slate-700'
                                          }`}
                                        >
                                          {level}: {String(count)}
                                        </span>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="px-4 py-2.5 text-right">
                                    <button
                                      type="button"
                                      onClick={() => change('learningAreaId', isSelectedArea ? '' : area.id)}
                                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                        isSelectedArea
                                          ? 'bg-primary text-white'
                                          : 'bg-surface-container text-on-surface hover:bg-primary-fixed'
                                      }`}
                                    >
                                      {isSelectedArea ? 'Showing' : 'Focus'}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Term Progress Trend Card */}
                  {termTrend.length > 0 && (
                    <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden">
                      <div className="bg-primary px-4 py-2.5 text-white flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold flex items-center gap-2">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">show_chart</span>
                          <span>Progress Trend</span>
                        </h4>
                        <span className="text-xs text-rose-100">Attainment index across recorded terms</span>
                      </div>
                      <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        {termTrend.map((item) => {
                          const barPct = item.avgScore ?? 40;
                          return (
                            <div key={item.termName} className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-bold text-on-surface truncate">{item.termName}</span>
                                <span className="font-bold text-primary font-data-mono">
                                  {item.avgScore !== null ? `${item.avgScore}%` : `${item.count} rec`}
                                </span>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${barPct}%` }} />
                              </div>
                              <p className="text-[11px] text-on-surface-variant">{item.count} recorded assessment(s)</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Strengths & Areas Requiring Improvement */}
                  {data.learningAreas.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <section className="rounded-2xl border border-emerald-200 bg-surface-container-lowest p-4 shadow-xs">
                        <div className="flex items-center gap-2 text-emerald-800">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">trending_up</span>
                          <h4 className="text-sm font-bold">Recorded areas of strength</h4>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                          {data.learningAreas
                            .filter((area: any) => area.distribution.EE + area.distribution.ME > 0)
                            .map((area: any) => `${area.name}: ${area.distribution.EE + area.distribution.ME} EE/ME assessment(s)`)
                            .join('; ') || 'No EE/ME assessments in this selection.'}
                        </p>
                      </section>
                      <section className="rounded-2xl border border-amber-200 bg-surface-container-lowest p-4 shadow-xs">
                        <div className="flex items-center gap-2 text-amber-900">
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">lightbulb</span>
                          <h4 className="text-sm font-bold">Areas requiring improvement</h4>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
                          {data.learningAreas
                            .filter((area: any) => area.distribution.AE + area.distribution.BE > 0)
                            .map((area: any) => `${area.name}: ${area.distribution.AE + area.distribution.BE} AE/BE assessment(s)`)
                            .join('; ') || 'No AE/BE assessments in this selection.'}
                        </p>
                      </section>
                    </div>
                  )}
                </div>

                {/* Right Sidebar: Quick Actions + Teacher's Note */}
                <div className="xl:col-span-4 space-y-4">
                  <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden print:hidden">
                    <div className="bg-primary px-4 py-2.5 text-white flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">bolt</span>
                      <h4 className="text-sm font-bold">Quick Actions</h4>
                    </div>
                    <div className="p-3.5 space-y-2">
                      {(consultation || parent) && (
                        <button
                          type="button"
                          disabled={!data || loading || Boolean(busy) || (parent && Boolean(access?.categories.REPORT_DOWNLOADS))}
                          onClick={print}
                          className="w-full flex items-center gap-2.5 rounded-xl border border-outline-variant/40 bg-surface-container-low px-3 py-2.5 text-left text-xs font-bold text-on-surface hover:bg-primary-fixed cursor-pointer disabled:opacity-50"
                        >
                          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">picture_as_pdf</span>
                          <span>Download Portfolio Report</span>
                        </button>
                      )}
                      {!daily && (
                        <>
                          <button
                            type="button"
                            onClick={() => selectPortfolioSection('daily')}
                            className="w-full flex items-center gap-2.5 rounded-xl border border-outline-variant/40 bg-surface-container-low px-3 py-2.5 text-left text-xs font-bold text-on-surface hover:bg-primary-fixed cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">fact_check</span>
                            <span>View Formative Records ({formativeCount})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => selectPortfolioSection('summative')}
                            className="w-full flex items-center gap-2.5 rounded-xl border border-outline-variant/40 bg-surface-container-low px-3 py-2.5 text-left text-xs font-bold text-on-surface hover:bg-primary-fixed cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">military_tech</span>
                            <span>View Summative Records ({summativeCount})</span>
                          </button>
                        </>
                      )}
                      {activeFilterCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPortfolioSection('overview');
                            setFilters({ type: daily ? 'formative' : '' });
                            setPage(1);
                          }}
                          className="w-full flex items-center gap-2.5 rounded-xl border border-primary/25 bg-primary-fixed px-3 py-2.5 text-left text-xs font-bold text-primary hover:bg-primary-fixed-dim cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">filter_alt_off</span>
                          <span>Reset Active Filters</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Highlight Banner */}
                  {data.overview.totalAssessments > 0 && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-xs flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-white">
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check</span>
                      </span>
                      <div className="space-y-1">
                        <p className="text-sm font-extrabold text-emerald-950">
                          {data.overview.totalAssessments} Published {data.overview.totalAssessments === 1 ? 'Record' : 'Records'}
                        </p>
                        <p className="text-xs text-emerald-900">
                          Covering {data.overview.learningAreasAssessed} learning area(s) for {data.student.name}.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Teacher's Note Card */}
                  <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden">
                    <div className="bg-primary px-4 py-2.5 text-white flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">comment</span>
                      <h4 className="text-sm font-bold">Teacher’s Note</h4>
                    </div>
                    <div className="p-4 text-xs leading-relaxed text-on-surface space-y-2">
                      {latestTeacherNote ? (
                        <>
                          <p className="italic">
                            “{latestTeacherNote.teacherRemarks || latestTeacherNote.classTeacherRemarks || latestTeacherNote.details?.recommendations}”
                          </p>
                          <p className="text-[11px] font-semibold text-primary">
                            — {latestTeacherNote.learningAreaName || 'Class Assessment'} · {String(latestTeacherNote.date).slice(0, 10)}
                          </p>
                        </>
                      ) : (
                        <p className="text-on-surface-variant">
                          No published teacher remarks match the current filter selection yet.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Portfolio Contents / Work Samples Gallery */}
              {(!daily || evidenceGallery.length > 0) && (
                <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-xs overflow-hidden">
                  <div className="bg-primary px-4 py-2.5 text-white flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">collections_bookmark</span>
                      <span>Portfolio Contents</span>
                    </h4>
                    <span className="text-xs text-rose-100">{evidenceGallery.length} work sample(s)</span>
                  </div>
                  {evidenceGallery.length > 0 ? (
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {evidenceGallery.map(({ file, record }) => (
                        <div key={file.id} className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 flex flex-col justify-between gap-2.5">
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-primary truncate">{record.learningAreaName || 'Learner Work'}</p>
                            <div className="flex items-center gap-2 rounded-lg border border-outline-variant/30 bg-white p-2.5">
                              <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">attachment</span>
                              <span className="text-xs font-semibold text-on-surface truncate">{file.name}</span>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-on-surface-variant">
                            <span>{String(record.date).slice(0, 10)}</span>
                            <button
                              type="button"
                              onClick={() => downloadAcademicFile(file.id, file.name).catch((e) => setError(e.message))}
                              className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white hover:bg-primary-container cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">visibility</span>
                              <span>View</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 text-xs text-on-surface-variant">
                      No published learner work samples or evidence attachments in this selection yet.
                    </div>
                  )}
                </div>
              )}

              {data.competencies?.length > 0 && (
                <details className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-xs">
                  <summary className="cursor-pointer py-1 text-sm font-semibold text-on-surface">
                    Competency achievement from recorded assessments
                  </summary>
                  <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {data.competencies.map((item: any) => (
                      <li
                        className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 text-sm"
                        key={item.competency}
                      >
                        <p className="font-bold capitalize text-on-surface">{label(item.competency)}</p>
                        <p className="text-xs text-on-surface-variant">{item.count} assessments</p>
                        <p className="mt-1.5 text-xs font-medium text-on-surface">
                          {Object.entries(item.distribution)
                            .map(([level, count]) => `${level}: ${count}`)
                            .join(' · ')}
                        </p>
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {/* Chronological Academic Progress Timeline */}
              <div ref={timelineRef} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <h4 className="flex items-center gap-2 text-base font-bold text-primary">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      timeline
                    </span>
                    <span>{daily ? 'Academic progress timeline' : 'Academic overview and progress timeline'}</span>
                  </h4>
                  <span className="text-xs font-semibold text-on-surface-variant">
                    {data.pagination.total} {data.pagination.total === 1 ? 'record' : 'records'}
                  </span>
                </div>

                {data.records.length === 0 && (
                  <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-6 text-center shadow-xs">
                    <span className="material-symbols-outlined text-3xl text-on-surface-variant/60" aria-hidden="true">
                      inbox
                    </span>
                    <p className="mt-2 text-sm text-on-surface-variant">
                      No {parent || consultation ? 'published ' : ''}academic records match these filters.
                    </p>
                  </div>
                )}

                <ol className="space-y-3.5">
                  {data.records.map((record: any) => {
                    const levelCode = record.performanceLevel || record.overallPerformanceLevel;
                    const badgeClass =
                      levelBadgeStyles[levelCode] || 'border-outline-variant/40 bg-surface-container text-on-surface';
                    const activitySummary =
                      record.details.assessmentActivity || record.specificOutcomeTested || record.subStrandTitle;
                    const feedbackEntries = [
                      ['Teacher observations', record.teacherRemarks || record.classTeacherRemarks, 'border-outline-variant/30 bg-surface-container-low'],
                      ['Areas requiring improvement', record.details.areasForImprovement, 'border-amber-200 bg-amber-50/70'],
                      ['Recommendations', record.details.recommendations, 'border-emerald-200 bg-emerald-50/60'],
                      ['Observation evidence', record.evidenceNotes, 'border-outline-variant/30 bg-surface-container-low'],
                    ].filter(([, value]) => Boolean(value)) as Array<[string, string, string]>;

                    return (
                      <li
                        key={`${record.type}:${record.id}`}
                        className="min-w-0 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:p-5 shadow-xs space-y-3.5 break-words"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs font-medium text-on-surface-variant">
                              {String(record.date).slice(0, 10)} · {record.academicYearName} · {record.termName} · {label(record.type)}
                            </p>
                            <h4 className="text-base sm:text-lg font-bold text-on-surface">
                              {record.learningAreaName || 'Progress report'}
                            </h4>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border px-3 py-1 text-xs font-bold ${badgeClass}`}
                          >
                            {levelDotStyles[levelCode] && (
                              <span className={`h-2 w-2 rounded-full ${levelDotStyles[levelCode]}`} />
                            )}
                            <span>{levels[levelCode] || record.publicationStatus}</span>
                          </span>
                        </div>

                        {(activitySummary || record.details.rawScore !== undefined) && (
                          <div className="rounded-xl border border-outline-variant/30 bg-surface-container-low px-3.5 py-2.5 space-y-1">
                            {record.details.rawScore !== undefined && (
                              <p className="text-xs font-bold uppercase tracking-wide text-primary">
                                Recorded score: {record.details.rawScore} / {record.details.maxScore}
                              </p>
                            )}
                            {activitySummary && <p className="text-sm font-medium text-on-surface">{activitySummary}</p>}
                          </div>
                        )}

                        {feedbackEntries.length > 0 && (
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {feedbackEntries.map(([name, value, tone]) => (
                              <div key={name} className={`rounded-xl border p-3 ${tone}`}>
                                <p className="text-xs font-bold uppercase tracking-wide text-on-surface-variant">{name}</p>
                                <p className="mt-1 text-sm leading-relaxed text-on-surface whitespace-pre-wrap">{value}</p>
                              </div>
                            ))}
                          </div>
                        )}

                        {record.learningAreaAssessments && (
                          <ul className="grid gap-2 sm:grid-cols-2">
                            {record.learningAreaAssessments.map((area: any, index: number) => (
                              <li
                                key={area.learningAreaId || index}
                                className="rounded-xl border border-outline-variant/30 bg-surface-container-low p-3 text-sm text-on-surface"
                              >
                                <span className="font-semibold">{area.learningAreaName || area.learningAreaId}:</span>{' '}
                                <span className="font-bold text-primary">
                                  {area.overallPerformanceLevel || area.performanceLevel}
                                </span>{' '}
                                {area.teacherRemarks || ''}
                              </li>
                            ))}
                          </ul>
                        )}

                        {record.evidence?.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {record.evidence.map((file: any) => (
                              <div key={file.id} className="flex flex-wrap items-center gap-2">
                                <button
                                  className="ui-button ui-button-secondary"
                                  onClick={() => downloadAcademicFile(file.id, file.name).catch((e) => setError(e.message))}
                                >
                                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">attach_file</span>
                                  <span>{file.name}</span>
                                </button>
                                {manager && !consultation && (
                                  <button className="ui-button ui-button-secondary" disabled={Boolean(busy)} onClick={() => share(file)}>
                                    {file.parentVisible ? 'Revoke parent evidence access' : 'Approve for parent viewing'}
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {!parent && !consultation && record.editable && (
                          <div className="space-y-2 border-t border-outline-variant/25 pt-3 print:hidden">
                            <p className="text-xs font-semibold text-on-surface-variant">
                              Publication: <span className="text-primary">{record.publicationStatus}</span>
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                className="ui-button ui-button-secondary"
                                disabled={Boolean(busy)}
                                onClick={() => {
                                  setEditing(record);
                                  setFeedback({
                                    assessmentActivity: record.details.assessmentActivity || '',
                                    areasForImprovement: record.details.areasForImprovement || '',
                                    recommendations: record.details.recommendations || '',
                                  });
                                }}
                              >
                                Edit learning feedback
                              </button>
                              <label className="ui-button ui-button-secondary cursor-pointer">
                                Attach evidence
                                <input
                                  type="file"
                                  className="sr-only"
                                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                                  disabled={Boolean(busy)}
                                  onChange={(e) => {
                                    if (e.target.files?.[0]) void upload(record, e.target.files[0]);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              <button
                                className="ui-button ui-button-primary"
                                disabled={Boolean(busy)}
                                onClick={() => publish(record, 'SUBMIT')}
                              >
                                Submit for publication
                              </button>
                              {manager && record.publicationStatus === 'SUBMITTED' && (
                                <>
                                  <button
                                    className="ui-button ui-button-primary"
                                    disabled={Boolean(busy)}
                                    onClick={() => publish(record, 'PUBLISH')}
                                  >
                                    Publish to parents
                                  </button>
                                  <button
                                    className="ui-button ui-button-secondary"
                                    disabled={Boolean(busy)}
                                    onClick={() => publish(record, 'RETURN')}
                                  >
                                    Return for correction
                                  </button>
                                </>
                              )}
                              {manager && record.publicationStatus === 'PUBLISHED' && (
                                <button
                                  className="ui-button ui-button-secondary"
                                  disabled={Boolean(busy)}
                                  onClick={() => publish(record, 'UNPUBLISH')}
                                >
                                  Unpublish
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {editing?.id === record.id && (
                          <div className="space-y-3 border-t border-outline-variant/25 pt-3 print:hidden">
                            {Object.keys(feedback).map((key) => (
                              <label key={key} className="block text-sm font-medium capitalize text-on-surface">
                                {key.replace(/([A-Z])/g, ' $1')}
                                <textarea
                                  className="ui-field mt-1 w-full bg-white"
                                  value={feedback[key as keyof typeof feedback]}
                                  maxLength={key === 'assessmentActivity' ? 2000 : 4000}
                                  onChange={(e) => setFeedback((v) => ({ ...v, [key]: e.target.value }))}
                                />
                              </label>
                            ))}
                            <div className="flex flex-wrap gap-2">
                              <button
                                className="ui-button ui-button-primary"
                                disabled={Boolean(busy)}
                                onClick={() => publish(record, 'SAVE_DETAILS', { ...record.details, ...feedback })}
                              >
                                Save draft feedback
                              </button>
                              <button className="ui-button ui-button-secondary" onClick={() => setEditing(null)}>
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>

              <nav
                aria-label="Academic history pagination"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest px-4 py-3 shadow-xs print:hidden"
              >
                <button
                  className="ui-button ui-button-secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <span className="text-sm font-medium text-on-surface-variant">
                  Page {page} of {Math.max(1, data.pagination.pages)} · {data.pagination.total} records
                </span>
                <button
                  className="ui-button ui-button-secondary"
                  disabled={page >= data.pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </nav>
            </>
          )}
        </>
      )}
    </section>
  );
};
