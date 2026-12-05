import {documentSerialization} from '../../src/infrastructure/http/middlewares/documentSerialization';
import {AppContainer} from '../../src/infrastructure/container';
import {teacherAssignmentGuard} from '../../src/infrastructure/http/middlewares/teacherAssignmentGuard';
import {RecordOfWorkController} from '../../src/infrastructure/http/controllers/RecordOfWorkController';
import {AcademicYear,AcademicTerm} from '../../src/core/domain/academic/AcademicYear';
import {ClassRoom,Stream,LearningArea,EducationLevel} from '../../src/core/domain/academic/ClassRoom';
import {ClassTeacherAssignment,SubjectTeacherAssignment} from '../../src/core/domain/academic/TeacherAssignment';
import {Teacher} from '../../src/core/domain/user/Teacher';
import {CBCGradeLevel} from '../../src/core/domain/user/Student';
import {RecordOfWork} from '../../src/core/domain/curriculum-plan/RecordOfWork';

describe('Records of Work through controller and assignment response filtering',()=>{
 let c:AppContainer;
 const actor={userId:'login',role:'TEACHER',schoolId:'school'};
 beforeEach(async()=>{
  c=new AppContainer();
  await c.academicRepository.saveYear(AcademicYear.create({schoolId:'school',name:'2026',startDate:'2026-01-01',endDate:'2026-12-31',isCurrent:true},'year'));
  await c.academicRepository.saveTerm(AcademicTerm.create({academicYearId:'year',name:'Term 3',termNumber:3,startDate:'2026-08-24',endDate:'2026-10-23',isCurrent:true},'year-t3'));
  await c.academicRepository.saveClass(ClassRoom.create({schoolId:'school',name:'PP1',gradeLevel:CBCGradeLevel.PP1,educationLevel:EducationLevel.PRE_PRIMARY},'class'));
  await c.academicRepository.saveStream(Stream.create({classRoomId:'class',name:'Jacaranda',capacity:30},'stream'));
  await c.academicRepository.saveLearningArea(LearningArea.create({schoolId:'school',name:'Mathematical Activities',code:'MATH',gradeLevel:CBCGradeLevel.PP1,educationLevel:EducationLevel.PRE_PRIMARY,isElective:false},'math'));
  await c.teacherRepository.save(Teacher.create({userId:'login',employeeNumber:'T-1',specialization:[],assignedClassStreamIds:[]},'profile'));
  const scope={schoolId:'school',academicYearId:'year',classRoomId:'class',streamId:'stream',teacherId:'profile',effectiveFrom:'2026-01-01',isActive:true};
  await c.academicRepository.saveClassTeacherAssignment(ClassTeacherAssignment.create(scope,'class-duty'));
  await c.academicRepository.saveSubjectTeacherAssignment(SubjectTeacherAssignment.create({...scope,learningAreaId:'math',role:'SUBJECT_TEACHER'},'subject-duty'));
  for(const [id,owner,status] of [['pending-one','login','SUBMITTED'],['pending-two','login','SUBMITTED'],['approved','profile','APPROVED'],['colleague','other','SUBMITTED']] as const){
   await c.recordOfWorkRepository.create(new RecordOfWork(id,owner,1,'Mon','PP1 Mathematics','Counting','Teacher guide','year','year-3','1','Counters','More practice',undefined,undefined,{schoolId:'school',classRoomId:'class',streamId:'stream',learningAreaId:'math',academicYear:'2026',term:'Term 3',lessonDate:'2026-11-09',status,reflectionData:{teachingStatus:'PARTIAL',outcomesCovered:['Count objects']}}));
  }
 });
 const request=(path:string,query:any={})=>new Promise<any>((resolve,reject)=>{
  const req:any={user:actor,method:'GET',originalUrl:'/api/v1'+path,path,query:{schoolId:'school',...query},body:{}};
  const res:any={statusCode:200,status:()=>res,json:(body:any)=>{resolve(body);return res;}};
  const controller=new RecordOfWorkController(c.recordOfWorkUseCases);
  void teacherAssignmentGuard(c)(req,res,(error?:any)=>{
   if(error){reject(error);return;}
   req.path=path.replace('/curriculum','');
   documentSerialization(c.documentRegistry)(req,res,(serializationError?:any)=>{
    if(serializationError){reject(serializationError);return;}
    void(path.endsWith('/summary')?controller.getSummary(req,res,reject):controller.getAll(req,res,reject));
   });
  }).catch(reject);
 });
 it('lists all three own records and both pending records after the complete transport filter',async()=>{
  const all=await request('/curriculum/records-of-work');
  expect(all.data.every((row:any)=>typeof row.id==='string'&&typeof row.teacherId==='string'&&Boolean(row.documentSerial))).toBe(true);
  expect(all.data.every((row:any)=>!('_props' in row)&&!('_id' in row))).toBe(true);
  expect(all.data.map((row:any)=>row.id).sort()).toEqual(['approved','pending-one','pending-two']);
  const pending=await request('/curriculum/records-of-work',{status:'SUBMITTED'});
  expect(pending.data.map((row:any)=>row.id).sort()).toEqual(['pending-one','pending-two']);
  const summary=await request('/curriculum/records-of-work/summary');
  expect(summary.data).toMatchObject({totalLessons:3,submittedCount:2,approvedCount:1});
 });
});
