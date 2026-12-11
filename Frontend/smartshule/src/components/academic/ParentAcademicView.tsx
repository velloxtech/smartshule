import React, { useEffect, useState } from 'react';
import { apiService, captureApiRequestScope } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { AcademicPortfolio } from './AcademicPortfolio';

/**
 * Parent-facing entry view for Daily Learning Assessment and Learner Portfolio.
 */
export function ParentAcademicView({ daily = false }: { daily?: boolean }) {
  const { user } = useAuth();
  const [children, setChildren] = useState<any[]>([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    const scope = captureApiRequestScope();
    setChildren([]);
    setSelected('');
    setError('');
    setLoading(true);
    apiService
      .getGuardianPortalData()
      .then((r) => {
        if (!live || !scope()) return;
        const rows = (r.data?.children || []).filter((c: any) => c.canViewAcademics !== false);
        setChildren(rows);
        setSelected(rows[0]?.id || '');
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
  }, [user?.id]);

  const activeChild = children.find((c) => c.id === selected) || children[0];
  const activeChildName = activeChild
    ? activeChild.fullName || `${activeChild.firstName} ${activeChild.lastName}`
    : '';

  return (
    <div className="reference-parent-academics min-w-0 space-y-4 pb-6">
      <header className="rounded-2xl bg-primary px-4 py-3.5 text-white shadow-sm sm:px-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-2xs">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {daily ? 'fact_check' : 'menu_book'}
              </span>
            </span>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
                {daily ? 'Daily Learning Assessment' : 'Learner Portfolio'}
                {activeChildName ? ` – ${activeChildName}` : ''}
              </h1>
              <p className="text-xs text-rose-100">
                {daily
                  ? 'Published classroom learning activities, teacher observations, and next-step recommendations.'
                  : 'Consolidated termly summary, formative & summative records, work samples, and teacher comments.'}
              </p>
            </div>
          </div>

          {children.length > 0 && (
            <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wide text-rose-100 lg:min-w-[260px] lg:max-w-xs">
              <span>Learner</span>
              <select
                className="ui-field w-full bg-white text-sm font-semibold normal-case tracking-normal text-on-surface"
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
              >
                {children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.fullName || `${child.firstName} ${child.lastName}`} · {child.admissionNumber}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </header>

      {loading && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-5 text-sm font-medium text-on-surface-variant shadow-xs"
        >
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-hidden="true" />
          <span>Loading linked learners…</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-900 shadow-xs"
        >
          {error}
        </div>
      )}

      {!loading && !children.length && !error && (
        <div className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-6 text-center shadow-xs">
          <span className="material-symbols-outlined text-3xl text-on-surface-variant/60" aria-hidden="true">
            school
          </span>
          <p className="mt-2 text-sm text-on-surface-variant">
            No learners with academic viewing permission are linked to this account. Contact the school administration.
          </p>
        </div>
      )}

      {selected && <AcademicPortfolio key={selected} studentId={selected} daily={daily} embedded />}
    </div>
  );
}
