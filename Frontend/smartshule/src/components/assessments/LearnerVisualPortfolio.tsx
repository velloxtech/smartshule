import React, { useEffect, useState } from 'react';
import { apiService } from '../../services/api';
import type { StudentProgressPhoto } from '../../types';
import type { ProgressPhotoDeletionRequest } from '../../types';
import { useAuth } from '../../context/AuthContext';

export function LearnerVisualPortfolio({ studentId }: { studentId: string }) {
  const {user}=useAuth();
  const [photos, setPhotos] = useState<StudentProgressPhoto[]>([]);
  const [requests,setRequests]=useState<ProgressPhotoDeletionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestingPhoto,setRequestingPhoto]=useState('');
  const [reason,setReason]=useState('');
  const [savingRequest,setSavingRequest]=useState(false);
  const load = async () => {
    setLoading(true); setError('');
    try {
      const response = await apiService.getProgressPhotos({ studentId });
      if (!response.success) throw new Error(response.message || 'Could not load visual evidence.');
      setPhotos(response.data || []);
      if(user&&['TEACHER','HEAD_TEACHER','DEPUTY_HEAD_TEACHER'].includes(user.role)){
        const requestResponse=await apiService.getProgressPhotoDeletionRequests({studentId});
        if(requestResponse.success)setRequests(requestResponse.data||[]);
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not load visual evidence.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [studentId,user?.id]);
  const requestDeletion = async (photo:StudentProgressPhoto) => {
    setSavingRequest(true);setError('');
    try {
      const response=await apiService.requestProgressPhotoDeletion(photo.id,reason.trim());
      if(!response.success||!response.data)throw new Error(response.message||'Could not submit deletion request.');
      setRequests(current=>[response.data!,...current.filter(item=>item.photoId!==photo.id||item.status!=='PENDING')]);setRequestingPhoto('');setReason('');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not submit deletion request.'); }
    finally {setSavingRequest(false);}
  };
  const teacherId=user?.id||user?.userId||'';
  return <section className="space-y-4" aria-label="Visual learning portfolio">
    <div><h3 className="text-lg font-bold text-primary">Visual learning evidence</h3><p className="text-sm text-on-surface-variant">Photos documenting this learner’s progress and CBC competencies.</p></div>
    {loading ? <p role="status" className="text-sm">Loading visual evidence…</p> : error ? <div role="alert" className="rounded-xl bg-error-container p-3 text-sm"><p>{error}</p><button type="button" className="mt-2 underline" onClick={() => void load()}>Retry</button></div> : photos.length === 0 ? <p className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-5 text-sm text-on-surface-variant">No visual progress uploads are recorded for this learner yet.</p> :
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{photos.map(photo => <article key={photo.id} className="overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-lowest">
        <img src={photo.thumbnailUrl || photo.photoUrl} alt={photo.title} className="h-48 w-full bg-surface-container object-cover" />
        <div className="space-y-2 p-4"><div className="flex items-start justify-between gap-2"><h4 className="font-bold">{photo.title}</h4><span className="shrink-0 rounded-full bg-primary/10 px-2 py-1 text-xs font-bold text-primary">{photo.rating || 'Evidence'}</span></div>
          <p className="text-xs text-on-surface-variant">{photo.competencyDomain || 'CBC competency'} · {new Date(photo.recordedDate || photo.createdAt).toLocaleDateString('en-KE')}</p>
          {photo.description && <p className="text-sm">{photo.description}</p>}
          {!!photo.tags?.length && <div className="flex flex-wrap gap-1">{photo.tags.map(tag => <span key={tag} className="rounded-full bg-surface-container px-2 py-1 text-xs">#{tag}</span>)}</div>}
          {requests.find(request=>request.photoId===photo.id&&request.status==='PENDING') ? <p className="rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-900">Deletion request awaiting school leader review.</p> : requests.find(request=>request.photoId===photo.id&&request.status==='REJECTED') && <p className="rounded-lg bg-rose-50 p-2 text-xs text-rose-900">Previous request was not approved. {requests.find(request=>request.photoId===photo.id&&request.status==='REJECTED')?.reviewComment||''}</p>}
          {teacherId&&(photo.teacherId||photo.teacherUserId)===teacherId&&<button type="button" onClick={() => {setRequestingPhoto(requestingPhoto===photo.id?'':photo.id);setReason('');}} className="ui-button ui-button-secondary mt-1 text-error">Request deletion</button>}
          {requestingPhoto===photo.id&&<div className="space-y-2 rounded-xl border border-outline-variant p-3"><label className="block text-xs font-semibold">Reason for deletion<textarea className="ui-field mt-1 w-full" rows={3} maxLength={1000} required minLength={5} value={reason} onChange={event=>setReason(event.target.value)} placeholder="Explain what is incorrect and should be removed."/></label><div className="flex justify-end gap-2"><button type="button" className="ui-button" disabled={savingRequest} onClick={()=>{setRequestingPhoto('');setReason('');}}>Cancel</button><button type="button" className="ui-button ui-button-primary" disabled={savingRequest||reason.trim().length<5} onClick={()=>void requestDeletion(photo)}>{savingRequest?'Submitting…':'Send request'}</button></div></div>}
        </div>
      </article>)}</div>}
  </section>;
}
