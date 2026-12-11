import {ParentAcademicView} from '../academic/ParentAcademicView';
import React, { useState } from 'react';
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
  onOpenDailyAssessment?:()=>void;
  onOpenImport?: () => void;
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
  onOpenDailyAssessment,
  onOpenImport,
  onDeleteAssessment,
  onNavigateTab,
}) => {
  const { user, activeViewMode } = useAuth();
  const isParent = user?.role === 'PARENT' || user?.role === 'GUARDIAN' || activeViewMode === 'PARENT';
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  if(isParent)return <ParentAcademicView daily/>;

  return (
    <div className="min-w-0 space-y-4 pb-6" aria-busy={loading}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-on-surface"><span className="material-symbols-outlined text-primary" aria-hidden="true">fact_check</span>Formative Assessments</h1>
          <p className="mt-1 text-sm text-on-surface-variant">Class results and classroom observations.</p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {onNavigateTab && !isParent && <button type="button" className="ui-button ui-button-secondary" onClick={() => onNavigateTab('assessment-tools')}>Assessment Tools Suite</button>}
          {onNavigateTab && <button type="button" className="ui-button ui-button-secondary" onClick={() => onNavigateTab('summative-assessments')}>Summative assessments</button>}
          {!isParent && onOpenImport && <button type="button" className="ui-button ui-button-secondary" onClick={onOpenImport}>Import assessments</button>}
          {!isParent&&onOpenDailyAssessment&&<button type="button" className="ui-button ui-button-secondary" onClick={onOpenDailyAssessment}>Record daily learning</button>}
          {!isParent && <button type="button" className="ui-button ui-button-primary" onClick={onOpenNewAssessment}><span className="material-symbols-outlined" aria-hidden="true">add</span>Record assessment</button>}
        </div>
      </header>
      {loading && <p role="status" className="rounded-xl bg-white p-5 text-sm text-on-surface-variant">Loading assessment records and learners…</p>}
      {!loading && error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><p>{error}</p>{onRetry && <button type="button" className="ui-button ui-button-secondary mt-3" onClick={onRetry}>Retry assessments</button>}</div>}
      <div hidden={loading || Boolean(error)}><FormativeBroadsheet assessments={assessments} students={students} readOnly={isParent} deletingId={deletingId} onDelete={handleDeleteAssessment} onNew={onOpenNewAssessment} /></div>
    </div>
  );
};
