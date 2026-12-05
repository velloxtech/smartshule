import React from 'react';

interface Props {
  label: string;
  loading?: boolean;
  error?: string;
  hasData?: boolean;
  onRetry?: () => void;
}

export function DataLoadNotice({ label, loading, error, hasData, onRetry }: Props) {
  if (!loading && !error) return null;
  return <div role={error ? 'alert' : 'status'} className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${error ? 'border-error/30 bg-error-container text-on-error-container' : 'border-success/20 bg-success-container text-on-success-container'}`}>
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className={`material-symbols-outlined text-[20px] ${loading ? 'animate-spin' : ''}`}>{loading ? 'progress_activity' : 'error'}</span>
      <div><p className="font-semibold">{error || `Loading ${label.toLowerCase()}…`}</p>
        {error && <p className="mt-1">{hasData ? 'The last loaded records are still shown. Refresh to get the latest information.' : 'Records could not be retrieved. This does not mean the database is empty.'}</p>}
      </div>
    </div>
    {error && onRetry && <button type="button" className="ui-button" disabled={loading} onClick={onRetry}>Retry {label.toLowerCase()}</button>}
  </div>;
}
