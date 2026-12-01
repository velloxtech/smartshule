import {AppContainer} from '../../src/infrastructure/container';
import {User,UserRole,UserStatus} from '../../src/core/domain/user/User';
import {Teacher} from '../../src/core/domain/user/Teacher';
import {ForbiddenError,ValidationError,ConflictError} from '../../src/core/domain/shared/Errors';
import {defaultLeavePolicy,leaveDays} from '../../src/core/domain/payroll/StaffLeavePolicy';
import {StaffLeave} from '../../src/core/domain/payroll/PayrollRecord';
import {StaffLeaveService,LeaveActor} from '../../src/application/payroll/StaffLeaveService';
import {getFilteredNavModules,isTabPermitted} from '../../Frontend/smartshule/src/utils/rbac';
import {createAccessBoundary} from '../../src/infrastructure/http/middlewares/accessBoundary';
const actor=(userId:string,role:UserRole,schoolId='school'):LeaveActor=>({userId,role,schoolId});
const admin=actor('admin',UserRole.ADMIN),head=actor('head',UserRole.HEAD_TEACHER),deputy=actor('deputy',UserRole.DEPUTY_HEAD_TEACHER),teacher=actor('teacher',UserRole.TEACHER),finance=actor('finance',UserRole.ACCOUNTANT),curriculum=actor('curriculum',UserRole.CURRICULUM_TEACHER),other=actor('other',UserRole.TEACHER),foreign=actor('foreign',UserRole.TEACHER,'other-school'),parent=actor('parent',UserRole.PARENT);
const input={leaveType:'ANNUAL' as const,startDate:'2026-11-23',endDate:'2026-11-25',reason:'Personal arrangements'};
describe('Independent staff leave management',()=>{
 let c:AppContainer,service:StaffLeaveService;
 beforeEach(async()=>{
  c=new AppContainer();service=c.payrollUseCases.staffLeaves;
  for(const item of [admin,head,deputy,teacher,finance,curriculum,other,foreign,parent]){
   await c.userRepository.save(User.create({schoolId:item.schoolId,firstName:item.userId,lastName:'Staff',role:item.role as UserRole,status:UserStatus.ACTIVE,passwordHash:'synthetic'},item.userId));
   if(item.role===UserRole.TEACHER)await c.teacherRepository.save(Teacher.create({userId:item.userId,employeeNumber:'EMP-'+item.userId,specialization:[],assignedClassStreamIds:[]},'profile-'+item.userId));
  }
 });
 it('uses the logged-in staff identity and server day count for applications',async()=>{
  const record=await service.apply({...input,teacherId:teacher.userId,...{teacherName:'Forged',daysCount:200}},teacher);
  expect(record.toJSON()).toMatchObject({teacherId:'profile-teacher',teacherName:'teacher Staff',daysCount:3,status:'PENDING'});
  expect((await service.overview(teacher)).rows).toHaveLength(1);
 });
 it('supports non-teaching and curriculum staff without a teacher profile',async()=>{
  for(const person of [finance,curriculum])expect((await service.apply(input,person)).teacherId).toBe(person.userId);
  expect((await service.overview(curriculum)).permissions.canReview).toBe(false);
 });
 it('denies forged applicants, cross-school requests, and parent access',async()=>{
  await expect(service.apply({...input,teacherId:other.userId},teacher)).rejects.toBeInstanceOf(ForbiddenError);
  await expect(service.apply({...input,teacherId:foreign.userId},admin)).rejects.toBeInstanceOf(ForbiddenError);
  await expect(service.overview(parent)).rejects.toBeInstanceOf(ForbiddenError);
  await expect(service.overview({...teacher,schoolId:undefined})).rejects.toBeInstanceOf(ForbiddenError);
 });
 it('allows administrative applications on behalf of school staff, using actual stored names',async()=>{
  const record=await service.apply({...input,teacherId:other.userId},admin);
  expect(record.toJSON()).toMatchObject({teacherId:'profile-other',teacherName:'other Staff'});
 });
 it('rejects overlapping pending or approved requests, including concurrent submissions',async()=>{
  const results=await Promise.allSettled([service.apply(input,teacher),service.apply(input,teacher)]);
  expect(results.filter(result=>result.status==='fulfilled')).toHaveLength(1);
  expect((results.find(result=>result.status==='rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ConflictError);
 });
 it.each([['2026-02-30','2026-03-01'],['2026-11-25','2026-11-23'],['bad-date','2026-11-23']])('rejects invalid date ranges %s to %s',async(startDate,endDate)=>{
  await expect(service.apply({...input,startDate,endDate},teacher)).rejects.toBeInstanceOf(ValidationError);
 });
 it('separates approval permissions from finance read access and rejects self review',async()=>{
  const own=await service.apply(input,head);
  await expect(service.review(own.id,'APPROVE','Reviewed',head)).rejects.toBeInstanceOf(ForbiddenError);
  for(const reviewer of [finance,deputy,teacher])await expect(service.review(own.id,'APPROVE','Reviewed',reviewer)).rejects.toBeInstanceOf(ForbiddenError);
  const approved=await service.review(own.id,'APPROVE','Cover arranged',admin);
  expect(approved).toMatchObject({status:'APPROVED',approvedBy:'admin Staff',reviewedByUserId:admin.userId});
  await expect(service.review(own.id,'REJECT','Changed mind',admin)).rejects.toBeInstanceOf(ConflictError);
 });
 it('rechecks cover availability before approval and leaves the application pending on conflict',async()=>{
  const record=await service.apply({...input,substituteTeacherId:other.userId},teacher);
  const coverLeave=await service.apply(input,other);
  await expect(service.review(record.id,'APPROVE','Cover arranged',head)).rejects.toBeInstanceOf(ConflictError);
  expect((await service.list(teacher))[0].status).toBe('PENDING');
  await service.withdraw(coverLeave.id,other);
  expect((await service.review(record.id,'APPROVE','Cover now available',head)).status).toBe('APPROVED');
 });
 it.each(['applicant','substitute'])('cannot approve leave after the %s account becomes inactive',async(person)=>{
  const record=await service.apply({...input,substituteTeacherId:other.userId},teacher);
  const user=await c.userRepository.findById(person==='applicant'?teacher.userId:other.userId);
  user!.setStatus(UserStatus.SUSPENDED);await c.userRepository.save(user!);
  await expect(service.review(record.id,'APPROVE','Reviewed',head)).rejects.toBeInstanceOf(ValidationError);
  expect((await service.list(teacher))[0].status).toBe('PENDING');
 });
 it('requires decision remarks and enforces school boundaries on review',async()=>{
  const record=await service.apply(input,teacher);
  await expect(service.review(record.id,'APPROVE',' ',head)).rejects.toBeInstanceOf(ValidationError);
  await expect(service.review(record.id,'APPROVE','Reviewed',actor('foreign-admin',UserRole.ADMIN,'other-school'))).rejects.toBeInstanceOf(ForbiddenError);
 });
 it('only lets an applicant withdraw a pending request and releases the dates',async()=>{
  const record=await service.apply(input,teacher);
  await expect(service.withdraw(record.id,admin)).rejects.toBeInstanceOf(ForbiddenError);
  expect((await service.withdraw(record.id,teacher)).status).toBe('WITHDRAWN');
  expect((await service.apply(input,teacher)).status).toBe('PENDING');
 });
 it('scopes history to the owner while leaders see school records',async()=>{
  await service.apply(input,teacher);await service.apply(input,other);await service.apply(input,foreign);
  expect(await service.list(teacher)).toHaveLength(1);expect(await service.list(deputy)).toHaveLength(2);expect(await service.list(finance)).toHaveLength(0);
 });
 it('persists policies and enforces pending plus approved entitlement by calendar year',async()=>{
  const policy=defaultLeavePolicy('school');policy.allowances.ANNUAL=4;policy.countWeekends=false;
  await service.savePolicy(policy,admin);
  expect((await service.policy(teacher)).allowances.ANNUAL).toBe(4);
  const record=await service.apply(input,teacher);expect(record.toJSON().daysCount).toBe(3);
  expect((await service.overview(teacher)).balances.find(b=>b.type==='ANNUAL')).toMatchObject({pending:3,remaining:1});
  await expect(service.apply({...input,startDate:'2026-11-26',endDate:'2026-11-27'},teacher)).rejects.toBeInstanceOf(ValidationError);
  await service.review(record.id,'APPROVE','Approved',head);
  expect((await service.overview(teacher)).balances.find(b=>b.type==='ANNUAL')).toMatchObject({used:3,pending:0,remaining:1});
  await expect(service.savePolicy(policy,head)).rejects.toBeInstanceOf(ForbiddenError);
 });
 it('splits leave days across calendar years and honors zero entitlements',async()=>{
  const policy=defaultLeavePolicy('school');policy.allowances.ANNUAL=2;await service.savePolicy(policy,admin);
  await service.apply({...input,startDate:'2026-12-31',endDate:'2027-01-02'},teacher);
  policy.allowances.SICK=0;await service.savePolicy(policy,admin);
  await expect(service.apply({...input,leaveType:'SICK'},other)).rejects.toBeInstanceOf(ValidationError);
 });
 it('validates cover identity, preserves handover, and refuses absent substitutes',async()=>{
  await expect(service.apply({...input,substituteTeacherId:teacher.userId},teacher)).rejects.toBeInstanceOf(ValidationError);
  await expect(service.apply({...input,substituteTeacherId:foreign.userId},teacher)).rejects.toBeInstanceOf(ForbiddenError);
  await service.apply(input,other);
  await expect(service.apply({...input,substituteTeacherId:other.userId},teacher)).rejects.toBeInstanceOf(ConflictError);
  const record=await service.apply({...input,substituteTeacherId:head.userId,handoverNotes:'Lesson plans are in the office.'},teacher);
  expect(record.toJSON()).toMatchObject({substituteTeacherName:'head Staff',handoverNotes:'Lesson plans are in the office.'});
 });
 it('exposes only approved unpaid dates in payroll, without reasons or automatic deductions',async()=>{
  const record=await service.apply({...input,leaveType:'UNPAID'},teacher);
  expect(await service.payrollImpact(finance,'2026-11')).toEqual([]);
  await service.review(record.id,'APPROVE','Agreed',head);
  const impact=await service.payrollImpact(finance,'2026-11');expect(impact).toHaveLength(1);expect(impact[0].monthDays).toBe(3);expect(impact[0]).not.toHaveProperty('reason');
  expect(await service.payrollImpact(finance,'2026-10')).toEqual([]);expect(await c.payrollRepository.findPayrollsByMonth()).toEqual([]);
 });
 it('never withdraws approved requests',async()=>{const record=await service.apply(input,teacher);await service.review(record.id,'APPROVE','Approved',head);await expect(service.withdraw(record.id,teacher)).rejects.toBeInstanceOf(ConflictError);});
 it('offers the Staff Leave navigation to staff without opening payroll access to teachers',()=>{
  for(const role of [UserRole.TEACHER,UserRole.CURRICULUM_TEACHER,UserRole.HEAD_TEACHER,UserRole.ACCOUNTANT]){expect(isTabPermitted('staff-leave',role)).toBe(true);expect(getFilteredNavModules(role).some(module=>module.items.some(item=>item.id==='staff-leave'))).toBe(true);}
  expect(isTabPermitted('payroll',UserRole.TEACHER)).toBe(false);expect(isTabPermitted('staff-leave',UserRole.PARENT)).toBe(false);
 });
 it('permits personal curriculum staff leave and blocks leave approval or policy changes',async()=>{
  for(const [path,method,allowed] of [['/staff-leave','GET',true],['/staff-leave/apply','POST',true],['/staff-leave/id/withdraw','PATCH',true],['/staff-leave/id/review','PATCH',false],['/staff-leave/policy','PUT',false]] as const){
   let failure:any;await createAccessBoundary(c)({path,method,user:curriculum,query:{},body:{}} as any,{} as any,(error?:any)=>failure=error);expect(Boolean(failure)).toBe(!allowed);
  }
 });
});

describe('Leave document privacy and day calculation',()=>{
 it('counts working days explicitly and handles year boundaries',()=>{
  expect(leaveDays('2026-11-27','2026-11-30',false)).toBe(2);
  expect(leaveDays('2026-11-27','2026-11-30',true)).toBe(4);
  expect(leaveDays('2026-12-31','2027-01-02',true,2026)).toBe(1);
 });
 it('limits registered leave snapshots to school leaders and the report owner',()=>{
  const {canReadLeaveReport}=require('../../src/core/domain/payroll/StaffLeavePolicy');
  expect(canReadLeaveReport(UserRole.TEACHER,'teacher','teacher')).toBe(true);
  expect(canReadLeaveReport(UserRole.TEACHER,'other','teacher')).toBe(false);
  expect(canReadLeaveReport(UserRole.ACCOUNTANT,'finance','teacher')).toBe(false);
  expect(canReadLeaveReport(UserRole.HEAD_TEACHER,'head','teacher')).toBe(true);
  expect(canReadLeaveReport(UserRole.PARENT,'teacher','teacher')).toBe(false);
 });
});
