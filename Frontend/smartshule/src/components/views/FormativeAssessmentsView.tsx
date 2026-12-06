import React, { useState, useEffect } from 'react';
import { AssessmentRecord, Student, BackendLearningArea } from '../../types';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { FormativeBroadsheet } from '../assessments/FormativeBroadsheet';

interface FormativeAssessmentsViewProps {
  assessments: AssessmentRecord[];
  students?: Student[];
  learningAreas?: BackendLearningArea[];
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onOpenNewAssessment: () => void;
  onDeleteAssessment?: (id: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const FormativeAssessmentsView: React.FC<FormativeAssessmentsViewProps> = ({
  assessments,
  students = [],
  loading = false,
  error = '',
  onRetry,
  onOpenNewAssessment,
  onDeleteAssessment,
  onNavigateTab,
}) => {
  const { user, activeViewMode } = useAuth();
  const isParent = user?.role === 'PARENT' || user?.role === 'GUARDIAN' || activeViewMode === 'PARENT';
  const [parentPortalData, setParentPortalData] = useState<any>(null);
  const [checkingClearance, setCheckingClearance] = useState<boolean>(isParent);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (isParent) {
      setCheckingClearance(true);
      apiService.getGuardianPortalData()
        .then((res) => {
          if (res?.success && res.data) {
            setParentPortalData(res.data);
          }
        })
        .catch(() => {})
        .finally(() => setCheckingClearance(false));
    }
  }, [isParent]);

  const children = parentPortalData?.children || [];
  const isFeeCleared = !isParent || (children.length > 0 && children.every((c: any) => Boolean(c.isChargeExempt) || (c.fee?.balance || 0) <= 0));
  const unclearedChild = children.find((c: any) => !c.isChargeExempt && (c.fee?.balance || 0) > 0) || children[0];
  const feeBalance = unclearedChild?.fee?.balance || 0;

  const handleDeleteAssessment = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this formative assessment (CAT) record?')) {
      setDeletingId(id);
      try {
        const res = await apiService.deleteFormative(id);
        if (res.success) {
          onDeleteAssessment?.(id);
        } else {
          throw new Error(res.message || 'Failed to delete formative assessment');
        }
      } catch (err: any) {
        alert(err.message || 'Failed to delete formative assessment');
      } finally {
        setDeletingId(null);
      }
    }
  };

  if (isParent && checkingClearance) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-semibold text-primary font-body">Verifying fee clearance status with Grace Seeds School...</p>
      </div>
    );
  }

  if (isParent && !isFeeCleared) {
    const studentName = unclearedChild?.fullName || `${unclearedChild?.firstName} ${unclearedChild?.lastName}` || 'Learner';
    const admNo = unclearedChild?.admissionNumber || 'N/A';
    const waText = encodeURIComponent(
      `Hello, I am requesting fee clearance authorization and access to the continuous formative assessment records for my child ${studentName} (Adm: ${admNo}) at Grace Seeds School.`
    );

    return (
      <div className="max-w-2xl mx-auto py-10 px-4 space-y-6">
        <div className="bg-surface-container-lowest p-6 sm:p-8 rounded-2xl border-2 border-amber-400/60 shadow-md text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-900 mx-auto flex items-center justify-center shadow-xs">
            <span className="material-symbols-outlined text-4xl">lock</span>
          </div>

          <div>
            <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-primary text-white uppercase tracking-wider">
              Fee Clearance Required
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-on-surface mt-2.5">
              CBE Formative Assessments Withheld
            </h2>
            <p className="text-xs sm:text-sm text-on-surface-variant max-w-lg mx-auto mt-1 leading-relaxed">
              In accordance with Grace Seeds School policy, continuous assessment rubrics, practical tasks, and CAT records are released once term levies are settled or authorized by leadership.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-left space-y-2 max-w-md mx-auto">
            <div className="flex justify-between text-xs font-bold text-on-surface">
              <span>Learner:</span>
              <span className="text-primary">{studentName}</span>
            </div>
            <div className="flex justify-between text-xs text-on-surface-variant">
              <span>Admission Number:</span>
              <span className="font-data-mono">{admNo}</span>
            </div>
            <div className="flex justify-between text-xs font-bold pt-2 border-t border-amber-200">
              <span className="text-amber-950">Outstanding Balance:</span>
              <span className="font-data-mono text-base text-primary font-black">
                KES {feeBalance.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href={`https://wa.me/254745436312?text=${waText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">chat</span>
              <span>Request Clearance from Head Teacher</span>
            </a>

            <a
              href={`https://wa.me/254745436312?text=${waText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">support_agent</span>
              <span>Request Clearance from Director</span>
            </a>
          </div>

          <div className="text-[11px] text-on-surface-variant pt-2 border-t border-outline-variant/20">
            For direct inquiries, reach Grace Seeds School office at <strong className="text-primary">0745436312</strong> or <strong className="text-primary">schoolgraceseeds@gmail.com</strong>.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4 pb-6" aria-busy={loading}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-on-surface"><span className="material-symbols-outlined text-primary" aria-hidden="true">fact_check</span>Formative Assessments</h1>
          <p className="mt-1 text-sm text-on-surface-variant">Class results and classroom observations.</p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {onNavigateTab && <button type="button" className="ui-button ui-button-secondary" onClick={() => onNavigateTab('summative-assessments')}>Summative assessments</button>}
          {!isParent && <button type="button" className="ui-button ui-button-primary" onClick={onOpenNewAssessment}><span className="material-symbols-outlined" aria-hidden="true">add</span>Record assessment</button>}
        </div>
      </header>
      {loading && <p role="status" className="rounded-xl bg-white p-5 text-sm text-on-surface-variant">Loading assessment records and learners…</p>}
      {!loading && error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p>{error}</p>{onRetry && <button type="button" className="ui-button ui-button-secondary mt-3" onClick={onRetry}>Retry assessments</button>}</div>}
      <div hidden={loading || Boolean(error)}><FormativeBroadsheet assessments={assessments} students={students} readOnly={isParent} deletingId={deletingId} onDelete={handleDeleteAssessment} onNew={onOpenNewAssessment} /></div>
    </div>
  );
};
