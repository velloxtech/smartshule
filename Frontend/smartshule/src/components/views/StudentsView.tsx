import {ResponsiveTable} from '../common/ResponsiveData';
import React, { useState, useEffect } from 'react';
import { Student, CBCRubric, UserRole, ClassRoom, StreamItem } from '../../types';
import { EditStudentModal } from '../modals/EditStudentModal';
import { LearnerProfileModal } from '../modals/LearnerProfileModal';
import { PromoteStudentModal } from '../modals/PromoteStudentModal';
import { ArchivedStudentsModal } from '../modals/ArchivedStudentsModal';
import { ParentLinkingModal } from '../modals/ParentLinkingModal';
import { GenerateInvoicesModal } from '../modals/GenerateInvoicesModal';
import { useAuth } from '../../context/AuthContext';
import { apiService } from '../../services/api';
import { filterLearnerDirectory, hasPrimaryContact, learnerDirectoryPage } from '../../utils/learnerDirectory';

interface StudentsViewProps {
  students: Student[];
  loading?: boolean;
  loadError?: string;
  onOpenMpesaWithStudent: (student: Student) => void;
  onOpenCBCWithStudent: (student: Student) => void;
  onOpenAdmitModal: () => void;
  onViewReportCard: (student: Student) => void;
  onUpdateStudent?: (student: Student) => void;
  onDeleteStudent?: (studentId: string) => void;
  onRefreshStudents?: () => void | Promise<void>;
  onNavigateStandaloneArchive?: () => void;
  onAdmitLearner?: (newLearner: any, rawBackendData?: any) => void | Promise<void>;
}

export const StudentsView: React.FC<StudentsViewProps> = ({
  students,
  loading = false,
  loadError = '',
  onOpenMpesaWithStudent,
  onOpenCBCWithStudent,
  onOpenAdmitModal,
  onViewReportCard,
  onUpdateStudent,
  onDeleteStudent,
  onRefreshStudents,
  onNavigateStandaloneArchive,
  onAdmitLearner,
}) => {
  const { user } = useAuth();
  const isTeacher = user?.role === UserRole.TEACHER;
  const canBulkAssignStreams = [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN].includes(user?.role as UserRole);
  const isBillingAuthorized = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.BURSAR,
    UserRole.ACCOUNTANT
  ].includes(user?.role as UserRole);

  const [search, setSearch] = useState('');
  const [selectedGrade, setSelectedGrade] = useState('All');
  const [selectedRating, setSelectedRating] = useState('All');
  const [contactFilter, setContactFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [actionStudent, setActionStudent] = useState<Student | null>(null);
  useEffect(() => { setSelectedStudentIds(previous => previous.filter(id => students.some(student => student.id === id))); }, [students]);
  useEffect(() => { setPage(1); }, [search, selectedGrade, selectedRating, contactFilter, pageSize]);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [profileStudent, setProfileStudent] = useState<Student | null>(null);
  const [promotingStudent, setPromotingStudent] = useState<Student | null>(null);
  const [isBulkPromoteOpen, setIsBulkPromoteOpen] = useState(false);
  const [isBulkStreamOpen, setIsBulkStreamOpen] = useState(false);
  const [streamClasses, setStreamClasses] = useState<ClassRoom[]>([]);
  const [streamOptions, setStreamOptions] = useState<StreamItem[]>([]);
  const [targetClassId, setTargetClassId] = useState('');
  const [targetStreamId, setTargetStreamId] = useState('');
  const [isAssigningStream, setIsAssigningStream] = useState(false);
  const [streamAssignmentMessage, setStreamAssignmentMessage] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isSyncingFees, setIsSyncingFees] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  // Deleted Students Archive & Modal States
  const [isArchivedModalOpen, setIsArchivedModalOpen] = useState(false);
  const [isParentLinkingModalOpen, setIsParentLinkingModalOpen] = useState(false);
  const [parentLinkingTargetStudent, setParentLinkingTargetStudent] = useState<Student | null>(null);
  const [isGenerateInvoiceModalOpen, setIsGenerateInvoiceModalOpen] = useState(false);
  const [billingTargetStudent, setBillingTargetStudent] = useState<Student | null>(null);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [deleteReason, setDeleteReason] = useState('Transferred to another institution');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deletionFeedback, setDeletionFeedback] = useState<{
    studentName: string;
    admNo: string;
    summaryText: string;
    clearedDebt: number;
  } | null>(null);

  const handleSyncFeeBalances = async () => {
    if (!isBillingAuthorized) {
      setSyncFeedback({
        type: 'error',
        message: 'Billing Authorization Required: Only Accounts (Bursar/Accountant), Headteacher, or School Admin accounts can bill students or sync fee balances.'
      });
      return;
    }
    try {
      setIsSyncingFees(true);
      setSyncFeedback(null);
      const res = await apiService.syncFeeBalances({ schoolId: user?.schoolId });
      if (res.success) {
        setSyncFeedback({
          type: 'success',
          message: res.message || `Successfully synced fee structures for ${res.data?.invoicesCreated ?? 0} learner(s).`
        });
        await onRefreshStudents?.();
      } else {
        setSyncFeedback({
          type: 'error',
          message: (res as any).error?.message || 'Failed to sync fee structures.'
        });
      }
    } catch (err: any) {
      setSyncFeedback({
        type: 'error',
        message: err.message || 'Error occurred while syncing fee balances.'
      });
    } finally {
      setIsSyncingFees(false);
    }
  };

  const [exitActionType, setExitActionType] = useState<'withdraw' | 'delete'>('withdraw');
  const [withdrawalDate, setWithdrawalDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [destinationSchool, setDestinationSchool] = useState<string>('');
  const [withdrawalNotes, setWithdrawalNotes] = useState<string>('');

  const handleOpenDeleteModal = (s: Student) => {
    setStudentToDelete(s);
    setExitActionType('withdraw');
    setWithdrawalDate(new Date().toISOString().split('T')[0]);
    setDestinationSchool('');
    setWithdrawalNotes('');
    setDeleteReason('Transferred to another institution');
  };

  const confirmWithdrawStudent = async () => {
    if (!studentToDelete) return;
    setIsDeleting(true);
    try {
      const res = await apiService.withdrawStudent(studentToDelete.id, {
        withdrawalDate,
        reason: deleteReason,
        destinationSchool: destinationSchool.trim() || undefined,
        notes: withdrawalNotes.trim() || undefined,
      });
      if (res.success) {
        const outFees = res.data?.outstandingTuitionBalance || 0;
        const outLunch = res.data?.outstandingLunchBalance || 0;
        setDeletionFeedback({
          studentName: studentToDelete.name,
          admNo: studentToDelete.admNo,
          summaryText: `Learner formally withdrawn. Parent access safely updated without deleting user accounts. Outstanding Fee Balance: KES ${outFees.toLocaleString()} | Lunch Balance: KES ${outLunch.toLocaleString()}`,
          clearedDebt: outFees + outLunch,
        });
        onDeleteStudent?.(studentToDelete.id);
        await onRefreshStudents?.();
        setStudentToDelete(null);
      } else {
        alert(res.message || 'Failed to process learner withdrawal');
      }
    } catch (err: any) {
      alert(err.message || 'Error occurred while processing learner withdrawal');
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDeleteStudent = async () => {
    if (!studentToDelete) return;
    setIsDeleting(true);
    try {
      const res = await apiService.deleteStudent(studentToDelete.id, deleteReason);
      if (res.success) {
        const cleared = res.data?.pendingWorkCleared;
        const totalDebt = (cleared?.clearedInvoiceBalances || 0) + (cleared?.clearedLunchBalances || 0);
        setDeletionFeedback({
          studentName: studentToDelete.name,
          admNo: studentToDelete.admNo,
          summaryText: cleared?.summaryText || 'Profile and all linked records moved to archive table.',
          clearedDebt: totalDebt,
        });
        onDeleteStudent?.(studentToDelete.id);
        await onRefreshStudents?.();
        setStudentToDelete(null);
      } else {
        alert(res.message || 'Failed to delete student');
      }
    } catch (err: any) {
      alert(err.message || 'Error occurred while deleting student');
    } finally {
      setIsDeleting(false);
    }
  };

  const standardGrades = ['Playgroup', 'PP1', 'PP2', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9'];
  const studentGrades = Array.from(new Set(students.map((s) => s.grade).filter(Boolean)));
  const combinedGrades = Array.from(new Set([...standardGrades, ...studentGrades]));
  const grades = ['All', ...combinedGrades];
  const ratings = ['All', 'EE', 'ME', 'AE', 'BE'];

  const filtered = filterLearnerDirectory(students, search, selectedGrade, selectedRating, contactFilter);
  const directory = learnerDirectoryPage(filtered, page, pageSize);
  const contactsAvailable = students.filter(hasPrimaryContact).length;
  const filtersActive = Boolean(search || selectedGrade !== 'All' || selectedRating !== 'All' || contactFilter !== 'All');
  const resetFilters = () => { setSearch(''); setSelectedGrade('All'); setSelectedRating('All'); setContactFilter('All'); };
  const openParents = (student: Student | null = null) => { setParentLinkingTargetStudent(student); setIsParentLinkingModalOpen(true); };
  const openArchive = () => onNavigateStandaloneArchive ? onNavigateStandaloneArchive() : setIsArchivedModalOpen(true);
  const togglePageSelection = (checked: boolean) => setSelectedStudentIds(previous => checked
    ? Array.from(new Set([...previous, ...directory.learners.map(student => student.id)]))
    : previous.filter(id => !directory.learners.some(student => student.id === id)));
  const pageSelected = directory.learners.length > 0 && directory.learners.every(student => selectedStudentIds.includes(student.id));
  useEffect(() => {
    if (!isBulkStreamOpen) return;
    let live = true;
    apiService.getClasses(user?.schoolId).then(result => {
      if (!live) return;
      const classes = result.data || [];
      setStreamClasses(classes);
      const selected = students.filter(student => selectedStudentIds.includes(student.id));
      const sameClass = selected.length > 0 && selected.every(student => student.classroomId === selected[0].classroomId);
      setTargetClassId(sameClass ? selected[0].classroomId || '' : '');
    }).catch(() => { if (live) setStreamAssignmentMessage('Could not load classes. Please close and try again.'); });
    return () => { live = false; };
  }, [isBulkStreamOpen, user?.schoolId]);
  useEffect(() => {
    if (!targetClassId) { setStreamOptions([]); setTargetStreamId(''); return; }
    let live = true;
    apiService.getStreamsByClass(targetClassId).then(result => {
      if (live) { setStreamOptions(result.data || []); setTargetStreamId(''); }
    }).catch(() => { if (live) setStreamOptions([]); });
    return () => { live = false; };
  }, [targetClassId]);
  const assignSelectedToStream = async () => {
    const selected = students.filter(student => selectedStudentIds.includes(student.id));
    if (!selected.length || !targetClassId || !targetStreamId) return;
    setIsAssigningStream(true); setStreamAssignmentMessage('');
    let updated = 0;
    try {
      for (const student of selected) {
        const response = await apiService.updateStudent(student.id, { classroomId: targetClassId, streamId: targetStreamId, gradeLevel: streamClasses.find(cls => cls.id === targetClassId)?.gradeLevel });
        if (!response.success) throw new Error(response.message || `Could not update ${student.name}.`);
        updated++;
      }
      setSelectedStudentIds([]); setIsBulkStreamOpen(false);
      await onRefreshStudents?.();
    } catch (error: any) {
      setStreamAssignmentMessage(`${updated} of ${selected.length} learners assigned. ${error.message || 'Some learners could not be updated.'} You can retry the remaining selections.`);
      if (updated) await onRefreshStudents?.();
    } finally { setIsAssigningStream(false); }
  };

  const getRatingBadge = (rating: CBCRubric) => {
    switch (rating) {
      case 'EE':
        return <span className="px-2 py-0.5 rounded bg-success text-white text-xs font-bold">EE · Exceeding</span>;
      case 'ME':
        return <span className="px-2 py-0.5 rounded bg-primary text-white text-xs font-bold">ME · Meeting</span>;
      case 'AE':
        return <span className="px-2 py-0.5 rounded bg-amber-700 text-white text-xs font-bold">AE · Approaching</span>;
      case 'BE':
        return <span className="px-2 py-0.5 rounded bg-error text-white text-xs font-bold">BE · Below</span>;
      default:
        return <span className="text-xs text-on-surface-variant">Not assessed</span>;
    }
  };

  const actionClass = 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-on-surface hover:bg-surface-container-low cursor-pointer';
  const renderActions = (student: Student) => (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => setProfileStudent(student)} aria-label={`View profile for ${student.name}`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs font-bold text-primary hover:bg-primary/10 cursor-pointer whitespace-nowrap">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility</span> Profile
      </button>
      <button type="button" aria-label={`More actions for ${student.name}`} onClick={() => setActionStudent(student)} className="rounded-lg border border-outline-variant/30 p-2 text-on-surface-variant hover:bg-surface-container-low cursor-pointer">
        <span className="material-symbols-outlined block text-[18px]" aria-hidden="true">more_horiz</span>
      </button>
    </div>
  );
  const renderActionMenu = (student: Student) => (
        <div className="mt-4 space-y-1" onClick={event => { if ((event.target as HTMLElement).closest('button')) setActionStudent(null); }}>
          <button type="button" className={actionClass} onClick={() => onViewReportCard(student)}><span className="material-symbols-outlined text-[18px]">article</span>View report card</button>
          <button type="button" className={actionClass} onClick={() => onOpenCBCWithStudent(student)}><span className="material-symbols-outlined text-[18px]">rule</span>Assess learner</button>
          {!isTeacher && <>
            <button type="button" className={actionClass} onClick={() => openParents(student)}><span className="material-symbols-outlined text-[18px]">family_restroom</span>Manage parent / guardian</button>
            <button type="button" className={actionClass} onClick={() => setEditingStudent(student)}><span className="material-symbols-outlined text-[18px]">edit</span>Edit learner details</button>
            <button type="button" className={actionClass} onClick={() => setPromotingStudent(student)}><span className="material-symbols-outlined text-[18px]">upgrade</span>Promote learner</button>
            {isBillingAuthorized && <button type="button" className={actionClass} onClick={() => { setBillingTargetStudent(student); setIsGenerateInvoiceModalOpen(true); }}><span className="material-symbols-outlined text-[18px]">receipt_long</span>Generate invoice</button>}
            {student.feeBalance > 0 && <button type="button" className={actionClass} onClick={() => onOpenMpesaWithStudent(student)}><span className="material-symbols-outlined text-[18px]">point_of_sale</span>Record payment</button>}
            <button type="button" className={`${actionClass} border-t border-outline-variant/30 text-error`} onClick={() => handleOpenDeleteModal(student)}><span className="material-symbols-outlined text-[18px]">person_remove</span>Withdraw / archive learner</button>
          </>}
        </div>
  );
  const renderContact = (student: Student) => (
    <div className="space-y-1">
      <p className="text-sm font-semibold text-on-surface">{student.guardianName && !['N/A', '--'].includes(student.guardianName) ? student.guardianName : 'Primary contact not recorded'}</p>
      {hasPrimaryContact(student) ? <a href={`tel:${student.guardianPhone}`} className="text-xs font-medium text-primary hover:underline">{student.guardianPhone}</a>
        : <span className="inline-flex rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">Phone needed</span>}
      {!!student.emergencyContacts?.length && <button type="button" onClick={() => setProfileStudent(student)} className="block text-xs text-on-surface-variant hover:text-primary hover:underline cursor-pointer">{student.emergencyContacts.length} emergency contact{student.emergencyContacts.length === 1 ? '' : 's'}</button>}
      {!isTeacher && !hasPrimaryContact(student) && <button type="button" onClick={() => openParents(student)} className="block text-xs font-bold text-primary hover:underline cursor-pointer">Add parent / guardian</button>}
    </div>
  );
  const renderFee = (student: Student) => {
    if (isTeacher) return <span className="text-sm font-semibold text-on-surface">{Number(student.attendanceRate || 0).toLocaleString()}% attendance</span>;
    const balance = Number(student.feeBalance || 0);
    const credit = Number(student.creditBalance || 0) || (balance < 0 ? Math.abs(balance) : 0);
    if (balance > 0) return <div><p className="font-bold text-error">KES {balance.toLocaleString()}</p><p className="text-xs text-on-surface-variant">Outstanding</p></div>;
    if (credit > 0) return <div><p className="font-bold text-emerald-700">KES {credit.toLocaleString()}</p><p className="text-xs text-on-surface-variant">Advance credit</p></div>;
    if ((student.totalFee || 0) > 0 || (student.hasInvoices && !student.isUnbilled)) return <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">Fees cleared</span>;
    return <span className="text-xs text-on-surface-variant">Not invoiced</span>;
  };

  return (
    <div className="space-y-6 pb-12">
      <header className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 sm:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-2">School directory</p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-on-surface">Learners &amp; Guardians</h1>
            <p className="mt-2 text-sm text-on-surface-variant">Find a learner, reach their family, and manage their school records.</p>
          </div>
          {!isTeacher && <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => openParents()} className="inline-flex items-center gap-2 rounded-xl border border-outline-variant/40 px-4 py-2.5 text-sm font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer"><span className="material-symbols-outlined text-[18px]">family_restroom</span>Parents &amp; guardians</button>
            <button type="button" onClick={onOpenAdmitModal} className="ui-button ui-button-primary"><span className="material-symbols-outlined text-[18px]">person_add</span>Admit learner</button>
          </div>}
        </div>
        <div className="mt-6 grid grid-cols-2 xl:grid-cols-4 gap-3">
          {[
            { label: 'Learners in directory', value: students.length, icon: 'groups', hint: 'In your current school view' },
            { label: 'Primary phone recorded', value: contactsAvailable, icon: 'contact_phone', hint: 'Families you can reach' },
            { label: 'Missing primary phone', value: students.length - contactsAvailable, icon: 'person_alert', hint: 'Contact details to complete' },
            { label: 'Grades represented', value: studentGrades.length, icon: 'school', hint: 'Across the learner directory' },
          ].map(stat => <div key={stat.label} className="rounded-xl bg-surface-container-low/60 p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-on-surface-variant">{stat.label}</p><span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">{stat.icon}</span></div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-on-surface">{stat.value.toLocaleString()}</p><p className="mt-1 text-[11px] text-on-surface-variant">{stat.hint}</p>
          </div>)}
        </div>
      </header>

      {!isTeacher && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-4 py-3">
        <p className="text-xs text-on-surface-variant"><span className="font-semibold text-on-surface">Directory tools</span> · Manage families, progression and billing</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openArchive} className="rounded-lg px-3 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-low cursor-pointer">Archived learners</button>
          <details className="relative"><summary className="list-none inline-flex items-center gap-1 rounded-lg border border-outline-variant/30 px-3 py-2 text-xs font-semibold text-primary cursor-pointer [&::-webkit-details-marker]:hidden">Manage directory<span className="material-symbols-outlined text-[16px]">expand_more</span></summary>
            <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-2 shadow-xl" onClick={event => { const details = event.currentTarget.closest('details'); if ((event.target as HTMLElement).closest('button')) details?.removeAttribute('open'); }}>
              <button type="button" className={actionClass} onClick={() => setIsBulkPromoteOpen(true)}>Promote {selectedStudentIds.length ? `selected (${selectedStudentIds.length})` : 'filtered learners'}</button>
              {canBulkAssignStreams && <button type="button" disabled={!selectedStudentIds.length} className={`${actionClass} disabled:opacity-50`} onClick={() => { setStreamAssignmentMessage(''); setIsBulkStreamOpen(true); }}>Assign selected to a stream</button>}
              {isBillingAuthorized && <>
                <button type="button" className={actionClass} onClick={() => { setBillingTargetStudent(null); setIsGenerateInvoiceModalOpen(true); }}>Generate term invoices</button>
                <button type="button" className={actionClass} disabled={isSyncingFees} onClick={handleSyncFeeBalances}>{isSyncingFees ? 'Syncing balances…' : 'Sync fee balances'}</button>
              </>}
            </div>
          </details>
        </div>
      </div>}

      {/* Deletion & Archiving Feedback Banner */}
      {deletionFeedback && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 shadow-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-[24px] text-primary shrink-0 mt-0.5">
              archive
            </span>
            <div>
              <h4 className="font-bold text-sm">
                Learner {deletionFeedback.studentName} (Adm #{deletionFeedback.admNo}) Moved to Archive Table
              </h4>
              <p className="text-xs text-emerald-800 mt-0.5">
                {deletionFeedback.summaryText}
              </p>
              {deletionFeedback.clearedDebt > 0 && (
                <span className="inline-block mt-1 text-xs font-semibold bg-emerald-100/90 text-emerald-900 px-2 py-0.5 rounded-md border border-emerald-200">
                  KES {deletionFeedback.clearedDebt.toLocaleString()} Pending Debt Cleared
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (onNavigateStandaloneArchive) {
                  onNavigateStandaloneArchive();
                } else {
                  setIsArchivedModalOpen(true);
                }
                setDeletionFeedback(null);
              }}
              className="text-xs font-semibold px-2.5 py-1.5 bg-primary hover:bg-primary-container text-white rounded-lg cursor-pointer transition-colors"
            >
              Open Archive Table
            </button>
            <button aria-label="Dismiss notification" title="Dismiss notification"
              type="button"
              onClick={() => setDeletionFeedback(null)}
              className="text-primary hover:text-on-primary-fixed p-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>
      )}

      {/* Sync Fee Balances Feedback Banner */}
      {syncFeedback && (
        <div
          className={`p-3.5 rounded-xl flex items-center justify-between text-xs font-medium border shadow-xs transition-all ${
            syncFeedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-800 border-red-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[18px]">
              {syncFeedback.type === 'success' ? 'check_circle' : 'error'}
            </span>
            <span>{syncFeedback.message}</span>
          </div>
          <button aria-label="Dismiss notification" title="Dismiss notification"
            type="button"
            onClick={() => setSyncFeedback(null)}
            className="text-on-surface-variant hover:text-on-surface cursor-pointer p-1 rounded-md"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      <section aria-label="Learner directory" className="space-y-4">
        <div className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-on-surface">Learner register <span className="ml-2 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{filtered.length.toLocaleString()}</span></h2>
            {filtersActive && <button type="button" onClick={resetFilters} className="text-xs font-bold text-primary hover:underline cursor-pointer">Clear filters</button>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[minmax(240px,2fr)_1fr_1fr_1fr] gap-3">
            <label className="block text-xs font-semibold text-on-surface-variant">Find a learner or family
              <div className="relative mt-1.5"><span className="material-symbols-outlined absolute left-3 top-3 text-[18px]" aria-hidden="true">search</span>
                <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, admission number or phone" className="w-full rounded-xl border border-outline-variant/40 bg-surface py-2.5 pl-10 pr-3 text-sm text-on-surface focus:outline-primary" />
              </div>
            </label>
            <label className="block text-xs font-semibold text-on-surface-variant">Grade
              <select value={selectedGrade} onChange={event => setSelectedGrade(event.target.value)} className="mt-1.5 w-full rounded-xl border border-outline-variant/40 bg-surface px-3 py-2.5 text-sm text-on-surface focus:outline-primary">{grades.map(grade => <option key={grade} value={grade}>{grade === 'All' ? 'All grades' : grade}</option>)}</select>
            </label>
            <label className="block text-xs font-semibold text-on-surface-variant">Assessment
              <select value={selectedRating} onChange={event => setSelectedRating(event.target.value)} className="mt-1.5 w-full rounded-xl border border-outline-variant/40 bg-surface px-3 py-2.5 text-sm text-on-surface focus:outline-primary">{ratings.map(rating => <option key={rating} value={rating}>{rating === 'All' ? 'All rubric levels' : rating}</option>)}</select>
            </label>
            <label className="block text-xs font-semibold text-on-surface-variant">Primary contact
              <select value={contactFilter} onChange={event => setContactFilter(event.target.value)} className="mt-1.5 w-full rounded-xl border border-outline-variant/40 bg-surface px-3 py-2.5 text-sm text-on-surface focus:outline-primary"><option value="All">All contact details</option><option value="Available">Phone recorded</option><option value="Missing">Phone missing</option></select>
            </label>
          </div>
        </div>

        {!isTeacher && selectedStudentIds.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-primary">
          <p><strong>{selectedStudentIds.length}</strong> learner{selectedStudentIds.length === 1 ? '' : 's'} selected across the directory</p>
          <div className="flex flex-wrap gap-4">{canBulkAssignStreams && <button type="button" onClick={() => { setStreamAssignmentMessage(''); setIsBulkStreamOpen(true); }} className="font-bold hover:underline cursor-pointer">Assign to stream</button>}<button type="button" onClick={() => setIsBulkPromoteOpen(true)} className="font-bold hover:underline cursor-pointer">Promote selected</button><button type="button" onClick={() => setSelectedStudentIds([])} className="hover:underline cursor-pointer">Clear selection</button></div>
        </div>}

        {!students.length && (loading || loadError) ? <div role="status" className="rounded-2xl border border-outline-variant bg-white px-6 py-12 text-center"><span className="material-symbols-outlined text-4xl text-success" aria-hidden="true">{loading ? 'progress_activity' : 'cloud_off'}</span><h3 className="mt-3 text-lg font-bold">{loading ? 'Loading your learner register…' : 'Learner records are unavailable'}</h3><p className="mt-2 text-sm text-on-surface-variant">{loading ? 'Retrieving the learners you have permission to view.' : 'Use Retry learners above to reconnect. Existing school records have not been removed.'}</p></div> : !filtered.length ? <div className="rounded-2xl border border-dashed border-outline-variant/50 bg-surface-container-lowest px-6 py-16 text-center">
          <span className="material-symbols-outlined text-4xl text-primary/60" aria-hidden="true">person_search</span>
          <h3 className="mt-3 text-lg font-bold text-on-surface">{students.length ? 'No learners match your filters' : 'Your learner directory is empty'}</h3>
          <p className="mt-2 text-sm text-on-surface-variant">{students.length ? 'Try another name, grade or contact filter.' : isTeacher ? 'Learners assigned to your classes will appear here.' : 'Admit your first learner to start building the school directory.'}</p>
          <button type="button" onClick={students.length ? resetFilters : isTeacher ? onRefreshStudents : onOpenAdmitModal} className="ui-button ui-button-primary mt-5">{students.length ? 'Clear filters' : isTeacher ? 'Refresh directory' : 'Admit learner'}</button>
        </div> : <>
          <div className="hidden lg:block rounded-2xl border border-outline-variant/30 bg-surface-container-lowest overflow-hidden">
            <ResponsiveTable className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-sm">
                <caption className="sr-only">Learner register with class, primary contact, assessment and {isTeacher ? 'attendance' : 'fee status'}</caption>
                <thead className="bg-surface-container-low text-xs text-on-surface-variant border-b border-outline-variant/30">
                  <tr>
                    {!isTeacher && <th scope="col" className="p-4 w-10"><input type="checkbox" aria-label="Select learners on this page" checked={pageSelected} onChange={event => togglePageSelection(event.target.checked)} className="rounded accent-primary cursor-pointer" /></th>}
                    <th scope="col" className="p-4">Learner</th><th scope="col" className="p-4">Class</th><th scope="col" className="p-4">Parent / guardian</th><th scope="col" className="p-4">Assessment</th><th scope="col" className="p-4">{isTeacher ? 'Attendance' : 'Fee status'}</th><th scope="col" className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {directory.learners.map(student => <tr key={student.id} className={selectedStudentIds.includes(student.id) ? 'bg-primary/5' : 'hover:bg-surface-container-low/50'}>
                    {!isTeacher && <td className="p-4"><input type="checkbox" aria-label={`Select ${student.name}`} checked={selectedStudentIds.includes(student.id)} onChange={event => setSelectedStudentIds(previous => event.target.checked ? Array.from(new Set([...previous, student.id])) : previous.filter(id => id !== student.id))} className="rounded accent-primary cursor-pointer" /></td>}
                    <td className="p-4"><div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary/10 text-xs font-bold text-primary" aria-hidden="true">{student.profilePhotoUrl ? <img src={student.profilePhotoUrl} alt="" className="h-full w-full object-cover" /> : (student.name || 'Learner').split(/\s+/).slice(0, 2).map(name => name[0]).join('')}</div>
                      <div><button type="button" onClick={() => setProfileStudent(student)} className="text-left font-bold text-on-surface hover:text-primary hover:underline cursor-pointer">{student.name || 'Unnamed learner'}</button><p className="mt-1 text-xs text-on-surface-variant">Adm {student.admNo || student.admissionNumber || '—'}</p>{student.upi && !['N/A', '--'].includes(student.upi) && <p className="mt-1 text-[11px] text-on-surface-variant">UPI {student.upi}</p>}{student.nemis && !['N/A', '--', student.upi].includes(student.nemis) && <p className="mt-1 text-[11px] text-on-surface-variant">NEMIS {student.nemis}</p>}{student.specialNeeds?.includes('Article 54') && <span className="mt-1 inline-block rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary" title={student.specialNeeds}>Learning support</span>}</div>
                    </div></td>
                    <td className="p-4"><p className="font-semibold text-on-surface">{student.grade || 'Unassigned'}</p><p className="mt-1 text-xs text-on-surface-variant">{student.stream || 'No stream'}</p></td>
                    <td className="p-4">{renderContact(student)}</td><td className="p-4">{getRatingBadge(student.CBCRating)}</td><td className="p-4">{renderFee(student)}</td><td className="p-4"><div className="flex justify-end">{renderActions(student)}</div></td>
                  </tr>)}
                </tbody>
              </table>
            </ResponsiveTable>
          </div>
          <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-3">
            {!isTeacher && <label className="md:col-span-2 flex items-center gap-2 text-xs text-on-surface-variant"><input type="checkbox" checked={pageSelected} onChange={event => togglePageSelection(event.target.checked)} className="accent-primary" />Select learners on this page</label>}
            {directory.learners.map(student => <article key={student.id} className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-4 space-y-4">
              <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-on-surface">{student.name || 'Unnamed learner'}</h3><p className="mt-1 text-xs text-on-surface-variant">Adm {student.admNo || student.admissionNumber || '—'} · {student.grade || 'Unassigned'}{student.stream ? ` · ${student.stream}` : ''}</p></div>
                {!isTeacher && <input type="checkbox" aria-label={`Select ${student.name}`} checked={selectedStudentIds.includes(student.id)} onChange={event => setSelectedStudentIds(previous => event.target.checked ? Array.from(new Set([...previous, student.id])) : previous.filter(id => id !== student.id))} className="mt-1 accent-primary" />}
              </div>
              <div className="border-y border-outline-variant/20 py-3"><p className="mb-1 text-[11px] uppercase tracking-wide text-on-surface-variant">Parent / guardian</p>{renderContact(student)}</div>
              <div className="flex items-center justify-between gap-3">{getRatingBadge(student.CBCRating)}{renderFee(student)}</div>
              {renderActions(student)}
            </article>)}
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-on-surface-variant">
            <p role="status">Showing {directory.start + 1}–{Math.min(directory.start + pageSize, filtered.length)} of {filtered.length.toLocaleString()} learners</p>
            <div className="flex flex-wrap items-center gap-3"><label>Per page <select value={pageSize} onChange={event => setPageSize(Number(event.target.value))} className="ml-1 rounded-lg border border-outline-variant/30 bg-surface-container-lowest px-2 py-2 text-on-surface">{[20, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}</select></label><button type="button" disabled={directory.page === 1} onClick={() => setPage(directory.page - 1)} className="rounded-lg border border-outline-variant/30 px-3 py-2 text-on-surface disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">Previous</button><span>{directory.page} / {directory.pages}</span><button type="button" disabled={directory.page === directory.pages} onClick={() => setPage(directory.page + 1)} className="rounded-lg border border-outline-variant/30 px-3 py-2 text-on-surface disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed">Next</button></div>
          </div>
        </>}
      </section>

      {actionStudent && <dialog ref={element => { if (element && !element.open) element.showModal(); }} onCancel={() => setActionStudent(null)} aria-labelledby="learner-actions-title" className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm max-h-[85vh] overflow-y-auto rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 text-on-surface shadow-xl backdrop:bg-black/50">
        <div className="flex items-start justify-between gap-3"><div><h2 id="learner-actions-title" className="text-lg font-bold">Learner actions</h2><p className="mt-1 text-xs text-on-surface-variant">{actionStudent.name} · Adm {actionStudent.admNo || actionStudent.admissionNumber}</p></div><button type="button" onClick={() => setActionStudent(null)} aria-label="Close learner actions" className="rounded-lg p-1 hover:bg-surface-container-low cursor-pointer"><span className="material-symbols-outlined block">close</span></button></div>
        {renderActionMenu(actionStudent)}
      </dialog>}

      {/* Partial Learner Details Modal */}
      <LearnerProfileModal
        isOpen={!!profileStudent}
        student={profileStudent}
        onClose={() => setProfileStudent(null)}
        onGradeStudent={(st) => {
          setProfileStudent(null);
          onOpenCBCWithStudent(st);
        }}
        onManageParents={(st) => {
          setProfileStudent(null);
          setParentLinkingTargetStudent(st);
          setIsParentLinkingModalOpen(true);
        }}
      />

      {/* Edit Learner & Link Guardian Modal (Admin Only) */}
      <EditStudentModal
        isOpen={!!editingStudent}
        student={editingStudent}
        onClose={() => setEditingStudent(null)}
        onStudentUpdated={(updated) => {
          if ((updated as any).archived) {
            onDeleteStudent?.(updated.id);
            onRefreshStudents?.();
          } else onUpdateStudent?.(updated);
          setEditingStudent(null);
        }}
      />

      {/* Promote Learner Modal (Single) */}
      <PromoteStudentModal
        isOpen={!!promotingStudent}
        student={promotingStudent}
        onClose={() => setPromotingStudent(null)}
        onPromoted={async () => {
          setPromotingStudent(null);
          await onRefreshStudents?.();
        }}
      />

      {isBulkStreamOpen && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="bulk-stream-title">
        <div className="w-full max-w-lg rounded-2xl bg-surface-container-lowest p-5 shadow-2xl sm:p-6">
          <div className="flex items-start justify-between gap-3"><div><h2 id="bulk-stream-title" className="text-lg font-bold text-on-surface">Assign learners to a stream</h2><p className="mt-1 text-sm text-on-surface-variant">Move {selectedStudentIds.length} selected learner{selectedStudentIds.length === 1 ? '' : 's'} together.</p></div><button type="button" onClick={() => setIsBulkStreamOpen(false)} className="rounded-lg p-2 hover:bg-surface-container-low" aria-label="Close">✕</button></div>
          <label className="mt-5 block text-sm font-semibold text-on-surface">Class<select value={targetClassId} onChange={event => setTargetClassId(event.target.value)} className="mt-1.5 w-full rounded-xl border border-outline-variant/40 bg-surface px-3 py-2.5"><option value="">Choose a class</option>{streamClasses.map(cls => <option key={cls.id} value={cls.id}>{cls.name} · {cls.gradeLevel}</option>)}</select></label>
          <label className="mt-3 block text-sm font-semibold text-on-surface">Destination stream<select value={targetStreamId} onChange={event => setTargetStreamId(event.target.value)} disabled={!targetClassId} className="mt-1.5 w-full rounded-xl border border-outline-variant/40 bg-surface px-3 py-2.5 disabled:opacity-50"><option value="">Choose a stream</option>{streamOptions.map(stream => <option key={stream.id} value={stream.id}>{stream.name}</option>)}</select></label>
          {streamAssignmentMessage && <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{streamAssignmentMessage}</p>}
          <p className="mt-3 text-xs text-on-surface-variant">Selected learners will be moved to the chosen class and stream.</p>
          <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setIsBulkStreamOpen(false)} className="rounded-lg px-4 py-2 text-sm font-semibold hover:bg-surface-container-low">Cancel</button><button type="button" disabled={!targetClassId || !targetStreamId || isAssigningStream} onClick={assignSelectedToStream} className="ui-button ui-button-primary disabled:opacity-50">{isAssigningStream ? 'Assigning…' : `Assign ${selectedStudentIds.length} learners`}</button></div>
        </div>
      </div>}

      {/* Bulk Promote Learners Modal */}
      <PromoteStudentModal
        isOpen={isBulkPromoteOpen}
        selectedStudents={
          selectedStudentIds.length > 0
            ? students.filter((s) => selectedStudentIds.includes(s.id))
            : (selectedGrade !== 'All' ? filtered : filtered)
        }
        onClose={() => setIsBulkPromoteOpen(false)}
        onPromoted={async () => {
          setIsBulkPromoteOpen(false);
          setSelectedStudentIds([]);
          await onRefreshStudents?.();
        }}
      />

      {/* Archived / Deleted Students Table Modal */}
      <ArchivedStudentsModal
        isOpen={isArchivedModalOpen}
        onClose={() => setIsArchivedModalOpen(false)}
        onStudentRestored={async () => {
          await onRefreshStudents?.();
        }}
      />

      {/* Parent-to-Learner Linking & Directory Modal */}
      <ParentLinkingModal
        isOpen={isParentLinkingModalOpen}
        onClose={() => {
          setIsParentLinkingModalOpen(false);
          setParentLinkingTargetStudent(null);
        }}
        preSelectedStudent={parentLinkingTargetStudent}
        onLinksUpdated={async () => {
          await onRefreshStudents?.();
        }}
      />

      {/* Learner Withdrawal or Archive & Delete Modal */}
      {studentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-surface-container-lowest rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-outline-variant/30 animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-primary text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[24px]">
                  {exitActionType === 'withdraw' ? 'person_remove' : 'archive'}
                </span>
                <h3 className="font-bold text-base">
                  {exitActionType === 'withdraw' ? 'Withdraw Learner' : 'Archive & Delete Learner'}
                </h3>
              </div>
              <button aria-label="Close" title="Close"
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm">
              {/* Action Type Toggle */}
              <div className="flex rounded-xl bg-surface-container-low p-1 border border-outline-variant/30">
                <button
                  type="button"
                  onClick={() => setExitActionType('withdraw')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    exitActionType === 'withdraw'
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Formal Withdrawal
                </button>
                <button
                  type="button"
                  onClick={() => setExitActionType('delete')}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    exitActionType === 'delete'
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Full Archive & Delete
                </button>
              </div>

              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-950">
                <p className="font-semibold text-sm">
                  {studentToDelete.name} (Adm #{studentToDelete.admNo})
                </p>
                <p className="text-xs text-rose-800 mt-1">
                  Grade: {studentToDelete.grade} {studentToDelete.stream}
                </p>
              </div>

              {exitActionType === 'withdraw' ? (
                <div className="space-y-3">
                  <div className="text-on-surface-variant space-y-1 text-xs">
                    <p className="font-semibold text-on-surface">Formal Learner Withdrawal Workflow:</p>
                    <ul className="space-y-0.5 list-disc list-inside text-[11px]">
                      <li>Status will be updated to <strong className="text-on-surface">WITHDRAWN</strong>.</li>
                      <li>Parent access safely unlinked; staff accounts (e.g. teachers/headteachers) and other active children remain 100% active.</li>
                      <li>Outstanding fee and lunch balances computed and preserved on record.</li>
                    </ul>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-on-surface mb-1">
                        Withdrawal Date <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={withdrawalDate}
                        onChange={(e) => setWithdrawalDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-surface-container-low border border-outline-variant/40 rounded-xl text-xs font-data-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-on-surface mb-1">
                        Destination School
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Nairobi Primary"
                        value={destinationSchool}
                        onChange={(e) => setDestinationSchool(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-surface-container-low border border-outline-variant/40 rounded-xl text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface mb-1">
                      Reason for Withdrawal <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={deleteReason}
                      onChange={(e) => setDeleteReason(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-surface-container-low border border-outline-variant/40 rounded-xl text-xs"
                    >
                      <option value="Transferred to another institution">Transferred to another institution</option>
                      <option value="Family relocation">Family relocation</option>
                      <option value="Financial / Fee challenges">Financial / Fee challenges</option>
                      <option value="Graduated / Course completed">Graduated / Course completed</option>
                      <option value="Medical reasons">Medical reasons</option>
                      <option value="Other">Other reason</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-on-surface mb-1">
                      Additional Remarks / Notes
                    </label>
                    <input
                      type="text"
                      placeholder="Optional notes..."
                      value={withdrawalNotes}
                      onChange={(e) => setWithdrawalNotes(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-surface-container-low border border-outline-variant/40 rounded-xl text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-on-surface-variant space-y-1 text-xs">
                    <p className="font-medium text-on-surface">When this learner is deleted:</p>
                    <ul className="space-y-0.5 list-disc list-inside text-[11px]">
                      <li>Record will be placed in the dedicated <strong className="text-on-surface">deleted_students</strong> table.</li>
                      <li>Everything linked (invoices, payments, CBE assessments, attendance) preserved in archive.</li>
                      <li>Guardians safely unlinked without deleting dual-role accounts.</li>
                    </ul>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-on-surface mb-1">
                      Reason for Deletion (Archive Table):
                    </label>
                    <input
                      type="text"
                      value={deleteReason}
                      onChange={(e) => setDeleteReason(e.target.value)}
                      placeholder="e.g. Transferred to another school, Relocated..."
                      className="w-full px-3 py-2 bg-surface-container-low border border-outline-variant/40 rounded-xl text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-outline-variant/20">
                <button
                  type="button"
                  onClick={() => setStudentToDelete(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 bg-surface-container-high hover:bg-surface-container border border-outline-variant/30 text-on-surface rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={exitActionType === 'withdraw' ? confirmWithdrawStudent : confirmDeleteStudent}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-container text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <span className={`material-symbols-outlined text-[16px] ${isDeleting ? 'animate-spin' : ''}`}>
                    {isDeleting ? 'progress_activity' : exitActionType === 'withdraw' ? 'person_remove' : 'archive'}
                  </span>
                  <span>
                    {isDeleting
                      ? 'Processing...'
                      : exitActionType === 'withdraw'
                      ? 'Confirm Formal Withdrawal'
                      : 'Archive & Delete'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk & Individual Invoice Generator Modal */}
      <GenerateInvoicesModal
        isOpen={isGenerateInvoiceModalOpen}
        onClose={() => {
          setIsGenerateInvoiceModalOpen(false);
          setBillingTargetStudent(null);
        }}
        onInvoicesGenerated={() => {
          if (onRefreshStudents) onRefreshStudents();
        }}
        targetStudent={billingTargetStudent}
        students={students}
      />

    </div>
  );
};
