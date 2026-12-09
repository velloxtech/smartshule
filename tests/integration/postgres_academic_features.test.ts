import {Student} from '../../src/core/domain/user/Student';
import {Pool} from 'pg';
import {readFileSync} from 'fs';
import path from 'path';
import {PostgresDatabaseInitializer,PostgresAcademicRepository,PostgresStudentRepository,PostgresCBCAssessmentRepository,PostgresSchemeOfWorkRepository} from '../../src/infrastructure/database/postgres/PostgresRepositories';
import {PostgresAcademicFeaturesRepository,ACADEMIC_FEATURES_SCHEMA} from '../../src/infrastructure/database/postgres/PostgresAcademicFeaturesRepository';
import {AppContainer} from '../../src/infrastructure/container';
import {setupTestFixtures} from '../helpers/testFixtures';
import {SchemeOfWork,SchemeStatus} from '../../src/core/domain/curriculum-plan/SchemeOfWork';
import {FormativeAssessment} from '../../src/core/domain/cbc/CbcAssessment';

// Intentionally fixed to the disposable cluster provisioned for this suite. Never
// consume DATABASE_URL, DIRECT_URL or any production credential.
const pool=new Pool({host:'127.0.0.1',port:55438,user:'don',database:'postgres',max:4});
describe('Academic PostgreSQL migration and transactional persistence',()=>{
 let c:AppContainer;let repository:PostgresAcademicFeaturesRepository;
 beforeAll(async()=>{
  await pool.query('CREATE SCHEMA academic_feature_test');await pool.query('SET search_path TO academic_feature_test, public');
  // All pool clients use this disposable namespace.
  pool.on('connect',client=>{void client.query('SET search_path TO academic_feature_test, public');});
  await PostgresDatabaseInitializer.initializeSchema(pool);repository=new PostgresAcademicFeaturesRepository(pool);
  c=new AppContainer({academicRepository:new PostgresAcademicRepository(pool),studentRepository:new PostgresStudentRepository(pool),CBCAssessmentRepository:new PostgresCBCAssessmentRepository(pool),schemeOfWorkRepository:new PostgresSchemeOfWorkRepository(pool),academicFeaturesRepository:repository});await setupTestFixtures(c);
 },60000);
 afterAll(async()=>{await pool.query('DROP SCHEMA IF EXISTS academic_feature_test CASCADE');await pool.end();});
 const document=(id:string)=>({id,schoolId:'school-001',studentId:'student-001',kind:'ACCESS' as const,revision:1,data:{rules:{DAILY:{locked:true}}}});
 const event=(id:string)=>({id:'event-'+id,schoolId:'school-001',documentId:id,actorId:'usr-admin-01',at:new Date().toISOString(),action:'RESTRICT',details:{reason:'Isolated test'}});
 test('reviewable migration matches runtime schema and is repeatable without changing assessment records',async()=>{
  const before=await pool.query('SELECT id,teacher_remarks FROM formative_assessments ORDER BY id');
  expect(readFileSync(path.resolve('database/migrations/20261208_academic_features.sql'),'utf8')).toContain(ACADEMIC_FEATURES_SCHEMA);
  await pool.query(ACADEMIC_FEATURES_SCHEMA);await pool.query(ACADEMIC_FEATURES_SCHEMA);
  expect((await pool.query('SELECT id,teacher_remarks FROM formative_assessments ORDER BY id')).rows).toEqual(before.rows);
 });
 test('restrictions and append-only history persist; tenant mismatches are rejected',async()=>{
  await repository.save(document('access:test'),0,event('access:test'));expect((await repository.get('school-001','access:test'))?.data.rules.DAILY.locked).toBe(true);expect(await repository.history('school-001','access:test')).toHaveLength(1);
  await expect(repository.save({...document('cross-school'),schoolId:'wrong-school'},0,{...event('cross-school'),schoolId:'wrong-school'})).rejects.toThrow('school mismatch');expect(await repository.get('wrong-school','cross-school')).toBeNull();
 });
 test('concurrent CAS writes commit one policy and one audit event',async()=>{
  const results=await Promise.allSettled([repository.save(document('concurrent'),0,event('concurrent')),repository.save(document('concurrent'),0,{...event('concurrent'),id:'other-event'})]);expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);expect(await repository.history('school-001','concurrent')).toHaveLength(1);
 });
 test('daily activity and teacher recommendations survive database round trips',async()=>{
  const records=await c.CBCAssessmentRepository.findFormatives({studentId:'student-001'});const original=records[0];const entity=FormativeAssessment.create({...original.toJSON(),learningDetails:{assessmentActivity:'Microscope practical',recommendations:'Practise labelling diagrams.'}},'pg-daily');await c.CBCAssessmentRepository.saveFormative(entity);const restored=await c.CBCAssessmentRepository.findFormativeById(entity.id);expect(restored!.learningDetails).toEqual(entity.learningDetails);expect((await c.CBCAssessmentRepository.findFormatives({studentId:'student-001'})).find(r=>r.id===entity.id)!.learningDetails).toEqual(entity.learningDetails);
 });
 test('source provenance and draft planning metadata persist in the existing schemes table',async()=>{
  const scheme=SchemeOfWork.create({teacherId:'tch-01',learningAreaId:'la-science-7',classRoomId:'class-grade-7',streamId:'stream-g7-east',academicYearId:'year-2026',termId:'term-2026-1',title:'Imported draft',entries:[],status:SchemeStatus.DRAFT,planningState:{revision:0,locked:false,allocations:[],scheduleFingerprint:'pending',history:[],sourceImportId:'source-1',sourceFileId:'file-1',calendarAligned:false}},'pg-scheme');
  await repository.save({...document('import:pg'),studentId:undefined,kind:'IMPORT'},0,event('import:pg'),[scheme]);expect((await c.schemeOfWorkRepository.findById(scheme.id))!.planningState?.sourceImportId).toBe('source-1');
 });
 test('a scheme write failure rolls back every draft, session and audit event',async()=>{
  const make=(id:string)=>SchemeOfWork.create({teacherId:'teacher',learningAreaId:'la-science-7',classRoomId:'class-grade-7',academicYearId:'year-2026',termId:'term-2026-1',title:'Draft',entries:[],status:SchemeStatus.DRAFT},id);
  // Duplicate IDs within a transaction simulate a late write failure after the first insert.
  await expect(repository.save({...document('import:rollback'),studentId:undefined,kind:'IMPORT'},0,event('import:rollback'),[make('rolled-back-scheme'),make('rolled-back-scheme')])).rejects.toThrow();
  expect(await c.schemeOfWorkRepository.findById('rolled-back-scheme')).toBeNull();expect(await repository.get('school-001','import:rollback')).toBeNull();expect(await repository.history('school-001','import:rollback')).toEqual([]);
 });
 test('a later protected replacement rolls back earlier draft replacements and the import audit',async()=>{
  const make=(id:string,status:SchemeStatus)=>SchemeOfWork.create({teacherId:'teacher',learningAreaId:'la-science-7',classRoomId:'class-grade-7',academicYearId:'year-2026',termId:'term-2026-1',title:'Existing',entries:[],status},id);
  const first=make('replacement-first',SchemeStatus.DRAFT),second=make('replacement-second',SchemeStatus.APPROVED);
  await c.schemeOfWorkRepository.save(first);await c.schemeOfWorkRepository.save(second);
  const changed=make(first.id,SchemeStatus.DRAFT);changed.setPlanningState({revision:1,locked:false,allocations:[],scheduleFingerprint:'new',history:[]});
  await expect(repository.save({...document('import:protected-replacements'),studentId:undefined,kind:'IMPORT'},0,event('import:protected-replacements'),[],[{scheme:changed,expectedEntries:[],expectedRevision:0,expectedTeacherId:'teacher'},{scheme:make(second.id,SchemeStatus.DRAFT),expectedEntries:[],expectedRevision:0,expectedTeacherId:'teacher'}])).rejects.toThrow('no longer editable');
  expect((await c.schemeOfWorkRepository.findById(first.id))!.planningState).toBeUndefined();expect((await c.schemeOfWorkRepository.findById(second.id))!.status).toBe('APPROVED');expect(await repository.get('school-001','import:protected-replacements')).toBeNull();
 });

 test('metadata retains learner identity through archival without preventing normal restore workflows',async()=>{
  const original=await c.studentRepository.findById('student-001');const learner=Student.create({...original!.toJSON(),admissionNumber:'9903',upiNumber:'ARCHIVE-TEST-9903'},'archived-snapshot');await c.studentRepository.save(learner);
  const row={...document('access:archived-snapshot'),studentId:learner.id};await repository.save(row,0,event(row.id));await c.studentRepository.delete(learner.id);
  expect((await pool.query('SELECT student_id FROM academic_feature_documents WHERE id=$1',[row.id])).rows[0].student_id).toBeNull();expect((await repository.get('school-001',row.id))!.studentId).toBe(learner.id);
  await c.studentRepository.save(learner);expect((await repository.list('school-001','ACCESS',learner.id)).some(d=>d.id===row.id)).toBe(true);
  await repository.save({...row,revision:2},1,{...event(row.id),id:'restored-snapshot-event'});expect((await pool.query('SELECT student_id FROM academic_feature_documents WHERE id=$1',[row.id])).rows[0].student_id).toBe(learner.id);
 });

});
