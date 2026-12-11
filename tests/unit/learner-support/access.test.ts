import {createAccessBoundary} from '../../../src/infrastructure/http/middlewares/accessBoundary';
import {LearnerSupportController} from '../../../src/infrastructure/http/controllers/LearnerSupportController';
import {canReadLearnerSupportDocument} from '../../../src/core/domain/learner-support/LearnerSupport';
const parent={userId:'parent',schoolId:'school',role:'PARENT'};
const createBoundary=()=>{
 const linked=jest.fn().mockResolvedValue(['learner']);
 const c={feeUseCases:{getLinkedStudentIdsForUser:linked},studentRepository:{findById:async()=>null,findParentPermissions:async()=>[]},academicRepository:{findClassById:async()=>null,findYearById:async()=>null}};
 return{linked,handler:createAccessBoundary(c as any)};
};
const run=async(handler:any,user:any,path:string,method='GET',body:any={})=>{
 let error:unknown;
 const req:any={user,path,method,query:{},body};
 await handler(req,{setHeader:()=>{},json:()=>{}} as any,(reason?:unknown)=>{error=reason;});
 return{req,error};
};
describe('Support HTTP and document access boundaries',()=>{
 test('parent reads and feedback use academic relationship permissions',async()=>{
  const {linked,handler}=createBoundary();
  for(const path of ['/learner-support','/learner-support/summary','/learner-support/support-id'])expect((await run(handler,parent,path)).error).toBeUndefined();
  expect((await run(handler,parent,'/learner-support/support-id/parent-feedback','POST',{revision:1,activityId:'activity',attempted:true})).error).toBeUndefined();
  expect(linked).toHaveBeenCalledWith('parent','academics');
 });
 test('the parent boundary blocks staff writing, printing and review endpoints',async()=>{
  const {handler}=createBoundary();
  for(const [method,path] of [['POST','/learner-support'],['POST','/learner-support/id/entries'],['POST','/learner-support/id/reviews'],['POST','/learner-support/id/home-activities'],['GET','/learner-support/id/print']])expect((await run(handler,parent,path,method)).error).toBeDefined();
 });
 test('curriculum reviewers can monitor but cannot write teaching or home instructions',async()=>{
  const {handler}=createBoundary(),actor={...parent,role:'CURRICULUM_TEACHER'};
  expect((await run(handler,actor,'/learner-support')).error).toBeUndefined();
  expect((await run(handler,actor,'/learner-support/id/reviews','POST')).error).toBeUndefined();
  expect((await run(handler,actor,'/learner-support/id/entries','POST')).error).toBeDefined();
 });
 test('the controller accepts school scope injected by the boundary and prevents private printing by parents',async()=>{
  const overview=jest.fn().mockResolvedValue({cases:[],flags:[],stats:{}}),get=jest.fn();
  const controller=new LearnerSupportController({overview,get} as any,{} as any);
  const req:any={user:parent,query:{schoolId:'school'},params:{id:'support-id'}},headers:any={},res:any={setHeader:(name:string,value:string)=>{headers[name]=value;},status:()=>res,json:jest.fn()};
  let error:unknown;await controller.list(req,res,e=>{error=e;});
  expect(error).toBeUndefined();expect(overview).toHaveBeenCalledWith(parent,{schoolId:'school'});expect(headers['Cache-Control']).toBe('private, no-store');
  await controller.print(req,res,e=>{error=e;});expect(error).toBeDefined();expect(get).not.toHaveBeenCalled();
 });
 test('staff print snapshots include the register fields without unrelated parent or staff notes',async()=>{
  const get=jest.fn().mockResolvedValue({id:'support-id',scope:{schoolId:'school'},studentName:'Learner',admissionNumber:'001',className:'Class',learningAreaName:'Math',topicName:'Counting',entries:[],homeActivities:[{activity:'Private home guidance'}],parentFeedback:[{note:'Family feedback'}],adminReviews:[{note:'Private monitoring'}],canEdit:true});
  const issue=jest.fn().mockResolvedValue({serial:'SS-TEST'}),controller=new LearnerSupportController({get} as any,{issue} as any);
  const res:any={setHeader:()=>{},status:()=>res,json:jest.fn()};let error:unknown;
  await controller.print({user:{...parent,role:'SCHOOL_ADMIN'},params:{id:'support-id'}} as any,res,e=>{error=e;});
  expect(error).toBeUndefined();const snapshot=issue.mock.calls[0][2];
  expect(snapshot.entries).toEqual([]);expect(snapshot).not.toHaveProperty('parentFeedback');expect(snapshot).not.toHaveProperty('adminReviews');expect(snapshot).not.toHaveProperty('canEdit');expect(snapshot).not.toHaveProperty('homeActivities');
 });
 test('financial and parent accounts cannot use the document registry to read intervention snapshots',()=>{
  for(const role of ['BURSAR','ACCOUNTANT','ADMISSIONS','STUDENT','PARENT','GUARDIAN'])expect(canReadLearnerSupportDocument(role)).toBe(false);
  for(const role of ['TEACHER','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER','CURRICULUM_TEACHER'])expect(canReadLearnerSupportDocument(role)).toBe(true);
 });
});
