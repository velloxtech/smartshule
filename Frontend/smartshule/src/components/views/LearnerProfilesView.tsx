import {ResponsiveTable} from '../common/ResponsiveData';
import {LearnerIdentity} from '../common/LearnerProfileSections';
import {LearnerProfileModal} from '../modals/LearnerProfileModal';
import {LearnerAssessmentPortfolioPanel} from '../assessments/LearnerAssessmentPortfolioPanel';
import {LearnerVisualPortfolio} from '../assessments/LearnerVisualPortfolio';
import {printSchoolDocument} from '../../utils/documents/printSchoolDocument';
import React, { useEffect, useMemo, useState } from 'react';
import { apiService } from '../../services/api';
import { LearnerReportCardHistory, Student } from '../../types';
import { resolveGradeName } from '../../utils/formatters';

const label = (value?: string) => value ? value.replace(/_/g, ' ') : '—';
const dateLabel = (value?: string) => value && !Number.isNaN(Date.parse(value))
  ? new Date(value).toLocaleDateString('en-KE') : '—';

export const LearnerProfilesView: React.FC = () => {
  const [search, setSearch] = useState('');
  const [learners, setLearners] = useState<Student[]>([]);
  const [student, setStudent] = useState<Student | null>(null);
  const [reports, setReports] = useState<LearnerReportCardHistory[]>([]);
  const [openedId, setOpenedId] = useState('');
  const [year, setYear] = useState('');
  const [loadingLearners, setLoadingLearners] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [learnerError, setLearnerError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [retry, setRetry] = useState(0);
  const [schoolName, setSchoolName] = useState('');
  const [profileOpen,setProfileOpen]=useState(false),[choosing,setChoosing]=useState(true);
  const [learnerSection,setLearnerSection]=useState<'profile'|'portfolio'|'reports'>('profile');
  useEffect(()=>{if(choosing&&student&&window.matchMedia('(max-width: 1023px)').matches)document.getElementById('learner-profile-search')?.focus();},[choosing]);

  useEffect(() => {
    let live = true;
    apiService.getSchool().then(res => { if (live && res.success) setSchoolName(res.data?.name || ''); }).catch(() => {});
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let live = true;
    setLoadingLearners(true);
    setLearnerError('');
    const timer = setTimeout(async () => {
      try {
        const res = await apiService.getStudents({ search: search.trim(), limit: 50 });
        if (!res.success) throw new Error(res.message || 'Unable to load learners.');
        if (live) setLearners((res.data || []).slice(0, 50).map((s: any) => ({ ...s,
          name: s.name || [s.firstName, s.middleName, s.lastName].filter(Boolean).join(' '),
          admNo: s.admNo || s.admissionNumber || '', grade: s.grade || resolveGradeName(s.gradeLevel),
        })));
      } catch (err) {
        if (live) { setLearners([]); setLearnerError(err instanceof Error ? err.message : 'Unable to load learners.'); }
      } finally { if (live) setLoadingLearners(false); }
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [search, retry]);

  useEffect(() => {
    let live = true;
    setReports([]); setOpenedId(''); setYear(''); setHistoryError('');
    if (!student) { setLoadingHistory(false); return; }
    setLoadingHistory(true);
    apiService.getLearnerReportHistory(student.id).then(res => {
      if (!res.success) throw new Error(res.message || 'Unable to load report card history.');
      if (live) setReports(res.data || []);
    }).catch(err => {
      if (live) setHistoryError(err instanceof Error ? err.message : 'Unable to load report card history.');
    }).finally(() => { if (live) setLoadingHistory(false); });
    return () => { live = false; };
  }, [student?.id, retry]);

  const years = useMemo(() => Array.from(new Map(reports.map(r => [r.academicYearId, r.academicYearName]))), [reports]);
  const groups = years.filter(([id]) => !year || id === year).map(([id, name]) => ({ id, name,
    reports: reports.filter(r => r.academicYearId === id) }));
  const opened = reports.find(r => r.id === openedId);
  const selectStudent = (learner: Student) => {
    setChoosing(false);setProfileOpen(false);
    if (learner.id === student?.id) return;
    setReports([]); setOpenedId(''); setHistoryError(''); setLoadingHistory(true); setStudent(learner);
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-2xl font-bold text-on-surface">Learner Profiles</h1>
        <p className="text-sm text-on-surface-variant mt-1">Open a learner’s profile and portfolio separately.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] print:block">
        <section className="no-print bg-surface-container-lowest rounded-2xl border border-outline-variant/30 p-4 self-start space-y-5">
          <nav aria-label="Learner pages" className="space-y-2">
            <h2 className="text-sm font-bold text-on-surface">Learner pages</h2>
            {(['profile','portfolio','reports'] as const).map(section=><button key={section} type="button" disabled={!student} onClick={()=>setLearnerSection(section)} aria-current={learnerSection===section?'page':undefined} className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50 ${learnerSection===section?'border-primary bg-primary text-white':'border-outline-variant/40 bg-white text-on-surface hover:bg-surface-container-low'}`}>{section==='profile'?'Profile':section==='portfolio'?'Portfolio':'CBC Report Cards'}</button>)}
            {student && !choosing && <button type="button" className="ui-button ui-button-secondary w-full lg:hidden" onClick={()=>setChoosing(true)}>Change learner</button>}
          </nav>
          {(!student || choosing) && <div>
          <label htmlFor="learner-profile-search" className="block text-sm font-semibold mb-2">Find a learner</label>
          <input id="learner-profile-search" type="search" value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Name or admission number" className="ui-field" />
          <p className="text-xs text-on-surface-variant my-3">Search by name or admission number.</p>
          {loadingLearners ? <p role="status" className="p-3 text-sm">Loading learners…</p> : learnerError ? (
            <div role="alert"><p className="text-error text-sm">{learnerError}</p><button onClick={() => setRetry(n => n + 1)} className="text-primary underline mt-2">Retry</button></div>
          ) : learners.length === 0 ? <p className="p-3 text-sm">No learners found.</p> : (
            <div className="space-y-2 max-h-72 lg:max-h-[60vh] overflow-y-auto">
              {learners.map(learner => <button key={learner.id} onClick={() => selectStudent(learner)} aria-pressed={student?.id === learner.id}
                className={`w-full text-left p-3 rounded-xl border ${student?.id === learner.id ? 'border-primary bg-primary/10' : 'border-outline-variant/30 hover:bg-surface-container-low'}`}>
                <span className="block font-semibold text-sm">{learner.name}</span>
                <span className="text-xs text-on-surface-variant">{learner.admNo} · {learner.grade}</span>
              </button>)}
            </div>
          )}
          </div>}
        </section>
        <section className="min-w-0 space-y-5">
          {!student ? <div className="no-print bg-surface-container-lowest rounded-2xl p-10 text-center text-on-surface-variant">Select a learner to open their profile or portfolio.</div> : <>
            {learnerSection==='profile' && <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 p-4 sm:p-5 space-y-4"><LearnerIdentity student={student}/><div className="border-t border-outline-variant/20 pt-4"><p className="text-sm text-on-surface-variant">Personal details, family contacts and learning support information.</p><button type="button" className="ui-button ui-button-primary mt-3" onClick={()=>setProfileOpen(true)}>Open full profile</button></div></div>}
            {learnerSection==='portfolio' && <div className="space-y-6"><LearnerAssessmentPortfolioPanel studentId={student.id}/><LearnerVisualPortfolio studentId={student.id}/></div>}
            {learnerSection==='reports' && <>
            {loadingHistory ? <p role="status" className="no-print">Loading report card history…</p> : historyError ? (
              <div role="alert" className="no-print rounded-xl bg-error-container p-4"><p>{historyError}</p><button onClick={() => setRetry(n => n + 1)} className="underline mt-2">Retry</button></div>
            ) : reports.length === 0 ? <div className="no-print bg-surface-container-lowest p-8 rounded-2xl text-center">No saved report cards for this learner yet. Reports will appear here once they have been generated.</div> : <>
              <div className="no-print flex flex-wrap items-center gap-3">
                <label htmlFor="learner-history-year" className="text-sm font-semibold">Academic year</label>
                <select id="learner-history-year" value={year} onChange={e => { setYear(e.target.value); setOpenedId(''); }} className="ui-field w-full sm:w-auto">
                  <option value="">All years</option>{years.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              </div>
              <div className="no-print space-y-5">
                {groups.map(group => <section key={group.id}>
                  <h3 className="font-bold text-primary mb-3">{group.name}</h3>
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{group.reports.map(report => (
                    <button key={report.id} onClick={() => setOpenedId(report.id)} aria-pressed={openedId === report.id}
                      className={`text-left bg-surface-container-lowest border rounded-2xl p-4 ${openedId === report.id ? 'border-primary ring-1 ring-primary' : 'border-outline-variant/30 hover:border-primary'}`}>
                      <span className="block font-bold">{report.termName}</span>
                      <span className="block text-sm mt-1">{resolveGradeName(report.gradeLevel)}</span>
                      <span className="block text-xs text-on-surface-variant mt-2">{label(report.overallPerformanceLevel)} · Created {dateLabel(report.createdAt)}</span>
                      <span className="block text-sm text-primary font-semibold mt-3">View report card →</span>
                    </button>
                  ))}</div>
                </section>)}
              </div>
              {opened && <article className="bg-surface-container-lowest border border-outline-variant/30 rounded-2xl p-5 sm:p-7 space-y-5 print:border-0 print:p-0" aria-label="Selected report card">
                <div className="flex flex-wrap justify-between gap-3">
                  <div><p className="font-bold text-primary">{schoolName}</p><h3 className="text-lg font-bold">{opened.academicYearName} · {opened.termName} Report Card</h3><p className="text-sm">{resolveGradeName(opened.gradeLevel)} · {label(opened.overallPerformanceLevel)}</p></div>
                  <button onClick={() => void printSchoolDocument()} className="no-print self-start bg-primary text-white px-4 py-2 rounded-xl text-sm">Print / Save PDF</button>
                </div>
                <ResponsiveTable className="overflow-x-auto" role="region" aria-label="Report card learning areas" tabIndex={0}><table className="w-full min-w-[640px] print:min-w-0 text-sm text-left">
                  <thead><tr><th className="p-2">Learning area</th><th className="p-2">Score</th><th className="p-2">Performance</th><th className="p-2">Remarks</th></tr></thead>
                  <tbody>{opened.learningAreaAssessments.map((area, i) => <tr key={`${area.learningAreaId}-${i}`}>
                    <td className="p-2">{area.learningAreaName}</td><td className="p-2">{area.score ?? '—'}</td><td className="p-2">{label(area.performanceLevel)}</td><td className="p-2">{area.teacherRemarks || '—'}</td>
                  </tr>)}</tbody>
                </table></ResponsiveTable>
                <div className="flex flex-wrap gap-6 text-sm">
                  {opened.meanGrade && <p><strong>Mean grade:</strong> {opened.meanGrade}</p>}
                  {opened.totalMarks != null && <p><strong>Total marks:</strong> {opened.totalMarks}</p>}
                  {opened.classPosition != null && <p><strong>Class position:</strong> {opened.classPosition} / {opened.classPopulation ?? '—'}</p>}
                  {opened.attendanceSummary && <p><strong>Attendance:</strong> {opened.attendanceSummary.present} / {opened.attendanceSummary.total} days</p>}
                </div>
                {[{ title: 'Core competencies', entries: opened.coreCompetencyAssessments?.map(c => ({ name: c.competency, ...c })) },
                  { title: 'Core values', entries: opened.valueAssessments?.map(v => ({ name: v.value, ...v })) }].map(group => group.entries?.length ? (
                  <div key={group.title}><h4 className="font-semibold mb-2">{group.title}</h4><div className="grid gap-2 sm:grid-cols-2 text-sm">{group.entries.map(entry => <p key={entry.name}>{label(entry.name)}: {label(entry.performanceLevel)}{entry.remarks ? ` · ${entry.remarks}` : ''}</p>)}</div></div>
                ) : null)}
                <div className="text-sm space-y-3"><p><strong>Class teacher remarks:</strong> {opened.classTeacherRemarks || '—'}</p><p><strong>Head teacher remarks:</strong> {opened.headTeacherRemarks || '—'}</p></div>
                <p className="text-xs text-on-surface-variant">Closing date: {dateLabel(opened.closingDate)} · Next term opens: {dateLabel(opened.nextTermOpeningDate)}</p>
              </article>}
            </>}
            </>}
          </>}
        </section>
      </div>
      <LearnerProfileModal isOpen={profileOpen} student={student} onClose={()=>setProfileOpen(false)}/>
    </div>
  );
};
