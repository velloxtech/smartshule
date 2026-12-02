'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
require('ts-node').register({transpileOnly:true,project:path.resolve(__dirname,'../../tsconfig.json')});
const {BcryptPasswordHasher}=require('../../src/infrastructure/services/BcryptPasswordHasher.ts');
const {buildDataset}=require('../lib/dataset.cjs'),{addExtras}=require('../lib/extras.cjs');
const {serializeDocument}=require('../../src/application/documents/DocumentRegistry.ts');
const config={dataset:'cyberlab',seed:'fixed',year:2026,learners:300,guardians:250,teachers:20,staff:10,attendanceDays:10};
test('account passwords use the real bcrypt authentication implementation',async()=>{
 const {passwordFor}=require('../lib/credentials.cjs'),hasher=new BcryptPasswordHasher(),secret={passwordKey:'fictional-test-key'};
 const one=passwordFor(secret,{id:'account-one'}),two=passwordFor(secret,{id:'account-two'});assert.notEqual(one,two);
 const hash=await hasher.hash(one);assert.ok(await hasher.compare(one,hash));assert.equal(await hasher.compare(two,hash),false);assert.match(hash,/^\$2[ab]\$10\$/);
});
test('serialized lab document hashes match the actual immutable document registry',()=>{
 const ds=addExtras(buildDataset(config));for(const row of ds.tables.document_serial_registry){const actual=serializeDocument(row.school_id,row.document_type,row.payload.snapshot);assert.equal(actual.contentHash,row.content_hash);assert.equal(actual.documentId,row.document_id);}
});
test('fixture calendar keys match the actual planning repository keys',()=>{
 const {CalendarPlanningService}=require('../../src/application/planning/CalendarPlanningService.ts');
 const ds=addExtras(buildDataset(config));const service=new CalendarPlanningService({},{});const key=service.key('calendar',{schoolId:ds.targets.schoolId},{academicYearId:ds.targets.year,termId:ds.targets.term});assert.ok(ds.tables.curriculum_planning_config.some(c=>c.key===key));
});
test('local artifacts are ignored by Git without hiding the reusable source code',()=>{
 const ignore=fs.readFileSync(path.resolve(__dirname,'../.gitignore'),'utf8');for(const item of ['.env','.local/','generated/','node_modules/'])assert.ok(ignore.includes(item));assert.ok(!ignore.includes('*.cjs'));
});
test('payroll fixture calculations agree with the existing application calculator',()=>{
 const {PayrollRecord}=require('../../src/core/domain/payroll/PayrollRecord.ts');
 const expected=PayrollRecord.calculateStatutory(40000,3000,2000,0,0),ds=addExtras(buildDataset(config)),row=ds.tables.payroll_records[0];
 for(const [key,column] of Object.entries({grossSalary:'gross_salary',nssf:'nssf',shif:'shif',housingLevy:'housing_levy',paye:'paye',totalDeductions:'total_deductions',netSalary:'net_salary'}))assert.equal(row[column],expected[key]);
});
test('memory-backed modules hydrate through the actual repositories',async()=>{
 const {InMemoryClinicRepository}=require('../../src/infrastructure/database/in-memory/InMemoryClinicRepository.ts');
 const {InMemoryAnnouncementRepository}=require('../../src/infrastructure/database/in-memory/InMemoryAnnouncementRepository.ts');
 const {InMemoryDisciplineRepository}=require('../../src/infrastructure/database/in-memory/InMemoryDisciplineRepository.ts');
 const {ClinicVisit,StudentMedicalProfile}=require('../../src/core/domain/health/ClinicVisit.ts');
 const {Announcement}=require('../../src/core/domain/announcement/Announcement.ts');
 const {CoCurricularClub,DisciplineIncident}=require('../../src/core/domain/discipline/DisciplineIncident.ts');
 const ds=addExtras(buildDataset(config)),clinic=new InMemoryClinicRepository(),notices=new InMemoryAnnouncementRepository(),discipline=new InMemoryDisciplineRepository();
 for(const row of ds.runtime.clinicProfiles)await clinic.saveProfile(StudentMedicalProfile.create(row,row.id));
 for(const row of ds.runtime.clinicVisits)await clinic.saveVisit(ClinicVisit.create(row,row.id));
 for(const row of ds.runtime.announcements)await notices.save(Announcement.create(row,row.id));
 for(const row of ds.runtime.clubs)await discipline.saveClub(CoCurricularClub.create(row,row.id));
 for(const row of ds.runtime.incidents)await discipline.saveIncident(DisciplineIncident.create(row,row.id));
 assert.equal((await clinic.findVisits({schoolId:ds.targets.schoolId})).length,10);
 assert.equal((await notices.findAll({schoolId:ds.targets.schoolId})).length,4);
 assert.equal((await discipline.findIncidents({schoolId:ds.targets.schoolId})).length,10);
 assert.equal((await discipline.findAllClubs(ds.targets.schoolId)).length,1);
});
test('fixture status and category values belong to actual domain definitions',()=>{
 const ts=require('typescript'),ds=addExtras(buildDataset(config));
 const values=(relative,symbol,property)=>{
  const file=path.resolve(__dirname,'../../src/core/domain',relative),ast=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
  const node=ast.statements.find(n=>n.name?.text===symbol);assert.ok(node,symbol);
  if(ts.isEnumDeclaration(node))return node.members.map(member=>member.initializer?.text).filter(Boolean);
  const type=property?node.members.find(member=>member.name?.text===property)?.type:node.type;assert.ok(type,`${symbol}.${property||''}`);
  return (ts.isUnionTypeNode(type)?type.types:[type]).filter(t=>ts.isLiteralTypeNode(t)).map(t=>t.literal.text);
 };
 const rules=[
  ['attendance_registers','type','attendance/Attendance.ts','AttendanceType'],['users','role','user/User.ts','UserRole'],['users','status','user/User.ts','UserStatus'],['students','status','user/Student.ts','StudentStatus'],['classrooms','education_level','academic/ClassRoom.ts','EducationLevel'],['expenses','category','finance/Fee.ts','ExpenseCategory'],['expenses','status','finance/Fee.ts','ExpenseStatus'],['other_incomes','source','finance/Fee.ts','IncomeSource'],['student_sponsorships','sponsorship_type','sponsorship/StudentSponsorship.ts','SponsorshipType'],['inventory_items','category','inventory/InventoryItem.ts','InventoryCategory'],['inventory_purchase_requests','status','inventory/InventoryItem.ts','PurchaseRequestStatus'],['inventory_stock_movements','movement_type','inventory/InventoryItem.ts','StockMovementType'],['stock_transactions','type','inventory/InventoryItem.ts','StockTransactionProps','type'],['fixed_assets','category','inventory/InventoryItem.ts','FixedAssetProps','category'],['lunch_expenses','category','finance/LunchExpense.ts','LunchExpenseCategory'],['parent_consent_responses','decision','consent/ParentConsentResponse.ts','ConsentDecision'],['payroll_records','status','payroll/PayrollRecord.ts','PayrollProps','status'],['book_loans','status','library/BookLoan.ts','BookLoanStatus']
 ];
 for(const [table,column,file,symbol,property] of rules){const allowed=values(file,symbol,property);for(const row of ds.tables[table])assert.ok(allowed.includes(row[column]),`${table}.${column}: ${row[column]}`);}
});
