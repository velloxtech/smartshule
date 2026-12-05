import fs from 'node:fs';
import path from 'node:path';
import {PostgresLearnerSupportRepository,LEARNER_SUPPORT_SCHEMA} from '../../../src/infrastructure/database/postgres/PostgresLearnerSupportRepository';
import {InMemoryLearnerSupportRepository} from '../../../src/infrastructure/database/in-memory/InMemoryLearnerSupportRepository';
import type {SupportCase} from '../../../src/core/domain/learner-support/LearnerSupport';
const sample=():SupportCase=>({id:'support-record',scope:{schoolId:'school',studentId:'learner',classRoomId:'class',learningAreaId:'math',academicYearId:'year',termId:'term'},studentName:'Test learner',admissionNumber:'001',className:'Class',learningAreaName:'Math',topicName:'Counting',origin:'TEACHER',initialEvidence:[],status:'ACTIVE',revision:1,createdAt:'2026-12-05T08:00:00Z',updatedAt:'2026-12-05T08:00:00Z',entries:[],homeActivities:[],parentFeedback:[],adminReviews:[]});
describe('Persistent intervention history',()=>{
 test('migration and runtime schema remain identical and additive',()=>{
  expect(LEARNER_SUPPORT_SCHEMA).toBe(fs.readFileSync(path.join(process.cwd(),'database/migrations/20261204_learner_support.sql'),'utf8'));
  expect(LEARNER_SUPPORT_SCHEMA).not.toMatch(/\b(DROP|DELETE|TRUNCATE|UPDATE|INSERT)\b/i);
 });
 test('PostgreSQL scopes every access and parameterizes all private evidence',async()=>{
  const calls:any[]=[];const pool={query:jest.fn(async(sql:string,values:any[])=>{calls.push({sql,values});return{rows:sql.includes('RETURNING')?[{id:'support-record'}]:[]};})};
  const repo=new PostgresLearnerSupportRepository(pool as any),row=sample();row.topicName="Private '; DROP TABLE users; --";
  expect(await repo.save(row,null)).toBe(true);
  expect(calls[0].sql).not.toContain(row.topicName);expect(calls[0].values).toContain(JSON.stringify(row));
  await repo.find('school','support-record');await repo.list('school',{academicYearId:'year',termId:'term'});
  expect(calls[1].sql).toContain('school_id=$1');expect(calls[2].values).toEqual(['school','year','term',null]);
  row.revision=2;await repo.save(row,1);expect(calls[3].sql).toContain('revision=$6');expect(calls[3].values.slice(3)).toEqual(['school','support-record',1]);
 });
 test('memory repositories enforce isolation and do not expose mutable stored history',async()=>{
  const repo=new InMemoryLearnerSupportRepository(),row=sample();await repo.save(row,null);
  expect(await repo.find('other','support-record')).toBeNull();expect(await repo.list('other')).toEqual([]);
  const found=(await repo.find('school','support-record'))!;found.studentName='Changed externally';
  expect((await repo.find('school','support-record'))?.studentName).toBe('Test learner');
  expect(await repo.save({...row,revision:2},99)).toBe(false);
 });
});
