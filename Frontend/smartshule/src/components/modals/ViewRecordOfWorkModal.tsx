import {workText} from '../../utils/recordOfWorkDisplay';
import { outputReport,prepareReport,printPDFDocument,runDocumentOutput } from '../../utils/documents/reportOutput';
import { registeredDocuments, recordsReport, savedLessonCopyReport } from '../../utils/documents/curriculumReports';
import { apiService } from '../../services/api';
import {LessonPlanDocument,lessonPlansPDF} from '../curriculum/LessonPlanDocument';
import React, {useState} from 'react';
import {RecordOfWork} from '../../types';
import {RecordOfWorkDocument,RecordDocumentSchool} from '../curriculum/RecordOfWorkDocument';
interface ViewRecordOfWorkModalProps {
  record:RecordOfWork|null; school?:RecordDocumentSchool; onClose:()=>void;
  onEdit?:(record:RecordOfWork)=>void;canEdit?:boolean;
}
export const ViewRecordOfWorkModal:React.FC<ViewRecordOfWorkModalProps>=({record,school,onClose,onEdit,canEdit=false})=>{
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const exportRecord=async(format:'print'|'pdf',copy=false)=>{
    if(!record||busy)return;setBusy(true);setError('');
    try{if(copy){
      await runDocumentOutput(async()=>{
        const [registered]=await registeredDocuments([record],apiService.getRecordOfWorkById);
        const snapshot=registered.reflectionData?.lessonPlanSnapshot;
        if(!snapshot)throw new Error('The saved lesson copy could not be found. Reload the record.');
        const report=await prepareReport(savedLessonCopyReport(snapshot,registered,school));
        const pdf=lessonPlansPDF([{...snapshot,documentSerial:registered.documentSerial}],{...snapshotContext,school:report.letterhead});
        if(format==='print')await printPDFDocument(pdf);else await pdf.save(`Lesson_Plan_${registered.documentSerial}.pdf`,{returnPromise:true});
      });return;
    }await outputReport(async()=>{const [registered]=await registeredDocuments([record],apiService.getRecordOfWorkById);return copy&&registered.reflectionData?.lessonPlanSnapshot?savedLessonCopyReport(registered.reflectionData.lessonPlanSnapshot,registered,school):recordsReport([registered],school?.name||'School name not recorded');},format);}
    catch(error:any){setError(error.message);}finally{setBusy(false);}
  };
  if(!record)return null;
  const snapshot=record.reflectionData?.lessonPlanSnapshot;
  const snapshotContext={school,classes:[{id:record.classRoomId,name:record.className}],areas:[{id:record.learningAreaId,name:record.subjectName}]};
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm md:p-6">
    <section role="dialog" aria-modal="true" aria-labelledby="record-document-title" className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-surface-container-lowest shadow-2xl">
      <header className="flex items-center justify-between gap-3 bg-primary px-6 py-4 text-white"><div><h2 id="record-document-title" className="text-lg font-bold">Record of Work</h2><p className="text-xs">{workText(record.status)||'Status unavailable'}{record.reviewedByName?` · Reviewed by ${workText(record.reviewedByName)}`:''}</p></div><button type="button" aria-label="Close Record of Work" onClick={onClose} className="ui-button ui-button-on-dark">Close</button></header>
      <div className="flex-1 overflow-y-auto p-3 md:p-6"><RecordOfWorkDocument records={[record]} school={school}/>{snapshot&&<details className="mt-4 rounded-xl border p-4"><summary className="cursor-pointer font-semibold">Saved lesson plan &amp; after-class report</summary><p className="my-3 text-xs">This copy was saved with the submitted teaching report.</p><LessonPlanDocument plan={{...snapshot,documentSerial:record.documentSerial}} context={snapshotContext}/><button type="button" className="ui-button mt-3" disabled={busy} onClick={()=>exportRecord('pdf',true)}>Download saved lesson copy</button></details>}<details className="mt-3 rounded-lg border p-3 text-sm"><summary className="cursor-pointer font-semibold">Additional record details</summary><dl className="mt-3 space-y-2">{[['Learning objectives',record.learningObjectives],['Resources / references',record.resources||record.reference],['Comments',record.comments],['Official coverage',record.isOfficialCoverage?'Confirmed':'Not confirmed'],['Review date',record.reviewedAt]].filter(([,value])=>value).map(([label,value])=><div key={label}><dt className="font-semibold">{label}</dt><dd className="whitespace-pre-wrap">{workText(value)}</dd></div>)}</dl></details>{(record.reviewRemarks||record.returnReason)&&<p className="mt-3 rounded-lg border p-3 text-sm"><strong>Review comments: </strong>{workText(record.returnReason||record.reviewRemarks)}</p>}</div>
      {error&&<p role="alert" className="p-3 text-error">{error}</p>}
      <footer className="flex flex-wrap justify-end gap-2 border-t bg-surface p-4">
        {canEdit&&onEdit&&<button className="ui-button" onClick={()=>onEdit(record)}>Edit Record</button>}
        <button className="ui-button ui-button-primary" disabled={busy} onClick={()=>exportRecord('pdf')}>Download PDF</button>
        <button className="ui-button" disabled={busy} onClick={()=>exportRecord('print')}>Print report</button>
        <button className="ui-button" onClick={onClose}>Close</button>
      </footer>
    </section>
  </div>;
};
