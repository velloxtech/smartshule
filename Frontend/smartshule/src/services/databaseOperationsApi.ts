import { getApiBaseUrl, getStoredAuthToken } from './api';
export interface DatabaseProfileSummary { id: string; label: string; host: string; database: string }
export interface DatabaseBackup { id: string; filename: string; profileId: string; createdAt: string; bytes: number; sha256: string; driveFileId?: string }
export interface DatabaseOperationJob { id: string; type: string; status: 'RUNNING' | 'COMPLETED' | 'FAILED'; stage: string; startedAt: string; result?: { reloadRequired?: boolean; backupId?: string }; error?: string }
export interface DatabaseOperationsStatus {
  supported: boolean; message?: string; activeId: string; healthy: boolean; recoveryMode: boolean;
  profiles: DatabaseProfileSummary[]; backups: DatabaseBackup[]; jobs: DatabaseOperationJob[];
  drive: { configured: boolean; connected: boolean; folderId?: string }; recoveryConfigured: boolean; persistentStorageConfigured: boolean;
}
export function databaseOperationsApi(recoveryKey = '') {
  const headers = () => ({ ...(getStoredAuthToken() ? { Authorization: `Bearer ${getStoredAuthToken()}` } : {}), ...(recoveryKey ? { 'X-Database-Recovery-Key': recoveryKey } : {}) });
  const request = async <T>(route: string, input?: unknown): Promise<T> => {
    const response = await fetch(`${getApiBaseUrl()}/system/database${route}`, { method: input === undefined ? 'GET' : 'POST',
      headers: { ...headers(), 'Content-Type': 'application/json' }, ...(input === undefined ? {} : { body: JSON.stringify(input) }), signal: AbortSignal.timeout(45000) });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || data.error?.message || 'Database operation failed.');
    return data.data;
  };
  return {
    status: () => request<DatabaseOperationsStatus>('/status'),
    addProfile: (input: { label: string; url: string; directUrl?: string }) => request('/profiles', input),
    test: (id: string) => request<{ connected: boolean; writable: boolean; coreTablesPresent: boolean; students?: string; checkedAt: string }>(`/profiles/${encodeURIComponent(id)}/test`, {}),
    switch: (profileId: string) => request<DatabaseOperationJob>('/switch', { profileId, confirmation: 'SWITCH DATABASE' }),
    backup: (toDrive: boolean) => request<DatabaseOperationJob>('/backups', { toDrive }),
    upload: (id: string) => request<DatabaseOperationJob>(`/backups/${encodeURIComponent(id)}/google-drive`, {}),
    restore: (backupId: string, profileId: string) => request<DatabaseOperationJob>('/restore', { backupId, profileId, confirmation: 'RESTORE BACKUP' }),
    job: (id: string) => request<DatabaseOperationJob>(`/jobs/${encodeURIComponent(id)}`),
    connectDrive: () => request<{ url: string }>('/google/connect', {}),
    disconnectDrive: () => request('/google/disconnect', {}),
    download: async (backup: DatabaseBackup) => {
      const response = await fetch(`${getApiBaseUrl()}/system/database/backups/${encodeURIComponent(backup.id)}/download`, { headers: headers() });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.message || 'Backup download failed.'); }
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `SmartShule_${backup.createdAt.slice(0,10)}_${backup.id}.dump`; document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  };
}
