import React, { useEffect, useState } from 'react';
import { apiService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';

export const TransportManagementView: React.FC = () => {
  const { user } = useAuth();
  const allowed = !!user && [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.BURSAR].includes(user.role);
  const [rows, setRows] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [studentId, setStudentId] = useState('');
  const [amount, setAmount] = useState('');
  const [planName, setPlanName] = useState('');
  const [pickupPoint, setPickupPoint] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [payments, setPayments] = useState<Record<string, string>>({});
  const load = async () => {
    const [roster, learners] = await Promise.all([apiService.getTransportEnrollments(), apiService.getStudents()]);
    if (!roster.success || !learners.success) throw new Error('Unable to load transport records');
    setRows(roster.data || []); setStudents(learners.data || []);
  };
  useEffect(() => { if (allowed) load().catch(e => setError(e.message)); }, [allowed]);
  const perform = async (action: () => Promise<any>) => {
    setBusy(true); setError('');
    try { const result = await action(); if (!result.success) throw new Error(result.message || 'Action failed'); await load(); }
    catch (e: any) { setError(e.message || 'Unable to save transport record'); }
    finally { setBusy(false); }
  };
  if (!allowed) return <p>Transport access is restricted to administrators and bursars.</p>;
  return <div className="p-6 space-y-6">
    <h1 className="text-2xl font-bold">Transport</h1>
    <p>Manage the transport roster and payments separately from school fees and lunch. Parents see transport only while their child is enrolled.</p>
    {error && <p role="alert" className="text-red-600">{error}</p>}
    <form className="flex flex-wrap gap-3" onSubmit={e => { e.preventDefault(); perform(() => apiService.enrollTransport({studentId, amount: Number(amount), planName, pickupPoint})); }}>
      <select aria-label="Student" required value={studentId} onChange={e => setStudentId(e.target.value)} className="border rounded p-2">
        <option value="">Select student</option>
        {students.filter(s => !rows.some(r => r.studentId === s.id)).map(s => <option key={s.id} value={s.id}>{s.firstName} {s.lastName} — {s.admissionNumber}</option>)}
      </select>
      <input aria-label="Route" required placeholder="Route" value={planName} onChange={e => setPlanName(e.target.value)} className="border rounded p-2" />
      <input aria-label="Pickup point" placeholder="Pickup point" value={pickupPoint} onChange={e => setPickupPoint(e.target.value)} className="border rounded p-2" />
      <input aria-label="Transport charge" required type="number" min="0" step="0.01" placeholder="Transport charge (KES)" value={amount} onChange={e => setAmount(e.target.value)} className="border rounded p-2" />
      <button disabled={busy} className="bg-primary text-white rounded px-4 py-2">Add student</button>
    </form>
    <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr>{['Student', 'Route / Pickup', 'Charge', 'Paid', 'Balance', 'Actions'].map(t => <th key={t} className="p-3">{t}</th>)}</tr></thead>
      <tbody>{rows.map(r => <tr key={r.id} className="border-t">
        <td className="p-3">{r.studentName}<br/><small>{r.admissionNumber}</small></td>
        <td className="p-3">{r.planName}<br/>{r.pickupPoint}</td>
        <td className="p-3">KES {r.amount.toLocaleString()}</td><td className="p-3">KES {r.amountPaid.toLocaleString()}</td><td className="p-3">KES {r.balance.toLocaleString()}</td>
        <td className="p-3"><form className="flex gap-2" onSubmit={e => {e.preventDefault(); perform(() => apiService.payTransport(r.id, Number(payments[r.id])));}}>
          <input aria-label={`Payment for ${r.studentName}`} type="number" min="0.01" step="0.01" required value={payments[r.id] || ''} onChange={e => setPayments({...payments, [r.id]: e.target.value})} className="border p-2 w-28" placeholder="KES"/>
          <button disabled={busy} className="border rounded p-2">Record payment</button>
          <button type="button" disabled={busy} className="text-red-600 p-2" onClick={() => { if(window.confirm(`Remove ${r.studentName} from transport? Payment history will be retained.`)) perform(() => apiService.removeTransport(r.id)); }}>Remove</button>
        </form></td>
      </tr>)}</tbody></table>{!rows.length && <p className="p-4">No students enrolled in transport.</p>}</div>
  </div>;
};
