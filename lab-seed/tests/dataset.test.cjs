'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {buildDataset}=require('../lib/dataset.cjs'),{addExtras}=require('../lib/extras.cjs'),{verifyDataset}=require('../lib/verify.cjs');
const {build}=require('../build-schema.cjs'),{sourceCatalog,normalizeRows,insertStatement,splitSql}=require('../lib/sql.cjs');
const config={dataset:'cyberlab',seed:'fixed',year:2026,learners:300,guardians:250,teachers:20,staff:10,attendanceDays:10};
const create=(options={})=>addExtras(buildDataset({...config,...options}));
test('default population and all module fixtures are deterministic and relationally consistent',()=>{
 const first=create(),second=create();assert.deepEqual(first,second);const result=verifyDataset(first);
 assert.equal(first.tables.students.filter(s=>s.school_id===first.targets.schoolId).length,300);
 assert.equal(first.tables.guardians.length,251);assert.equal(first.accounts.filter(a=>a.designation==='TEACHER'&&a.schoolId===first.targets.schoolId).length,20);
 assert.equal(first.accounts.filter(a=>a.id.includes('-user-staff-')).length,10);assert.equal(Object.keys(result.tables).length,72);
 assert.ok(first.runtime.clinicVisits.length&&first.runtime.announcements.length&&first.runtime.notifications.length&&first.runtime.helpRequests.length);
});
test('financial tampering and cross-school guardian links fail verification',()=>{
 const first=create();first.tables.student_invoices[0].amount_paid+=1;assert.throws(()=>verifyDataset(first),/Invoice/);
 const second=create();second.tables.student_parent_links[0].parent_user_id=second.targets.otherParent;assert.throws(()=>verifyDataset(second));
 const third=create();third.tables.inventory_items[0].quantity_in_stock+=1;assert.throws(()=>verifyDataset(third),/Inventory/);
});
test('fees cover unpaid, partial, paid, overpayment, scholarship and prior-term arrears cases',()=>{
 const {tables}=create();for(const status of ['UNPAID','PARTIALLY_PAID','PAID','OVERDUE'])assert.ok(tables.student_invoices.some(r=>r.status===status));
 assert.ok(tables.student_fee_credits.some(c=>c.amount_used>0));assert.ok(tables.payments.some(p=>p.overpayment_amount>0));assert.ok(tables.student_sponsorships.length);assert.ok(tables.student_invoices.some(i=>i.id.includes('-arrears-')));
});
test('curriculum dates, partial progress and review state remain separate',()=>{
 const ds=create();for(const status of ['PARTIAL','RESCHEDULED','COMPLETED'])assert.ok(ds.tables.records_of_work.some(w=>w.reflection_data.teachingStatus===status));
 for(const row of ds.tables.records_of_work.filter(w=>w.reflection_data.teachingStatus==='RESCHEDULED')){assert.deepEqual(row.reflection_data.outcomesCovered,[]);assert.equal(row.is_official_coverage,false);}
 assert.ok(ds.tables.schemes_of_work.some(s=>s.status==='SUBMITTED'));assert.ok(ds.tables.lesson_plans.every(p=>p.status==='DRAFT'));
});
test('every actual role exists; inactive, suspended, archived and boundary controls are present',()=>{
 const ds=create();const source=fs.readFileSync(path.resolve(__dirname,'../../src/core/domain/user/User.ts'),'utf8').split('export enum UserRole {')[1].split('}')[0];
 const roles=[...source.matchAll(/= '([^']+)'/g)].map(m=>m[1]);for(const role of roles)assert.ok(ds.accounts.filter(a=>a.role===role).length>=2,role);
 assert.ok(ds.accounts.some(a=>a.designation.includes('School director')&&a.role==='SCHOOL_ADMIN'));
 assert.ok(ds.accounts.some(a=>a.status==='SUSPENDED'));assert.ok(ds.accounts.some(a=>a.status==='INACTIVE'));assert.ok(ds.tables.students.some(s=>s.status==='ARCHIVED'));
 assert.notEqual(ds.targets.parentA,ds.targets.parentB);assert.notEqual(ds.targets.schoolId,ds.targets.boundarySchoolId);
});
test('scalable settings retain valid accounting and relationships',()=>{
 verifyDataset(create({learners:1000,guardians:600,teachers:30,staff:15,attendanceDays:5}));
 verifyDataset(create({learners:20,guardians:50,teachers:17,staff:2,attendanceDays:1}));
});
test('schema snapshots exclude repair DML and remain synchronized with repository sources',()=>{
 assert.equal(fs.readFileSync(path.resolve(__dirname,'../schema.sql'),'utf8'),build().sql);
 const statements=splitSql(build().sql);assert.ok(statements.length>100);
 for(const statement of statements){const normalized=statement.replace(/^\s*--.*$/gm,'').trim();assert.match(normalized,/^(CREATE|ALTER TABLE .* (ADD COLUMN|ENABLE ROW LEVEL SECURITY)|REVOKE)/i);assert.doesNotMatch(normalized,/^(DELETE|TRUNCATE|DROP|UPDATE|INSERT)/i);}
});
test('raw Prisma SQL keeps values outside the SQL text and preserves natural database defaults',()=>{
 const ds=create(),catalog=sourceCatalog(build().sql),row={...ds.tables.users[0],first_name:"Fictional '; DROP TABLE users; --"};
 const query=insertStatement('users',row,catalog);assert.ok(!query.sql.includes('DROP TABLE'));assert.ok(query.value.includes('DROP TABLE'));assert.ok(query.sql.includes('ON CONFLICT ("id") DO NOTHING'));
 assert.throws(()=>insertStatement('users;DROP TABLE users',row,catalog),/Unsafe SQL/);
 assert.ok(normalizeRows(ds,catalog).curriculum_planning_config.every(r=>!('created_at' in r)));
});
test('no fabricated usable biometric credentials or document signatures are installed',()=>{
 const ds=create();assert.equal(ds.tables.biometric_credentials,undefined);assert.equal(ds.tables.document_signature_records,undefined);
 assert.ok(ds.tables.document_signing_challenges.every(c=>c.is_consumed));assert.ok(ds.tables.signature_policies.every(p=>p.requires_signature));
});
