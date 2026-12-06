import { RecordOfWork, LessonPlan } from '../../types';
import {withLessonAuthor} from '../savedLessonPlanView';
import { recordDocumentRows, recordDocumentHead } from '../../components/curriculum/RecordOfWorkDocument';
import { templateLessonSections } from '../../components/curriculum/LessonPlanDocument';
import { ReportDocument, requireDocumentSerial, uniqueDocuments } from './reportOutput';
export async function registeredDocuments<T extends {id:string;documentSerial?:string}>(rows:T[],fetch:(id:string)=>Promise<{success:boolean;data?:T}>) {
  return Promise.all(uniqueDocuments(rows).map(async row=>{
    if(row.documentSerial){requireDocumentSerial(row.documentSerial);return row;}
    const result=await fetch(row.id);
    if(!result.success||!result.data||result.data.id!==row.id)throw new Error('The selected document could not be issued. Refresh and try again.');
    requireDocumentSerial(result.data.documentSerial);return result.data;
  }));
}
/** A submitted copy uses its work-record serial and snapshot; never fetch the original plan in its place. */
export async function registeredLessonDocuments(plans:LessonPlan[],records:RecordOfWork[],fetchPlan:(id:string)=>Promise<{success:boolean;data?:LessonPlan}>,fetchRecord:(id:string)=>Promise<{success:boolean;data?:RecordOfWork}>) {
  return Promise.all(uniqueDocuments(plans).map(async plan=>{
    if(!plan.afterClassReport)return (await registeredDocuments([plan],fetchPlan))[0];
    const source=records.find(record=>record.planningLink?.lessonPlanId===plan.id||record.reflectionData?.lessonPlanSnapshot?.id===plan.id);
    if(!source)throw new Error('The saved teaching record for this lesson copy could not be found. Refresh and reopen the report.');
    const [record]=await registeredDocuments([source],fetchRecord);
    const snapshot=record.reflectionData?.lessonPlanSnapshot;
    if(!snapshot||snapshot.id!==plan.id||!snapshot.afterClassReport)throw new Error('The saved lesson copy does not match this teaching record.');
    return {...withLessonAuthor(snapshot,plan),documentSerial:record.documentSerial};
  }));
}
export function recordsReport(records:RecordOfWork[],school:string):ReportDocument {
  const unique=uniqueDocuments(records);if(!unique.length)throw new Error('No records match the selected filters.');
  unique.forEach(row=>requireDocumentSerial(row.documentSerial));
  const groups=new Map<string,RecordOfWork[]>();
  for(const row of unique){const key=JSON.stringify([row.teacherId||row.teacherName,row.classRoomId||row.className,row.streamId||row.streamName,row.learningAreaId||row.subjectName||row.subjectAndGrade,row.academicYearId||row.academicYear,row.termId||row.term]);groups.set(key,[...groups.get(key)||[],row]);}
  return {title:'Records of Work',school,serial:unique[0].documentSerial!,serialLabel:unique.length>1?'First entry serial (see entry serials in table)':'Document serial',landscape:true,sections:[...groups.values()].map(group=>({
    title:[group[0].teacherName,group[0].className,group[0].streamName,group[0].subjectName||group[0].subjectAndGrade,group[0].term,group[0].academicYear].filter(Boolean).join(' · ')||'Recorded work',columns:recordDocumentHead,rows:recordDocumentRows(group),
  })),notes:['Each work entry carries its own registered document serial in the description column.']};
}
export function savedLessonCopyReport(plan:LessonPlan,record:RecordOfWork,school:any):ReportDocument {
  const context={school,classes:[{id:record.classRoomId,name:record.className}],areas:[{id:record.learningAreaId,name:record.subjectName}]};
  const sections=templateLessonSections(plan,context);
  return {title:'Saved Lesson Copy',school:school?.name||'School name not recorded',serial:requireDocumentSerial(record.documentSerial),subtitle:'Lesson snapshot preserved with this Record of Work',metadata:sections.identity as Array<[string,string]>,sections:[
    ...sections.focus.map(([title,value])=>({title,columns:['Details'],rows:[[value]]})),
    {title:'Lesson flow',columns:['Step','Activities','Learning points','Resources'],rows:sections.flow},
    ...sections.application.map(([title,value])=>({title,columns:['Details'],rows:[[value]]})),
    {title:'Assessment rubric',columns:['Criterion','EE','ME','AE','BE'],rows:sections.rubric},
    ...(sections.pciIntegrations.length?[{title:'PCI integration record',columns:['PCI category / issue','Integration, assessment and evidence'],rows:sections.pciIntegrations}]:[]),
    ...(sections.learnerAssessments.length?[{title:'Individual learner rubric assessments',columns:['Learner / admission','Criterion','EE / ME / AE / BE descriptor','Evidence and follow-up'],rows:sections.learnerAssessments}]:[]),
  ]};
}
