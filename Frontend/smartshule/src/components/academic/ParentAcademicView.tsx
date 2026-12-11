import React, { useEffect, useState } from 'react';
import { apiService, captureApiRequestScope } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { AcademicPortfolio } from './AcademicPortfolio';

/**
 * Parent-facing entry view for Daily Learning Assessment and Academic Portfolio.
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

  return (
    <div className="min-w-0 space-y-4 pb-6">
      <header className="rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary border border-primary/15">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                {daily ? 'fact_check' : 'folder_open'}
              </span>
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-on-surface">
                {daily ? 'Daily Learning Assessment' : 'Academic Portfolio'}
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-on-surface-variant">
                {daily
                  ? 'Published classroom learning activities, teacher observations, and next-step recommendations.'
                  : 'Consolidated assessment history, learning-area progress, CBE reports, and consultation summaries.'}
              </p>
            </div>
          </div>

          {children.length > 0 && (
            <label className="block text-xs font-semibold uppercase tracking-wide text-on-surface-variant lg:min-w-[280px] lg:max-w-sm">
              Learner
              <select
                className="ui-field mt-1 w-full bg-white text-sm font-semibold normal-case tracking-normal text-on-surface"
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
