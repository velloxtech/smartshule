import { BroadsheetResult, CashFlowLedgerData, DashboardSummary } from '../../types';
import {resolveGradeName} from '../formatters';
import { ReportDocument, ReportSection, requireDocumentSerial, uniqueDocuments } from './reportOutput';
const money=(value:unknown)=>value!==null&&value!==undefined&&Number.isFinite(Number(value))?Number(value).toLocaleString('en-KE',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
const value=(input:unknown)=>input===undefined||input===null||typeof input==='object'?'—':String(input);
const label=(input:unknown)=>value(input).replace(/_/g,' ');
const metric=(title:string, rows:Array<[string,unknown]>):ReportSection=>({title,columns:['Measure','Value'],rows:rows.map(([key,item])=>[key,value(item)])});

export function financialReport(data:CashFlowLedgerData,school:string,period='All recorded dates'):ReportDocument {
  return {title:'Financial Statement',school,period,serial:requireDocumentSerial(data.documentSerial),sections:[
    metric('Income and expenditure (KES)',[['Fee receipts',money(data.feeInflow)],['Other income',money(data.otherInflow)],['Total money in',money(data.totalMoneyIn)],['Total money out',money(data.totalMoneyOut)],['Net cash flow',money(data.netCashFlow)]]),
    {title:'Expenditure by cost centre',columns:['Category','Amount (KES)','Transactions'],rows:(data.voteHeadBreakdown||[]).map(row=>[label(row.category),money(row.totalSpent),value(row.transactionCount)])},
    {title:'Other income by source',columns:['Source','Amount (KES)','Transactions'],rows:(data.incomeBreakdown||[]).map(row=>[label(row.source),money(row.totalAmount),value(row.count)])},
    {title:'Account balances (KES)',columns:['Account','Opening','Inflows','Outflows','Balance'],rows:Object.entries(data.accountBalances||{}).filter(([,item])=>typeof item==='object'&&item!==null).map(([name,item]:[string,any])=>[label(name),money(item.opening),money(item.inflows),money(item.outflows),money(item.balance)])},
    {title:'Recent ledger entries',columns:['Date','Type','Description','Party','Channel','Reference','Amount (KES)'],rows:uniqueDocuments(data.recentLedger||[]).map(row=>[row.date,row.type,row.title,row.party,row.paymentMethod,row.reference,money(row.amount)]),note:`Showing ${uniqueDocuments(data.recentLedger||[]).length} recent entries out of ${data.totalLedgerCount??0}. Summary figures cover the report period.`},
  ],landscape:true};
}
export function executiveReport(data:DashboardSummary,school:string):ReportDocument {
  return {title:'School Executive Summary',school,period:[data.academicPeriod?.term,data.academicPeriod?.year].filter(Boolean).join(' · '),serial:requireDocumentSerial(data.documentSerial),sections:[
    metric('Enrolment and staffing',[['Learners',data.counts?.totalStudents],['Active learners',data.counts?.activeStudents],['Boys',data.counts?.boysCount],['Girls',data.counts?.girlsCount],['Teachers',data.counts?.totalTeachers]]),
    metric('Assessment proficiency',[['Total assessments',data.CBCProficiency?.totalAssessments],['Exceeding expectation',data.CBCProficiency?.exceeding],['Meeting expectation',data.CBCProficiency?.meeting]]),
    metric('Finance (KES)',[['Total invoiced',money(data.finance?.totalInvoiced)],['Total collected',money(data.finance?.totalCollected)],['Outstanding arrears',money(data.finance?.totalArrears)],['Collection rate (%)',data.finance?.collectionRatePercentage],['Recorded expenditure',money(data.finance?.totalExpenses)]]),
  ]};
}
export function wholeTermReport(data:any):ReportDocument {
  const sections:ReportSection[]=[
    metric('Enrolment',[['Enrolled learners',data.enrolment?.totalEnrolled],['Boys',data.enrolment?.boys],['Girls',data.enrolment?.girls]]),
    {title:'Enrolment by grade',columns:['Grade','Learners'],rows:Object.entries(data.enrolment?.gradeBreakdown||{}).sort(([a],[b])=>['PLAYGROUP','PP1','PP2',...Array.from({length:12},(_,i)=>`GRADE_${i+1}`)].indexOf(a)-['PLAYGROUP','PP1','PP2',...Array.from({length:12},(_,i)=>`GRADE_${i+1}`)].indexOf(b)).map(([key,item]:[string,any])=>[resolveGradeName(key),value(typeof item==='object'?item.total??item.count:item)])},
    metric('Attendance',[['Registers marked',data.attendance?.totalRegistersMarked],['Average attendance (%)',data.attendance?.averageAttendanceRate],['Absences',data.attendance?.totalAbsences],['Chronic absenteeism cases',data.attendance?.chronicAbsenteeCount]]),
    metric('Academic evaluations',[['Total evaluated assessments',data.academics?.totalEvaluations]]),
    {title:'Assessment proficiency',columns:['Performance level','Assessments','Percentage (%)'],rows:([['EE','Exceeding expectations'],['ME','Meeting expectations'],['AE','Approaching expectations'],['BE','Below expectations']] as const).map(([code,name])=>[`${name} (${code})`,value(data.academics?.proficiencyBreakdown?.[code]?.count),value(data.academics?.proficiencyBreakdown?.[code]?.percentage)])},
    metric('Curriculum',[['Active trackers',data.curriculum?.activeTrackers],['Planned lessons',data.curriculum?.totalPlannedLessons],['Approved lessons',data.curriculum?.approvedLessons],['Awaiting review',data.curriculum?.submittedPendingLessons],['Approved coverage (%)',data.curriculum?.approvedCoveragePercentage]]),
    metric('Staffing',[['Teachers',data.staffing?.totalTeachers],['Active teachers',data.staffing?.activeTeachers],['Class teacher assignments',data.staffing?.classTeacherAssignments],['Subject assignments',data.staffing?.subjectTeacherAssignments]]),
    {...metric('Term invoice position (KES)',[['Posted invoices',money(data.finance?.totalInvoiced)],['Payments / credits applied to these invoices',money(data.finance?.totalApplied)],['Overpayments recorded on invoices',money(data.finance?.invoiceOverpayments)],['Expected outstanding (invoiced - applied + overpayments)',money(data.finance?.expectedOutstanding)],['Recorded outstanding balance',money(data.finance?.totalArrears)],['Invoice reconciliation difference',money(data.finance?.reconciliationDifference)],['Learners with outstanding balances',data.finance?.defaultersCount]]),note:data.finance?.reconciliationDifference?'The recorded invoice balances differ from the calculated outstanding amount. Reconcile the underlying invoices; this report does not change ledger balances.':data.finance?.note},
    {...metric('Receipt allocation check (KES)',[['Completed receipt allocations to term invoices',money(data.finance?.allocatedReceipts)],['Linked legacy receipts without allocation details',money(data.finance?.legacyLinkedReceipts)],['Total term-linked receipts',money(data.finance?.totalCollected)],['Invoice applied total less term-linked receipts',money(data.finance?.receiptAllocationDifference)],['Term receipt collection rate (%)',data.finance?.collectionRate]]),note:'Invoice applied totals can include credits, adjustments, or legacy entries without a matching receipt allocation. Receipt and invoice totals are shown separately so any difference remains visible.'},
    metric('Operations',[['Incidents recorded',data.operations?.totalIncidents],['Resolved',data.operations?.resolvedCount],['Pending',data.operations?.pendingCount]]),
  ];
  return {title:'Whole-Term School Report',school:data.institution?.name||'School name not recorded',letterhead:{name:data.institution?.name,address:data.institution?.address,phone:data.institution?.phone,email:data.institution?.email,motto:data.institution?.motto,logoUrl:data.institution?.logoUrl},period:[data.institution?.term,data.institution?.academicYear].filter(Boolean).join(' · '),metadata:[['Report date',data.institution?.reportDate||'Not recorded']],serial:requireDocumentSerial(data.documentSerial),sections,notes:(data.recommendations||[]).map((row:any)=>typeof row==='string'?row:row.recommendation||row.message||row.title||'').filter(Boolean),approval:{roles:[data.institution?.signatories?.headTeacher||'Headteacher',data.institution?.signatories?.executiveDirector||'Director'],date:data.institution?.reportDate}};
}
export function feeStatementReport(data:any,school:string):ReportDocument {
  const student=data.student||{};
  return {title:'Learner Fee Statement',school,serial:requireDocumentSerial(data.documentSerial),subtitle:[student.firstName,student.middleName,student.lastName].filter(Boolean).join(' '),metadata:[['Admission number',student.admissionNumber||'—'],['Account status',data.summary?.statusLabel||label(data.summary?.status)]],sections:[
    metric('Account summary (KES)',[['Total billed',money(data.summary?.totalBilled)],['Paid',money(data.summary?.totalPaid)],['Current balance',money(data.summary?.currentBalance)],['Arrears',money(data.summary?.arrearsBalance)],['Available credit',money(data.summary?.availableCredit)]]),
    {title:'Invoices',columns:['Invoice','Year','Term','Billed (KES)','Paid (KES)','Balance (KES)','Status'],rows:uniqueDocuments<any>(data.invoices||[]).map(row=>[row.invoiceNumber,row.academicYearName||row.academicYearId,row.termName||row.termId,money(row.amountPayable),money(row.amountPaid),money(row.balance),label(row.status)])},
    {title:'Receipts',columns:['Receipt','Date','Channel','Reference','Amount (KES)','Status'],rows:uniqueDocuments<any>(data.payments||[]).map(row=>[row.receiptNumber,row.paymentDate,row.paymentMethod,row.transactionReference,money(row.amount),label(row.status)])},
  ],landscape:true};
}
export function broadsheetReport(data:BroadsheetResult,school:string,search='',section='all',scope:'CLASS'|'SCHOOL'='CLASS'):ReportDocument {
  const uniqueRows=[...new Map((data.rows||[]).map(row=>[row.studentId,row])).values()].filter(row=>!search.trim()||row.studentName.toLowerCase().includes(search.trim().toLowerCase()));
  const sections:ReportSection[]=[];
  if(section==='all'||section==='marksheet')sections.push({title:'Marksheet',columns:['Adm. no.','Learner','Stream',...data.learningAreas.map(area=>area.code||area.name),'Total','Mean (%)','Position'],rows:uniqueRows.map(row=>[row.admissionNumber,row.studentName,row.streamName||'',...data.learningAreas.map(area=>{
    const subject=row.subjects[area.id]||Object.values(row.subjects).find(score=>score.learningAreaId===area.id);
    return subject?.numericScore===undefined?'—':value(subject.numericScore);
  }),value(row.totalScore),value(row.averageScore),value(row.classRank||row.rank)])});
  if(section==='all'||section==='classRanking')sections.push({title:'Class rankings',columns:['Rank','Class','Stream','Learners','Mean (%)'],rows:(scope==='SCHOOL'?data.schoolClassRankings||data.classRankings||[]:data.classRankings||[]).map(row=>[row.rank,row.className,row.streamName,row.totalStudents,row.meanScore])});
  if(section==='all'||section==='bestClassPerSubject')sections.push({title:'Best class per learning area',columns:['Learning area','Class','Stream','Mean (%)'],rows:(data.bestClassesPerSubject||[]).map(row=>[row.learningAreaName,row.bestClassName,row.bestStreamName,row.meanScore])});
  if(section==='all'||section==='bestStudentPerSubject')sections.push({title:'Best learners per learning area',columns:['Learning area','Learner','Admission no.','Class','Score'],rows:(scope==='SCHOOL'?data.schoolBestStudentsPerSubject||data.bestStudentsPerSubject||[]:data.bestStudentsPerSubject||[]).map(row=>[row.learningAreaName,row.studentName,row.admissionNumber,row.className,row.score])});
  return {title:'Master Broadsheet',school,period:[data.className,data.streamName,data.termName,data.yearName].filter(Boolean).join(' · '),serial:requireDocumentSerial(data.documentSerial),sections,landscape:true,notes:search.trim()?[`Learner name filter: ${search.trim()}`]:[]};
}
