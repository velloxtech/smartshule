import React, { useEffect, useState } from 'react';
import { apiService } from '../../services/api';

type ClinicStats = { todayVisitsCount: number; underObservation: number; referredHospital: number; resolvedToday: number };

export const InfirmaryDashboardView: React.FC<{ onNavigateTab: (tab: any) => void }> = ({ onNavigateTab }) => {
  const [stats, setStats] = useState<ClinicStats | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; apiService.getClinicStats().then(result => { if (active) setStats(result.data || null); }).catch(() => { if (active) setError('Clinic summary could not be loaded.'); }); return () => { active = false; }; }, []);
  const cards = [
    { label: 'Visits today', value: stats?.todayVisitsCount ?? '—', icon: 'today' },
    { label: 'Under observation', value: stats?.underObservation ?? '—', icon: 'visibility' },
    { label: 'Hospital referrals', value: stats?.referredHospital ?? '—', icon: 'local_hospital' },
    { label: 'Resolved today', value: stats?.resolvedToday ?? '—', icon: 'task_alt' },
  ];
  return <section className="mx-auto max-w-7xl space-y-6" aria-label="Infirmary dashboard">
    <header className="rounded-2xl bg-gradient-to-br from-rose-700 to-red-600 p-6 text-white sm:p-8"><p className="text-sm font-semibold text-rose-100">Health &amp; welfare</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">Infirmary dashboard</h1><p className="mt-2 max-w-2xl text-sm text-rose-50">Review learner visits, follow up on learners under observation, and keep medical profiles up to date.</p><button type="button" onClick={() => onNavigateTab('clinic')} className="mt-5 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-rose-800 hover:bg-rose-50">Open clinic register</button></header>
    {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(card => <article key={card.label} className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5"><div className="flex items-center justify-between"><p className="text-sm font-medium text-on-surface-variant">{card.label}</p><span className="material-symbols-outlined text-rose-700" aria-hidden="true">{card.icon}</span></div><p className="mt-3 text-3xl font-bold text-on-surface">{card.value}</p></article>)}</div>
    <div className="grid gap-4 md:grid-cols-2"><button type="button" onClick={() => onNavigateTab('clinic')} className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 text-left hover:border-rose-300"><span className="material-symbols-outlined text-rose-700">medical_services</span><h2 className="mt-2 font-bold text-on-surface">Record and review clinic visits</h2><p className="mt-1 text-sm text-on-surface-variant">Log symptoms and treatment, update visit status, and review recent cases.</p></button><button type="button" onClick={() => onNavigateTab('clinic')} className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 text-left hover:border-rose-300"><span className="material-symbols-outlined text-rose-700">clinical_notes</span><h2 className="mt-2 font-bold text-on-surface">Learner medical profiles</h2><p className="mt-1 text-sm text-on-surface-variant">Check allergies, chronic conditions, immunization status, and emergency contacts.</p></button></div>
  </section>;
};
