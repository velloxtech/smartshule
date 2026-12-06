import type {LessonPlan,RecordOfWork} from '../types';
export function withLessonAuthor(copy:LessonPlan,source:LessonPlan):LessonPlan{
 if(copy.id!==source.id||copy.teacherId!==source.teacherId||copy.classRoomId!==source.classRoomId||copy.learningAreaId!==source.learningAreaId||(copy.streamId||'')!==(source.streamId||''))return copy;
 return {...copy,teacherName:copy.teacherName||source.teacherName,teacherRegistrationNumber:copy.teacherRegistrationNumber||source.teacherRegistrationNumber};
}
/** Prefer the immutable teaching copy, without modifying the original lesson plan. */
export function savedLessonPlanView(plan:LessonPlan,record?:RecordOfWork):LessonPlan{
 if(plan.afterClassReport)return plan;
 const snapshot=record?.reflectionData?.lessonPlanSnapshot;
 const linked=record?.planningLink?.lessonPlanId===plan.id||snapshot?.id===plan.id;
 if(!linked||!snapshot?.afterClassReport||snapshot.id!==plan.id||snapshot.classRoomId!==plan.classRoomId||snapshot.learningAreaId!==plan.learningAreaId||(snapshot.streamId||'')!==(plan.streamId||''))return plan;
 return {...withLessonAuthor(snapshot,plan),documentSerial:record?.documentSerial};
}
