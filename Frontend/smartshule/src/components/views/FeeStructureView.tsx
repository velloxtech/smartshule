import React, { useState, useEffect, useMemo } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiService } from '../../services/api';
import { FeeStructure, SchoolInfo, AcademicTerm, AcademicYear, UserRole } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { CreateFeeStructureModal } from '../modals/CreateFeeStructureModal';
import { StationeryRequirementsModal } from '../modals/StationeryRequirementsModal';
import { resolveGradeName, resolveAcademicYearName } from '../../utils/formatters';
import {resolveTermNumber, getStructureTermClassification as classifyStructure, getTermName as termName, getItemTermAmount, getStructureTermTotal as structureTotal, buildFeeTiers, filterFeeStructures, filterFeeTiers, FeeTermFilter} from '../../utils/feeStructureTerms';

const OTHER_CHARGES = [
  { item: 'Admission Fee (New students on enrollment)', amount: 'Per school admission schedule', frequency: 'One-time on admission' },
  { item: 'School Lunch Program', amount: 'Optional enrollment', frequency: 'Per Term / Monthly' },
  { item: 'Official Track Suit & Uniform', amount: 'Per school store inventory', frequency: 'Uniform Requirement' },
  { item: 'School Diary & Assessment Materials', amount: 'Per termly schedule', frequency: 'Annual / Termly' },
];

export const FeeStructureView: React.FC = () => {
  const { user, activeViewMode, isStaffWithChildren } = useAuth();
  const isParentView = user?.role === UserRole.PARENT || user?.role === UserRole.GUARDIAN || (isStaffWithChildren && activeViewMode === 'PARENT');
  const [structures, setStructures] = useState<FeeStructure[]>([]);
  const [loading, setLoading] = useState(true);
  const [termsLoading,setTermsLoading]=useState(false);
  const [years,setYears]=useState<AcademicYear[]>([]);
  const [selectedYear,setSelectedYear]=useState('');
  const [terms,setTerms]=useState<AcademicTerm[]>([]);
  const getStructureTermClassification=(s:FeeStructure)=>classifyStructure(s,terms);
  const getStructureTermTotal=(s?:FeeStructure,n?:1|2|3)=>structureTotal(s,n,terms);
  const getTermName=(id?:string)=>termName(id,terms);
  const [school, setSchool] = useState<SchoolInfo | null>(null);

  // Modals state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingStructure, setEditingStructure] = useState<FeeStructure | null>(null);
  const [isRequirementsOpen, setIsRequirementsOpen] = useState(false);
  const [modalTerm, setModalTerm] = useState<'ALL' | 'TERM_1' | 'TERM_2' | 'TERM_3'>('ALL');
  const [modalGrade, setModalGrade] = useState<string | undefined>(undefined);

  // Filters & layout state
  // Supports 'ALL', 'TERM_1', 'TERM_2', and 'TERM_3'
  const [selectedTerm, setSelectedTerm] = useState<FeeTermFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'matrix' | 'cards'>('matrix');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [res, schoolRes, yearsRes] = await Promise.all([
        apiService.getFeeStructures().catch(() => ({ success: false, data: [] })),
        apiService.getSchool().catch(() => null),
        apiService.getYears().catch(()=>null),
      ]);
      if (res?.success && Array.isArray(res.data)) {
        setStructures(res.data);
        const loadedYears=yearsRes?.success?yearsRes.data||[]:[];
        setYears(loadedYears);
        setSelectedYear(previous=>previous||loadedYears.find(y=>y.isCurrent)?.id||loadedYears[0]?.id||[...new Set(res.data.map(s=>s.academicYearId))].sort().reverse()[0]||'');
      } else {
        setStructures([]);
      }
      if (schoolRes?.data) {
        setSchool(schoolRes.data);
      }
    } catch {
      setStructures([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isParentView) setStructures([]);
    loadData();
  }, [isParentView]);

  const handleOpenEdit = (s: FeeStructure) => {
    setEditingStructure(s);
    setModalTerm(selectedTerm);
    setModalGrade(s.gradeLevel);
    setIsCreateOpen(true);
  };

  const handleOpenCreate = (term?: 'ALL' | 'TERM_1' | 'TERM_2' | 'TERM_3', grade?: string) => {
    setEditingStructure(null);
    setModalTerm(term || selectedTerm);
    setModalGrade(grade);
    setIsCreateOpen(true);
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"? This cannot be undone.`)) {
      return;
    }
    try {
      const res = await apiService.deleteFeeStructure(id);
      if (res?.success) {
        setStructures((prev) => prev.filter((s) => s.id !== id));
        setFeedbackMsg({ type: 'success', text: `Fee schedule "${title}" deleted successfully.` });
      } else {
        throw new Error(res?.message || 'Delete failed');
      }
    } catch (err: any) {
      alert(err.message || 'Error deleting fee structure');
    }
  };

  useEffect(()=>{
    if(!selectedYear)return;
    let active=true;setTerms([]);setTermsLoading(true);
    apiService.getTerms(selectedYear).then(res=>{
      if(!res.success)throw new Error('Could not load academic terms.');
      if(active)setTerms(res.data||[]);
    }).catch(()=>{if(active)setFeedbackMsg({type:'error',text:'Academic terms could not be loaded. Retry before filtering schedules with saved term IDs.'});})
      .finally(()=>{if(active)setTermsLoading(false);});
    return ()=>{active=false;};
  },[selectedYear]);
  const yearOptions=useMemo(()=>{
    const options=new Map(years.map(year=>[year.id,year.name||String(year.year||year.id)]));
    structures.forEach(s=>{if(!options.has(s.academicYearId))options.set(s.academicYearId,resolveAcademicYearName(s.academicYearId));});
    return [...options].map(([id,name])=>({id,name}));
  },[years,structures]);
  const yearStructures=useMemo(()=>structures.filter(s=>s.academicYearId===selectedYear),[structures,selectedYear]);
  const dynamicTiers=useMemo(()=>buildFeeTiers(yearStructures,terms),[yearStructures,terms]);
  const filteredStructures=useMemo(()=>filterFeeStructures(yearStructures,selectedTerm,searchQuery,terms),[yearStructures,selectedTerm,searchQuery,terms]);
  const filteredTiers=useMemo(()=>filterFeeTiers(dynamicTiers,selectedTerm,searchQuery),[dynamicTiers,selectedTerm,searchQuery]);

  // Quick aggregate numbers for active term filter
  const termSummaryStats = useMemo(() => {
    let activeTotal = 0;
    if (selectedTerm === 'TERM_1') {
      activeTotal = filteredTiers.reduce((sum, t) => sum + t.totalT1, 0);
    } else if (selectedTerm === 'TERM_2') {
      activeTotal = filteredTiers.reduce((sum, t) => sum + t.totalT2, 0);
    } else if (selectedTerm === 'TERM_3') {
      activeTotal = filteredTiers.reduce((sum, t) => sum + t.totalT3, 0);
    } else {
      activeTotal = filteredTiers.reduce((sum, t) => sum + t.annualTotal, 0);
    }
    return {
      activeTotal,
      gradeCount: filteredTiers.length,
      schedulesCount: filteredStructures.length,
    };
  }, [filteredTiers, filteredStructures, selectedTerm]);

  const getSchoolLogoBase64 = async (customUrl?: string): Promise<string | null> => {
    const urlsToTry = [customUrl, '/logo.png', '/logo.jpg'].filter(Boolean) as string[];
    for (const url of urlsToTry) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const blob = await res.blob();
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (base64 && base64.startsWith('data:image')) return base64;
      } catch {}
    }
    return null;
  };

  // Generate comprehensive PDF showing each specific charge item line-by-line
  const downloadOfficialPDF = async () => {
    if (filteredStructures.length === 0) {
      alert('No fee schedules match the selected year, term and search.');
      return;
    }

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const logoBase64 = await getSchoolLogoBase64(school?.logoUrl);

    const schoolName = school?.name || 'GRACE SEEDS SCHOOL';
    const address = school?.address || 'P.O Box 12-40123';
    const phone = school?.phone || '0745436312';
    const motto = school?.motto || 'The Future Begins Here';

    // Top burgundy header line
    doc.setFillColor(122, 18, 40);
    doc.rect(0, 0, 210, 5, 'F');

    let curY = 12;
    if (logoBase64) {
      try {
        doc.addImage(logoBase64, 'PNG', 14, curY, 16, 16);
      } catch {}
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(122, 18, 40);
    doc.text(schoolName, 34, curY + 4);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`"${motto}" · ${address} · Tel: ${phone}`, 34, curY + 9);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 41, 59);
    doc.text('OFFICIAL ITEMIZED FEE SCHEDULE & INVOICING BREAKDOWN', 34, curY + 14);

    curY += 20;

    // SECTION 1: Summary Matrix by Term
    const termNum=resolveTermNumber(selectedTerm);
    const summaryRows=filteredTiers.map(t=>typeof termNum==='number'
      ?[t.gradeName,`KES ${(termNum===1?t.totalT1:termNum===2?t.totalT2:t.totalT3).toLocaleString()}`]
      :[t.gradeName,`KES ${t.totalT1.toLocaleString()}`,`KES ${t.totalT2.toLocaleString()}`,`KES ${t.totalT3.toLocaleString()}`,`KES ${t.annualTotal.toLocaleString()}`]);
    doc.setFontSize(9);doc.text(`${yearOptions.find(y=>y.id===selectedYear)?.name||selectedYear} · ${getTermName(selectedTerm)}${searchQuery.trim()?` · Search: ${searchQuery.trim()}`:''}`,14,curY);
    curY+=5;
    autoTable(doc, {
      startY: curY,
      head: [typeof termNum==='number'?['Grade / Education Level',`${getTermName(selectedTerm)} Total`]:['Grade / Education Level', 'Term 1 Total', 'Term 2 Total', 'Term 3 Total', 'Annual Total']],
      body: summaryRows,
      theme: 'grid',
      headStyles: { fillColor: [122, 18, 40], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [31, 41, 55], cellPadding: 2.5 },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: 14, right: 14 },
    });

    let lastTable = (doc as any).lastAutoTable;
    curY = (lastTable && lastTable.finalY ? lastTable.finalY : 100) + 8;

    // SECTION 2: Itemized Line Items (What is actually charged for)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(122, 18, 40);
    doc.text('ITEMIZED FEE COMPONENTS & CHARGE BREAKDOWN', 14, curY);
    curY += 3;

    // Build itemized rows from all active database schedules
    const itemizedRows: (string | number)[][] = [];
    filteredStructures.forEach((s) => {
      const gName = resolveGradeName(s.gradeLevel);
      const tName = selectedTerm==='ALL'?getTermName(s.termId):getTermName(selectedTerm);
      const termNum=selectedTerm==='ALL'?undefined:resolveTermNumber(selectedTerm);
      const annual=getStructureTermClassification(s)==='ALL';
      if (s.items && s.items.length > 0) {
        s.items.forEach((it, idx) => {
          itemizedRows.push([
            idx === 0 ? `${gName} (${tName})` : '',
            it.name,
            it.category || 'Tuition',
            it.isOptional ? 'Optional' : 'Mandatory',
            `KES ${(typeof termNum==='number'?getItemTermAmount(it,termNum,annual):Number(it.amount)||0).toLocaleString()}`,
          ]);
        });
      } else {
        itemizedRows.push([`${gName} (${tName})`, 'Standard Tuition Block', 'Tuition', 'Mandatory', `KES ${getStructureTermTotal(s,typeof termNum==='number'?termNum:undefined).toLocaleString()}`]);
      }
    });

    autoTable(doc, {
      startY: curY,
      head: [['Class / Term Reference', 'Fee Item Description', 'Category', 'Billing Type', 'Term Amount']],
      body: itemizedRows.length > 0 ? itemizedRows : [['-', 'No items configured', '-', '-', 'KES 0']],
      theme: 'grid',
      headStyles: { fillColor: [71, 85, 105], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [51, 65, 85], cellPadding: 2 },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      columnStyles: {
        0: { cellWidth: 55, fontStyle: 'bold' },
        1: { cellWidth: 55 },
        2: { cellWidth: 32 },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    lastTable = (doc as any).lastAutoTable;
    curY = (lastTable && lastTable.finalY ? lastTable.finalY : 170) + 8;

    // Check if new page is needed for Other Charges & Payment instructions
    if (curY + 50 > 280) {
      doc.addPage('a4', 'portrait');
      curY = 16;
    }

    // SECTION 3: Other Charges
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(122, 18, 40);
    doc.text('OTHER INSTITUTIONAL LEVIES & WELFARE CHARGES', 14, curY);
    curY += 3;

    autoTable(doc, {
      startY: curY,
      head: [['Charge Description', 'Amount', 'Billing Type & Frequency']],
      body: OTHER_CHARGES.map((c) => [c.item, c.amount, c.frequency]),
      theme: 'grid',
      headStyles: { fillColor: [122, 18, 40], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
      bodyStyles: { fontSize: 7.5, textColor: [31, 41, 55], cellPadding: 2 },
      columnStyles: {
        0: { cellWidth: 95 },
        1: { cellWidth: 35, fontStyle: 'bold' },
        2: { cellWidth: 52 },
      },
      margin: { left: 14, right: 14 },
    });

    lastTable = (doc as any).lastAutoTable;
    curY = (lastTable && lastTable.finalY ? lastTable.finalY : 220) + 8;

    if (curY + 30 > 280) {
      doc.addPage('a4', 'portrait');
      curY = 16;
    }

    // Payment Box
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, curY, 182, 20, 2, 2, 'FD');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, curY, 182, 20, 2, 2, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(122, 18, 40);
    doc.text('OFFICIAL PAYMENT INSTRUCTIONS:', 18, curY + 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    doc.text('M-PESA PAYBILL: 522533   |   ACCOUNT NUMBER: 8048859#<LEARNER NAME AND GRADE>', 18, curY + 11);
    doc.text('Official school receipts will be issued electronically upon bank confirmation.', 18, curY + 16);

    const yearLabel=yearOptions.find(year=>year.id===selectedYear)?.name||selectedYear;
    doc.save(`Fee_Schedule_${yearLabel.replace(/[^a-z0-9]+/gi,'_')}_${selectedTerm}.pdf`);
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* 1. Header & Quick Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface flex items-center gap-2">
            <span>Fee Structures</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              {filteredStructures.length} Invoicing Schedules Active
            </span>
          </h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            {isParentView
              ? 'View and download the fee schedules that apply to your linked learner(s).'
              : 'Manage annual and termly fee schedules, statutory levies, and line-item breakdowns across all classes.'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isParentView && (
            <button
              onClick={() => setIsRequirementsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-surface text-on-surface-variant font-semibold rounded-xl text-xs border border-outline-variant/30 shadow-2xs transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-on-surface-variant">menu_book</span>
              <span>Stationery &amp; Books</span>
            </button>
          )}

          <button
            disabled={loading||termsLoading||!filteredStructures.length}
            onClick={downloadOfficialPDF}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-primary hover:bg-primary-container text-white font-semibold rounded-xl text-xs shadow-2xs transition-all cursor-pointer"
            title="Export official itemized schedule as PDF"
          >
            <span className="material-symbols-outlined text-[17px]">picture_as_pdf</span>
            <span>Download Itemized PDF</span>
          </button>

          {!isParentView && (
            <button
              onClick={() => handleOpenCreate()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary-container text-white rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>New Fee Schedule</span>
            </button>
          )}
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between animate-in fade-in ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">
              {feedbackMsg.type === 'success' ? 'check_circle' : 'error'}
            </span>
            <span>{feedbackMsg.text}</span>
          </div>
          <button aria-label="Close" title="Close" onClick={() => setFeedbackMsg(null)} className="cursor-pointer">
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* 2. Filters & View Switcher - ALWAYS VISIBLE TERM FILTERING */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 bg-surface-container-lowest rounded-xl border border-outline-variant/30 shadow-2xs">
        <div className="flex items-center gap-3 flex-wrap">
          <label className="text-xs font-bold text-on-surface-variant">Academic year
            <select aria-label="Academic year" value={selectedYear} onChange={e=>setSelectedYear(e.target.value)} className="ml-2 rounded border border-outline-variant/30 bg-surface px-2 py-1">
              {yearOptions.map(year=><option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
          </label>
          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-xl border border-outline-variant/30">
            <span className="text-[11px] font-bold text-on-surface-variant uppercase px-2">View:</span>
            <button
              onClick={() => setViewMode('matrix')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'matrix'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">table_chart</span>
              <span>Term Matrix</span>
            </button>
            <button
              onClick={() => setViewMode('cards')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'cards'
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">grid_view</span>
              <span>Detailed Cards</span>
            </button>
          </div>

          {/* Term Filter Pills - Supports All Terms, Term 1, Term 2, Term 3 in both Matrix and Cards view */}
          <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-xl border border-outline-variant/30">
            <span className="text-[11px] font-bold text-on-surface-variant uppercase px-2 flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px] text-primary">filter_alt</span>
              <span>Term:</span>
            </span>
            {[
              { id: 'ALL', label: 'All Terms' },
              { id: 'TERM_1', label: 'Term 1' },
              { id: 'TERM_2', label: 'Term 2' },
              { id: 'TERM_3', label: 'Term 3' },
            ].map(({ id, label }) => {
              const isActive = selectedTerm === id;
              return (
                <button
                  key={id}
                  onClick={() => setSelectedTerm(id as any)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                    isActive
                      ? 'bg-primary text-white shadow-xs'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                  }`}
                >
                  <span>{label}</span>
                  {isActive && id !== 'ALL' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white ml-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative w-full md:w-64">
          <span className="material-symbols-outlined text-[18px] text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2">
            search
          </span>
          <input
            type="text"
            placeholder="Search class or item..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-surface border border-outline-variant/30 rounded-lg text-xs focus:bg-surface focus:outline-primary"
          />
          {searchQuery && (
            <button aria-label="Clear search" title="Clear search"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-600 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">close</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Filter Indicator Banner */}
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-surface-container-low rounded-xl border border-outline-variant/30 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="material-symbols-outlined text-primary text-[18px]">info</span>
          <span className="font-semibold text-on-surface">
            {selectedTerm === 'ALL' && (
              <>Viewing <strong>All Terms</strong> (Annual &amp; Termly Breakdown across {termSummaryStats.gradeCount} grade levels)</>
            )}
            {selectedTerm === 'TERM_1' && (
              <>Viewing <strong>Term 1</strong> Fee Schedules ({termSummaryStats.gradeCount} classes active)</>
            )}
            {selectedTerm === 'TERM_2' && (
              <>Viewing <strong>Term 2</strong> Fee Schedules ({termSummaryStats.gradeCount} classes active)</>
            )}
            {selectedTerm === 'TERM_3' && (
              <>Viewing <strong>Term 3</strong> Fee Schedules ({termSummaryStats.gradeCount} classes active)</>
            )}
          </span>
          {searchQuery && (
            <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded text-[11px] font-bold">
              Matching: &quot;{searchQuery}&quot;
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="font-bold font-mono text-primary text-xs">
            {selectedTerm === 'ALL' ? 'Total Annual: ' : `${getTermName(selectedTerm)} Subtotal: `}
            KES {termSummaryStats.activeTotal.toLocaleString()}
          </span>
          {(selectedTerm !== 'ALL' || searchQuery) && (
            <button
              onClick={() => {
                setSelectedTerm('ALL');
                setSearchQuery('');
              }}
              className="text-primary hover:underline font-bold text-[11px] cursor-pointer flex items-center gap-0.5"
            >
              <span className="material-symbols-outlined text-[13px]">restart_alt</span>
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Main Data Presentation */}
      {loading || termsLoading ? (
        <div className="p-16 text-center text-on-surface-variant text-xs flex flex-col items-center justify-center gap-3 bg-surface-container-lowest rounded-2xl border border-outline-variant/30">
          <span className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="font-semibold">Loading fee schedules from database...</span>
        </div>
      ) : structures.length === 0 ? (
        <div className="p-12 text-center bg-surface-container-lowest rounded-2xl border border-outline-variant/30 text-on-surface-variant space-y-3">
          <span className="material-symbols-outlined text-4xl text-gray-300">database</span>
          <p className="font-bold text-sm text-on-surface">No fee structures are available</p>
          <p className="text-xs text-on-surface-variant">
            {isParentView ? 'There is no published fee schedule for your linked learner(s).' : 'Create a fee schedule or check your database connection.'}
          </p>
        </div>
      ) : filteredTiers.length === 0 && filteredStructures.length === 0 ? (
        <div className="p-12 text-center bg-surface-container-lowest rounded-2xl border border-outline-variant/30 text-on-surface-variant space-y-3">
          <span className="material-symbols-outlined text-4xl text-amber-400">search_off</span>
          <p className="font-bold text-sm text-on-surface">No fee schedules match the current term or search filter</p>
          <p className="text-xs text-on-surface-variant">
            Currently filtered to <strong>{getTermName(selectedTerm)}</strong>. Try choosing &quot;All Terms&quot; or clearing your search.
          </p>
          <button
            onClick={() => {
              setSelectedTerm('ALL');
              setSearchQuery('');
            }}
            className="px-4 py-1.5 bg-primary hover:bg-primary-container text-white font-semibold rounded-xl text-xs cursor-pointer shadow-xs inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[15px]">restart_alt</span>
            <span>Show All Terms</span>
          </button>
        </div>
      ) : viewMode === 'matrix' ? (
        /* LIVE DATABASE MATRIX VIEW */
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/30 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 bg-surface border-b border-outline-variant/30 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">payments</span>
              <h2 className="text-sm font-bold text-on-surface">
                {selectedTerm === 'ALL'
                  ? 'Termly Fee Matrix (All Terms Comparison)'
                  : `${getTermName(selectedTerm)} Fee Schedule Matrix (Active Rates)`}
              </h2>
            </div>
            <span className="text-xs text-on-surface-variant font-mono">Values in KES</span>
          </div>

          <div className="overflow-x-auto">
            {selectedTerm === 'ALL' ? (
              /* All Terms: Full Multi-Term Matrix */
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-surface/60 text-on-surface-variant uppercase font-bold text-[11px] tracking-wider border-b border-outline-variant/30">
                  <tr>
                    <th className="py-3 px-4">Class / Level</th>
                    <th className="py-3 px-3 text-center">Term 1</th>
                    <th className="py-3 px-3 text-center">Term 2</th>
                    <th className="py-3 px-3 text-center">Term 3</th>
                    <th className="py-3 px-4 text-right text-on-surface font-bold">Annual Invoiced</th>
                    {!isParentView && <th className="py-3 px-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium">
                  {filteredTiers.map((tier) => (
                    <tr key={tier.gradeLevel} className="hover:bg-rose-50/20 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-on-surface">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-primary" />
                          <span>{tier.gradeName}</span>
                        </div>
                      </td>

                      {/* Term 1 Cell */}
                      <td className="py-3.5 px-3 text-center font-mono">
                        {tier.totalT1 > 0 ? (
                          <div
                            className={`group relative inline-block ${isParentView ? '' : 'cursor-pointer'}`}
                            onClick={isParentView ? undefined : () => tier.term1 && handleOpenEdit(tier.term1)}
                          >
                            <span className={`font-bold text-on-surface ${isParentView ? '' : 'hover:text-primary hover:underline'}`}>
                              KES {tier.totalT1.toLocaleString()}
                            </span>
                            <span className="text-[10px] text-on-surface-variant block font-sans">
                              {tier.term1?.items?.length || 0} item(s){isParentView ? '' : ' · click to edit'}
                            </span>
                          </div>
                        ) : (
                          isParentView ? <span className="text-[11px] text-on-surface-variant">Not configured</span> : <button
                            onClick={() => handleOpenCreate('TERM_1', tier.gradeLevel)}
                            className="text-gray-600 hover:text-primary text-[11px] font-semibold underline cursor-pointer"
                            title={`Define Term 1 fee for ${tier.gradeName}`}
                          >
                            + Set Term 1
                          </button>
                        )}
                      </td>

                      {/* Term 2 Cell */}
                      <td className="py-3.5 px-3 text-center font-mono">
                        {tier.totalT2 > 0 ? (
                          <div
                            className={`group relative inline-block ${isParentView ? '' : 'cursor-pointer'}`}
                            onClick={isParentView ? undefined : () => tier.term2 && handleOpenEdit(tier.term2)}
                          >
                            <span className={`font-bold text-on-surface ${isParentView ? '' : 'hover:text-primary hover:underline'}`}>
                              KES {tier.totalT2.toLocaleString()}
                            </span>
                            <span className="text-[10px] text-on-surface-variant block font-sans">
                              {tier.term2?.items?.length || 0} item(s){isParentView ? '' : ' · click to edit'}
                            </span>
                          </div>
                        ) : (
                          isParentView ? <span className="text-[11px] text-on-surface-variant">Not configured</span> : <button
                            onClick={() => handleOpenCreate('TERM_2', tier.gradeLevel)}
                            className="text-gray-600 hover:text-primary text-[11px] font-semibold underline cursor-pointer"
                            title={`Define Term 2 fee for ${tier.gradeName}`}
                          >
                            + Set Term 2
                          </button>
                        )}
                      </td>

                      {/* Term 3 Cell */}
                      <td className="py-3.5 px-3 text-center font-mono">
                        {tier.totalT3 > 0 ? (
                          <div
                            className={`group relative inline-block ${isParentView ? '' : 'cursor-pointer'}`}
                            onClick={isParentView ? undefined : () => tier.term3 && handleOpenEdit(tier.term3)}
                          >
                            <span className={`font-bold text-on-surface ${isParentView ? '' : 'hover:text-primary hover:underline'}`}>
                              KES {tier.totalT3.toLocaleString()}
                            </span>
                            <span className="text-[10px] text-on-surface-variant block font-sans">
                              {tier.term3?.items?.length || 0} item(s){isParentView ? '' : ' · click to edit'}
                            </span>
                          </div>
                        ) : (
                          isParentView ? <span className="text-[11px] text-on-surface-variant">Not configured</span> : <button
                            onClick={() => handleOpenCreate('TERM_3', tier.gradeLevel)}
                            className="text-gray-600 hover:text-primary text-[11px] font-semibold underline cursor-pointer"
                            title={`Define Term 3 fee for ${tier.gradeName}`}
                          >
                            + Set Term 3
                          </button>
                        )}
                      </td>

                      {/* Annual Total */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-base text-primary">
                        KES {tier.annualTotal.toLocaleString()}
                      </td>

                      {/* Actions */}
                      {!isParentView && <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {(tier.annual || tier.term1 || tier.term2 || tier.term3) && (
                            <button
                              onClick={() => handleOpenEdit((tier.annual || tier.term1 || tier.term2 || tier.term3)!)}
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-rose-50 cursor-pointer"
                              title="Edit fee schedule"
                            >
                              <span className="material-symbols-outlined text-[17px]">edit</span>
                            </button>
                          )}
                        </div>
                      </td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              /* Specific Term View (Term 1, Term 2, or Term 3 Filtered View) */
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-surface/60 text-on-surface-variant uppercase font-bold text-[11px] tracking-wider border-b border-outline-variant/30">
                  <tr>
                    <th className="py-3 px-4">Class / Level</th>
                    <th className="py-3 px-3 text-center">
                      <span className="px-2 py-0.5 rounded bg-primary text-white">
                        {getTermName(selectedTerm)} Fee Rate
                      </span>
                    </th>
                    <th className="py-3 px-4">Itemized Levies &amp; Components for {getTermName(selectedTerm)}</th>
                    <th className="py-3 px-4 text-right text-on-surface font-bold">Annual Total Reference</th>
                    {!isParentView && <th className="py-3 px-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium">
                  {filteredTiers.map((tier) => {
                    const termNum: 1 | 2 | 3 = selectedTerm === 'TERM_1' ? 1 : selectedTerm === 'TERM_2' ? 2 : 3;
                    const activeRate = termNum === 1 ? tier.totalT1 : termNum === 2 ? tier.totalT2 : tier.totalT3;
                    const activeStructure = termNum === 1 ? tier.term1 : termNum === 2 ? tier.term2 : tier.term3;
                    const items = activeStructure?.items || [];
                    const isAnnual = getStructureTermClassification(activeStructure || ({} as any)) === 'ALL';

                    return (
                      <tr key={tier.gradeLevel} className="hover:bg-rose-50/20 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-on-surface">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                            <div>
                              <span className="text-sm">{tier.gradeName}</span>
                              <span className="text-[10px] text-on-surface-variant block font-sans">
                                {activeStructure?.title || `${tier.gradeName} Fee Schedule`}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Term Rate */}
                        <td className="py-3.5 px-3 text-center font-mono">
                          {activeRate > 0 ? (
                            <div
                              className={`inline-block ${isParentView ? '' : 'cursor-pointer'}`}
                              onClick={isParentView ? undefined : () => activeStructure && handleOpenEdit(activeStructure)}
                            >
                              <span className={`font-bold text-base text-primary ${isParentView ? '' : 'hover:underline'}`}>
                                KES {activeRate.toLocaleString()}
                              </span>
                              <span className="text-[10px] text-on-surface-variant block font-sans">
                                {isAnnual ? 'Derived from Annual Schedule' : 'Dedicated Term Rate'}
                              </span>
                            </div>
                          ) : (
                            isParentView ? <span className="text-[11px] text-on-surface-variant">Not configured</span> : <button
                              onClick={() => handleOpenCreate(selectedTerm, tier.gradeLevel)}
                              className="text-gray-600 hover:text-primary text-[11px] font-semibold underline cursor-pointer"
                              title={`Define ${getTermName(selectedTerm)} fee for ${tier.gradeName}`}
                            >
                              + Set {getTermName(selectedTerm)} Fee
                            </button>
                          )}
                        </td>

                        {/* Itemized Line Items for this term */}
                        <td className="py-3.5 px-4">
                          {items.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5 max-w-xl">
                              {items.map((it, idx) => {
                                const itAmt = getItemTermAmount(it, termNum, isAnnual);
                                return (
                                  <span
                                    key={idx}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface border border-outline-variant/30 text-[11px] text-on-surface"
                                  >
                                    <span className="font-medium text-on-surface-variant">{it.name}:</span>
                                    <strong className="font-mono text-on-surface">
                                      KES {itAmt.toLocaleString()}
                                    </strong>
                                    {it.isOptional && (
                                      <span className="text-[9px] bg-amber-50 text-amber-700 px-1 rounded">
                                        Opt
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-xs text-on-surface-variant italic">Standard composite fee rate</span>
                          )}
                        </td>

                        {/* Annual Reference Total */}
                        <td className="py-3.5 px-4 text-right font-mono text-on-surface-variant text-xs">
                          KES {tier.annualTotal.toLocaleString()}
                        </td>

                        {/* Actions */}
                        {!isParentView && <td className="py-3.5 px-3 text-right">
                          {activeStructure && (
                            <button
                              onClick={() => handleOpenEdit(activeStructure)}
                              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-rose-50 cursor-pointer"
                              title={`Edit ${getTermName(selectedTerm)} Schedule`}
                            >
                              <span className="material-symbols-outlined text-[17px]">edit</span>
                            </button>
                          )}
                        </td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        /* DETAILED CARDS VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStructures.map((s) => {
            const classification = getStructureTermClassification(s);
            const isAnnual = classification === 'ALL';
            const termNum: 1 | 2 | 3 | undefined =
              selectedTerm === 'TERM_1' ? 1 : selectedTerm === 'TERM_2' ? 2 : selectedTerm === 'TERM_3' ? 3 : undefined;

            const displayTotal = termNum ? getStructureTermTotal(s, termNum) : getStructureTermTotal(s);
            const items = s.items || [];

            return (
              <div
                key={s.id}
                className="bg-surface-container-lowest rounded-2xl p-4 shadow-2xs border border-outline-variant/30 flex flex-col justify-between hover:border-outline-variant/30 transition-all space-y-3"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between border-b border-outline-variant/30 pb-2.5">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-primary bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          {resolveGradeName(s.gradeLevel)}
                        </span>
                        <span className="text-[10px] font-bold text-on-primary-fixed bg-primary-fixed px-2 py-0.5 rounded border border-primary">
                          {selectedTerm === 'ALL'
                            ? (typeof classification==='number'?`Term ${classification}`:classification==='ALL'?'All Terms':'Term not resolved')
                            : `${getTermName(selectedTerm)}${isAnnual ? ' (from Annual)' : ''}`}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-on-surface mt-1 truncate" title={s.title}>
                        {s.title}
                      </h3>
                    </div>

                    {!isParentView && <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEdit(s)}
                        className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Edit schedule in database"
                      >
                        <span className="material-symbols-outlined text-[17px]">edit</span>
                      </button>
                      <button
                        onClick={() => handleDelete(s.id, s.title)}
                        className="p-1.5 rounded-lg text-gray-600 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete schedule"
                      >
                        <span className="material-symbols-outlined text-[17px]">delete</span>
                      </button>
                    </div>}
                  </div>

                  <div className="bg-rose-50/50 rounded-xl p-3 border border-rose-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-on-surface-variant">
                      {selectedTerm === 'ALL' ? 'Total Amount:' : `${getTermName(selectedTerm)} Amount:`}
                    </span>
                    <span className="text-lg font-bold font-mono text-primary">
                      KES {displayTotal.toLocaleString()}
                    </span>
                  </div>

                  {/* If in ALL terms view and this is an annual schedule, show the term division pills */}
                  {selectedTerm === 'ALL' && isAnnual && (
                    <div className="grid grid-cols-3 gap-1 bg-surface-container-low p-2 rounded-xl text-center text-[10px]">
                      <div>
                        <span className="text-on-surface-variant block font-bold">Term 1</span>
                        <span className="font-mono font-bold text-primary">
                          KES {getStructureTermTotal(s, 1).toLocaleString()}
                        </span>
                      </div>
                      <div className="border-x border-outline-variant/30">
                        <span className="text-on-surface-variant block font-bold">Term 2</span>
                        <span className="font-mono font-bold text-primary">
                          KES {getStructureTermTotal(s, 2).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-on-surface-variant block font-bold">Term 3</span>
                        <span className="font-mono font-bold text-primary">
                          KES {getStructureTermTotal(s, 3).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider block">
                      {termNum ? `${getTermName(selectedTerm)} Line Items:` : 'Invoiced Line Items:'}
                    </span>
                    {items.length > 0 ? (
                      items.map((it, idx) => {
                        const itemAmt = termNum
                          ? getItemTermAmount(it, termNum, isAnnual)
                          : Number(it.amount) || 0;
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-xs py-1 px-2 rounded bg-surface border border-outline-variant/30"
                          >
                            <span className="text-on-surface-variant truncate">
                              {it.name}
                              {it.isOptional && <span className="text-[10px] text-amber-600 ml-1">(Optional)</span>}
                            </span>
                            <span className="font-mono font-bold text-on-surface">
                              KES {itemAmt.toLocaleString()}
                            </span>
                          </div>
                        );
                      })
                    ) : (
                      <div className="text-xs text-on-surface-variant italic">No breakdown items attached</div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-outline-variant/30 flex items-center justify-between text-[11px] text-gray-400">
                  <span>{resolveAcademicYearName(s.academicYearId)}</span>
                  {!isParentView && <button
                    onClick={() => handleOpenEdit(s)}
                    className="font-bold text-primary hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[14px]">edit</span>
                    <span>Edit Schedule</span>
                  </button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Payment Channels Card */}
      <div className="bg-gradient-to-br from-slate-900 to-[#5a0c1b] rounded-2xl p-6 text-white shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-rose-200 font-bold text-xs uppercase tracking-wider mb-2">
            <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
            <span>Official Payment Channel</span>
          </div>
          <h3 className="text-lg font-bold tracking-tight text-white">{school?.name || 'School'} Fee Payment Verification</h3>
          <p className="text-xs text-rose-100/80 mt-0.5 leading-relaxed">
            School Code: <strong className="text-white font-mono">{school?.code || 'SMART-001'}</strong> | Bursar Contact: <strong className="text-amber-300 font-mono">{school?.phone || school?.email || 'School Administration'}</strong>
          </p>
        </div>

        <div className="shrink-0">
          <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px]">check_circle</span>
            <span>Real-time Invoicing Active</span>
          </span>
        </div>
      </div>

      {/* Create / Edit Fee Structure Modal */}
      {!isParentView && <CreateFeeStructureModal
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingStructure(null);
          setModalGrade(undefined);
        }}
        onCreated={(saved?: FeeStructure) => {
          if (saved) {
            setSelectedYear(saved.academicYearId);
            setSelectedTerm('ALL');
            setSearchQuery('');
            setStructures(previous => [saved, ...previous.filter(structure => structure.id !== saved.id)]);
            setFeedbackMsg({ type: 'success', text: `Fee schedule "${saved.title}" saved. Showing all terms for its academic year.` });
          }
          void loadData();
        }}
        initialData={editingStructure}
        defaultYear={selectedYear}
        defaultTerm={modalTerm}
        defaultGrade={modalGrade}
      />}

      {/* Stationery & Requirements Modal */}
      {!isParentView && <StationeryRequirementsModal
        isOpen={isRequirementsOpen}
        onClose={() => setIsRequirementsOpen(false)}
      />}
    </div>
  );
};

export default FeeStructureView;
