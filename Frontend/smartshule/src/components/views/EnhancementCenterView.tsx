import React, { useEffect, useState } from 'react';
import { apiService } from '../../services/api';

export const EnhancementCenterView: React.FC = () => {
  const [dashboard, setDashboard] = useState<any>();
  const [applications, setApplications] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true); setError('');
    try {
      const [d, a, p] = await Promise.all([apiService.enhancementDashboard(), apiService.listAdmissionApplications('SUBMITTED'), apiService.listMpesaSubmissions()]);
      setDashboard(d.data); setApplications(a.data || []); setPayments(p.data || []);
    } catch (e: any) { setError(e?.message || 'Unable to load enhancement data.'); } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const reviewApplication = async (id: string, status: 'APPROVED'|'REJECTED') => { await apiService.reviewAdmissionApplication(id, status); await load(); };
  const reviewPayment = async (id: string, status: string) => { await apiService.reviewMpesaSubmission(id, status); await load(); };
  if (loading) return <div className="p-8 text-sm text-slate-500">Loading enhancement centre…</div>;
  return <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto">
    <div className="flex items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-[.2em] text-primary font-bold">IABMS controls</p><h1 className="text-2xl font-black text-slate-900">Enhancement Centre</h1><p className="text-sm text-slate-500 mt-1">Admissions, scholarships, transport and payment review in one workspace.</p></div><button onClick={() => void load()} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-bold hover:bg-slate-50">Refresh</button></div>
    {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[['Scholarship beneficiaries',dashboard?.scholarshipBeneficiaries||0],['Pending M-Pesa review',dashboard?.pendingPaymentVerification||0],['Suspicious submissions',dashboard?.suspiciousMpesa||0],['Transport enrolments',dashboard?.transportEnrollment||0]].map(([label,value])=><div key={String(label)} className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm"><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-black text-primary mt-1">{value}</p></div>)}</div>
    <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden"><div className="p-4 border-b border-slate-100"><h2 className="font-black text-slate-900">Parent admission applications</h2></div>{applications.length===0?<p className="p-5 text-sm text-slate-500">No submitted applications require review.</p>:<div className="divide-y divide-slate-100">{applications.map(a=><div key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold">{a.learnerPayload?.fullName || a.learnerPayload?.firstName || 'Learner application'}</p><p className="text-xs text-slate-500">Reference: {a.applicationReference} · Submitted {new Date(a.submittedAt).toLocaleDateString()}</p></div><div className="flex gap-2"><button onClick={()=>void reviewApplication(a.id,'APPROVED')} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold">Approve</button><button onClick={()=>void reviewApplication(a.id,'REJECTED')} className="px-3 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold">Reject</button></div></div>)}</div>}</section>
    <section className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden"><div className="p-4 border-b border-slate-100"><h2 className="font-black text-slate-900">Pasted M-Pesa review queue</h2><p className="text-xs text-slate-500 mt-1">A pasted message is never treated as proof of receipt until reviewed.</p></div>{payments.length===0?<p className="p-5 text-sm text-slate-500">No submitted messages.</p>:<div className="divide-y divide-slate-100">{payments.slice(0,20).map(p=><div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3"><div><p className="font-bold">{p.transactionCode || 'Unparsed transaction'} · KSh {p.amount || '—'}</p><p className="text-xs text-slate-500">Status: {p.status} · {new Date(p.createdAt).toLocaleString()}</p></div>{['PENDING','PENDING_REVIEW','REQUIRES_MANUAL_REVIEW'].includes(p.status)&&<div className="flex gap-2"><button onClick={()=>void reviewPayment(p.id,'VERIFIED')} className="px-3 py-2 rounded-lg bg-primary text-white text-xs font-bold">Verify manually</button><button onClick={()=>void reviewPayment(p.id,'SUSPICIOUS')} className="px-3 py-2 rounded-lg border border-amber-300 text-amber-800 text-xs font-bold">Flag suspicious</button></div>}</div>)}</div>}</section>
  </div>;
};
