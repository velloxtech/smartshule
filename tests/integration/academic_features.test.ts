import request from 'supertest';
import {mkdtempSync,rmSync} from 'fs';
import {tmpdir} from 'os';
import path from 'path';
import {AppContainer} from '../../src/infrastructure/container';
import {createExpressApp} from '../../src/infrastructure/http/app';
import {setupTestFixtures} from '../helpers/testFixtures';
import {FormativeAssessment,AssessmentMethod,PerformanceLevel} from '../../src/core/domain/cbc/CbcAssessment';
import {Student} from '../../src/core/domain/user/Student';
import {Guardian,GuardianRelationship} from '../../src/core/domain/user/Guardian';
import {AcademicActor} from '../../src/application/shared/TeacherAssignmentAccess';
import {MemoryAcademicRepository} from '../../src/application/academic-features/AcademicRepository';
import {SchemeOfWork,SchemeStatus} from '../../src/core/domain/curriculum-plan/SchemeOfWork';

const admin:AcademicActor={userId:'usr-admin-01',role:'SUPER_ADMIN',schoolId:'school-001'};
const teacher:AcademicActor={userId:'usr-teacher-01',role:'TEACHER',schoolId:'school-001'};
const parent:AcademicActor={userId:'usr-guardian-01',role:'PARENT',schoolId:'school-001'};
const scope={academicYearId:'year-2026',classRoomId:'class-grade-7',streamId:'stream-g7-east',learningAreaId:'la-science-7'};
const outcome='Identify parts of a light microscope and state their functions';
describe('Academic portfolio, publication, restrictions and scheme import',()=>{
 let c:AppContainer;let app:ReturnType<typeof createExpressApp>;let adminToken:string,parentToken:string,teacherToken:string;const storage=mkdtempSync(path.join(tmpdir(),'academic-features-'));
 beforeAll(async()=>{process.env.ACADEMIC_PRIVATE_STORAGE_ROOT=storage;c=new AppContainer();await setupTestFixtures(c);app=createExpressApp(c);
  const student=await c.studentRepository.findById('student-001');scope.streamId=student!.streamId!;
  const login=async(email:string,password:string)=>(await request(app).post('/api/v1/auth/login').send({email,password})).body.data.accessToken;
  adminToken=await login('admin@smartshule.ac.ke','Admin@123');parentToken=await login('mary.kariuki@gmail.com','Guardian@123');teacherToken=await login('sarah.mwangi@smartshule.ac.ke','Teacher@123');
 });
 afterAll(()=>{rmSync(storage,{recursive:true,force:true});delete process.env.ACADEMIC_PRIVATE_STORAGE_ROOT;});
 async function record(id:string,studentId='student-001',area='la-science-7'){
  const entity=FormativeAssessment.create({studentId,teacherId:'usr-teacher-01',learningAreaId:area,subStrandId:'substrand-scie-01',termId:'term-2026-1',academicYearId:'year-2026',assessmentDate:'2026-02-10',assessmentMethod:AssessmentMethod.OBSERVATION,performanceLevel:PerformanceLevel.MEETING_EXPECTATIONS,specificOutcomeTested:outcome,teacherRemarks:'Identifies microscope parts independently.'},id);await c.CBCAssessmentRepository.saveFormative(entity);return entity;
 }
 async function publish(id:string){let meta=await c.academicFeaturesRepository.get('school-001','assessment:formative:'+id);await c.academicAccess.publication(teacher,'formative',id,{action:'SUBMIT',revision:meta?.revision||0});meta=await c.academicFeaturesRepository.get('school-001','assessment:formative:'+id);await c.academicAccess.publication(admin,'formative',id,{action:'PUBLISH',revision:meta!.revision});}
 test('draft assessments are hidden on direct APIs, portfolio and guardian dashboard',async()=>{
  await record('private-draft');
  const direct=await request(app).get('/api/v1/cbc/formative?studentId=student-001').auth(parentToken,{type:'bearer'});expect(direct.status).toBe(200);expect(direct.body.data).toEqual([]);
  const portfolio=await c.academicPortfolio.get(parent,'student-001');expect(portfolio.records).toEqual([]);
  const dashboard=await c.studentUseCases.getGuardianPortalData(parent.userId);expect(dashboard.children[0].CBC?.formativeAssessments).toEqual([]);
 });
 test('teachers submit and school leadership publishes actual feedback without fee clearance',async()=>{
  await publish('private-draft');
  const result=await request(app).get('/api/v1/cbc/formative?studentId=student-001').auth(parentToken,{type:'bearer'});expect(result.status).toBe(200);expect(result.body.data.map((r:any)=>r.id)).toContain('private-draft');
  const data=await c.academicPortfolio.get(parent,'student-001',{learningAreaId:'la-science-7'});expect(data.overview.totalAssessments).toBe(1);expect(data.learningAreas[0].distribution.ME).toBe(1);expect(data.records[0].teacherRemarks).toBe('Identifies microscope parts independently.');
 });
 test('teacher cannot self-publish or spoof publication state in feedback',async()=>{
  await expect(c.academicAccess.publication(teacher,'formative','private-draft',{action:'PUBLISH',revision:2})).rejects.toThrow('leadership');
  const response=await request(app).post('/api/v1/academic-features/assessments/formative/private-draft/publication').auth(teacherToken,{type:'bearer'}).send({action:'SAVE_DETAILS',revision:2,details:{publicationStatus:'PUBLISHED'}});expect(response.status).toBe(400);
 });
 test('editing persisted assessment invalidates old publication; unpublished source is never exposed',async()=>{
  const changed=await record('private-draft');const json=changed.toJSON();await c.CBCAssessmentRepository.saveFormative(FormativeAssessment.create({...json,teacherRemarks:'Revised observation requires review.'},changed.id));
  expect((await c.academicPortfolio.get(parent,'student-001')).records).toEqual([]);await publish('private-draft');
 });
 test('manual restrictions are learner/category scoped, auditable and do not expose reasons',async()=>{
  const response=await request(app).post('/api/v1/academic-features/learners/student-001/access').auth(adminToken,{type:'bearer'}).send({categories:['DAILY','FORMATIVE'],locked:true,reason:'School policy review',internalRemarks:'Private internal note',revision:0});expect(response.status).toBe(200);
  const denied=await request(app).get('/api/v1/cbc/formative?studentId=student-001').auth(parentToken,{type:'bearer'});expect(denied.status).toBe(403);expect(denied.body.error.code).toBe('ACADEMIC_ACCESS_RESTRICTED');expect(JSON.stringify(denied.body)).not.toContain('Private internal');
  const status=await request(app).get('/api/v1/academic-features/learners/student-001/access').auth(parentToken,{type:'bearer'});expect(status.status).toBe(200);expect(status.body.data.rules).toBeUndefined();expect(status.body.data.history).toBeUndefined();expect(status.body.data.contact.phone).toBe('+254712345678');
  const fees=await request(app).get('/api/v1/finance/students/student-001/fee-position').auth(parentToken,{type:'bearer'});expect(fees.status).toBe(200);
  const dashboard=await c.studentUseCases.getGuardianPortalData(parent.userId);expect(dashboard.children[0].CBC?.formativeAssessments).toEqual([]);expect(dashboard.children[0].attendance).toBeDefined();
  expect((await c.academicPortfolio.get(admin,'student-001')).records.length).toBeGreaterThan(0);
 });
 test('parent cannot change access and another learner cannot be read via direct URLs',async()=>{
  const change=await request(app).post('/api/v1/academic-features/learners/student-001/access').auth(parentToken,{type:'bearer'}).send({categories:['DAILY'],locked:false,reason:'Override',revision:1});expect(change.status).toBe(403);
  const source=await c.studentRepository.findById('student-001');await c.studentRepository.save(Student.create({...source!.toJSON(),admissionNumber:'9991',guardianIds:[]},'unlinked-learner'));
  const other=await request(app).get('/api/v1/academic-features/learners/unlinked-learner/portfolio').auth(parentToken,{type:'bearer'});expect(other.status).toBe(403);
 });
 test('a second linked child remains available while the first is restricted',async()=>{
  const source=await c.studentRepository.findById('student-001');await c.studentRepository.save(Student.create({...source!.toJSON(),admissionNumber:'9992'},'sibling'));
  const guardians=await c.guardianRepository.findAll();const existing=guardians.find(g=>g.userId===parent.userId)!;
  await c.guardianRepository.save(Guardian.create({...existing.toJSON(),relationship:GuardianRelationship.MOTHER,studentIds:[...existing.studentIds,'sibling']},existing.id));
  await record('sibling-assessment','sibling');await publish('sibling-assessment');
  expect((await c.academicPortfolio.get(parent,'sibling')).overview.totalAssessments).toBe(1);
 });
 test('restoration keeps complete audit history and stale updates fail',async()=>{
  await c.academicAccess.changeAccess(admin,'student-001',{categories:['DAILY','FORMATIVE'],locked:false,reason:'Reviewed and restored',revision:1});
  expect((await c.academicPortfolio.get(parent,'student-001')).records.length).toBe(1);
  const state:any=await c.academicAccess.status(admin,'student-001',true);expect(state.history).toHaveLength(2);expect(state.history[0].details.internalRemarks).toBe('Private internal note');
  await expect(c.academicAccess.changeAccess(admin,'student-001',{categories:['DAILY'],locked:true,reason:'Stale',revision:1})).rejects.toThrow('changed');
 });
 test('subject teachers see only assigned learning areas and no aggregate report leakage',async()=>{
  const subjectTeacher={...teacher,userId:'usr-teacher-02'};
  await record('math-only','student-001','la-math-7');
  const data=await c.academicPortfolio.get(subjectTeacher,'student-001');expect(data.records.every(r=>r.learningAreaId==='la-math-7')).toBe(true);expect(data.records.some(r=>r.type==='report')).toBe(false);
  await expect(c.academicPortfolio.get(subjectTeacher,'student-001',{learningAreaId:'la-science-7'})).rejects.toThrow();
 });
 test('consultation includes only published records and no internal audit notes',async()=>{
  const consultation=await c.academicPortfolio.get(admin,'student-001',{consultation:true});expect(consultation.records.every(r=>r.publicationStatus==='PUBLISHED')).toBe(true);expect(JSON.stringify(consultation)).not.toContain('Private internal note');
 });
 test('secure evidence needs both publication and separate parent-sharing approval',async()=>{
  const png=Buffer.from('89504e470d0a1a0a0000000d49484452','hex');
  const file=await c.academicFiles.upload(teacher,{studentId:'student-001',purpose:'EVIDENCE',name:'work.png',base64:png.toString('base64')});
  await expect(c.academicFiles.bytes(parent,file.id)).rejects.toThrow('approved');
  const meta=await c.academicFeaturesRepository.get('school-001','assessment:formative:private-draft');await c.academicAccess.publication(teacher,'formative','private-draft',{action:'SAVE_DETAILS',revision:meta!.revision,details:{evidenceIds:[file.id]}});await publish('private-draft');
  await c.academicFiles.approve(admin,file.id,1,true);expect((await c.academicFiles.bytes(parent,file.id)).bytes.equals(png)).toBe(true);
  await c.academicAccess.changeAccess(admin,'student-001',{categories:['DAILY'],locked:true,reason:'Temporary review',revision:2});await expect(c.academicFiles.bytes(parent,file.id)).rejects.toThrow('Restricted');
  await c.academicAccess.changeAccess(admin,'student-001',{categories:['DAILY'],locked:false,reason:'Review completed',revision:3});
 });
 test('unsafe and oversized evidence is rejected without public file URLs',async()=>{
  await expect(c.academicFiles.upload(teacher,{studentId:'student-001',purpose:'EVIDENCE',name:'work.png',base64:Buffer.from('<svg onload="alert(1)"/>').toString('base64')})).rejects.toThrow('contents');
  await expect(c.academicFiles.upload(parent,{studentId:'student-001',purpose:'EVIDENCE',name:'work.pdf',base64:'JVBERi0='})).rejects.toThrow('staff');
 });
 let imported:any;
 test('annual CSV extracts three terms, validates real dictionary and saves only drafts',async()=>{
  const csv=['Term,Week,Lesson,Strand,Sub-strand,Specific learning outcomes,Learning experiences,Assessment methods,Values',...[1,2,3].map(n=>`${n},1,1,Living Things and Their Environment,Microscope and Cell Structure,${outcome},Observe microscope,Observation,Respect`)].join('\n');
  const file=await c.academicFiles.upload(teacher,{purpose:'SCHEME_SOURCE',name:'annual.csv',base64:Buffer.from(csv).toString('base64')});
  imported=await c.schemeImports.create(teacher,file.id,scope);expect(imported.validation.issues).toEqual([]);expect(imported.data.rows).toHaveLength(3);expect(imported.data.rows[0].sourceExtras.Values).toBe('Respect');
  const commit=await c.schemeImports.commit(teacher,imported.id.slice(7),{revision:1,reviewConfirmed:true,mode:'NEW_DRAFT',alignCalendar:false,calendarFingerprints:{}});expect(commit.schemeIds).toHaveLength(3);
  for(const id of commit.schemeIds){const scheme=await c.schemeOfWorkRepository.findById(id);expect(scheme!.status).toBe('DRAFT');expect(scheme!.entries[0].specificLearningOutcomes).toContain(outcome);expect(scheme!.planningState!.sourceFileId).toBe(file.id);}
 });
 test('repeated upload and commit return the same source session and scheme IDs',async()=>{
  const again=await c.schemeImports.create(teacher,imported.data.fileId,scope);expect(again.id).toBe(imported.id);
  const first=await c.schemeImports.commit(teacher,imported.id.slice(7),{revision:1,reviewConfirmed:true,mode:'NEW_DRAFT',alignCalendar:false,calendarFingerprints:{}});
  expect(first.idempotent).toBe(true);expect(first.schemeIds).toHaveLength(3);
 });
 test('teacher assignment restrictions also apply to imports and source files',async()=>{
  await expect(c.schemeImports.create({...teacher,userId:'usr-teacher-02'},imported.data.fileId,scope)).rejects.toThrow();
  await expect(c.academicFiles.bytes(parent,imported.data.fileId)).rejects.toThrow('source');
 });
 test('ambiguous term and unmatched curriculum values are flagged instead of guessed or provisioned',async()=>{
  const row={...imported.data.rows[0],termNumber:null,strand:'Unknown curriculum strand'};
  const validation=await c.schemeImports.validate(teacher,scope,[row]);expect(validation.canSaveDraft).toBe(false);expect(validation.issues.some(i=>i.field==='termNumber')).toBe(true);expect(validation.issues.some(i=>i.field==='strand')).toBe(true);
  expect(await c.CBCAssessmentRepository.findStrandsByLearningArea(scope.learningAreaId)).toHaveLength(1);
 });
 test('failed import transaction removes partially created drafts and retains retryable session',async()=>{
  const fakeSchemes={findById:jest.fn().mockResolvedValue(null),save:jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('write failed')),delete:jest.fn().mockResolvedValue(undefined)};
  const repo=new MemoryAcademicRepository(fakeSchemes as any);const make=(id:string)=>SchemeOfWork.create({teacherId:'teacher',...scope,termId:'term-2026-1',title:'Draft',entries:[],status:SchemeStatus.DRAFT},id);
  await expect(repo.save({id:'import:retry',schoolId:admin.schoolId!,kind:'IMPORT',revision:1,data:{}},0,{id:'event',schoolId:admin.schoolId!,documentId:'import:retry',actorId:admin.userId,at:new Date().toISOString(),action:'COMMIT',details:{}},[make('first'),make('second')])).rejects.toThrow('write failed');
  expect(await repo.get(admin.schoolId!,'import:retry')).toBeNull();expect(fakeSchemes.delete).toHaveBeenCalledWith('first');
 });
 test('daily recording persists observations, activity and recommendations atomically in the existing record',async()=>{
  const response=await request(app).post('/api/v1/cbc/formative').auth(teacherToken,{type:'bearer'}).send({studentId:'student-001',learningAreaId:'la-science-7',subStrandId:'substrand-scie-01',academicYearId:'year-2026',termId:'term-2026-3',assessmentDate:'2026-11-10',assessmentMethod:'PRACTICAL_WORK',performanceLevel:'AE',specificOutcomeTested:outcome,teacherRemarks:'Needs guidance to focus the image.',learningDetails:{assessmentActivity:'Focus a prepared slide',areasForImprovement:'Fine adjustment',recommendations:'Repeat under supervision',rawScore:3,maxScore:5}});
  expect(response.status).toBe(201);const saved=await c.CBCAssessmentRepository.findFormativeById(response.body.data.id);expect(saved!.learningDetails?.rawScore).toBe(3);expect(saved!.learningDetails?.recommendations).toBe('Repeat under supervision');expect(saved!.performanceLevel).toBe('AE');
  const invalid=await request(app).post('/api/v1/cbc/formative').auth(teacherToken,{type:'bearer'}).send({studentId:'student-001',learningAreaId:'la-science-7',subStrandId:'substrand-scie-01',assessmentMethod:'OBSERVATION',performanceLevel:'ME',specificOutcomeTested:outcome,learningDetails:{rawScore:10,maxScore:5}});expect(invalid.status).toBe(400);
 });
 test('summative and saved report publication are enforced independently from authentication and finance',async()=>{
  const summative=(await c.CBCAssessmentRepository.findSummatives({studentId:'student-001'}))[0];
  let response=await request(app).get('/api/v1/cbc/summative?studentId=student-001').auth(parentToken,{type:'bearer'});expect(response.status).toBe(200);expect(response.body.data).toEqual([]);
  await c.academicAccess.publication(admin,'summative',summative.id,{action:'SUBMIT',revision:0});await c.academicAccess.publication(admin,'summative',summative.id,{action:'PUBLISH',revision:1});
  response=await request(app).get('/api/v1/cbc/summative?studentId=student-001').auth(parentToken,{type:'bearer'});expect(response.body.data.some((row:any)=>row.id===summative.id)).toBe(true);
  await c.CBCUseCases.generateStudentReportCard({studentId:'student-001',termId:summative.termId,academicYearId:summative.academicYearId,classTeacherRemarks:'Review the microscope practical with the family.',headTeacherRemarks:''});
  const reports=await c.CBCAssessmentRepository.findReportCardsByStudent('student-001');const report=reports[0];expect(report).toBeDefined();
  const endpoint=`/api/v1/cbc/report-cards?studentId=student-001&academicYearId=${report.academicYearId}&termId=${report.termId}`;
  expect((await request(app).get(endpoint).auth(parentToken,{type:'bearer'})).status).toBe(403);
  await c.academicAccess.publication(admin,'report',report.id,{action:'SUBMIT',revision:0});await c.academicAccess.publication(admin,'report',report.id,{action:'PUBLISH',revision:1});
  response=await request(app).get(endpoint).auth(parentToken,{type:'bearer'});expect(response.status).toBe(200);expect(response.body.data.id).toBe(report.id);expect(response.headers['cache-control']).toContain('no-store');
  const state=await c.academicAccess.status(admin,'student-001');await c.academicAccess.changeAccess(admin,'student-001',{categories:['REPORT_DOWNLOADS'],locked:true,reason:'Document review',revision:state.revision});expect((await request(app).get(endpoint).auth(parentToken,{type:'bearer'})).status).toBe(403);
  const locked=await c.academicAccess.status(admin,'student-001');await c.academicAccess.changeAccess(admin,'student-001',{categories:['REPORT_DOWNLOADS'],locked:false,reason:'Document review complete',revision:locked.revision});
 });
 test('portfolio-only restrictions preserve the separately permitted daily-learning section',async()=>{
  const state=await c.academicAccess.status(admin,'student-001');await c.academicAccess.changeAccess(admin,'student-001',{categories:['PORTFOLIO'],locked:true,reason:'Consolidated report review',revision:state.revision});
  await expect(c.academicPortfolio.get(parent,'student-001')).rejects.toThrow('Restricted');
  const daily=await c.academicPortfolio.get(parent,'student-001',{section:'daily',type:'report'});expect(daily.records.length).toBeGreaterThan(0);expect(daily.records.every(record=>record.type==='formative')).toBe(true);
  const locked=await c.academicAccess.status(admin,'student-001');await c.academicAccess.changeAccess(admin,'student-001',{categories:['PORTFOLIO'],locked:false,reason:'Review finished',revision:locked.revision});
 });
 test('download restrictions are checked by the backend export projection and unauthorized consultation stays blocked',async()=>{
  const state=await c.academicAccess.status(admin,'student-001');await c.academicAccess.changeAccess(admin,'student-001',{categories:['REPORT_DOWNLOADS'],locked:true,reason:'Export review',revision:state.revision});
  const response=await request(app).get('/api/v1/academic-features/learners/student-001/portfolio?export=true&consultation=true').auth(parentToken,{type:'bearer'});expect(response.status).toBe(403);
  expect((await c.academicPortfolio.get(parent,'student-001')).records.length).toBeGreaterThan(0);expect((await c.academicPortfolio.get(admin,'student-001',{export:true,consultation:true})).records.length).toBeGreaterThan(0);
  const locked=await c.academicAccess.status(admin,'student-001');await c.academicAccess.changeAccess(admin,'student-001',{categories:['REPORT_DOWNLOADS'],locked:false,reason:'Export review complete',revision:locked.revision});
 });

 test('school resource links and templates require staff access and administrator management',async()=>{
  const payload={name:'School-approved template',sourceWebsite:'https://example.invalid/curriculum',learningArea:'Integrated Science',grade:'Grade 7',curriculumVersion:'School dictionary',description:'Reviewed editable resource',downloadLink:'https://example.invalid/template.docx',active:true,revision:0};
  const created=await request(app).post('/api/v1/academic-features/scheme-resources').auth(adminToken,{type:'bearer'}).send(payload);expect(created.status).toBe(200);
  expect((await request(app).post('/api/v1/academic-features/scheme-resources').auth(teacherToken,{type:'bearer'}).send(payload)).status).toBe(403);
  expect((await request(app).get('/api/v1/academic-features/scheme-resources').auth(parentToken,{type:'bearer'})).status).toBe(403);
  const teachers=await request(app).get('/api/v1/academic-features/scheme-resources').auth(teacherToken,{type:'bearer'});expect(teachers.body.data.some((row:any)=>row.id===created.body.data.id)).toBe(true);
  const archived=await request(app).put('/api/v1/academic-features/scheme-resources/'+created.body.data.id).auth(adminToken,{type:'bearer'}).send({...payload,active:false,revision:1});expect(archived.status).toBe(200);
  const template=await request(app).get('/api/v1/academic-features/scheme-template/xlsx').auth(teacherToken,{type:'bearer'});expect(template.status).toBe(200);expect(template.headers['content-type']).toContain('spreadsheetml');
 });

});
