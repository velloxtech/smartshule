export const TEACHING_STATUS_LABELS:Record<string,string>={NOT_STARTED:'Not Started',IN_PROGRESS:'In Progress',PARTIAL:'Partially Covered',COMPLETED:'Completed',REQUIRES_REVISION:'Requires Revision',RESCHEDULED:'Rescheduled',POSTPONED:'Rescheduled',CANCELLED:'Cancelled'};
export function workspaceLessonState(lesson:any){
  const records=[...(lesson.recordsOfWork||[])].sort((a,b)=>b.lessonDate.localeCompare(a.lessonDate)||String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  const latest=records[0];
  const status=latest?.status==='RETURNED'?'REQUIRES_REVISION':latest?.status==='DRAFT'?'IN_PROGRESS':latest?.reflectionData?.teachingStatus||(latest?'COMPLETED':'NOT_STARTED');
  return {records,latest,status,label:TEACHING_STATUS_LABELS[status]||status,plannedDate:lesson.date,date:latest?.reflectionData?.nextTeachingDate||lesson.date,
    canContinue:!!latest&&['SUBMITTED','APPROVED'].includes(latest.status)&&['COMPLETED','PARTIAL','IN_PROGRESS','REQUIRES_REVISION','RESCHEDULED','POSTPONED'].includes(status)};
}
