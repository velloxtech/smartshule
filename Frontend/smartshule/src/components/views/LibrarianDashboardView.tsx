import React, { useEffect, useState } from 'react';
import { libraryApi } from '../../services/api';
import { BookLoan, LibraryStats } from '../../types';

export const LibrarianDashboardView: React.FC<{ onNavigateTab: (tab: any) => void }> = ({ onNavigateTab }) => {
  const [stats, setStats] = useState<LibraryStats | null>(null);
  const [loans, setLoans] = useState<BookLoan[]>([]);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; Promise.all([libraryApi.getStats(), libraryApi.getLoans()]).then(([statsResult, loanResult]) => { if (active) { setStats(statsResult.data || null); setLoans(loanResult.data || []); } }).catch(() => { if (active) setError('Library summary could not be loaded.'); }); return () => { active = false; }; }, []);
  const overdue = loans.filter(loan => loan.status === 'OVERDUE');
  const dueSoon = loans.filter(loan => loan.status === 'ISSUED').sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);
  const cards = [
    { label: 'Book titles', value: stats?.totalTitles ?? '—', icon: 'menu_book' },
    { label: 'Copies available', value: stats?.availableCopies ?? '—', icon: 'library_books' },
    { label: 'Currently issued', value: stats?.issuedCopies ?? '—', icon: 'book_2' },
    { label: 'Overdue loans', value: stats?.overdueCount ?? overdue.length, icon: 'notification_important' },
  ];
  return <section className="mx-auto max-w-7xl space-y-6" aria-label="Library dashboard">
    <header className="rounded-2xl bg-gradient-to-br from-indigo-800 to-blue-700 p-6 text-white sm:p-8"><p className="text-sm font-semibold text-blue-100">Library &amp; learning resources</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">Library dashboard</h1><p className="mt-2 max-w-2xl text-sm text-blue-50">Keep the catalogue current, issue and receive books, and follow up on due loans.</p><button type="button" onClick={() => onNavigateTab('library')} className="mt-5 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-900 hover:bg-blue-50">Open library</button></header>
    {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(card => <article key={card.label} className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5"><div className="flex items-center justify-between"><p className="text-sm font-medium text-on-surface-variant">{card.label}</p><span className="material-symbols-outlined text-blue-700" aria-hidden="true">{card.icon}</span></div><p className="mt-3 text-3xl font-bold text-on-surface">{card.value}</p></article>)}</div>
    <div className="grid gap-4 lg:grid-cols-3"><button type="button" onClick={() => onNavigateTab('library')} className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 text-left hover:border-blue-300"><span className="material-symbols-outlined text-blue-700">add_circle</span><h2 className="mt-2 font-bold text-on-surface">Manage catalogue</h2><p className="mt-1 text-sm text-on-surface-variant">Add or update titles, copies, categories, and shelf locations.</p></button><button type="button" onClick={() => onNavigateTab('library')} className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 text-left hover:border-blue-300"><span className="material-symbols-outlined text-blue-700">assignment_return</span><h2 className="mt-2 font-bold text-on-surface">Circulation desk</h2><p className="mt-1 text-sm text-on-surface-variant">Issue books, record returns, and check active loans.</p></button><article className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5"><h2 className="font-bold text-on-surface">Next due</h2>{dueSoon.length ? <ul className="mt-3 space-y-2">{dueSoon.map(loan => <li key={loan.id} className="flex justify-between gap-3 text-sm"><span className="truncate text-on-surface">{loan.borrowerName} · {loan.bookTitle}</span><span className="shrink-0 text-on-surface-variant">{loan.dueDate}</span></li>)}</ul> : <p className="mt-2 text-sm text-on-surface-variant">No active loans due soon.</p>}</article></div>
  </section>;
};
