import type {RecordOfWork,RecordOfWorkSummary} from '../types';
import {matchesCurriculumFilters,type CurriculumFilters} from './curriculumListFilters';
import {workRecordDisplay,workRecordWeek,workReflection,workText} from './recordOfWorkDisplay';

export type WorkRecordTab='ALL'|'DRAFT'|'SUBMITTED'|'APPROVED'|'RETURNED'|'OTHER';
const knownStatuses=['DRAFT','SUBMITTED','APPROVED','RETURNED'];
const statusOf=(record:RecordOfWork)=>workText(record.status).trim().toUpperCase();
/** Counts and rows share the authorized input and every non-status filter. */
export function workRecordListState(records:RecordOfWork[],options:{filters:CurriculumFilters;search:string;week:string;status:WorkRecordTab}){
 const query=options.search.trim().toLocaleLowerCase();
 const matching=records.filter(record=>{
  const display=workRecordDisplay(record);
  const scope={classId:workText(record.classRoomId),areaId:workText(record.learningAreaId),className:display.className,areaName:display.subjectName};
  return matchesCurriculumFilters(scope,options.filters)
   &&(options.week==='ALL'||String(workRecordWeek(record)||'')===options.week)
   &&(!query||[display.subjectAndGrade,display.subjectName,display.className,display.strandAndWorkCovered,display.reference,display.lessonTopic,display.reflection].some(value=>value.toLocaleLowerCase().includes(query)));
 });
 const count=(status:string)=>matching.filter(record=>statusOf(record)===status).length;
 const summary:RecordOfWorkSummary & {otherCount:number}={
  totalLessons:matching.length,draftsCount:count('DRAFT'),submittedCount:count('SUBMITTED'),approvedCount:count('APPROVED'),returnedCount:count('RETURNED'),
  reflectionsCount:matching.filter(record=>!!workReflection(record).trim()).length,
  officialCoveragePercentage:matching.length?Math.round(count('APPROVED')/matching.length*100):0,
  otherCount:matching.filter(record=>!knownStatuses.includes(statusOf(record))).length,
 };
 const visible=matching.filter(record=>options.status==='ALL'||(options.status==='OTHER'?!knownStatuses.includes(statusOf(record)):statusOf(record)===options.status));
 return {matching,visible,summary};
}
