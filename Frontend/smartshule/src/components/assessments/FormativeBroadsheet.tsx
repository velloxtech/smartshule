import {ResponsiveTable} from '../common/ResponsiveData';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { AcademicTerm, AcademicYear, AssessmentRecord, Student } from '../../types';
import { apiService } from '../../services/api';
import { buildFormativeBroadsheet, compareFormativeGrades, formativeAreaKey, formativeLevels, normalizeGrade } from '../../utils/formativeBroadsheet';

const ratingStyles: Record<string, string> = {
  EE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  ME: 'bg-blue-50 text-blue-800 border-blue-200',
  AE: 'bg-amber-50 text-amber-900 border-amber-200',
  BE: 'bg-rose-50 text-primary border-rose-200',
};
export const FormativeRating: React.FC<{ rating: string }> = ({ rating }) => <span
  title={formativeLevels[rating] || rating}
  className={`inline-flex rounded-md border px-2 py-1 text-xs font-bold ${ratingStyles[rating] || 'bg-slate-50 text-slate-700 border-slate-200'}`}
>{rating || 'Not recorded'}</span>;

interface Props {
  assessments: AssessmentRecord[];
  students: Student[];
  readOnly: boolean;
  deletingId: string | null;
  onDelete: (id: string) => void;
  onNew: () => void;
}

export const FormativeBroadsheet: React.FC<Props> = ({ assessments, students, readOnly, deletingId, onDelete, onNew }) => {
  const [selectedGrade, setSelectedGrade] = useState('');
  const [stream, setStream] = useState('');
  const [area, setArea] = useState('');
  const [query, setQuery] = useState('');
  const [rating, setRating] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [year, setYear] = useState('');
  const [term, setTerm] = useState('');
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [periodError, setPeriodError] = useState(false);
  const [expandedLearner, setExpandedLearner] = useState<string | null>(null);
  const historyHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    let active = true;
    Promise.allSettled([apiService.getAcademicYears(), apiService.getTerms()]).then(([yearResult, termResult]) => {
      if (!active) return;
      if (yearResult.status === 'fulfilled' && yearResult.value.success) setYears(yearResult.value.data || []);
      if (termResult.status === 'fulfilled' && termResult.value.success) setTerms(termResult.value.data || []);
      setPeriodError(yearResult.status === 'rejected' || termResult.status === 'rejected'
        || (yearResult.status === 'fulfilled' && !yearResult.value.success) || (termResult.status === 'fulfilled' && !termResult.value.success));
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (expandedLearner) {
      historyHeading.current?.focus({ preventScroll: true });
      historyHeading.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [expandedLearner]);
  const grades = useMemo(() => Array.from(new Set([
    ...students.map(student => normalizeGrade(student.grade)),
    ...assessments.map(record => normalizeGrade(record.grade)),
  ].filter(Boolean))).sort(compareFormativeGrades), [assessments, students]);
  const grade = grades.includes(selectedGrade) ? selectedGrade : grades[0] || '';
  const streams = useMemo(() => Array.from(new Set(students.filter(student => normalizeGrade(student.grade) === grade)
    .map(student => student.stream).filter(Boolean))).sort(), [grade, students]);
  const scopedRecords = useMemo(() => assessments.filter(record => normalizeGrade(record.grade) === grade
    && (!stream || students.some(student => student.id === record.studentId && student.stream === stream))), [assessments, students, grade, stream]);
  const areas = useMemo(() => Array.from(new Map<string, string>(scopedRecords.map(record => [formativeAreaKey(record), record.learningArea])).entries())
    .sort((a, b) => a[1].localeCompare(b[1])), [scopedRecords]);
  const sheet = useMemo(() => buildFormativeBroadsheet(assessments, students, { grade, stream, area, query, rating, from, to, year, term }),
    [assessments, students, grade, stream, area, query, rating, from, to, year, term]);
  const expanded = sheet.rows.find(row => row.id === expandedLearner);
  const invalidDates = Boolean(from && to && from > to);
  const filterChanged = () => setExpandedLearner(null);
  const resetFilters = () => { setStream(''); setArea(''); setQuery(''); setRating(''); setFrom(''); setTo(''); setYear(''); setTerm(''); filterChanged(); };
  const dateLabel = (date: string) => {
    const value = new Date(date);
    return Number.isFinite(value.getTime()) ? value.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date not recorded';
  };

  return <div className="min-w-0 space-y-4">
    <section aria-label="Assessment filters" className="rounded-2xl border border-outline-variant/30 bg-white p-4 print:hidden">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="min-w-0 text-sm font-semibold">Class
          <select className="ui-field mt-1 w-full" value={grade} onChange={event => { setSelectedGrade(event.target.value); setStream(''); setArea(''); filterChanged(); }}>
            {!grades.length && <option value="">No classes available</option>}
            {grades.map(value => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">Stream
          <select className="ui-field mt-1 w-full" value={stream} onChange={event => { setStream(event.target.value); setArea(''); filterChanged(); }}>
            <option value="">All streams</option>{streams.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">Learning area
          <select className="ui-field mt-1 w-full" value={area} onChange={event => { setArea(event.target.value); filterChanged(); }}>
            <option value="">All learning areas</option>{areas.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold">Find learner
          <input type="search" className="ui-field mt-1 w-full" placeholder="Name or admission number" value={query} onChange={event => { setQuery(event.target.value); filterChanged(); }} />
        </label>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer py-2 font-semibold text-primary">Period and rubric filters{(from || to || rating || year || term) ? ' · Applied' : ''}</summary>
        <div className="mt-2 grid grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="font-semibold">Academic year<select className="ui-field mt-1 w-full" value={year} onChange={event => { setYear(event.target.value); setTerm(''); filterChanged(); }}><option value="">All years</option>{years.map(value => <option key={value.id} value={value.id}>{value.name}</option>)}</select></label>
          <label className="font-semibold">Term<select className="ui-field mt-1 w-full" value={term} onChange={event => { setTerm(event.target.value); filterChanged(); }}><option value="">All terms</option>{terms.filter(value => !year || value.academicYearId === year).map(value => <option key={value.id} value={value.id}>{value.name}{!year ? ` · ${years.find(item => item.id === value.academicYearId)?.name || value.academicYearId}` : ''}</option>)}</select></label>
          <label className="font-semibold">From date<input type="date" className="ui-field mt-1 w-full" value={from} max={to || undefined} onChange={event => { setFrom(event.target.value); filterChanged(); }} /></label>
          <label className="font-semibold">To date<input type="date" className="ui-field mt-1 w-full" value={to} min={from || undefined} onChange={event => { setTo(event.target.value); filterChanged(); }} /></label>
          <label className="font-semibold">Latest rubric<select className="ui-field mt-1 w-full" value={rating} onChange={event => { setRating(event.target.value); filterChanged(); }}>
            <option value="">All levels</option>{Object.entries(formativeLevels).map(([value, name]) => <option key={value} value={value}>{value} · {name}</option>)}<option value="missing">Missing assessments</option>
          </select></label>
          <button type="button" className="ui-button ui-button-secondary" onClick={resetFilters}>Clear filters</button>
        </div>
        {periodError && <p className="mt-2 text-xs text-amber-900">Academic periods could not be loaded. Use the date range to narrow the results.</p>}
      </details>
      {invalidDates && <p role="alert" className="mt-2 text-sm text-red-800">The end date must be on or after the start date.</p>}
    </section>

    <section className="overflow-hidden rounded-2xl border border-outline-variant/30 bg-white" aria-labelledby="formative-sheet-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/30 p-4">
        <div className="min-w-0">
          <h2 id="formative-sheet-heading" className="font-bold text-on-surface">{grade || 'Class'}{stream ? ` · ${stream}` : ''} · {area ? areas.find(([id]) => id === area)?.[1] || 'Learning area' : 'Formative broadsheet'}</h2>
          <p className="mt-1 text-xs text-on-surface-variant">Latest observation per {area ? 'sub-strand' : 'learning area'} · {year ? years.find(value => value.id === year)?.name : 'All years'}{term ? ` · ${terms.find(value => value.id === term)?.name}` : ''} · {from || to ? `${from || 'Start'} to ${to || 'No end date'}` : 'All dates'} · Open a learner for history.</p>
        </div>
        <p className="text-sm text-on-surface-variant" aria-live="polite"><strong>{sheet.rows.length}</strong> learners · <strong>{sheet.recordCount}</strong> observations</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-outline-variant/30 px-4 py-3 text-xs">
        {Object.entries(formativeLevels).map(([level, name]) => <span key={level} className="inline-flex items-center gap-1.5" title={name}><FormativeRating rating={level} /><span>{name.replace(' Expectations', '')}</span><strong>{sheet.counts[level]}</strong></span>)}
        {sheet.columns.length > 0 && <span className="text-on-surface-variant">{sheet.counts.missing} missing cells</span>}
        <span className="text-on-surface-variant">Counts reflect the latest cells shown.</span>
      </div>
      {sheet.rows.length ? <>
        <ResponsiveTable role="region" aria-label="Formative class broadsheet, scroll horizontally for more learning areas" tabIndex={0} className="hidden max-h-[65vh] overflow-auto md:block print:block print:max-h-none">
          <table className="w-full min-w-[680px] border-collapse text-sm print:min-w-0">
            <caption className="sr-only">Learner formative results. A dash means no assessment recorded. Select a learner to view observation history.</caption>
            <thead className="sticky top-0 z-20 bg-slate-50 text-left text-xs text-slate-700"><tr>
              <th scope="col" className="sticky left-0 z-30 min-w-[220px] border-b border-r border-slate-200 bg-slate-50 p-3">Learner / Admission no.</th>
              {sheet.columns.map(column => <th scope="col" key={column.key} className="min-w-[150px] max-w-[220px] border-b border-r border-slate-200 p-3"><span className="block">{column.label}</span>{column.strand && <span className="mt-1 block font-normal text-slate-500">{column.strand}</span>}</th>)}
              <th scope="col" className="border-b border-slate-200 p-3 text-center">Assessed</th>
            </tr></thead>
            <tbody>{sheet.rows.map(row => <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50">
              <th scope="row" className="sticky left-0 z-10 border-r border-slate-200 bg-white p-3 text-left font-normal">
                <button type="button" className="min-h-11 text-left font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-2" aria-expanded={row.id === expandedLearner} aria-controls="formative-learner-history" onClick={() => setExpandedLearner(row.id === expandedLearner ? null : row.id)}>{row.name}<span className="mt-0.5 block text-xs font-normal text-slate-500">{row.admNo || 'Admission no. not recorded'}{row.stream ? ` · ${row.stream}` : ''}</span></button>
              </th>
              {sheet.columns.map(column => {
                const observations = row.cells.get(column.key) || [];
                return <td key={column.key} className="border-r border-slate-100 p-3 text-center">{observations[0] ? <><FormativeRating rating={observations[0].rating} /><span className="mt-1 block whitespace-nowrap text-[11px] text-slate-500">{dateLabel(observations[0].date)}</span></> : <span className="text-slate-400" aria-label="Not assessed">—</span>}</td>;
              })}
              <td className="p-3 text-center text-xs tabular-nums">{sheet.columns.length ? `${row.cells.size} / ${sheet.columns.length}` : 'Not assessed'}</td>
            </tr>)}</tbody>
          </table>
        </ResponsiveTable>
        <div className="divide-y divide-slate-200 md:hidden print:hidden">{sheet.rows.map(row => <article key={row.id} className="p-4">
          <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-primary" aria-expanded={row.id === expandedLearner} aria-controls="formative-learner-history" onClick={() => setExpandedLearner(row.id === expandedLearner ? null : row.id)}><span className="min-w-0 font-semibold">{row.name}<span className="mt-1 block text-xs font-normal text-slate-600">{row.admNo}{row.stream ? ` · ${row.stream}` : ''}</span></span><span className="shrink-0 text-xs font-semibold">View history</span></button>
          <dl className="mt-3 space-y-2">{sheet.columns.map(column => <div key={column.key} className="flex items-center justify-between gap-3 text-sm"><dt className="min-w-0 break-words">{column.label}</dt><dd className="shrink-0">{row.cells.get(column.key)?.[0] ? <FormativeRating rating={row.cells.get(column.key)![0].rating} /> : <span className="text-xs text-slate-500">Not assessed</span>}</dd></div>)}</dl>
          {!row.history.length && <p className="mt-2 text-xs text-slate-500">No assessments recorded in this selection.</p>}
        </article>)}</div>
        {!sheet.columns.length && <p className="border-t border-slate-200 p-4 text-sm text-slate-600">No assessment observations in this date range. Learners are shown so missing records remain visible.</p>}
      </> : <div className="px-4 py-8 text-center">
        <h3 className="font-semibold">{query || rating || from || to ? 'No matching learners' : 'No assessment records yet'}</h3>
        <p className="mt-2 text-sm text-slate-600">{query || rating || from || to ? 'Adjust the filters to view more results.' : 'Recorded classroom assessments will appear here.'}</p>
        {!readOnly && <button type="button" className="ui-button ui-button-primary mt-4" onClick={onNew}>Record assessment</button>}
      </div>}
    </section>

    <section id="formative-learner-history" aria-label="Learner assessment history" className={expanded ? 'rounded-2xl border border-outline-variant/30 bg-white p-4 print:hidden' : 'hidden'}>
      {expanded && <>
        <div className="mb-4 flex items-center justify-between gap-3"><h2 ref={historyHeading} tabIndex={-1} className="font-bold">{expanded.name} · Assessment history</h2><button type="button" className="ui-button ui-button-secondary" onClick={() => setExpandedLearner(null)}>Close history</button></div>
        {!expanded.history.length && <p className="text-sm text-slate-600">No observations recorded for this learner in the selected scope.</p>}
        <div className="divide-y divide-slate-200">{expanded.history.map(record => <article key={record.id} className="py-3 first:pt-0">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">{record.learningArea} · {record.subStrand}</h3><FormativeRating rating={record.rating} /></div>
          <p className="mt-1 text-xs text-slate-600">{[record.strand, dateLabel(record.date), record.recordedBy].filter(Boolean).join(' · ')}</p>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm">{record.evidence || 'No evidence notes recorded.'}</p>
          {record.targetedCompetencies?.length > 0 && <p className="mt-2 text-xs text-slate-600">Competencies: {record.targetedCompetencies.join(', ').replace(/_/g, ' ')}</p>}
          {record.valuesObserved?.length > 0 && <p className="mt-1 text-xs text-slate-600">Values: {record.valuesObserved.join(', ').replace(/_/g, ' ')}</p>}
          {!readOnly && <button type="button" className="ui-button ui-button-secondary mt-3 text-red-800" disabled={deletingId === record.id} onClick={() => onDelete(record.id)}>{deletingId === record.id ? 'Deleting…' : 'Delete observation'}</button>}
        </article>)}</div>
      </>}
    </section>
  </div>;
};
