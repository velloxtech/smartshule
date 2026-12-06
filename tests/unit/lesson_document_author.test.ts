import {CurriculumPlanUseCases} from '../../src/application/curriculum-plans/CurriculumPlanUseCases';
import {LessonPlan} from '../../src/core/domain/curriculum-plan/LessonPlan';
const makePlan=(teacherId='owner')=>LessonPlan.create({teacherId,classRoomId:'class',learningAreaId:'math',lessonDate:'2026-12-04',durationMinutes:30,strand:'Numbers',subStrand:'Counting',specificLearningOutcomes:[],keyInquiryQuestions:[],coreCompetenciesAddressed:[],valuesAddressed:[],learningResources:[],steps:[]},'plan');
const actor={userId:'administrator',schoolId:'school',role:'SCHOOL_ADMIN'} as any;
function fixture(teacherId='owner',schoolId='school'){
 const profile={id:'profile',userId:'owner',tscNumber:'LAB-TSC-001'};
 const teachers={findByUserId:jest.fn(async(id:string)=>id==='owner'?profile:null),findById:jest.fn(async(id:string)=>id==='profile'?profile:null)};
 const users={findById:jest.fn(async()=>({id:'owner',schoolId,fullName:'Teacher Example'}))};
 const plans={findById:jest.fn(async()=>makePlan(teacherId)),findAll:jest.fn(async()=>[makePlan(teacherId),makePlan(teacherId)])};
 const service=new CurriculumPlanUseCases({findAll:async()=>[]} as any,plans as any,teachers as any,undefined,undefined,undefined,users as any);
 return {service,users};
}
it.each(['owner','profile'])('lesson detail resolves the author through the saved %s identity, independently of the viewer',async(id)=>{
 const {service}=fixture(id);const row=await service.getLessonPlanById('plan',actor);
 expect(row.teacherName).toBe('Teacher Example');expect(row.teacherRegistrationNumber).toBe('LAB-TSC-001');expect(row.teacherId).toBe(id);
});
it('caches author lookups within the authorized lesson list',async()=>{
 const {service,users}=fixture();const rows=await service.listLessonPlans({},actor);
 expect(rows).toHaveLength(2);expect(rows.every(row=>row.teacherName==='Teacher Example')).toBe(true);expect(users.findById).toHaveBeenCalledTimes(1);
});
it('does not attach an author account from another school',async()=>{
 const {service}=fixture('owner','other-school');const row=await service.getLessonPlanById('plan',actor);
 expect(row).not.toHaveProperty('teacherName');expect(row).not.toHaveProperty('teacherRegistrationNumber');
});
