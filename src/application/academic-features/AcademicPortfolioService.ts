import {IAttendanceRepository} from '../../core/ports/repositories/ITimetableRepository';
import {summarizeAttendance} from '../../core/domain/attendance/Attendance';
import { AcademicAccessService, academicParents, assessmentFingerprint } from './AcademicAccessService';
import { AcademicActor, TeacherAssignmentAccess, matchesTeachingCohort, sameTerm } from '../shared/TeacherAssignmentAccess';
import { IAcademicRepository } from '../../core/ports/repositories/IAcademicRepository';
import { ICBCAssessmentRepository } from '../../core/ports/repositories/ICbcAssessmentRepository';
import { ForbiddenError } from '../../core/domain/shared/Errors';

export interface PortfolioFilters {academicYearId?:string;termId?:string;from?:string;to?:string;learningAreaId?:string;strandId?:string;type?:'formative'|'summative'|'report';performanceLevel?:string;assessmentMethod?:string;page?:number;pageSize?:number;consultation?:boolean;export?:boolean;section?:'daily'|'portfolio';evidenceOnly?:boolean}
export class AcademicPortfolioService {
 constructor(public access:AcademicAccessService,private assessments:ICBCAssessmentRepository,private academic:IAcademicRepository,private assignments:TeacherAssignmentAccess,private attendance:IAttendanceRepository){}
 async get(actor:AcademicActor,studentId:string,filters:PortfolioFilters={}){
  if(filters.section==='daily')filters={...filters,type:'formative'};
  const student=await this.access.learner(actor,studentId,filters.learningAreaId);
  await this.access.assertParentAccess(actor,studentId,[...(filters.section==='daily'?['DAILY','FORMATIVE'] as const:['PORTFOLIO'] as const),...(filters.export?['REPORT_DOWNLOADS'] as const:[])]);
  const scope={classRoomId:student.classroomId,streamId:student.streamId};
  const assigned=actor.role==='TEACHER'?await this.assignments.assignments(actor):null;
  const classTeacher=!assigned||assigned.classes.some(a=>matchesTeachingCohort(a,student.classroomId!,student.streamId));
  const areas=await this.academic.findAllLearningAreas({schoolId:actor.schoolId});
  const visibleAreas=new Set(areas.filter(area=>!assigned||classTeacher||assigned.subjects.some(a=>a.learningAreaId===area.id&&matchesTeachingCohort(a,student.classroomId!,student.streamId))).map(area=>area.id));
  if(filters.learningAreaId&&!visibleAreas.has(filters.learningAreaId))throw new ForbiddenError('Learning area access denied.');
  const criteria={studentId,academicYearId:filters.academicYearId,termId:filters.termId,learningAreaId:filters.learningAreaId};
  const [formative,summative,reports,metadata]=await Promise.all([
   this.assessments.findFormatives(criteria),this.assessments.findSummatives(criteria),this.assessments.findReportCardsByStudent(studentId),this.access.repository.list(actor.schoolId!,'ASSESSMENT',studentId)
  ]);
  const status=await this.access.status(actor,studentId);
  const safeView=academicParents(actor)||filters.consultation||filters.export;
  const rows:any[]=[];
  for(const [kind,records] of [['formative',formative],['summative',summative],['report',classTeacher?reports:[]]] as const){
   if(academicParents(actor)&&((kind==='formative'&&(status.categories.DAILY||status.categories.FORMATIVE))||(kind==='summative'&&status.categories.SUMMATIVE)||(kind==='report'&&status.categories.PROGRESS_REPORTS)))continue;
   for(const entity of records){
    const record=entity.toJSON() as any;
    if(record.learningAreaId&&!visibleAreas.has(record.learningAreaId))continue;
    const details=metadata.find(d=>d.id===`assessment:${kind}:${record.id}`);
    const published=await this.access.published(kind,record,metadata);
    if(safeView&&!published)continue;
    if(filters.type&&kind!==filters.type)continue;
    if(filters.academicYearId&&record.academicYearId!==filters.academicYearId)continue;
    if(filters.termId&&!sameTerm(record.termId,filters.termId))continue;
    const date=record.assessmentDate||record.evaluationDate||record.generatedAt||record.createdAt;
    if(filters.from&&String(date).slice(0,10)<filters.from||filters.to&&String(date).slice(0,10)>filters.to)continue;
    if(filters.performanceLevel&&(record.performanceLevel||record.overallPerformanceLevel)!==filters.performanceLevel)continue;
    if(filters.assessmentMethod&&record.assessmentMethod!==filters.assessmentMethod)continue;
    rows.push({...record,type:kind,date,learningAreaName:areas.find(a=>a.id===record.learningAreaId)?.name||record.learningAreaId,
     publicationStatus:published?'PUBLISHED':details?.data.status==='PUBLISHED'?'DRAFT':details?.data.status||'DRAFT',
     metadataRevision:details?.revision||0,editable:!academicParents(actor)&&(actor.role!=='TEACHER'||(kind==='report'?classTeacher:[actor.userId,assigned?.teacher.id].includes(record.teacherId))),details:{...record.learningDetails,...details?.data.details},...(!safeView?{publicationHistoryAvailable:true}:{})});
   }
  }
  const evidence=await this.access.repository.list(actor.schoolId!,'FILE',studentId);
  for(const row of rows){
   row.evidence=(row.details.evidenceIds||[]).map((id:string)=>evidence.find(d=>d.id==='file:'+id)).filter((file:any)=>file&&(!safeView||file.data.parentVisible)).map((file:any)=>({id:file.id.slice(5),name:file.data.name,parentVisible:file.data.parentVisible,revision:file.revision}));
   if(safeView){delete row.learningDetails;}
   if(safeView)row.details={assessmentActivity:row.details.assessmentActivity,areasForImprovement:row.details.areasForImprovement,recommendations:row.details.recommendations,rawScore:row.details.rawScore,maxScore:row.details.maxScore};
  }
  const subIds=[...new Set(rows.filter(r=>r.subStrandId).map(r=>r.subStrandId))];
  const subStrands=this.assessments.findSubStrandsByIds?await this.assessments.findSubStrandsByIds(subIds):await Promise.all(subIds.map(id=>this.assessments.findSubStrandById(id)));
  const filtered=rows.filter(r=>!filters.evidenceOnly||r.evidence?.length>0).filter(r=>!filters.strandId||subStrands.some(s=>s?.id===r.subStrandId&&s?.strandId===filters.strandId)).map(r=>({...r,subStrandTitle:subStrands.find(s=>s?.id===r.subStrandId)?.title}));
  filtered.sort((a,b)=>String(b.date).localeCompare(String(a.date))||a.id.localeCompare(b.id));
  const learningAreas=[...new Set(filtered.filter(r=>r.learningAreaId).map(r=>r.learningAreaId))].map(id=>{
   const records=filtered.filter(r=>r.learningAreaId===id);
   const distribution=Object.fromEntries(['EE','ME','AE','BE'].map(level=>[level,records.filter(r=>(r.performanceLevel||r.overallPerformanceLevel)===level).length]));
   return {id,name:areas.find(a=>a.id===id)?.name||id,count:records.length,distribution,recent:records.slice(0,3).map(r=>({id:r.id,date:r.date,performanceLevel:r.performanceLevel||r.overallPerformanceLevel}))};
  });
  const competencies=[...new Set<string>(filtered.flatMap(row=>row.targetedCompetencies||[]))].map(competency=>({competency,count:filtered.filter(row=>row.targetedCompetencies?.includes(competency)).length,distribution:Object.fromEntries(['EE','ME','AE','BE'].map(level=>[level,filtered.filter(row=>row.targetedCompetencies?.includes(competency)&&row.performanceLevel===level).length]))}));
  const attendanceRecords=this.attendance.findRegistersByStudent?await this.attendance.findRegistersByStudent(studentId):[];
  const attendanceEntries=attendanceRecords.filter(register=>register.schoolId===actor.schoolId&&(!filters.academicYearId||register.academicYearId===filters.academicYearId)&&(!filters.termId||sameTerm(register.termId,filters.termId))&&(!filters.from||register.date>=filters.from)&&(!filters.to||register.date<=filters.to)).flatMap(register=>register.entries.filter(entry=>entry.studentId===studentId));
  const strandOptions=[...new Set(subStrands.filter(Boolean).map(sub=>sub!.strandId))];
  const strands=this.assessments.findStrandsByIds?await this.assessments.findStrandsByIds(strandOptions):await Promise.all(strandOptions.map(id=>this.assessments.findStrandById(id)));
  const page=Math.max(1,filters.page||1),pageSize=Math.min(100,Math.max(1,filters.pageSize||25));
  const academicYears=await this.academic.findAllYears(actor.schoolId);
  const terms=(await Promise.all(academicYears.map(y=>this.academic.findTermsByYear(y.id)))).flat().map(t=>t.toJSON());
  const [classroom,stream]=await Promise.all([student.classroomId?this.academic.findClassById(student.classroomId):null,student.streamId?this.academic.findStreamById(student.streamId):null]);
  for(const row of filtered){row.academicYearName=academicYears.find(year=>year.id===row.academicYearId)?.name||row.academicYearId;row.termName=terms.find(term=>sameTerm(term.id,row.termId))?.name||row.termId;}
  return {contentRevision:assessmentFingerprint({records:filtered}),student:{id:student.id,name:[student.firstName,student.lastName].join(' '),admissionNumber:student.admissionNumber,gradeLevel:student.gradeLevel,className:classroom?.name,streamName:stream?.name,academicYearId:student.academicYearId,profilePhotoUrl:student.toJSON().profilePhotoUrl,classroomId:student.classroomId,streamId:student.streamId},
   academicAccess:status,consultation:Boolean(filters.consultation),academicYears:academicYears.map(y=>y.toJSON()),terms,
   overview:{totalAssessments:filtered.filter(r=>r.type!=='report').length,reportCount:filtered.filter(r=>r.type==='report').length,learningAreasAssessed:learningAreas.length},
   availableLearningAreas:areas.filter(area=>visibleAreas.has(area.id)&&(area.gradeLevel===student.gradeLevel||filtered.some(row=>row.learningAreaId===area.id))).map(area=>({id:area.id,name:area.name})),strands:strands.filter(Boolean).map(strand=>({id:strand!.id,title:strand!.title})),competencies,attendance:summarizeAttendance(attendanceEntries),learningAreas,records:filtered.slice((page-1)*pageSize,page*pageSize),pagination:{page,pageSize,total:filtered.length,pages:Math.ceil(filtered.length/pageSize)}};
 }
}
