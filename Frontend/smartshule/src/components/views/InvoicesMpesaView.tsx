import {ResponsiveTable} from '../common/ResponsiveData';
import {printSchoolDocument} from '../../utils/documents/printSchoolDocument';
import React, { useState, useEffect } from 'react';
import { FeeTransaction, Student, StudentInvoice, FinanceSummaryData, UserRole } from '../../types';
import { GenerateInvoicesModal } from '../modals/GenerateInvoicesModal';
import { RecordPaymentModal } from '../modals/RecordPaymentModal';
import { ForwardPaymentModal } from '../modals/ForwardPaymentModal';
import { InvoiceDetailsModal } from '../modals/InvoiceDetailsModal';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

interface InvoicesMpesaViewProps {
  transactions: FeeTransaction[];
  totalCollected: number;
  students?: Student[];
  onOpenMpesaModal?: () => void;
  onPaymentAdded?: (payment: any) => void;
  onNavigateTab?: (tab: any) => void;
}

export const InvoicesMpesaView: React.FC<InvoicesMpesaViewProps> = ({
  transactions: propTransactions,
  totalCollected: propTotalCollected,
  students = [],
  onOpenMpesaModal,
  onNavigateTab,
}) => {
  const { user, activeViewMode, isStaffWithChildren } = useAuth();
  const effectiveRole = activeViewMode === 'CURRICULUM_TEACHER' && user?.additionalRoles?.includes(UserRole.CURRICULUM_TEACHER) ? UserRole.CURRICULUM_TEACHER : activeViewMode === 'TEACHER' && user?.role === UserRole.HEAD_TEACHER ? UserRole.TEACHER : (isStaffWithChildren && activeViewMode === 'PARENT') ? UserRole.PARENT : user?.role;
  const isGuardian = effectiveRole === UserRole.GUARDIAN || effectiveRole === UserRole.PARENT;

  const [parentReceipts, setParentReceipts] = useState<{ userId?: string; transactions: FeeTransaction[] }>({ transactions: [] });
  const [invoices, setInvoices] = useState<StudentInvoice[]>([]);
  const [financeSummary, setFinanceSummary] = useState<FinanceSummaryData | null>(null);
  const [school, setSchool] = useState<any>(null);
  const [activeSubTab, setActiveSubTab] = useState<'invoices' | 'transactions' | 'forwarded'>('invoices');
  const [forwardedTxs, setForwardedTxs] = useState<any[]>([]);
  const [isForwardPaymentOpen, setIsForwardPaymentOpen] = useState(false);
  const [isVerifyingId, setIsVerifyingId] = useState<string | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'CASH' | 'BANK_DEPOSIT' | 'MPESA' | 'CHEQUE'>('ALL');
  const [loading, setLoading] = useState(true);

  // Individual Invoicing & Details modal
  const [selectedInvoiceForDetails, setSelectedInvoiceForDetails] = useState<StudentInvoice | null>(null);
  const [isInvoiceDetailsOpen, setIsInvoiceDetailsOpen] = useState(false);
  const [recordPayInitialMode, setRecordPayInitialMode] = useState<'PAYMENT' | 'ARREARS' | 'INVOICE'>('PAYMENT');
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'ALL' | 'DRAFT' | 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED'>('ALL');
  const [invoiceGradeFilter, setInvoiceGradeFilter] = useState('ALL');

  // Hanging Invoice Deletion state
  const canManageInvoices = !isGuardian && [UserRole.SUPER_ADMIN,UserRole.ADMIN,UserRole.SCHOOL_ADMIN,UserRole.BURSAR,UserRole.ACCOUNTANT].includes(effectiveRole as UserRole);
  const [invoiceToDelete, setInvoiceToDelete] = useState<StudentInvoice | null>(null);
  const [isDeletingInvoice, setIsDeletingInvoice] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);

  // Helper to determine if an invoice is hanging (unsettled with 0 payments)
  const isHangingInvoice = (inv: StudentInvoice): boolean => {
    const paid = Number(inv.amountPaid) || 0;
    return paid === 0 && inv.status !== 'PAID' && inv.status !== 'PARTIALLY_PAID';
  };

  const handleDeleteInvoice = async () => {
    if (!invoiceToDelete) return;
    setIsDeletingInvoice(true);
    setDeleteError(null);
    try {
      const res = await apiService.deleteInvoice(invoiceToDelete.id);
      if (res?.success === false) {
        throw new Error(res.message || 'Failed to delete invoice');
      }
      setDeleteSuccess(`Invoice #${invoiceToDelete.invoiceNumber} deleted successfully.`);
      setInvoices((prev) => prev.filter((i) => i.id !== invoiceToDelete.id));
      setInvoiceToDelete(null);
      loadData();
      setTimeout(() => setDeleteSuccess(null), 4000);
    } catch (err: any) {
      console.error('Delete invoice error:', err);
      setDeleteError(err?.message || 'Failed to delete invoice. Please try again.');
    } finally {
      setIsDeletingInvoice(false);
    }
  };

  // Modals
  const [isGenInvoicesOpen, setIsGenInvoicesOpen] = useState(false);
  const [isRecordPayOpen, setIsRecordPayOpen] = useState(false);
  const [selectedInvoiceForPay, setSelectedInvoiceForPay] = useState<StudentInvoice | undefined>(undefined);
  const [selectedStudentForPay, setSelectedStudentForPay] = useState<Student | undefined>(undefined);
  const [selectedTx, setSelectedTx] = useState<any | null>(null);

  const loadParentReceipts = async (isCancelled: () => boolean) => {
    setParentReceipts({ userId: user?.id, transactions: [] });
    setSelectedTx(null);
    if (!isGuardian) return;
    try {
      const portal = await apiService.getGuardianPortalData();
      const childIds: string[] = (portal.data?.children || []).map((child: any) => child.id);
      const responses = await Promise.all(childIds.map(id => apiService.getPayments(undefined, id)));
      const payments = responses.flatMap(response => response.data || [])
        .filter(payment => childIds.includes(payment.studentId));
      if (isCancelled()) return;
      setParentReceipts({ userId: user?.id, transactions: payments.map((payment: any) => ({
        ...payment,
        ref: payment.receiptNumber || payment.transactionReference || payment.id,
        studentName: payment.studentName || 'Learner',
        admNo: payment.admissionNumber || '',
        grade: payment.gradeLevel || '',
        channel: payment.paymentMethod === 'CASH' ? 'Cash Office'
          : payment.paymentMethod === 'MPESA' ? 'M-Pesa Express'
          : payment.paymentMethod === 'BANK_DEPOSIT' ? 'Bank Deposit'
          : payment.paymentMethod === 'CHEQUE' ? "Banker's Cheque" : 'Bank Wire / EFT',
        status: payment.status === 'COMPLETED' ? 'Settled' : payment.status,
      })) });
    } catch (err) {
      console.error('Failed to load child receipts:', err);
    }
  };

  useEffect(() => {
    let cancelled = false;
    loadParentReceipts(() => cancelled);
    return () => { cancelled = true; };
  }, [user?.id, isGuardian]);

  const loadData = async (isCancelled: () => boolean = () => false) => {
    setLoading(true);
    try {
      // Keep a UI-side deny-list as a final safety net when switching from a
      // staff session to Parent View. The API is still authoritative and
      // scopes this request server-side, but stale/wrong-role responses must
      // never be rendered in the parent invoice table.
      const parentPortal = isGuardian ? await apiService.getGuardianPortalData().catch(() => null) : null;
      const linkedChildIds = isGuardian
        ? new Set((parentPortal?.data?.children || []).map((child: any) => child.id).filter(Boolean))
        : null;
      const [invRes, summaryRes, schoolRes, fwdRes] = await Promise.all([
        apiService.getInvoices().catch(() => null),
        apiService.getFinanceSummary().catch(() => null),
        apiService.getSchool().catch(() => null),
        apiService.getForwardedTransactions().catch(() => null),
      ]);

      if(isCancelled())return;
      if (invRes?.data && Array.isArray(invRes.data)) {
        setInvoices(linkedChildIds ? invRes.data.filter((invoice: any) => linkedChildIds.has(invoice.studentId)) : invRes.data);
      }
      if (summaryRes?.data) {
        setFinanceSummary(summaryRes.data);
      }
      if (schoolRes?.data) {
        setSchool(schoolRes.data);
      }
      if (fwdRes?.data && Array.isArray(fwdRes.data)) {
        setForwardedTxs(fwdRes.data);
      }
    } catch (err) {
      console.error('Failed to load finance data:', err);
    } finally {
      if(!isCancelled())setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled=false;
    setInvoices([]);setFinanceSummary(null);setForwardedTxs([]);setSelectedTx(null);
    setIsRecordPayOpen(false);setIsGenInvoicesOpen(false);setIsInvoiceDetailsOpen(false);
    void loadData(()=>cancelled);
    return()=>{cancelled=true;};
  }, [user?.id,isGuardian]);

  const handlePayInvoice = (inv: StudentInvoice) => {
    setSelectedInvoiceForPay(inv);
    const linkedStudent = students.find((s) => s.id === inv.studentId);
    setSelectedStudentForPay(linkedStudent);
    if (isGuardian) {
      setIsForwardPaymentOpen(true);
    } else {
      setIsRecordPayOpen(true);
    }
  };

  const handleGeneralPayment = () => {
    setSelectedInvoiceForPay(undefined);
    setSelectedStudentForPay(students[0]);
    if (isGuardian) {
      setIsForwardPaymentOpen(true);
    } else {
      setIsRecordPayOpen(true);
    }
  };

  const handleVerifyForwarded = async (paymentId: string, action: 'APPROVE' | 'REJECT') => {
    setIsVerifyingId(paymentId);
    setVerifyMsg(null);
    try {
      const res = await apiService.verifyForwardedPayment(paymentId, { action });
      if (res.success) {
        setVerifyMsg({
          type: 'success',
          text: action === 'APPROVE'
            ? `Transaction verified and credited to fee ledger. Receipt #${res.data?.receiptNumber || res.receiptNumber || 'generated'}.`
            : 'Forwarded transaction rejected.'
        });
        loadData();
      } else {
        setVerifyMsg({ type: 'error', text: res.message || 'Verification failed.' });
      }
    } catch (err: any) {
      setVerifyMsg({ type: 'error', text: err?.message || 'Verification failed. Please try again.' });
    } finally {
      setIsVerifyingId(null);
      setTimeout(() => setVerifyMsg(null), 6000);
    }
  };

  const totalInvoiced = financeSummary?.totalInvoiced || invoices.reduce((acc, inv) => acc + (inv.amountPayable || 0), 0);
  const totalPaid = financeSummary?.totalCollected || propTotalCollected || invoices.reduce((acc, inv) => acc + (inv.amountPaid || 0), 0);
  const totalBalance = financeSummary?.totalOutstanding || Math.max(0, totalInvoiced - totalPaid);
  const collectionRate = financeSummary?.collectionRatePercentage || (totalInvoiced > 0 ? Math.round((totalPaid / totalInvoiced) * 100) : 0);

  const transactions = isGuardian
    ? (parentReceipts.userId === user?.id ? parentReceipts.transactions : [])
    : propTransactions;
  const filteredTransactions = transactions.filter((tx) => {
    if (channelFilter === 'ALL') return true;
    const ch = (tx.channel || '').toUpperCase();
    if (channelFilter === 'CASH') return ch.includes('CASH');
    if (channelFilter === 'BANK_DEPOSIT') return ch.includes('DEPOSIT') || ch.includes('SLIP');
    if (channelFilter === 'MPESA') return ch.includes('MPESA') || ch.includes('M-PESA') || ch.includes('KCB BUNI') || ch.includes('PAYBILL');
    if (channelFilter === 'CHEQUE') return ch.includes('CHEQUE') || ch.includes('WIRE') || ch.includes('TRANSFER');
    return true;
  });

  const filteredInvoices = invoices.filter((inv) => {
    const student = students.find((s) => s.id === inv.studentId);
    const studentName = student?.name || inv.studentName || '';
    const admNo = student?.admNo || inv.admissionNumber || '';
    const invNo = inv.invoiceNumber || '';
    const q = invoiceSearchQuery.toLowerCase().trim();

    const matchesSearch = !q ||
      studentName.toLowerCase().includes(q) ||
      admNo.toLowerCase().includes(q) ||
      invNo.toLowerCase().includes(q) ||
      (inv.title && inv.title.toLowerCase().includes(q));

    const matchesStatus = invoiceStatusFilter === 'ALL' || inv.status === invoiceStatusFilter;
    const matchesGrade = invoiceGradeFilter === 'ALL' || (student?.grade || inv.gradeLevel) === invoiceGradeFilter;

    return matchesSearch && matchesStatus && matchesGrade;
  });

  const getInvoiceStatusBadge = (status: string) => {
    switch (status) {
      case 'PAID':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">PAID</span>;
      case 'PARTIALLY_PAID':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">PARTIALLY PAID</span>;
      case 'UNPAID':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-900 border border-rose-200">UNPAID</span>;
      case 'DRAFT':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-container text-slate-800 border border-slate-300">DRAFT</span>;
      case 'CANCELLED':
      case 'VOIDED':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-container-low text-gray-500 line-through border border-gray-300">CANCELLED</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary-fixed text-on-primary-fixed border border-primary">{status}</span>;
    }
  };

  return (
    <div className="space-y-6 pb-12 font-body">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-label-md text-label-md text-on-surface-variant">
            <span>Home</span>
            <span>/</span>
            <span>Finance & Billing</span>
            <span>/</span>
            <span className="text-primary font-semibold">
              {isGuardian ? 'My Child Fees & Forwarded Payments' : 'Fee Invoicing & Manual Payment Reconciliation'}
            </span>
          </div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface mt-1">
            {isGuardian ? 'Parent Fee Ledger & Forward Payment Confirmation' : 'Student Invoicing & Payment Verification Ledger'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isGuardian && (
            <>
              {onNavigateTab && (
                <button
                  onClick={() => onNavigateTab('student-fee-search')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-xs font-bold border border-primary/20 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">person_search</span>
                  <span>Check Student Fee</span>
                </button>
              )}

              <button
                onClick={() => {
                  setRecordPayInitialMode('INVOICE');
                  setSelectedInvoiceForPay(undefined);
                  setSelectedStudentForPay(students.length > 0 ? students[0] : undefined);
                  setIsRecordPayOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-container text-white rounded-lg text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                <span>Create Individual Invoice</span>
              </button>

              <button
                onClick={() => setIsGenInvoicesOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-surface-container hover:bg-surface-container-high text-primary rounded-lg text-xs font-bold border border-outline-variant/30 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">receipt</span>
                <span>Bulk Generate Invoices</span>
              </button>

              <button
                onClick={() => {
                  setRecordPayInitialMode('PAYMENT');
                  setIsRecordPayOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-lg text-xs font-bold border border-outline-variant/30 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">point_of_sale</span>
                <span>Unified Fee & Arrears Entry</span>
              </button>
            </>
          )}

          <button
            onClick={handleGeneralPayment}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-primary to-primary text-white rounded-lg hover:shadow-md text-xs font-bold transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">
              {isGuardian ? 'forward_to_inbox' : 'point_of_sale'}
            </span>
            <span>{isGuardian ? 'Forward Payment Confirmation' : 'Record Fee Payment'}</span>
          </button>
        </div>
      </div>

      {/* Gateway & Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Dedicated KCB Bank Rail Card */}
        <div className="p-5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              Fee Collection Channels
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-base font-bold font-data-mono text-primary">KCB Bank & M-Pesa</span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                Paybill 522533
              </span>
            </div>
            <span className="text-[11px] text-emerald-700 font-semibold mt-1 block">
              Manual Verification & Ledger Crediting
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-primary-fixed text-primary flex items-center justify-center font-bold">
            <span className="material-symbols-outlined text-[26px]">account_balance</span>
          </div>
        </div>

        {/* Total Settled Card */}
        <div className="p-5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              {isGuardian ? 'Total Cleared Fees' : 'Term Fee Collections'}
            </span>
            <div className="text-xl font-bold font-data-mono text-success mt-1">
              KES {totalPaid.toLocaleString()}
            </div>
            <span className="text-[11px] text-success font-medium mt-1 block">
              {collectionRate}% payment clearance rate
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-success/10 text-success flex items-center justify-center font-bold">
            <span className="material-symbols-outlined text-[26px]">verified</span>
          </div>
        </div>

        {/* Total Outstanding Card */}
        <div className="p-5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 flex items-center justify-between shadow-xs">
          <div>
            <span className="text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              {isGuardian ? 'My Outstanding Balance' : 'Total Outstanding Arrears'}
            </span>
            <div className="text-xl font-bold font-data-mono text-error mt-1">
              KES {totalBalance.toLocaleString()}
            </div>
            <span className="text-[11px] text-outline font-medium mt-1 block">
              {isGuardian ? 'Strictly linked to your enrolled child' : 'Subject to SMS reminder alerts'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-error/10 text-error flex items-center justify-center font-bold">
            <span className="material-symbols-outlined text-[26px]">pending_actions</span>
          </div>
        </div>
      </div>

      {/* Sub-Tabs: Invoices vs Transaction Feed vs Forwarded Queue */}
      <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant/30 pb-2">
        <button
          onClick={() => setActiveSubTab('invoices')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            activeSubTab === 'invoices'
              ? 'bg-primary text-white shadow-xs'
              : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">receipt_long</span>
          <span>{isGuardian ? 'My Child Invoices' : 'School Invoices'} ({invoices.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('transactions')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            activeSubTab === 'transactions'
              ? 'bg-primary text-white shadow-xs'
              : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">history</span>
          <span>Bank Settlements & Receipts</span>
        </button>

        <button
          onClick={() => setActiveSubTab('forwarded')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            activeSubTab === 'forwarded'
              ? 'bg-primary text-white shadow-xs'
              : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">forward_to_inbox</span>
          <span>Forwarded Payments ({forwardedTxs.length})</span>
          {forwardedTxs.filter((tx) => tx.status === 'PENDING').length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
              {forwardedTxs.filter((tx) => tx.status === 'PENDING').length} pending
            </span>
          )}
        </button>
      </div>

      {/* INVOICES TABLE */}
      {activeSubTab === 'invoices' && (
        <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden">
          {deleteSuccess && (
            <div className="p-3 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-emerald-600">check_circle</span>
                <span>{deleteSuccess}</span>
              </div>
              <button aria-label="Close" title="Close" onClick={() => setDeleteSuccess(null)} className="text-primary hover:text-on-primary-fixed cursor-pointer">
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          )}
          {deleteError && (
            <div className="p-3 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-rose-600">error</span>
                <span>{deleteError}</span>
              </div>
              <button aria-label="Close" title="Close" onClick={() => setDeleteError(null)} className="text-rose-700 hover:text-rose-900 cursor-pointer">
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          )}
          <div className="p-4 border-b border-surface-container flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-on-surface">
                {isGuardian ? 'Child Term Invoices' : 'School Fee Invoices & Lifecycle Management'}
              </h3>
            </div>
            <span className="text-xs text-on-surface-variant font-medium">
              Showing <strong className="text-on-surface">{filteredInvoices.length}</strong> of {invoices.length} billing records
            </span>
          </div>

          {/* Filters & Search Toolbar */}
          <div className="p-3 bg-surface-container-low/60 border-b border-surface-container flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 w-full">
              <div className="relative flex-1 min-w-0 w-full sm:min-w-[200px]">
                <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">search</span>
                <input
                  type="text"
                  value={invoiceSearchQuery}
                  onChange={(e) => setInvoiceSearchQuery(e.target.value)}
                  placeholder="Search by learner, adm no, invoice #, title..."
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-surface border border-slate-300 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-1 bg-surface-container-lowest p-0.5 rounded-lg border border-slate-200 overflow-x-auto">
                {(['ALL', 'DRAFT', 'UNPAID', 'PARTIALLY_PAID', 'PAID', 'CANCELLED'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => setInvoiceStatusFilter(st)}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      invoiceStatusFilter === st
                        ? 'bg-primary text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-surface-container-low'
                    }`}
                  >
                    {st === 'ALL'
                      ? `All (${invoices.length})`
                      : st === 'PARTIALLY_PAID'
                      ? 'Partial'
                      : st.charAt(0) + st.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <ResponsiveTable className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-container-low text-on-surface-variant uppercase font-semibold border-b border-outline-variant/30">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Learner / Adm</th>
                  <th className="py-3 px-4">Items Included</th>
                  <th className="py-3 px-4 text-right">Billed Amount</th>
                  <th className="py-3 px-4 text-right">Amount Paid</th>
                  <th className="py-3 px-4 text-right">Balance Due</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-on-surface-variant">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <span className="material-symbols-outlined text-3xl text-outline">receipt_long</span>
                        <p className="font-semibold text-sm">No Invoices Match Filters</p>
                        <p className="text-xs text-on-surface-variant">
                          {isGuardian
                            ? 'There are currently no outstanding fee invoices for your linked learners.'
                            : 'Adjust your search terms or create a new individual invoice using the button above.'}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => {
                    const student = students.find((s) => s.id === inv.studentId);
                    return (
                      <tr key={inv.id} className="hover:bg-surface-container-low/50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold font-data-mono text-primary flex items-center gap-1.5">
                            <span>{inv.invoiceNumber}</span>
                          </div>
                          {inv.title && (
                            <div className="text-[11px] text-slate-500 truncate max-w-[160px]">
                              {inv.title}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-on-surface">
                            {student?.name || inv.studentName || `Student (${inv.studentId})`}
                          </div>
                          <div className="text-[11px] text-outline font-data-mono">
                            {student?.admNo || inv.admissionNumber || inv.studentId} · {student?.grade || inv.gradeLevel || ''}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-xs text-on-surface-variant">
                            {inv.items?.length || 0} line item(s)
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-data-mono font-bold text-on-surface">
                          KES {inv.amountPayable.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-data-mono text-success font-bold">
                          KES {inv.amountPaid.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 text-right font-data-mono font-black text-error">
                          KES {inv.balance.toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          {getInvoiceStatusBadge(inv.status)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* View & PDF Details */}
                            <button
                              onClick={() => {
                                setSelectedInvoiceForDetails(inv);
                                setIsInvoiceDetailsOpen(true);
                              }}
                              className="px-2.5 py-1.5 bg-white hover:bg-surface-container-low text-slate-700 border border-slate-300 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                              title="View Invoice & Download Official PDF"
                            >
                              <span className="material-symbols-outlined text-[14px] text-primary">visibility</span>
                              <span>View / PDF</span>
                            </button>

                            {/* Issue Draft Button */}
                            {inv.status === 'DRAFT' && !isGuardian && (
                              <button
                                onClick={async () => {
                                  try {
                                    await apiService.issueInvoice(inv.id);
                                    loadData();
                                  } catch (e: any) {
                                    alert(e.message || 'Failed to issue invoice');
                                  }
                                }}
                                className="px-2.5 py-1.5 bg-primary hover:bg-primary-container text-white rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                title="Issue draft invoice officially"
                              >
                                <span className="material-symbols-outlined text-[14px]">send</span>
                                <span>Issue</span>
                              </button>
                            )}

                            {canManageInvoices && isHangingInvoice(inv) && (
                              <button
                                onClick={() => {
                                  setDeleteError(null);
                                  setInvoiceToDelete(inv);
                                }}
                                className="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 border border-rose-200 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                title="Delete Unsettled Hanging Invoice (0 Payments)"
                              >
                                <span className="material-symbols-outlined text-[14px]">delete</span>
                                <span className="hidden sm:inline">Delete</span>
                              </button>
                            )}
                            {inv.balance > 0 && inv.status !== 'DRAFT' && inv.status !== 'CANCELLED' ? (
                              <>
                                {!isGuardian && (
                                  <button
                                    onClick={() => {
                                      setSelectedInvoiceForPay(inv);
                                      const linkedStudent = students.find((s) => s.id === inv.studentId);
                                      setSelectedStudentForPay(linkedStudent);
                                      setRecordPayInitialMode('PAYMENT');
                                      setIsRecordPayOpen(true);
                                    }}
                                    className="px-2.5 py-1.5 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-lg text-xs font-bold border border-outline-variant/30 transition-all cursor-pointer inline-flex items-center gap-1"
                                    title="Record Cash or Bank Deposit Slip"
                                  >
                                    <span className="material-symbols-outlined text-[13px] text-primary">payments</span>
                                    <span>Cash / Slip</span>
                                  </button>
                                )}
                                <button
                                  onClick={() => handlePayInvoice(inv)}
                                  className="px-2.5 py-1.5 bg-primary hover:bg-primary-container text-white rounded-lg text-xs font-bold hover:shadow-xs transition-all cursor-pointer inline-flex items-center gap-1"
                                >
                                  <span className="material-symbols-outlined text-[13px]">
                                    {isGuardian ? 'forward_to_inbox' : 'point_of_sale'}
                                  </span>
                                  <span>{isGuardian ? 'Forward Payment' : 'Record Payment'}</span>
                                </button>
                              </>
                            ) : inv.status === 'PAID' ? (
                              <span className="text-xs font-bold text-success flex items-center justify-end gap-1">
                                <span className="material-symbols-outlined text-[15px]">check_circle</span>
                                <span>Fully Settled</span>
                              </span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </ResponsiveTable>
        </div>
      )}

      {/* TRANSACTIONS TABLE */}
      {activeSubTab === 'transactions' && (
        <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden">
          <div className="p-4 border-b border-surface-container flex items-center justify-between">
            <h3 className="font-bold text-sm text-primary uppercase tracking-wider">
              {isGuardian ? 'My Child Payment Receipts' : 'Live Reconciled Inflow Ledger'}
            </h3>
            <span className="text-xs text-emerald-700 font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
              KCB Buni Real-Time Webhook Active
            </span>
          </div>

          {/* Channel Filters */}
          <div className="flex flex-wrap items-center gap-1.5 p-3 bg-surface-container-low/60 border-b border-surface-container">
            <span className="text-[11px] font-semibold text-on-surface-variant uppercase mr-1">Filter Channel:</span>
            <button
              onClick={() => setChannelFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                channelFilter === 'ALL'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
              }`}
            >
              All Channels ({transactions.length})
            </button>
            <button
              onClick={() => setChannelFilter('CASH')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                channelFilter === 'CASH'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-primary-fixed text-on-primary-fixed hover:bg-primary-fixed border border-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">payments</span>
              <span>Cash Office</span>
            </button>
            <button
              onClick={() => setChannelFilter('BANK_DEPOSIT')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                channelFilter === 'BANK_DEPOSIT'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-primary-fixed text-on-primary-fixed hover:bg-primary-fixed border border-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">account_balance</span>
              <span>Bank Deposits</span>
            </button>
            <button
              onClick={() => setChannelFilter('MPESA')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                channelFilter === 'MPESA'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-primary-fixed text-on-primary-fixed hover:bg-primary-fixed border border-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">smartphone</span>
              <span>M-Pesa / E-Money</span>
            </button>
            <button
              onClick={() => setChannelFilter('CHEQUE')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                channelFilter === 'CHEQUE'
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-primary-fixed text-on-primary-fixed hover:bg-primary-fixed border border-primary'
              }`}
            >
              <span className="material-symbols-outlined text-[14px]">receipt_long</span>
              <span>Cheques / Wire</span>
            </button>
          </div>

          <ResponsiveTable className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-container-low text-on-surface-variant uppercase font-semibold border-b border-outline-variant/30">
                <tr>
                  <th className="py-3 px-4">Receipt / Ref</th>
                  <th className="py-3 px-4">Learner Name</th>
                  <th className="py-3 px-4">Adm #</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Receipt Slip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-on-surface-variant">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <span className="material-symbols-outlined text-3xl text-outline">receipt_long</span>
                        <p className="font-semibold text-sm">No Payment Transactions Found</p>
                        <p className="text-xs text-on-surface-variant">
                          {channelFilter === 'ALL'
                            ? 'Payments made through Cash Office, Bank Deposits, or M-Pesa will appear here.'
                            : `No transactions found under the "${channelFilter.replace('_', ' ')}" channel.`}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-surface-container-low/50 transition-colors">
                      <td className="py-3 px-4 font-bold font-data-mono text-primary">{tx.ref}</td>
                      <td className="py-3 px-4 font-semibold text-on-surface">{tx.studentName}</td>
                      <td className="py-3 px-4 font-data-mono text-outline">{tx.admNo}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded font-semibold text-[11px] inline-flex items-center gap-1 ${
                            (tx.channel || '').toUpperCase().includes('CASH')
                              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                              : (tx.channel || '').toUpperCase().includes('DEPOSIT')
                              ? 'bg-primary-fixed text-on-primary-fixed border border-primary'
                              : (tx.channel || '').toUpperCase().includes('CHEQUE')
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-primary-fixed text-on-primary-fixed border border-primary'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[13px]">
                            {(tx.channel || '').toUpperCase().includes('CASH')
                              ? 'payments'
                              : (tx.channel || '').toUpperCase().includes('DEPOSIT')
                              ? 'account_balance'
                              : (tx.channel || '').toUpperCase().includes('CHEQUE')
                              ? 'receipt_long'
                              : 'smartphone'}
                          </span>
                          <span>{tx.channel || 'KCB Bank'}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-data-mono font-bold text-success">
                        KES {tx.amount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-success-container text-on-success-container font-bold text-[10px]">
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => setSelectedTx(tx)}
                          className="text-xs font-bold text-primary hover:underline cursor-pointer"
                        >
                          View Slip
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </ResponsiveTable>
        </div>
      )}

      {/* FORWARDED TRANSACTIONS TABLE */}
      {activeSubTab === 'forwarded' && (
        <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-outline-variant/30 overflow-hidden">
          {verifyMsg && (
            <div
              className={`p-3 border-b text-xs flex items-center justify-between ${
                verifyMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">
                  {verifyMsg.type === 'success' ? 'check_circle' : 'error'}
                </span>
                <span>{verifyMsg.text}</span>
              </div>
              <button aria-label="Close" title="Close" onClick={() => setVerifyMsg(null)} className="cursor-pointer">
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>
          )}

          <div className="p-4 border-b border-surface-container flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-primary uppercase tracking-wider flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px]">forward_to_inbox</span>
                <span>{isGuardian ? 'My Forwarded Payment Messages' : 'Parent Forwarded Payments (Verification Queue)'}</span>
              </h3>
              <p className="text-xs text-on-surface-variant mt-0.5">
                {isGuardian
                  ? 'Review the status of payment confirmation SMS messages you forwarded to the bursar office.'
                  : 'Parents pay offline or via Paybill and forward confirmation messages. Verify and credit to the student fee ledger.'}
              </p>
            </div>
            {isGuardian && (
              <button
                onClick={() => setIsForwardPaymentOpen(true)}
                className="px-3.5 py-2 bg-primary hover:bg-primary-container text-white rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto"
              >
                <span className="material-symbols-outlined text-[16px]">add_comment</span>
                <span>Forward Payment SMS</span>
              </button>
            )}
            {!isGuardian && onNavigateTab && (
              <button
                onClick={() => onNavigateTab('forwarded-payments')}
                className="px-3.5 py-2 bg-gradient-to-r from-primary to-primary-container hover:from-primary-container hover:to-[#400914] text-white rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto shadow-xs"
              >
                <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                <span>Open Dedicated Verification Page</span>
              </button>
            )}
          </div>

          <ResponsiveTable className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-container-low text-on-surface-variant uppercase font-semibold border-b border-outline-variant/30">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Student / Adm</th>
                  <th className="py-3 px-4">Transaction Ref</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Message / Notes</th>
                  <th className="py-3 px-4">Status</th>
                  {!isGuardian && <th className="py-3 px-4 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container">
                {forwardedTxs.length === 0 ? (
                  <tr>
                    <td colSpan={isGuardian ? 7 : 8} className="py-12 text-center text-on-surface-variant">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <span className="material-symbols-outlined text-3xl text-outline">mark_email_read</span>
                        <p className="font-semibold text-sm">No Forwarded Payments Found</p>
                        <p className="text-xs text-on-surface-variant">
                          {isGuardian
                            ? 'You have not submitted any payment confirmation messages yet. Pay your fees and forward the SMS receipt above.'
                            : 'No pending or historical parent-forwarded payment transactions in the queue.'}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  forwardedTxs.map((tx: any) => {
                    const student = students.find((s) => s.id === tx.studentId);
                    const isPending = tx.status === 'PENDING';
                    const isCompleted = tx.status === 'COMPLETED';
                    const isProcessing = isVerifyingId === tx.id;

                    return (
                      <tr key={tx.id} className="hover:bg-surface-container-low/50 transition-colors">
                        <td className="py-3 px-4 text-on-surface-variant whitespace-nowrap">
                          {new Date(tx.createdAt || tx.date || Date.now()).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-on-surface">
                            {student?.name || tx.studentName || `Student (${tx.studentId})`}
                          </div>
                          <div className="text-[11px] text-outline font-data-mono">
                            {student?.admNo || tx.admNo || tx.studentId}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-data-mono font-bold text-primary">
                            {tx.transactionReference || tx.receiptNumber || 'N/A'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-surface-container font-medium text-[11px] text-on-surface">
                            {tx.channel || 'M-Pesa'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-data-mono font-bold text-success">
                          KES {Number(tx.amount || 0).toLocaleString()}
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <p className="truncate text-on-surface-variant text-[11px]" title={tx.notes || tx.rawSms}>
                            {tx.notes || tx.rawSms || 'No SMS snippet'}
                          </p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              isCompleted
                                ? 'bg-success-container text-on-success-container'
                                : isPending
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'bg-rose-100 text-rose-900 border border-rose-300'
                            }`}
                          >
                            {isPending ? 'Pending Verification' : isCompleted ? 'Verified & Credited' : 'Rejected'}
                          </span>
                        </td>
                        {!isGuardian && (
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            {isPending ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleVerifyForwarded(tx.id, 'APPROVE')}
                                  disabled={isProcessing}
                                  className="px-2.5 py-1.5 bg-primary hover:bg-primary-container text-white rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 disabled:opacity-50 shadow-2xs"
                                  title="Verify and credit student fee invoice"
                                >
                                  {isProcessing ? (
                                    <div className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin"></div>
                                  ) : (
                                    <span className="material-symbols-outlined text-[14px]">check</span>
                                  )}
                                  <span>Verify & Credit</span>
                                </button>
                                <button
                                  onClick={() => handleVerifyForwarded(tx.id, 'REJECT')}
                                  disabled={isProcessing}
                                  className="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 border border-rose-200 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                                  title="Reject forwarded transaction"
                                >
                                  <span className="material-symbols-outlined text-[14px]">close</span>
                                  <span>Reject</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-[11px] font-medium text-outline">
                                {isCompleted ? 'Credited to Ledger' : 'Rejected'}
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </ResponsiveTable>
        </div>
      )}

      {/* Slip Receipt Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-surface-container-lowest rounded-2xl shadow-2xl max-w-sm w-full max-h-[92vh] flex flex-col overflow-hidden border border-outline-variant/30 my-auto">
            <div className="bg-gradient-to-r from-primary to-primary-container text-white p-4 flex items-center justify-between shrink-0">
              <h3 className="font-semibold text-sm">Official School Receipt</h3>
              <button aria-label="Close" title="Close" onClick={() => setSelectedTx(null)} className="text-rose-100 hover:text-white cursor-pointer">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-5 sm:p-6 space-y-3 text-xs overflow-y-auto flex-1">
              <div className="text-center pb-2 border-b border-surface-container">
                <div className="font-bold text-sm text-primary uppercase">{school?.name || 'Grace Seeds School'}</div>
                {(school?.knecCode || school?.registrationNumber) && (
                  <div className="text-[11px] text-on-surface-variant">Code: {school?.knecCode || school?.registrationNumber}</div>
                )}
                {school?.address && (
                  <div className="text-[10px] text-outline">{school.address}</div>
                )}
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Receipt #:</span>
                  <span className="font-data-mono font-bold text-primary">{selectedTx.ref}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Learner:</span>
                  <span className="font-bold text-on-surface">{selectedTx.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Admission Number:</span>
                  <span className="font-data-mono text-on-surface">{selectedTx.admNo}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Payment Rail:</span>
                  <span className="font-semibold text-on-surface">{selectedTx.channel || 'KCB Bank'}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-surface-container">
                  <span className="font-bold text-on-surface">Amount Paid:</span>
                  <span className="font-bold font-data-mono text-success text-sm">
                    KES {selectedTx.amount.toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="pt-3">
                <button
                  onClick={() => void printSchoolDocument()}
                  className="w-full py-2 bg-surface-container hover:bg-surface-container-high rounded-lg text-xs font-bold text-primary transition-colors cursor-pointer flex items-center justify-center gap-1"
                >
                  <span className="material-symbols-outlined text-sm">print</span>
                  <span>Print Official Receipt</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals for Admins */}
      <GenerateInvoicesModal
        isOpen={isGenInvoicesOpen}
        onClose={() => setIsGenInvoicesOpen(false)}
        onInvoicesGenerated={() => {
          loadData();
          setIsGenInvoicesOpen(false);
        }}
        students={students}
      />

      <RecordPaymentModal
        isOpen={isRecordPayOpen}
        onClose={() => {
          setIsRecordPayOpen(false);
          setSelectedInvoiceForPay(undefined);
          setSelectedStudentForPay(undefined);
        }}
        students={students}
        initialStudent={selectedStudentForPay}
        initialInvoice={selectedInvoiceForPay}
        initialMode={recordPayInitialMode}
        onPaymentRecorded={() => {
          loadData();
          setIsRecordPayOpen(false);
          setSelectedInvoiceForPay(undefined);
          setSelectedStudentForPay(undefined);
        }}
        onArrearRecorded={() => {
          loadData();
        }}
        onInvoiceCreated={() => {
          loadData();
        }}
        onRefreshStudents={() => {
          loadData();
        }}
      />

      <InvoiceDetailsModal
        isOpen={isInvoiceDetailsOpen}
        onClose={() => {
          setIsInvoiceDetailsOpen(false);
          setSelectedInvoiceForDetails(null);
        }}
        invoice={selectedInvoiceForDetails}
        student={students.find((s) => s.id === selectedInvoiceForDetails?.studentId)}
        onInvoiceUpdated={() => {
          loadData();
        }}
        onRecordPayment={(inv) => {
          setSelectedInvoiceForPay(inv);
          setSelectedStudentForPay(students.find((s) => s.id === inv.studentId));
          setRecordPayInitialMode('PAYMENT');
          setIsRecordPayOpen(true);
        }}
      />

      {/* Forward Payment Modal for Guardians */}
      <ForwardPaymentModal
        isOpen={isForwardPaymentOpen}
        onClose={() => {
          setIsForwardPaymentOpen(false);
          setSelectedInvoiceForPay(undefined);
          setSelectedStudentForPay(undefined);
        }}
        students={students}
        initialStudent={selectedStudentForPay}
        initialInvoice={selectedInvoiceForPay}
        onSubmitted={() => {
          loadData();
          setIsForwardPaymentOpen(false);
          setSelectedInvoiceForPay(undefined);
          setSelectedStudentForPay(undefined);
        }}
      />

      {/* Delete Hanging Invoice Confirmation Modal */}
      {invoiceToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-surface-container-lowest rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-outline-variant/30 my-auto">
            <div className="bg-rose-700 text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]">warning</span>
                <h3 className="font-semibold text-sm">Delete Hanging Invoice</h3>
              </div>
              <button aria-label="Close" title="Close"
                onClick={() => {
                  if (!isDeletingInvoice) {
                    setInvoiceToDelete(null);
                    setDeleteError(null);
                  }
                }}
                disabled={isDeletingInvoice}
                className="text-rose-100 hover:text-white cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <p className="text-on-surface">
                Are you sure you want to delete invoice <strong className="font-data-mono text-primary">#{invoiceToDelete.invoiceNumber}</strong>?
              </p>

              <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/20 space-y-2 font-data-mono">
                <div className="flex justify-between text-on-surface-variant font-sans">
                  <span>Student / Adm:</span>
                  <span className="font-semibold text-on-surface">
                    {students.find((s) => s.id === invoiceToDelete.studentId)?.name || invoiceToDelete.studentId}
                  </span>
                </div>
                <div className="flex justify-between text-on-surface-variant font-sans">
                  <span>Billed Amount:</span>
                  <span className="font-bold text-on-surface">KES {invoiceToDelete.amountPayable?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-on-surface-variant font-sans">
                  <span>Amount Paid:</span>
                  <span className="font-bold text-emerald-700">KES {(invoiceToDelete.amountPaid || 0).toLocaleString()} (0 Payments)</span>
                </div>
                <div className="flex justify-between text-on-surface-variant font-sans">
                  <span>Status:</span>
                  <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px] uppercase">
                    {invoiceToDelete.status} (Hanging)
                  </span>
                </div>
              </div>

              <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-[11px] flex items-start gap-2">
                <span className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.5">info</span>
                <span>
                  This action removes this unsettled billing entry from the ledger. Only hanging invoices with <strong>zero payments recorded</strong> can be deleted. This action cannot be undone.
                </span>
              </div>

              {deleteError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-xs flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm shrink-0">error</span>
                  <span>{deleteError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container">
                <button
                  type="button"
                  onClick={() => {
                    setInvoiceToDelete(null);
                    setDeleteError(null);
                  }}
                  disabled={isDeletingInvoice}
                  className="px-3.5 py-2 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteInvoice}
                  disabled={isDeletingInvoice}
                  className="px-4 py-2 bg-error hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isDeletingInvoice ? (
                    <>
                      <div className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin"></div>
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-sm">delete</span>
                      <span>Confirm Delete</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
