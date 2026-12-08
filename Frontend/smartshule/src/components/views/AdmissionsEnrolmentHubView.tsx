import {ResponsiveTable} from '../common/ResponsiveData';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Student, Teacher, TabType } from '../../types';
import { onboardingService, AdmittedLearnerOnboarding } from '../../services/onboardingService';
import { uniqueAdmissionApplications } from '../../utils/admissionsWorkflow';
import { AdmissionsDashboardView } from './AdmissionsDashboardView';
import { StationeryRequirementsModal } from '../modals/StationeryRequirementsModal';

interface Props {
  currentSubTab: TabType;
  onNavigateTab: (tab: TabType) => void;
  students: Student[];
  teachers: Teacher[];
  onOpenAdmitModal: () => void;
  onOpenOnboardTeacher: () => void;
}

export const AdmissionsEnrolmentHubView: React.FC<Props> = props => {
  const { user } = useAuth();
  const schoolId = user ? user.schoolId || 'school-001' : undefined;
  onboardingService.setSchoolScope(schoolId);
  const [applications, setApplications] = useState<AdmittedLearnerOnboarding[]>([]);
  const [requirementsOpen, setRequirementsOpen] = useState(false);
  const [review, setReview] = useState<AdmittedLearnerOnboarding | null>(null);
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const load = () => setApplications(uniqueAdmissionApplications(onboardingService.getOnboardings()));
  useEffect(() => {
    load();
    window.addEventListener('smartshule_onboarding_updated', load);
    return () => window.removeEventListener('smartshule_onboarding_updated', load);
  }, [schoolId]);
  const pending = applications.filter(application => application.status === 'PENDING');
  const approved = applications.filter(application => application.status === 'APPROVED');
  const rejected = applications.filter(application => application.status === 'REJECTED');
  const recordDecision = () => {
    if (!review) return;
    if (!notes.trim()) { setError('Add a review note explaining the decision.'); return; }
    const author = user?.fullName || user?.name || 'Admissions staff';
    const role = String(user?.role || 'ADMISSIONS');
    try {
      const result = decision === 'APPROVED'
        ? onboardingService.approveOnboarding(review.id, author, role, undefined, undefined, notes.trim())
        : onboardingService.rejectOnboarding(review.id, author, role, notes.trim());
      if (!result) throw new Error('This application is no longer available. Refresh the page.');
      setReview(null); load();
    } catch (caught: any) { setError(caught.message || 'The decision could not be saved.'); }
  };
  return <div className="space-y-5 pb-12">
    <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Legacy application and review records are saved in this browser. Enrolled learners are stored in the database. Website enquiries are managed separately on the Enquiries page.</p>
    {props.currentSubTab === 'admissions-dashboard' ? <AdmissionsDashboardView {...props} /> : <header className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 flex flex-wrap justify-between items-center gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Admissions &amp; Enrolment</p><h1 className="mt-1 text-2xl font-bold text-on-surface">Applications &amp; learner intake</h1></div>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={props.onOpenAdmitModal} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white cursor-pointer">Admit learner</button><button type="button" onClick={() => props.onNavigateTab('admissions-enquiries')} className="rounded-xl border border-outline-variant/30 px-4 py-2.5 text-sm font-semibold text-primary cursor-pointer">Manage enquiries</button><button type="button" onClick={() => setRequirementsOpen(true)} className="rounded-xl border border-outline-variant/30 px-4 py-2.5 text-sm font-semibold text-on-surface cursor-pointer">Requirements</button></div>
    </header>}
    {props.currentSubTab === 'application-review' && <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-4">
      <div><h2 className="text-xl font-bold text-on-surface">Application review</h2><p className="mt-1 text-sm text-on-surface-variant">Review pending applications and record an approval or rejection with a note.</p></div>
      {!pending.length ? <p className="py-12 text-center text-sm text-on-surface-variant">No applications are waiting for review.</p> : <ResponsiveTable className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-outline-variant/30 text-xs text-on-surface-variant"><tr><th className="p-3">Applicant / reference</th><th className="p-3">Grade</th><th className="p-3">Parent / contact</th><th className="p-3">Submitted</th><th className="p-3">Action</th></tr></thead><tbody>{pending.map(application => <tr key={application.id} className="border-b border-outline-variant/20"><td className="p-3 font-semibold text-on-surface">{application.firstName} {application.lastName}<p className="mt-1 text-xs font-normal text-on-surface-variant">{application.trackingCode}</p></td><td className="p-3">{application.targetGrade}</td><td className="p-3">{application.parentName}<p className="text-xs text-on-surface-variant">{application.parentPhone}</p></td><td className="p-3 text-xs">{new Date(application.submittedAt).toLocaleDateString()}</td><td className="p-3"><button type="button" onClick={() => { setReview(application); setNotes(''); setDecision('APPROVED'); setError(''); }} className="rounded-lg border border-primary/30 px-3 py-2 text-xs font-bold text-primary cursor-pointer">Review application</button></td></tr>)}</tbody></table></ResponsiveTable>}
    </section>}
    {props.currentSubTab === 'admission-reports' && <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 space-y-4"><h2 className="text-xl font-bold text-on-surface">Admission reports</h2><p className="text-sm text-on-surface-variant">Application counts from legacy records in this browser.</p><div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{[['Total applications', applications.length], ['Pending review', pending.length], ['Approved', approved.length], ['Rejected', rejected.length]].map(([label, count]) => <div key={label} className="rounded-xl bg-surface-container-low p-4"><p className="text-xs text-on-surface-variant">{label}</p><p className="mt-2 text-2xl font-bold text-on-surface">{count}</p></div>)}</div></section>}
    {review && <dialog ref={element => { if (element && !element.open) element.showModal(); }} onCancel={() => setReview(null)} aria-labelledby="application-review-title" className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-surface-container-lowest p-6 text-on-surface shadow-xl backdrop:bg-black/50"><h2 id="application-review-title" className="text-xl font-bold">Review {review.firstName} {review.lastName}</h2><label className="mt-4 block text-sm font-semibold">Decision<select value={decision} onChange={event => setDecision(event.target.value as typeof decision)} className="mt-2 w-full rounded-xl border border-outline-variant/30 bg-surface p-3"><option value="APPROVED">Approve application</option><option value="REJECTED">Reject application</option></select></label><label className="mt-4 block text-sm font-semibold">Review notes<textarea value={notes} onChange={event => setNotes(event.target.value)} rows={4} className="mt-2 w-full rounded-xl border border-outline-variant/30 bg-surface p-3" /></label>{error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}<div className="mt-5 flex justify-end gap-3"><button type="button" onClick={() => setReview(null)} className="rounded-xl border border-outline-variant/30 px-4 py-2 cursor-pointer">Cancel</button><button type="button" onClick={recordDecision} className="rounded-xl bg-primary px-4 py-2 text-white cursor-pointer">Save decision</button></div></dialog>}
    <StationeryRequirementsModal isOpen={requirementsOpen} onClose={() => setRequirementsOpen(false)} />
  </div>;
};
