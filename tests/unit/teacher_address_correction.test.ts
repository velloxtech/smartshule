import {TeacherUseCases} from '../../src/application/teachers/TeacherUseCases';
import {Teacher} from '../../src/core/domain/user/Teacher';
import {TeacherCorrectionRequest} from '../../src/core/domain/user/TeacherCorrectionRequest';

function fixture(fieldName='residentialAddress',proposedValue='  Fictional Garden Road 12  '){
 const teacher=Teacher.create({userId:'user',employeeNumber:'LAB-001',specialization:[],assignedClassStreamIds:[],residentialAddress:'Old address'},'teacher');
 const request=TeacherCorrectionRequest.create({teacherId:'teacher',userId:'user',schoolId:'school',fieldName,fieldLabel:'Residential Address',currentValue:'Old address',proposedValue,reason:'Address corrected'},'request');
 const teachers={findById:jest.fn(async()=>teacher),update:jest.fn()};
 const users={findById:jest.fn(async()=>({id:'user',schoolId:'school',email:'teacher@example.test',role:'TEACHER',fullName:'Fictional Teacher'}))};
 const requests={findById:jest.fn(async()=>request),update:jest.fn()};
 const logs={create:jest.fn()};
 const service=new TeacherUseCases(teachers as any,users as any,{} as any,requests as any,logs as any);
 return {teacher,request,teachers,requests,logs,service};
}
const reviewer={id:'admin',role:'SCHOOL_ADMIN',name:'Fictional Admin'};
it('approves an existing residential address correction and records its audit trail',async()=>{
 const f=fixture();const result=await f.service.reviewCorrectionRequest('request',{action:'APPROVE',remarks:'Verified'},reviewer);
 expect(f.teacher.residentialAddress).toBe('Fictional Garden Road 12');expect(result.status).toBe('APPROVED');
 expect(f.teachers.update).toHaveBeenCalledWith(f.teacher);expect(f.requests.update).toHaveBeenCalledWith(f.request);
 expect(f.logs.create).toHaveBeenCalledTimes(1);
 const log=f.logs.create.mock.calls[0][0] as any;
 expect(log.toJSON()).toMatchObject({action:'TEACHER_CORRECTION_APPROVED',metadata:{fieldName:'residentialAddress',previousValue:'Old address'}});
});
it('rejects a correction without changing the teacher address',async()=>{
 const f=fixture();const result=await f.service.reviewCorrectionRequest('request',{action:'REJECT',remarks:'Please provide details'},reviewer);
 expect(result.status).toBe('REJECTED');expect(f.teacher.residentialAddress).toBe('Old address');expect(f.teachers.update).not.toHaveBeenCalled();
});
it('continues to reject unsupported fields and blank addresses without approving the request',async()=>{
 for(const [field,value] of [['role','SUPER_ADMIN'],['residentialAddress','  ']]){
  const f=fixture(field,value);
  await expect(f.service.reviewCorrectionRequest('request',{action:'APPROVE'},reviewer)).rejects.toThrow();
  expect(f.request.status).toBe('PENDING');expect(f.teacher.residentialAddress).toBe('Old address');expect(f.requests.update).not.toHaveBeenCalled();
 }
});
it('does not reapply an address correction that has already been reviewed',async()=>{
 const f=fixture();await f.service.reviewCorrectionRequest('request',{action:'APPROVE'},reviewer);
 await expect(f.service.reviewCorrectionRequest('request',{action:'APPROVE'},reviewer)).rejects.toThrow('already approved');
 expect(f.teachers.update).toHaveBeenCalledTimes(1);
});
