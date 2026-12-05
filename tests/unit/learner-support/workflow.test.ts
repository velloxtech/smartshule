import {LearnerSupportUseCases} from '../../../src/application/learner-support/LearnerSupportUseCases';
import {InMemoryLearnerSupportRepository} from '../../../src/infrastructure/database/in-memory/InMemoryLearnerSupportRepository';
import {FormativeAssessment,PerformanceLevel,AssessmentMethod,SummativeAssessment} from '../../../src/core/domain/cbc/CbcAssessment';
import {supportCaseId,SupportScope} from '../../../src/core/domain/learner-support/LearnerSupport';
import {CreateSupportSchema,HomeActivitySchema} from '../../../src/infrastructure/http/controllers/LearnerSupportController';

const teacher={userId:'teacher',schoolId:'school',role:'TEACHER'};
const admin={userId:'admin',schoolId:'school',role:'SCHOOL_ADMIN'};
const parent={userId:'parent',schoolId:'school',role:'PARENT'};
const period={academicYearId:'year',termId:'term'};
const entry={date:'2026-12-05',observedLearningNeed:'Support with grouping',baselineEvidence:'Needed concrete counters',interventionProvided:'Practised groups using counters',progressEvidence:'',nextAction:'Repeat in a small group',status:'ACTIVE' as const,reviewDate:'2026-12-12'};
const create={...entry,studentId:'learner',learningAreaId:'math',topicType:'SUB_STRAND' as const,topicId:'sub',...period};
function setup(activeTerm='term'){
 let now=new Date('2026-12-05T08:00:00Z');
 const students=new Map<string,any>([
  ['learner',{id:'learner',schoolId:'school',classroomId:'class',streamId:'east',gradeLevel:'GRADE_4',status:'ACTIVE',fullName:'Fictional Learner',admissionNumber:'001'}],
  ['other-child',{id:'other-child',schoolId:'school',classroomId:'class',streamId:'west',gradeLevel:'GRADE_4',status:'ACTIVE',fullName:'Other Child',admissionNumber:'002'}],
  ['foreign',{id:'foreign',schoolId:'other-school',classroomId:'class',streamId:'east',gradeLevel:'GRADE_4',status:'ACTIVE',fullName:'Foreign Child',admissionNumber:'003'}],
 ]);
 const cls={id:'class',schoolId:'school',gradeLevel:'GRADE_4',name:'Grade 4'};
 const areas=['math','english'].map(id=>({id,name:id,schoolId:'school',gradeLevel:'GRADE_4'}));
 const year={id:'year',schoolId:'school',isCurrent:true};
 const term={id:activeTerm,academicYearId:'year',isCurrent:true,startDate:'2026-09-01',endDate:'2026-12-31'};
 const profiles=['teacher','other-teacher','west-teacher'].map(id=>({id:id+'-profile',userId:id}));
 const duties=profiles.map((profile,index)=>({id:'duty-'+index,teacherId:profile.id,classRoomId:'class',streamId:index===2?'west':'east',schoolId:'school',academicYearId:'year',learningAreaId:index===1?'english':'math',role:'SUBJECT_TEACHER',isActive:true,effectiveFrom:'2026-09-01'}));
 const academic={
  findYearById:async(id:string)=>id==='year'?year:null,findCurrentYear:async()=>year,findCurrentTerm:async()=>term,findTermById:async(id:string)=>id===term.id?term:null,findTermsByYear:async()=>[term],
  findClassById:async(id:string)=>id==='class'?cls:null,findAllClasses:async()=>[cls],findStreamById:async(id:string)=>['east','west'].includes(id)?{id,name:id,classRoomId:'class'}:null,
  findAllLearningAreas:async()=>areas,findLearningAreaById:async(id:string)=>areas.find(area=>area.id===id)||null,
  findClassTeacherAssignments:async()=>[],findSubjectTeacherAssignments:async(filters:any)=>duties.filter(duty=>duty.teacherId===filters.teacherId),
 };
 const formatives:FormativeAssessment[]=[],summatives:SummativeAssessment[]=[],records:any[]=[];
 const assessments={
  findFormatives:async(filters:any)=>formatives.filter(row=>row.termId===filters.termId&&row.academicYearId===filters.academicYearId&&(!filters.studentId||row.studentId===filters.studentId)),
  findSummatives:async(filters:any)=>summatives.filter(row=>row.termId===filters.termId&&row.academicYearId===filters.academicYearId&&(!filters.studentId||row.studentId===filters.studentId)),
  findSubStrandById:async(id:string)=>id==='sub'?{id,strandId:'strand',title:'Grouping'}:null,
  findStrandById:async(id:string)=>id==='strand'?{id,learningAreaId:'math',gradeLevel:'GRADE_4',title:'Numbers'}:id==='english-strand'?{id,learningAreaId:'english',gradeLevel:'GRADE_4',title:'Reading'}:null,
 };
 const cases=new InMemoryLearnerSupportRepository(),archives=new Map<string,any>();
 const linked=new Map([['parent',['learner']],['unrelated-parent',['other-child']],['revoked-parent',[]]]);
 const logs:any[]=[];
 const useCases=new LearnerSupportUseCases({cases,archivedStudents:{findByStudentId:async(id:string)=>archives.get(id)||null} as any,students:{findById:async(id:string)=>students.get(id)||null,findAll:async()=>[...students.values()]} as any,academic:academic as any,teachers:{findByUserId:async(id:string)=>profiles.find(profile=>profile.userId===id)||null,findById:async(id:string)=>profiles.find(profile=>profile.id===id)||null} as any,assessments:assessments as any,records:{findAll:async()=>records} as any,users:{findById:async(id:string)=>({id,schoolId:id==='foreign-admin'?'other-school':'school',fullName:'Fictional '+id})} as any,logs:{create:async(log:any)=>{logs.push(log);return log;}} as any,linkedStudents:async(id:string)=>linked.get(id)||[],now:()=>now});
 const assess=(id:string,level:PerformanceLevel,date='2026-12-04',studentId='learner')=>{
  const item=FormativeAssessment.create({studentId,teacherId:'teacher-profile',learningAreaId:'math',subStrandId:'sub',...period,assessmentDate:date,assessmentMethod:AssessmentMethod.OBSERVATION,performanceLevel:level,specificOutcomeTested:'Group objects',evidenceNotes:'PRIVATE assessment notes'},id,new Date(date+'T08:00:00Z'),new Date(date+'T08:00:00Z'));formatives.push(item);return item;
 };
 return{useCases,cases,students,archives,linked,formatives,summatives,records,logs,assess,setNow:(value:string)=>{now=new Date(value);}};
}

describe('Learning support: detection, intervention, monitoring and home follow-up',()=>{
 beforeEach(()=>{jest.useFakeTimers({now:new Date('2026-12-05T08:00:00Z')});});
 afterEach(()=>{jest.useRealTimers();});
 test('flags assessed topics and excludes unassessed children, foreign schools and unassigned streams',async()=>{
  const s=setup();s.assess('be',PerformanceLevel.BELOW_EXPECTATIONS);s.assess('west-be',PerformanceLevel.BELOW_EXPECTATIONS,undefined,'other-child');s.assess('foreign-be',PerformanceLevel.BELOW_EXPECTATIONS,undefined,'foreign');
  const data=await s.useCases.overview(teacher,period);
  expect(data.flags).toHaveLength(1);expect(data.flags[0]).toMatchObject({studentName:'Fictional Learner',topicName:'Grouping',scope:{studentId:'learner',learningAreaId:'math',topicId:'sub'}});
  expect(data.options.map(row=>row.id)).toEqual(['learner']);expect(data.options[0].areas.map((row:any)=>row.id)).toEqual(['math']);
  expect((await s.useCases.overview(admin,period)).flags).toHaveLength(2);
 });
 test('legacy term identifiers are read without duplicating the learner concern',async()=>{
  const s=setup('term-2026-3');
  s.formatives.push(FormativeAssessment.create({studentId:'learner',teacherId:'teacher-profile',learningAreaId:'math',subStrandId:'sub',academicYearId:'year',termId:'term-2026-t3',assessmentDate:'2026-12-04',assessmentMethod:AssessmentMethod.OBSERVATION,performanceLevel:PerformanceLevel.BELOW_EXPECTATIONS,specificOutcomeTested:'Group objects'},'legacy',new Date('2026-12-04T08:00:00Z')));
  const result=await s.useCases.overview(teacher,{academicYearId:'year',termId:'term-2026-3'});
  expect(result.flags).toHaveLength(1);expect(result.flags[0].scope.termId).toBe('term-2026-3');
 });
 test('teacher confirms a flag, retains every session and must supply evidence to close support',async()=>{
  const s=setup();s.assess('be',PerformanceLevel.BELOW_EXPECTATIONS);
  const created=await s.useCases.create(teacher,create);expect(created.origin).toBe('ASSESSMENT');expect(created.entries[0].teacherName).toBe('Fictional teacher');
  expect((await s.useCases.overview(teacher,period)).flags).toHaveLength(0);
  const monitored=await s.useCases.addEntry(teacher,created.id,{...entry,date:'2026-12-05',interventionProvided:'Repeated grouping with familiar objects',status:'MONITORING',progressEvidence:'Grouped two sets with prompts',revision:created.revision});
  expect(monitored.entries).toHaveLength(2);expect(monitored.entries[0]).toEqual(created.entries[0]);
  await expect(s.useCases.addEntry(teacher,created.id,{...entry,status:'RESOLVED',revision:monitored.revision})).rejects.toThrow('progress evidence');
  const resolved=await s.useCases.addEntry(teacher,created.id,{...entry,status:'RESOLVED',progressEvidence:'Independently grouped three sets on two checks',revision:monitored.revision});
  expect(resolved.entries).toHaveLength(3);expect(resolved.status).toBe('RESOLVED');expect(s.logs).toHaveLength(3);
 });
 test('a classroom observation can start support without fabricating an assessment flag',async()=>{
  const s=setup();expect((await s.useCases.overview(teacher,period)).flags).toHaveLength(0);
  expect((await s.useCases.create(teacher,create)).origin).toBe('TEACHER');
 });
 test('a better assessment clears the suggestion without automatically completing an active intervention',async()=>{
  const s=setup();s.assess('low',PerformanceLevel.BELOW_EXPECTATIONS,'2026-12-03');const row=await s.useCases.create(teacher,create);
  s.assess('better',PerformanceLevel.MEETING_EXPECTATIONS,'2026-12-05');
  const overview=await s.useCases.overview(teacher,period);expect(overview.flags).toHaveLength(0);expect(overview.cases[0].status).toBe('ACTIVE');
  expect((await s.cases.find('school',row.id))?.entries).toHaveLength(1);
  expect(JSON.stringify(overview.cases)).not.toContain('Needed concrete counters');
 });
 test('invalid or empty summative scores cannot create a misleading support flag',async()=>{
  const s=setup();
  s.summatives.push(SummativeAssessment.create({studentId:'learner',teacherId:'teacher-profile',learningAreaId:'math',...period,evaluationDate:'2026-12-04',overallPerformanceLevel:PerformanceLevel.BELOW_EXPECTATIONS,teacherRemarks:'Check marks',strandScores:[{strandId:'strand',strandTitle:'Numbers',performanceLevel:PerformanceLevel.BELOW_EXPECTATIONS,rawScore:200,maxScore:100}]},'invalid'));
  s.summatives.push(SummativeAssessment.create({studentId:'learner',teacherId:'teacher-profile',learningAreaId:'english',...period,evaluationDate:'2026-12-04',overallPerformanceLevel:PerformanceLevel.BELOW_EXPECTATIONS,teacherRemarks:'No marks yet',strandScores:[]},'empty'));
  expect((await s.useCases.overview(admin,period)).flags).toHaveLength(0);
 });
 test('rerunning detection and concurrent saves cannot duplicate cases or discard history',async()=>{
  const s=setup(),row=await s.useCases.create(teacher,create);
  await expect(s.useCases.create(teacher,create)).rejects.toThrow('already exists');
  const results=await Promise.allSettled([s.useCases.addEntry(teacher,row.id,{...entry,revision:1}),s.useCases.addEntry(teacher,row.id,{...entry,revision:1})]);
  expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(1);
  const saved=await s.cases.find('school',row.id);expect(saved?.entries).toHaveLength(2);expect(saved?.revision).toBe(2);
  await expect(s.useCases.addEntry(teacher,row.id,{...entry,revision:1})).rejects.toThrow('changed');
 });
 test('parents see only teacher-shared guidance for linked children and cannot see private evidence',async()=>{
  const s=setup(),row=await s.useCases.create(teacher,{...create,baselineEvidence:'PRIVATE baseline'});
  expect((await s.useCases.overview(parent)).cases).toHaveLength(0);
  await expect(s.useCases.get(parent,row.id)).rejects.toThrow('not found');
  const shared=await s.useCases.shareHomeActivity(teacher,row.id,{revision:row.revision,goal:'Group familiar objects',activity:'Use six bottle tops. Make two groups.',resources:'Clean bottle tops',minutes:5,checkUnderstanding:'Ask the child to explain each group.'});
  const visible=await s.useCases.get(parent,row.id);
  expect(JSON.stringify(visible)).not.toMatch(/PRIVATE|baselineEvidence|initialEvidence|observedLearningNeed|adminReviews|teacherId|sharedBy/);
  expect((visible as any).homeActivities[0].goal).toBe('Group familiar objects');
  const feedback=await s.useCases.parentFeedback(parent,row.id,{revision:shared.revision,activityId:shared.homeActivities[0].id,attempted:true,note:'Could group with a little help'});
  expect(feedback.parentFeedback).toHaveLength(1);
  expect((await s.useCases.get(teacher,row.id) as any).parentFeedback[0].note).toBe('Could group with a little help');
  await expect(s.useCases.get({...parent,userId:'unrelated-parent'},row.id)).rejects.toThrow('not found');
  await expect(s.useCases.parentFeedback({...parent,userId:'unrelated-parent'},row.id,{revision:shared.revision,activityId:shared.homeActivities[0].id,attempted:true})).rejects.toThrow('not found');
  s.linked.set('parent',[]);await expect(s.useCases.get(parent,row.id)).rejects.toThrow('not found');
 });
 test('supervisors monitor due reviews without requiring another teaching approval',async()=>{
  const s=setup(),row=await s.useCases.create(teacher,{...create,reviewDate:'2026-12-05'});
  expect((await s.useCases.overview(admin,period)).stats.due).toBe(1);
  const reviewed=await s.useCases.review(admin,row.id,{revision:1,note:'Provide counters and review next week'});
  expect(reviewed.status).toBe('ACTIVE');expect(reviewed.adminReviews).toHaveLength(1);expect(reviewed.entries).toEqual(row.entries);
  await expect(s.useCases.review(teacher,row.id,{revision:reviewed.revision,note:'Self approval'})).rejects.toThrow('supervisory');
 });
 test('parents, finance roles, unassigned teachers and cross-school actors cannot write or enumerate staff records',async()=>{
  const s=setup(),row=await s.useCases.create(teacher,create);
  for(const actor of [parent,{...teacher,userId:'other-teacher'},{...teacher,userId:'west-teacher'},{...admin,schoolId:'other-school',userId:'foreign-admin'}]){
    await expect(s.useCases.addEntry(actor,row.id,{...entry,revision:1})).rejects.toThrow();
  }
  for(const role of ['BURSAR','ACCOUNTANT','ADMISSIONS','STUDENT'])await expect(s.useCases.overview({...admin,role},period)).rejects.toThrow('access denied');
  await expect(s.useCases.create(teacher,{...create,topicId:'english-strand',topicType:'STRAND'})).rejects.toThrow('does not belong');
  await expect(s.useCases.create(teacher,{...create,studentId:'foreign'})).rejects.toThrow('not found');
 });
 test('curriculum reviewers can monitor flags and records but cannot record classroom work',async()=>{
  const s=setup();s.assess('be',PerformanceLevel.BELOW_EXPECTATIONS);
  const actor={...admin,role:'CURRICULUM_TEACHER'};
  expect((await s.useCases.overview(actor,period)).flags[0].canEdit).toBe(false);
  const row=await s.useCases.create(teacher,create);
  expect((await s.useCases.get(actor,row.id) as any).canEdit).toBe(false);
  await expect(s.useCases.addEntry(actor,row.id,{...entry,revision:1})).rejects.toThrow('monitor support');
  expect((await s.useCases.review(actor,row.id,{revision:1,note:'Review progressing'})).adminReviews).toHaveLength(1);
 });
 test('dates do not complete support and a fresh low result can reopen a resolved concern for review',async()=>{
  const s=setup(),row=await s.useCases.create(teacher,create);
  const resolved=await s.useCases.addEntry(teacher,row.id,{...entry,status:'RESOLVED',progressEvidence:'Demonstrated grouping',revision:1});
  s.setNow('2026-12-06T09:00:00Z');s.assess('new-low',PerformanceLevel.BELOW_EXPECTATIONS,'2026-12-06');
  const flags=(await s.useCases.overview(teacher,period)).flags;
  expect(flags).toHaveLength(1);expect(flags[0].existingCaseId).toBe(resolved.id);
  expect((await s.cases.find('school',row.id))?.status).toBe('RESOLVED');
 });
 test('archiving a learner preserves the support record for supervisors and removes current support counts',async()=>{
  const s=setup(),row=await s.useCases.create(teacher,create);
  s.archives.set('learner',{schoolId:'school'});s.students.delete('learner');
  expect((await s.useCases.get(admin,row.id) as any)).toMatchObject({archived:true,canEdit:false});
  const report=await s.useCases.overview(admin,period);expect(report.cases).toHaveLength(1);expect(report.stats.active).toBe(0);
  await expect(s.useCases.addEntry(admin,row.id,{...entry,revision:1})).rejects.toThrow('Restore the learner');
  await expect(s.useCases.get(teacher,row.id)).rejects.toThrow('not found');
  await expect(s.useCases.get(parent,row.id)).rejects.toThrow('not found');
  expect((await s.cases.find('school',row.id))?.entries).toEqual(row.entries);
 });
 test('invalid future dates, injected fields and missing closure or home evidence are rejected',async()=>{
  const s=setup();await expect(s.useCases.create(teacher,{...create,date:'2026-12-06'})).rejects.toThrow('future');
  await expect(s.useCases.create(teacher,{...create,date:'2026-02-30'})).rejects.toThrow('valid');
  expect(CreateSupportSchema.safeParse({...create,teacherId:'other-user',entries:[]}).success).toBe(false);
  expect(HomeActivitySchema.safeParse({revision:1,goal:'Goal',activity:'Activity',minutes:31,checkUnderstanding:'Check'}).success).toBe(false);
 });
 test('only submitted or approved learner lesson rubrics can suggest support',async()=>{
  const s=setup();const record=(id:string,status:string)=>({toJSON:()=>({id,status,schoolId:'school',learningAreaId:'math',subStrandId:'sub',lessonDate:'2026-12-04',reflectionData:{learnerRubricAssessments:[{studentId:'learner',assessedAt:'2026-12-04T09:00:00Z',evidence:'Needed prompts',ratings:[{level:1}]}]}})});
  s.records.push(record('draft','DRAFT'));expect((await s.useCases.overview(teacher,period)).flags).toHaveLength(0);
  s.records.push(record('submitted','SUBMITTED'));expect((await s.useCases.overview(teacher,period)).flags[0].evidence[0].source).toBe('Recorded lesson rubric');
 });
});
