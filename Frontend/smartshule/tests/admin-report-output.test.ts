import assert from 'node:assert/strict';
import {test} from 'node:test';
import {reportHTML,reportPDF,reportCSV,uniqueDocuments,runDocumentOutput,ReportDocument} from '../src/utils/documents/reportOutput';
const report:ReportDocument={school:'School <script>alert(1)</script>',title:'Financial report',serial:'4G82S1S60',sections:[{title:'Transactions',columns:['Reference','Amount'],rows:[['=evil()',20]]}]};
test('print output is a standalone escaped report with serial footer',()=>{
 const html=reportHTML(report);assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<button'));assert.ok(html.includes('<table>'));assert.ok(html.includes('<footer>Document serial: 4G82S1S60'));
});
test('PDF paginates long tables and repeats document serial on every page',()=>{
 const doc=reportPDF({...report,sections:[{title:'Transactions',columns:['Entry','Amount'],rows:Array.from({length:400},(_,i)=>['Entry '+i,i])}]});
 assert.ok(doc.getNumberOfPages()>3);const bytes=doc.output();assert.equal(bytes.split('Document serial: 4G82S1S60').length-1,doc.getNumberOfPages());assert.ok(bytes.includes('Entry 399'));
});
test('all output formats require issued serials',()=>{
 for(const render of [reportHTML,reportPDF,reportCSV])assert.throws(()=>render({...report,serial:''}),/registered document serial/);
});
test('CSV includes the serial and escapes spreadsheet formulas',()=>{const csv=reportCSV(report);assert.ok(csv.includes('"\'=evil()"'));assert.ok(csv.includes('"Document serial","4G82S1S60"'));});
test('deduplication removes repeated IDs and preserves distinct documents',()=>{assert.deepEqual(uniqueDocuments([{id:'one',value:1},{id:'one',value:1},{id:'two',value:1}]).map(row=>row.id),['one','two']);});
test('concurrent and rapid repeated clicks create one output',async()=>{
 let release!:()=>void,calls=0;const first=runDocumentOutput(async()=>{calls++;await new Promise<void>(resolve=>release=resolve);});
 assert.equal(await runDocumentOutput(()=>{calls++;}),false);release();await first;assert.equal(await runDocumentOutput(()=>{calls++;}),false);assert.equal(calls,1);
});

test('report builders preserve actual marks, period and unique ledger rows',async()=>{
 const {broadsheetReport,financialReport}=await import('../src/utils/documents/adminReports');
 const sheet=broadsheetReport({documentSerial:report.serial,yearName:'2025',termName:'Term 1',learningAreas:[{id:'math',name:'Mathematics'}],rows:[{studentId:'one',studentName:'A',admissionNumber:'1',subjects:{math:{learningAreaId:'math',numericScore:72}},totalScore:72,averageScore:72}]} as any,'School');
 assert.equal(sheet.sections[0].rows[0][3],'72');assert.ok(sheet.period?.includes('2025'));
 const entry={id:'same',amount:20,title:'Fee',date:'2025-01-01'};
 const financial=financialReport({documentSerial:report.serial,recentLedger:[entry,entry],totalLedgerCount:50} as any,'School');
 const ledger=financial.sections.at(-1)!;assert.equal(ledger.rows.length,1);assert.ok(ledger.note?.includes('1 recent entries out of 50'));
});
test('lesson PDF bundles deduplicate document IDs and retain a serial on every page',async()=>{
 const {lessonPlansPDF}=await import('../src/components/curriculum/LessonPlanDocument');
 const plan:any={id:'lesson',documentSerial:report.serial,steps:[],durationMinutes:30,lessonDate:'2025-01-01',specificLearningOutcomes:[]};
 const one=lessonPlansPDF([plan],{}),repeated=lessonPlansPDF([plan,plan],{});
 assert.equal(repeated.getNumberOfPages(),one.getNumberOfPages());
 assert.ok(repeated.output().split('Document serial: '+report.serial).length-1>=repeated.getNumberOfPages());
 assert.throws(()=>lessonPlansPDF([{...plan,documentSerial:undefined}],{}),/registered document serial/);
});

test('whole-term report formats proficiency, grade labels, letterhead and reconciliation clearly',async()=>{
 const {wholeTermReport}=await import('../src/utils/documents/adminReports');
 const data={documentSerial:report.serial,institution:{name:'Fixture School',address:'School address',phone:'0123456789',email:'school@example.test',motto:'Learning together',term:'Term 3',academicYear:'2026',reportDate:'2026-11-30'},enrolment:{gradeBreakdown:{GRADE_4:33,PP1:2,PLAYGROUP:1}},academics:{totalEvaluations:8,proficiencyBreakdown:{totalEvaluations:8,EE:{count:6,percentage:75},ME:{count:2,percentage:25},AE:{count:0,percentage:0},BE:{count:0,percentage:0}}},finance:{totalInvoiced:789800,totalApplied:148000,totalCollected:148000,totalArrears:641800,expectedOutstanding:641800,reconciliationDifference:0,receiptAllocationDifference:0},recommendations:[]};
 const result=wholeTermReport(data);const html=reportHTML(result);
 assert.ok(!html.includes('[object Object]'));assert.ok(!html.includes('totalEvaluations'));assert.ok(html.includes('Exceeding expectations (EE)'));assert.ok(html.includes('Grade 4'));assert.ok(html.includes('School address'));assert.ok(html.includes('school@example.test'));
 const proficiency=result.sections.find(section=>section.title==='Assessment proficiency')!;assert.deepEqual(proficiency.rows[0],['Exceeding expectations (EE)','6','75']);
 assert.deepEqual(result.sections.find(section=>section.title==='Enrolment by grade')!.rows.map(row=>row[0]),['Playgroup','PP1','Grade 4']);
 assert.equal(result.approval?.roles.length,2);assert.ok(result.sections.some(section=>section.title==='Receipt allocation check (KES)'));
});
