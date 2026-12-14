import React, { useEffect, useState } from 'react';
import { apiService } from '../../services/api';
import type { StudentProgressPhoto } from '../../types';

export function LearnerVisualPortfolio({ studentId }: { studentId: string }) {
  const [photos, setPhotos] = useState<StudentProgressPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try {
      const response = await apiService.getProgressPhotos({ studentId });
      if (!response.success) throw new Error(response.message || 'Could not load visual evidence.');
      setPhotos(response.data || []);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load visual evidence.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [studentId]);
  const remove = async (photo: StudentProgressPhoto) => {
    if (!window.confirm(`Delete “${photo.title}” from this learner’s portfolio?`)) return;
    setDeleting(photo.id);
    try {
      const response = await apiService.deleteProgressPhoto(photo.id);
      if (!response.success) throw new Error(response.message || 'Could not delete this upload.');
      setPhotos(current => current.filter(item => item.id !== photo.id));
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not delete this upload.'); }
    finally { setDeleting(''); }
  };
  return <section className="space-y-4" aria-label="Visual learning portfolio">
    <div><h3 className="text-lg font-bold text-primary">Visual learning evidence</h3><p className="text-sm text-on-surface-variant">Photos documenting this learner’s progress and CBC competencies.</p></div>
    {loading ? <p role="status" className="text-sm">Loading visual evidence…</p> : error ? <div role="alert" className="rounded-xl bg-error-container p-3 text-sm"><p>{error}</p><button type="button" className="mt-2 underline" onClick={() => void load()}>Retry</button></div> : photos.length === 0 ? <p className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 text-sm text-on-surface-variant">No visual progress uploads are recorded for this learner yet.</p> :
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{photos.map(photo => <article key={photo.id} className="overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-lowest">
        <img src={photo.thumbnailUrl || photo.photoUrl} alt={photo.title} className="h-48 w-full bg-surface-container object-cover" />
        <div className="space-y-2 p-4"><div className="flex items-start justify-between gap-2"><h4 className="font-bold">{photo.title}</h4><span className="shrink-0 rounded-full bg-primary/10 px-2 py-1 text-xs font-bold text-primary">{photo.rating || 'Evidence'}</span></div>
          <p className="text-xs text-on-surface-variant">{photo.competencyDomain || 'CBC competency'} · {new Date(photo.recordedDate || photo.createdAt).toLocaleDateString('en-KE')}</p>
          {photo.description && <p className="text-sm">{photo.description}</p>}
          {!!photo.tags?.length && <div className="flex flex-wrap gap-1">{photo.tags.map(tag => <span key={tag} className="rounded-full bg-surface-container px-2 py-1 text-xs">#{tag}</span>)}</div>}
          <button type="button" disabled={deleting === photo.id} onClick={() => void remove(photo)} className="ui-button ui-button-secondary mt-1 text-error">{deleting === photo.id ? 'Deleting…' : 'Delete upload'}</button>
        </div>
      </article>)}</div>}
  </section>;
}
