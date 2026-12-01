import {jsPDF} from 'jspdf';
import {autoTable} from 'jspdf-autotable';
import {drawSchoolDocumentHeader,loadDocumentSchool,DocumentSchool} from '../../components/curriculum/SchoolDocumentHeader';
import {drawSchoolStampImage,loadSchoolStamp} from '../schoolStamp';
import { isValidReportDocumentSerial } from '../reportDocumentSerial';

export interface ReportSection { title: string; columns: string[]; rows: Array<Array<string | number>>; note?: string }
export interface ReportDocument {
  title: string; school: string; serial: string; period?: string; subtitle?: string;
  letterhead?:DocumentSchool;
  approval?:{roles:string[];date?:string;stampDataUrl?:string};
  metadata?: Array<[string,string]>; sections: ReportSection[]; notes?: string[]; landscape?: boolean; serialLabel?: string;
}
export const escapeDocumentHTML = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]!));
export function uniqueDocuments<T extends {id: string}>(rows: T[]): T[] {
  return [...new Map(rows.map(row => [row.id, row])).values()];
}
export function requireDocumentSerial(serial?: string) {
  if (!isValidReportDocumentSerial(serial || '')) throw new Error('A registered document serial is required. Refresh the report and try again.');
  return serial!;
}
export function reportHTML(report: ReportDocument) {
  const serial = requireDocumentSerial(report.serial), text = escapeDocumentHTML;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${text(report.title)}</title><style>
    @page{size:A4 ${report.landscape?'landscape':'portrait'};margin:12mm 12mm 20mm}*{box-sizing:border-box}body{font:11px Arial,sans-serif;color:#111;margin:0}header{border-bottom:2px solid #791329;padding-bottom:10px;margin-bottom:14px}h1{font-size:19px;margin:4px 0;color:#791329}h2{font-size:15px;margin:7px 0}h3{font-size:12px;margin:18px 0 7px;break-after:avoid;page-break-after:avoid}section{break-inside:auto}header{break-inside:avoid}p{margin:5px 0;white-space:pre-wrap}table{width:100%;border-collapse:collapse;margin:8px 0 16px}th,td{border:1px solid #888;padding:5px;text-align:left;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere}th{background:#f3edef}thead{display:table-header-group}tr{break-inside:avoid}footer{font-size:9px;border-top:1px solid #aaa;padding-top:4px}@media print{footer{position:fixed;bottom:0;left:0;right:0}}
    </style></head><body><header>${report.letterhead?.logoDataUrl||report.letterhead?.logoUrl?`<img src="${text(report.letterhead.logoDataUrl||report.letterhead.logoUrl)}" alt="School logo" style="width:72px;height:72px;object-fit:contain;float:left;margin-right:18px"/>`:""}<h1>${text(report.school)}</h1>${[report.letterhead?.address,report.letterhead?.phone,report.letterhead?.email,report.letterhead?.motto].filter(Boolean).map(line=>`<p>${text(line)}</p>`).join("")}<h2>${text(report.title)}</h2>${report.period?`<p>${text(report.period)}</p>`:''}${report.subtitle?`<p>${text(report.subtitle)}</p>`:''}</header>
    ${(report.metadata||[]).map(([key,value])=>`<p><strong>${text(key)}:</strong> ${text(value)}</p>`).join('')}
    ${report.sections.map(section=>`<section><h3>${text(section.title)}</h3><table><thead><tr>${section.columns.map(column=>`<th>${text(column)}</th>`).join('')}</tr></thead><tbody>${section.rows.length?section.rows.map(row=>`<tr>${row.map(value=>`<td>${text(value)}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${section.columns.length}">No records in this report.</td></tr>`}</tbody></table>${section.note?`<p>${text(section.note)}</p>`:''}</section>`).join('')}
    ${(report.notes||[]).map(note=>`<p>${text(note)}</p>`).join('')}<footer>${text(report.serialLabel || "Document serial")}: ${text(serial)}</footer></body></html>`;
}
export function reportPDF(report: ReportDocument) {
  requireDocumentSerial(report.serial);
  const doc = new jsPDF({ orientation: report.landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  doc.setProperties({title:report.title,subject:`${report.school} · ${report.period||''}`,author:report.school,creator:'SmartShule'});
  const width=doc.internal.pageSize.getWidth(),height=doc.internal.pageSize.getHeight(),bottom=height-20;
  let y=drawSchoolDocumentHeader(doc,{...report.letterhead,name:report.school},report.title);
  const ensure=(space:number)=>{if(y+space>bottom){doc.addPage();y=16;}};
  const textBlock=(content:string,fontSize=9,bold=false)=>{
    doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(fontSize);doc.setTextColor(25);
    const lines=doc.splitTextToSize(content,width-28) as string[];
    for(const line of lines){ensure(fontSize*0.4+2);doc.text(line,14,y);y+=fontSize*0.4+1;}
    y+=3;
  };
  for(const line of [report.period,report.subtitle].filter(Boolean) as string[])textBlock(line,10);
  if(report.metadata?.length){autoTable(doc,{startY:y,body:report.metadata,theme:'plain',styles:{fontSize:9,cellPadding:1},margin:{left:14,right:14,bottom:20}});y=(doc as any).lastAutoTable.finalY+6;}
  for(const section of report.sections){
    const titleLines=doc.splitTextToSize(section.title,width-28) as string[];
    // Keep the section title, table header and first row together. A conservative first-row
    // estimate avoids isolated headings when a wrapped cell needs several lines.
    const estimate=Math.max(...(section.rows[0]||['']).map(cell=>doc.splitTextToSize(String(cell),(width-28)/Math.max(1,section.columns.length)-4).length));
    ensure(titleLines.length*5+18+Math.min(estimate,6)*4);
    doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(121,19,41);doc.text(titleLines,14,y);doc.setFont('helvetica','normal');
    autoTable(doc,{startY:y+titleLines.length*5,head:[section.columns],body:section.rows.length?section.rows:[[{content:'No records in this report.',colSpan:section.columns.length}]],theme:'grid',rowPageBreak:'avoid',showHead:'everyPage',styles:{font:'helvetica',fontSize:report.landscape?8:9,cellPadding:2,overflow:'linebreak'},headStyles:{fillColor:[121,19,41]},margin:{left:14,right:14,top:16,bottom:20}});
    y=(doc as any).lastAutoTable.finalY+7;
    if(section.note)textBlock(section.note,8);
  }
  if(report.notes?.length){ensure(24);textBlock('Management recommendations',10,true);for(const note of report.notes)textBlock(note,9);}
  if(report.approval){
    ensure(55);textBlock('Preparation & Approval',10,true);
    const start=y,gap=report.approval.stampDataUrl&&report.approval.roles.length===2?50:0,available=(width-28-gap)/Math.max(1,report.approval.roles.length);
    report.approval.roles.forEach((role,index)=>{const x=14+index*(available+gap);doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(25);doc.text(doc.splitTextToSize(role,available-8),x,start+3);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text('Name: ______________________',x,start+14);doc.text('Signature: ___________________',x,start+24);doc.text('Date: _______________________',x,start+34);});
    if(report.approval.stampDataUrl)drawSchoolStampImage(doc,report.approval.stampDataUrl,width/2-12,start+4,24,report.approval.date);
    y=start+43;
  }
  const count=doc.getNumberOfPages();
  for(let page=1;page<=count;page++){
    doc.setPage(page);doc.setDrawColor(185);doc.line(14,height-15,width-14,height-15);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(70);
    const serialText=doc.splitTextToSize(`${report.serialLabel||'Document serial'}: ${report.serial}`,width-62);
    doc.text(serialText,14,height-10);doc.text(`Page ${page} of ${count}`,width-14,height-10,{align:'right'});
    if(page>1){doc.setFontSize(7);doc.setTextColor(90);doc.text(`${report.school} | ${report.title}`,14,9);}
  }
  return doc;
}
export async function resolveReportSchool(report:ReportDocument):Promise<DocumentSchool>{
  let school:DocumentSchool={...report.letterhead,name:report.school};
  if(!school.address || (!school.phone&&!school.email)){
    const {apiService}=await import('../../services/api');
    const result=await apiService.getSchool();
    if(!result.success||!result.data)throw new Error('The school letterhead could not be loaded. Reload the school details and try again.');
    const unresolved=!report.school||report.school==='School name not recorded';
    if(!unresolved&&result.data.name.trim().toLowerCase()!==report.school.trim().toLowerCase())throw new Error('The report school does not match the active school. Reload the report before exporting.');
    school={...result.data,...report.letterhead,name:unresolved?result.data.name:report.school};
  }
  return school;
}
export async function prepareReport(report:ReportDocument):Promise<ReportDocument>{
  const school=await resolveReportSchool(report);
  const letterhead=await loadDocumentSchool(school);
  const approval=report.approval?{...report.approval,stampDataUrl:await loadSchoolStamp()}:undefined;
  return {...report,school:school.name||report.school,letterhead,approval};
}
/** Print the same finished PDF as download, preventing browser URLs, timestamps and HTML footer collisions. */
export async function printPDFDocument(doc:jsPDF){
  const url=URL.createObjectURL(doc.output('blob'));
  const frame=document.createElement('iframe');frame.title='Print report PDF';frame.dataset.reportPrint='true';
  frame.style.cssText='position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0';
  await new Promise<void>((resolve,reject)=>{
    let complete=false;const done=()=>{if(complete)return;complete=true;clearTimeout(timeout);frame.remove();URL.revokeObjectURL(url);resolve();};
    const timeout=setTimeout(done,120000);
    frame.onload=()=>{try{const win=frame.contentWindow;if(!win)throw new Error('PDF viewer unavailable.');win.addEventListener('afterprint',done,{once:true});win.focus();win.print();}catch{clearTimeout(timeout);frame.remove();URL.revokeObjectURL(url);reject(new Error('Your browser could not print the PDF. Use Download PDF and print the saved document.'));}};
    frame.src=url;document.body.appendChild(frame);
  });
}
export function reportCSV(report:ReportDocument) {
  requireDocumentSerial(report.serial);
  const rows:Array<Array<string|number>>=[[report.school],...([['Address',report.letterhead?.address],['Telephone',report.letterhead?.phone],['Email',report.letterhead?.email],['Motto',report.letterhead?.motto]].filter(([,item])=>Boolean(item)) as string[][]),[report.title],[report.period||''],...(report.metadata||[])];
  for(const section of report.sections)rows.push([], [section.title], section.columns, ...section.rows, ...(section.note?[[section.note]]:[]));
  rows.push([],[report.serialLabel||'Document serial',report.serial]);
  return rows.map(row=>row.map(value=>{
    let text=String(value??'');
    if(/^[=+@\t\r]/.test(text.trimStart())||(/^[-]/.test(text.trimStart())&&!/^-?[\d,]+(?:\.\d+)?$/.test(text)))text="'"+text;
    return '"'+text.replace(/"/g,'""')+'"';
  }).join(',')).join('\r\n');
}
let outputInProgress=false;
let lastOutputCompleted=0;
export async function runDocumentOutput(work:()=>Promise<void>|void) {
  if(outputInProgress||Date.now()-lastOutputCompleted<750)return false;
  outputInProgress=true;
  try{await work();return true;}finally{outputInProgress=false;lastOutputCompleted=Date.now();}
}
export async function printHTMLDocument(html:string) {
  const frame=document.createElement('iframe');frame.dataset.reportPrint='true';frame.setAttribute('title','Document print');
  frame.style.cssText='position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;pointer-events:none';
  await new Promise<void>((resolve,reject)=>{
    let finished=false;
    const done=()=>{if(finished)return;finished=true;clearTimeout(timeout);frame.remove();resolve();};
    const timeout=setTimeout(done,120000);
    frame.onload=async()=>{
      try{
        const win=frame.contentWindow,doc=frame.contentDocument;if(!win||!doc)throw new Error('The print document could not be opened.');
        await doc.fonts?.ready;await Promise.all(Array.from(doc.images).map(img=>img.decode?img.decode().catch(()=>{}):Promise.resolve()));
        win.addEventListener('afterprint',done,{once:true});win.focus();win.print();
      }catch(error){clearTimeout(timeout);frame.remove();reject(error);}
    };
    frame.srcdoc=html;document.body.appendChild(frame);
  });
}
export async function outputReport(load:()=>Promise<ReportDocument>|ReportDocument, format:'print'|'pdf'|'csv') {
  return runDocumentOutput(async()=>{
    const report=await load();requireDocumentSerial(report.serial);
    if(format==='print')await printPDFDocument(reportPDF(await prepareReport(report)));
    else if(format==='csv'){const letterhead=await resolveReportSchool(report);const csvReport={...report,school:letterhead.name||report.school,letterhead};const url=URL.createObjectURL(new Blob(['\ufeff'+reportCSV(csvReport)],{type:'text/csv;charset=utf-8'}));const anchor=document.createElement('a');anchor.href=url;anchor.download=`${report.title.replace(/[^a-z0-9]+/gi,'_')}_${report.serial}.csv`;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
    else await reportPDF(await prepareReport(report)).save(`${report.title.replace(/[^a-z0-9]+/gi,'_')}_${report.serial}.pdf`,{returnPromise:true});
  });
}

export function documentFooters(doc: jsPDF, serial: string, firstPage=1, lastPage=doc.getNumberOfPages()) {
  requireDocumentSerial(serial);
  for(let page=firstPage;page<=lastPage;page++){doc.setPage(page);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(70);doc.text(`Document serial: ${serial}`,14,doc.internal.pageSize.getHeight()-7);}
  doc.setPage(lastPage);
}
