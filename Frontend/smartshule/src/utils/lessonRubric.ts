import type {LearnerRubricInput,LessonPlan} from '../types';
export const LESSON_RUBRIC_LEVELS = [
  {code:'EE',score:4,label:'Exceeding expectations',descriptor:'exceeds',color:'text-emerald-800',selected:'bg-emerald-50 ring-emerald-600'},
  {code:'ME',score:3,label:'Meeting expectations',descriptor:'meets',color:'text-blue-800',selected:'bg-blue-50 ring-blue-600'},
  {code:'AE',score:2,label:'Approaching expectations',descriptor:'approaching',color:'text-amber-800',selected:'bg-amber-50 ring-amber-600'},
  {code:'BE',score:1,label:'Below expectations',descriptor:'below',color:'text-rose-800',selected:'bg-rose-50 ring-rose-600'},
] as const;
export const lessonRubricCode=(score:number)=>LESSON_RUBRIC_LEVELS.find(level=>level.score===score)?.code||'';
export function rubricAssessmentReady(row:LearnerRubricInput,count:number){
  return count>0&&row.ratings.length===count&&new Set(row.ratings.map(rating=>rating.criterionIndex)).size===count&&row.ratings.every(rating=>Number.isInteger(rating.criterionIndex)&&rating.criterionIndex>=0&&rating.criterionIndex<count&&Number.isInteger(rating.level)&&rating.level>=1&&rating.level<=4)&&Boolean(row.evidence.trim());
}
/** Assign only the clicked learner and criterion. No other learner receives a default level. */
export function assignLessonRubric(rows:LearnerRubricInput[],studentId:string,count:number,criterionIndex:number,score:number){
  if(!LESSON_RUBRIC_LEVELS.some(level=>level.score===score)||!Number.isInteger(criterionIndex)||criterionIndex<0||criterionIndex>=count)return rows;
  const previous=rows.find(row=>row.studentId===studentId);
  const next:LearnerRubricInput={...previous,studentId,ratings:Array.from({length:count},(_,index)=>({criterionIndex:index,level:index===criterionIndex?score:previous?.ratings.find(rating=>rating.criterionIndex===index)?.level||0})),evidence:previous?.evidence||'',followUp:previous?.followUp||''};
  return previous?rows.map(row=>row.studentId===studentId?next:row):[...rows,next];
}

export const lessonAssessmentCriteria=(rubric:LessonPlan['assessmentRubric']):NonNullable<LessonPlan['assessmentRubric']>=>rubric?.length?rubric:[{
  criterion:'Overall understanding of the lesson',exceeds:'Exceeding expectations',meets:'Meeting expectations',approaching:'Approaching expectations',below:'Below expectations',
}];

/** Reject stale or misrouted roster responses before exposing them in a lesson register. */
export function matchesLessonCohort(plan:Pick<LessonPlan,'classRoomId'|'streamId'>,roster:{classRoomId:string;streamId?:string;academicYearId?:string;termId?:string},period?:{academicYearId:string;termId:string}){
  return roster.classRoomId===plan.classRoomId&&(roster.streamId||'')===(plan.streamId||'')&&(!period||(roster.academicYearId===period.academicYearId&&roster.termId===period.termId));
}
