import {AppContainer} from '../../../src/infrastructure/container';
import {UserRole} from '../../../src/core/domain/user/User';
import {Student,StudentGender,StudentStatus,CBCGradeLevel} from '../../../src/core/domain/user/Student';
import {ForbiddenError} from '../../../src/core/domain/shared/Errors';

const bursar={userId:'bursar',role:UserRole.BURSAR,schoolId:'school'};
const parent={userId:'parent',role:UserRole.PARENT,schoolId:'school'};
describe('Independent transport finance',()=>{
 let c:AppContainer;
 beforeEach(async()=>{
  c=new AppContainer();
  for(const id of ['own','other']) await c.studentRepository.save(Student.create({schoolId:'school',firstName:id,lastName:'Learner',admissionNumber:id,dateOfBirth:'2015-01-01',gender:StudentGender.MALE,gradeLevel:CBCGradeLevel.GRADE_4,academicYearId:'year',guardianIds:[],status:StudentStatus.ACTIVE},id));
 });
 it('allows bursars to enroll and collect transport without creating school fee or lunch records',async()=>{
  const {enrollment}=await c.transportFeeUseCases.enrollStudent({studentId:'own',amount:2000},bursar);
  await c.transportFeeUseCases.recordPayment(enrollment.id,{amount:500,paymentMethod:'CASH',transactionReference:'transport-1'},bursar);
  expect((await c.transportFeeUseCases.getEnrollmentById(enrollment.id,bursar)).balance).toBe(1500);
  expect(await c.lunchFeeRepository.findEnrollments({})).toEqual([]);
  expect(await c.feeRepository.findInvoices({studentId:'own'})).toEqual([]);
 });
 it.each([UserRole.HEAD_TEACHER,UserRole.ACCOUNTANT,UserRole.TEACHER,UserRole.PARENT])('denies management to %s',async role=>{
  await expect(c.transportFeeUseCases.enrollStudent({studentId:'own',amount:100},{...bursar,role})).rejects.toBeInstanceOf(ForbiddenError);
 });
 it('shows only linked active enrollments and retains payments when a learner is removed',async()=>{
  jest.spyOn(c.transportFeeUseCases,'getLinkedStudentIdsForParent').mockResolvedValue(['own']);
  const {enrollment}=await c.transportFeeUseCases.enrollStudent({studentId:'own',amount:2000},bursar);
  await c.transportFeeUseCases.enrollStudent({studentId:'other',amount:2000},bursar);
  expect((await c.transportFeeUseCases.getParentChildrenTransportStatus(parent.userId)).enrolledChildren.map(e=>e.studentId)).toEqual(['own']);
  await c.transportFeeUseCases.recordPayment(enrollment.id,{amount:500,paymentMethod:'CASH',transactionReference:'payment'},bursar);
  await c.transportFeeUseCases.deleteEnrollment(enrollment.id,bursar);
  expect((await c.transportFeeUseCases.getParentChildrenTransportStatus(parent.userId)).enrolledChildren).toEqual([]);
  expect(await c.transportFeeRepository.findPayments(enrollment.id)).toHaveLength(1);
 });
 it('blocks enrollment and mutation across schools',async()=>{
  const foreign={...bursar,schoolId:'foreign'};
  await expect(c.transportFeeUseCases.enrollStudent({studentId:'own',amount:1},foreign)).rejects.toThrow();
  const {enrollment}=await c.transportFeeUseCases.enrollStudent({studentId:'own',amount:1},bursar);
  await expect(c.transportFeeUseCases.deleteEnrollment(enrollment.id,foreign)).rejects.toThrow();
 });
});
