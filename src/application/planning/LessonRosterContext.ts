import {IAcademicRepository} from '../../core/ports/repositories/IAcademicRepository';
import {ISchemeOfWorkRepository} from '../../core/ports/repositories/ISchemeOfWorkRepository';
import {LessonPlan} from '../../core/domain/curriculum-plan/LessonPlan';
import {ForbiddenError,ValidationError} from '../../core/domain/shared/Errors';
import {AcademicActor,TeacherAssignmentAccess} from '../shared/TeacherAssignmentAccess';
import {lessonAssessmentCohort} from './LessonRubricService';

/** Authorize the saved lesson itself. Reading its class roster does not claim approved teaching coverage. */
export async function resolveLessonRosterContext(actor:AcademicActor,plan:ReturnType<LessonPlan['toJSON']>,academic:IAcademicRepository,schemes:ISchemeOfWorkRepository,access:TeacherAssignmentAccess){
  if(!actor.schoolId)throw new ForbiddenError('A school-scoped account is required to load lesson learners.');
  const source=plan.schemeOfWorkEntryId?(await schemes.findAll()).find(scheme=>scheme.entries.some(entry=>entry.id===plan.schemeOfWorkEntryId)):undefined;
  let academicYearId:string,termId:string;
  if(source){
    lessonAssessmentCohort(actor.schoolId,plan,source);
    academicYearId=source.academicYearId;termId=source.termId;
  }else{
    // Legacy lessons have their own class and date. Resolve one school term; never
    // substitute the current year or guess from a grade/teacher's other classes.
    const date=new Date(`${plan.lessonDate}T00:00:00Z`);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(plan.lessonDate)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==plan.lessonDate)throw new ValidationError('This saved lesson needs a valid date before its class roster can be loaded.');
    const years=(await academic.findAllYears(actor.schoolId)).filter(year=>year.schoolId===actor.schoolId);
    const candidates=(await Promise.all(years.map(async year=>(await academic.findTermsByYear(year.id)).filter(term=>term.academicYearId===year.id&&term.startDate<=plan.lessonDate&&term.endDate>=plan.lessonDate).map(term=>({academicYearId:year.id,termId:term.id}))))).flat();
    if(candidates.length!==1)throw new ValidationError('This lesson’s academic period could not be identified uniquely. Check the school term dates and the lesson date.');
    ({academicYearId,termId}=candidates[0]);
  }
  const scope={...plan,schoolId:actor.schoolId,academicYearId,termId};
  await access.assert(actor,scope,true);
  await access.assertSubjectTeaching(actor,scope);
  const [classroom,stream]=await Promise.all([academic.findClassById(plan.classRoomId),plan.streamId?academic.findStreamById(plan.streamId):Promise.resolve(null)]);
  const entry=source?.entries.find(item=>item.id===plan.schemeOfWorkEntryId);
  const approved=Boolean(entry&&!entry.archivedAt&&(source!.planningState?.approvedEntryIds?source!.planningState.approvedEntryIds.includes(entry.id):source!.status==='APPROVED'));
  return {
    cohort:{schoolId:actor.schoolId,classRoomId:plan.classRoomId,streamId:plan.streamId,academicYearId},
    termId,className:classroom?.name,streamName:stream?.name,schemeLinked:Boolean(source),
    submissionIssue:!source?'This saved lesson is missing its scheme link. Prepare a lesson from the approved scheme before submitting an after-class report.':!approved?'The linked scheme lesson must be approved and active before submitting an after-class report.':undefined,
  };
}
