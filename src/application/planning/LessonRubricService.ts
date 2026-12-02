import {IStudentRepository} from '../../core/ports/repositories/IStudentRepository';
import {StudentStatus} from '../../core/domain/user/Student';
import {ForbiddenError,ValidationError} from '../../core/domain/shared/Errors';
import {LearnerRubricAssessment,LearnerRubricInput,LessonRubricCriterion,lessonRubricCriteria} from '../../core/domain/curriculum-plan/LessonAssessment';
export interface LessonCohort {schoolId:string;classRoomId:string;streamId?:string;academicYearId:string}
/** The saved lesson supplies the cohort; page filters and an administrator’s other classes cannot override it. */
export function lessonAssessmentCohort(schoolId:string|undefined,plan:{classRoomId:string;streamId?:string;learningAreaId:string},scheme:{classRoomId:string;streamId?:string;learningAreaId:string;academicYearId:string}):LessonCohort {
  if(!schoolId||!plan.classRoomId||!scheme.academicYearId)throw new ForbiddenError('A verified school, lesson class and academic year are required.');
  if(plan.classRoomId!==scheme.classRoomId||(plan.streamId||'')!==(scheme.streamId||'')||plan.learningAreaId!==scheme.learningAreaId)throw new ValidationError('The lesson class, stream and learning area must match its saved scheme before learners can be loaded or assessed.');
  return {schoolId,classRoomId:plan.classRoomId,streamId:plan.streamId,academicYearId:scheme.academicYearId};
}
export class LessonRubricService {
  constructor(private students:IStudentRepository){}
  async roster(scope:LessonCohort){
    if(!scope.schoolId||!scope.classRoomId||!scope.academicYearId)throw new ForbiddenError('Select a verified lesson class before loading learners.');
    const rows=await this.students.findAll({schoolId:scope.schoolId,classroomId:scope.classRoomId,academicYearId:scope.academicYearId,...scope.streamId?{streamId:scope.streamId}:{}});
    return rows.filter(student=>student.schoolId===scope.schoolId&&student.classroomId===scope.classRoomId&&student.academicYearId===scope.academicYearId&&(!scope.streamId||student.streamId===scope.streamId)&&student.status===StudentStatus.ACTIVE)
      .map(student=>({id:student.id,name:student.fullName,admissionNumber:student.admissionNumber})).sort((a,b)=>a.name.localeCompare(b.name));
  }
  async assess(scope:LessonCohort,rubric:LessonRubricCriterion[]|undefined,rows:LearnerRubricInput[]|undefined,actorId:string,status:string):Promise<LearnerRubricAssessment[]>{
    if(!rows?.length)return [];
    if(!['COMPLETED','PARTIAL','IN_PROGRESS','REQUIRES_REVISION'].includes(status))throw new ValidationError('Assess learners only for a lesson that was taught.');
    const criteria=lessonRubricCriteria(rubric);
    if(rows.length>500)throw new ValidationError('Assess at most 500 learners in one lesson report.');
    const roster=new Map((await this.roster(scope)).map(student=>[student.id,student]));
    const seen=new Set<string>();const descriptors=['below','approaching','meets','exceeds'] as const;
    return rows.map(row=>{
      const student=roster.get(row.studentId);
      if(!student)throw new ForbiddenError('Every assessed learner must be active in this lesson’s school, academic year, class and stream.');
      if(seen.has(row.studentId))throw new ValidationError('A learner can only appear once in the rubric assessment.');seen.add(row.studentId);
      if(typeof row.evidence!=='string'||!row.evidence.trim()||row.evidence.length>4000||(row.followUp?.length||0)>4000)throw new ValidationError('Record assessment evidence and keep each note within 4000 characters.');
      if(!Array.isArray(row.ratings)||row.ratings.length!==criteria.length)throw new ValidationError('Rate every rubric criterion for each selected learner. Leave unassessed learners unselected.');
      const indices=new Set<number>();
      const ratings=row.ratings.map(rating=>{
        if(!Number.isInteger(rating.criterionIndex)||rating.criterionIndex<0||rating.criterionIndex>=criteria.length||indices.has(rating.criterionIndex)||!Number.isInteger(rating.level)||rating.level<1||rating.level>4)throw new ValidationError('Each rubric criterion needs one EE, ME, AE or BE level.');
        indices.add(rating.criterionIndex);const criterion=criteria[rating.criterionIndex];
        return {criterionIndex:rating.criterionIndex,criterion:criterion.criterion,level:rating.level,performanceLevel:(['BE','AE','ME','EE'] as const)[rating.level-1],descriptor:criterion[descriptors[rating.level-1]]};
      }).sort((a,b)=>a.criterionIndex-b.criterionIndex);
      return {studentId:student.id,studentName:student.name,admissionNumber:student.admissionNumber,ratings,evidence:row.evidence.trim(),followUp:row.followUp?.trim(),assessedByUserId:actorId,assessedAt:new Date().toISOString()};
    });
  }
}
