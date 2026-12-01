import {IPayrollRepository} from '../../core/ports/repositories/IPayrollRepository';
import {ITeacherRepository} from '../../core/ports/repositories/ITeacherRepository';
import {IUserRepository} from '../../core/ports/repositories/IUserRepository';
import {StaffLeave,StaffLeaveProps} from '../../core/domain/payroll/PayrollRecord';
import {StaffLeavePolicy,defaultLeavePolicy,LEAVE_TYPES,LEAVE_STAFF_ROLES,LEAVE_REVIEW_ROLES,LEAVE_COORDINATOR_ROLES,LEAVE_POLICY_ROLES,leaveDays,leaveDate} from '../../core/domain/payroll/StaffLeavePolicy';
import {UserRole,UserStatus} from '../../core/domain/user/User';
import {ForbiddenError,ValidationError,NotFoundError,ConflictError,IdGenerator} from '../../core/domain/shared/Errors';
export interface LeaveActor {userId:string;schoolId?:string;role:UserRole|string}
export class StaffLeaveService {
  private tasks=new Map<string,Promise<void>>();
  constructor(private repository:IPayrollRepository,private teachers:ITeacherRepository,private users:IUserRepository){}
  private actor(actor:LeaveActor){if(!actor?.schoolId||!LEAVE_STAFF_ROLES.includes(actor.role as UserRole))throw new ForbiddenError('An authenticated school staff account is required.');return actor.schoolId;}
  private async locked<T>(schoolId:string,work:()=>Promise<T>):Promise<T>{
    const prior=this.tasks.get(schoolId)||Promise.resolve();let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve),tail=prior.then(()=>gate);this.tasks.set(schoolId,tail);await prior;
    try{return await work();}finally{release();if(this.tasks.get(schoolId)===tail)this.tasks.delete(schoolId);}
  }
  private async identity(id:string,schoolId:string){
    const profile=await this.teachers.findById(id)||await this.teachers.findByUserId(id)||await this.teachers.findByEmployeeNumber(id);
    const user=await this.users.findById(profile?.userId||id);
    if(!user||user.schoolId!==schoolId||!LEAVE_STAFF_ROLES.includes(user.role))throw new ForbiddenError('Staff school access denied.');
    return {user,primary:profile?.id||user.id,ids:new Set([user.id,profile?.id].filter((v):v is string=>Boolean(v)))};
  }
  async policy(actor:LeaveActor){return await this.repository.getLeavePolicy(this.actor(actor))||defaultLeavePolicy(actor.schoolId!);}
  async savePolicy(input:StaffLeavePolicy,actor:LeaveActor){
    const schoolId=this.actor(actor);if(!LEAVE_POLICY_ROLES.includes(actor.role as UserRole))throw new ForbiddenError('Only administrators can set leave policies.');
    if(typeof input.countWeekends!=='boolean'||!input.allowances)throw new ValidationError('Provide the day counting policy and leave entitlements.');
    for(const type of LEAVE_TYPES){const days=input.allowances[type];if(days!==null&&(!Number.isInteger(days)||days<0||days>366))throw new ValidationError('Each entitlement must be blank or between 0 and 366 whole days.');}
    const policy:StaffLeavePolicy={schoolId,countWeekends:input.countWeekends,allowances:Object.fromEntries(LEAVE_TYPES.map(type=>[type,input.allowances[type]])) as StaffLeavePolicy['allowances'],updatedAt:new Date().toISOString(),updatedByUserId:actor.userId};
    return this.locked(schoolId,async()=>{await this.repository.saveLeavePolicy(policy);return policy;});
  }
  async list(actor:LeaveActor,teacherId?:string){
    const schoolId=this.actor(actor),own=await this.identity(actor.userId,schoolId);
    if(!LEAVE_COORDINATOR_ROLES.includes(actor.role as UserRole)&&teacherId&&!own.ids.has(teacherId))throw new ForbiddenError('You can only view your own leave applications.');
    const rows=await this.repository.findAllLeaves(schoolId);
    return rows.filter(row=>(!teacherId||row.teacherId===teacherId)&&(LEAVE_COORDINATOR_ROLES.includes(actor.role as UserRole)||(own.ids.has(row.teacherId)||row.toJSON().applicantUserId===actor.userId))).map(row=>({...row.toJSON(),isOwn:own.ids.has(row.teacherId)||row.toJSON().applicantUserId===actor.userId}));
  }
  private async validateAvailability(input:Pick<StaffLeaveProps,'startDate'|'endDate'|'leaveType'|'countWeekends'>,identity:Awaited<ReturnType<StaffLeaveService['identity']>>,policy:StaffLeavePolicy,rows:StaffLeave[],excludeId?:string){
    const active=rows.filter(row=>row.id!==excludeId&&(identity.ids.has(row.teacherId)||row.toJSON().applicantUserId===identity.user.id)&&['PENDING','APPROVED'].includes(row.status));
    if(active.some(row=>{const data=row.toJSON();return data.startDate<=input.endDate&&data.endDate>=input.startDate;}))throw new ConflictError('This staff member already has pending or approved leave on these dates.');
    const limit=policy.allowances[input.leaveType];
    if(limit!==null){
      for(let year=leaveDate(input.startDate).getUTCFullYear();year<=leaveDate(input.endDate).getUTCFullYear();year++){
        const requested=leaveDays(input.startDate,input.endDate,input.countWeekends,year);
        const used=active.reduce((sum,row)=>{const data=row.toJSON();return sum+(data.leaveType===input.leaveType?leaveDays(data.startDate,data.endDate,data.countWeekends??true,year):0);},0);
        if(requested+used>limit)throw new ValidationError(`The ${input.leaveType.toLowerCase()} leave entitlement for ${year} would be exceeded (pending applications reserve days).`);
      }
    }
  }
  async apply(input:{teacherId?:string;leaveType:StaffLeaveProps['leaveType'];startDate:string;endDate:string;reason:string;substituteTeacherId?:string;handoverNotes?:string},actor:LeaveActor){
    const schoolId=this.actor(actor);
    return this.locked(schoolId,async()=>{
      const owner=await this.identity(input.teacherId||actor.userId,schoolId);
      if(owner.user.id!==actor.userId&&!LEAVE_POLICY_ROLES.includes(actor.role as UserRole))throw new ForbiddenError('You can only submit your own leave application.');
      if(owner.user.status!==UserStatus.ACTIVE)throw new ValidationError('Leave is available for active staff accounts.');
      if(!LEAVE_TYPES.includes(input.leaveType)||!input.reason?.trim())throw new ValidationError('Choose a leave category and provide a reason.');
      const policy=await this.policy(actor),days=leaveDays(input.startDate,input.endDate,policy.countWeekends);
      if(days<1)throw new ValidationError('The selected dates contain no chargeable leave days.');
      const rows=await this.repository.findAllLeaves(schoolId);
      await this.validateAvailability({...input,countWeekends:policy.countWeekends},owner,policy,rows);
      let substitute:Awaited<ReturnType<StaffLeaveService['identity']>>|undefined;
      if(input.substituteTeacherId){
        substitute=await this.identity(input.substituteTeacherId,schoolId);
        if(substitute.user.status!==UserStatus.ACTIVE)throw new ValidationError('The proposed cover staff account must be active.');
        if(substitute.user.id===owner.user.id)throw new ValidationError('Choose another staff member for cover.');
        if(rows.some(row=>substitute!.ids.has(row.teacherId)&&['PENDING','APPROVED'].includes(row.status)&&row.toJSON().startDate<=input.endDate&&row.toJSON().endDate>=input.startDate))throw new ConflictError('The proposed substitute already has leave on these dates.');
      }
      const record=StaffLeave.create({schoolId,applicantUserId:owner.user.id,teacherId:owner.primary,teacherName:owner.user.fullName,leaveType:input.leaveType,startDate:input.startDate,endDate:input.endDate,daysCount:days,reason:input.reason.trim(),status:'PENDING',countWeekends:policy.countWeekends,isPaid:input.leaveType!=='UNPAID',substituteTeacherId:substitute?.primary,substituteTeacherName:substitute?.user.fullName,handoverNotes:input.handoverNotes?.trim()},IdGenerator.generate());
      await this.repository.saveLeave(record);return record;
    });
  }
  async review(id:string,action:'APPROVE'|'REJECT',remarks:string|undefined,actor:LeaveActor){
    const schoolId=this.actor(actor);
    if(!LEAVE_REVIEW_ROLES.includes(actor.role as UserRole))throw new ForbiddenError('Only administrators and the headteacher can decide leave applications.');
    return this.locked(schoolId,async()=>{
      const record=await this.repository.findLeaveById(id);if(!record)throw new NotFoundError('Leave application not found.');
      if(record.schoolId!==schoolId)throw new ForbiddenError('Leave school access denied.');
      const own=await this.identity(actor.userId,schoolId);
      if(own.ids.has(record.teacherId)||record.toJSON().applicantUserId===actor.userId)throw new ForbiddenError('You cannot review your own leave application.');
      if(record.status!=='PENDING')throw new ConflictError('Only pending leave applications can be reviewed.');
      if(!remarks?.trim())throw new ValidationError('Provide remarks for the leave decision.');
      if(action==='APPROVE'){
        const owner=await this.identity(record.toJSON().applicantUserId||record.teacherId,schoolId);
        if(owner.user.status!==UserStatus.ACTIVE)throw new ValidationError('Leave is available for active staff accounts.');
        const rows=await this.repository.findAllLeaves(schoolId);
        await this.validateAvailability(record.toJSON(),owner,await this.policy(actor),rows,id);
        const data=record.toJSON();
        if(data.substituteTeacherId){
          const substitute=await this.identity(data.substituteTeacherId,schoolId);
          if(substitute.user.status!==UserStatus.ACTIVE)throw new ValidationError('The proposed cover staff account must be active.');
          if(rows.some(row=>row.id!==id&&(substitute.ids.has(row.teacherId)||row.toJSON().applicantUserId===substitute.user.id)&&['PENDING','APPROVED'].includes(row.status)&&row.toJSON().startDate<=data.endDate&&row.toJSON().endDate>=data.startDate))throw new ConflictError('The proposed substitute already has leave on these dates.');
        }
        record.approve(own.user.fullName,remarks.trim());
      }else if(action==='REJECT')record.reject(own.user.fullName,remarks.trim());else throw new ValidationError('Choose APPROVE or REJECT.');
      record.recordDecision(actor.userId);await this.repository.updateLeave(record);return record.toJSON();
    });
  }
  async withdraw(id:string,actor:LeaveActor){
    const schoolId=this.actor(actor);return this.locked(schoolId,async()=>{
      const record=await this.repository.findLeaveById(id);if(!record)throw new NotFoundError('Leave application not found.');
      const own=await this.identity(actor.userId,schoolId);
      if(record.schoolId!==schoolId||(!own.ids.has(record.teacherId)&&record.toJSON().applicantUserId!==actor.userId))throw new ForbiddenError('You can only withdraw your own leave application.');
      if(record.status!=='PENDING')throw new ConflictError('Only pending leave applications can be withdrawn.');
      record.withdraw();await this.repository.updateLeave(record);return record.toJSON();
    });
  }
  async overview(actor:LeaveActor){
    const schoolId=this.actor(actor),rows=await this.list(actor),own=await this.identity(actor.userId,schoolId),policy=await this.policy(actor);
    const year=new Date().getUTCFullYear();
    const balances=LEAVE_TYPES.map(type=>{const mine=rows.filter(row=>row.isOwn&&row.leaveType===type);const count=(status:string)=>mine.filter(row=>row.status===status).reduce((sum,row)=>sum+leaveDays(row.startDate,row.endDate,row.countWeekends??true,year),0);const used=count('APPROVED'),pending=count('PENDING'),entitlement=policy.allowances[type];return {type,entitlement,used,pending,remaining:entitlement===null?null:Math.max(0,entitlement-used-pending)};});
    const staff=(await this.users.findAll({schoolId})).filter(user=>user.schoolId===schoolId&&LEAVE_STAFF_ROLES.includes(user.role)&&user.status===UserStatus.ACTIVE).map(user=>({id:user.id,name:user.fullName,role:user.role}));
    return {issuedForUserId:actor.userId,rows,policy,balances,year,staff,permissions:{canReview:LEAVE_REVIEW_ROLES.includes(actor.role as UserRole),canCoordinate:LEAVE_COORDINATOR_ROLES.includes(actor.role as UserRole),canManagePolicy:LEAVE_POLICY_ROLES.includes(actor.role as UserRole)}};
  }
  async payrollImpact(actor:LeaveActor,month?:string){
    const schoolId=this.actor(actor);
    if(![...LEAVE_COORDINATOR_ROLES,UserRole.BURSAR,UserRole.ACCOUNTANT].includes(actor.role as UserRole))throw new ForbiddenError('Payroll access is required.');
    if(month&&month!=='ALL'&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw new ValidationError('Choose a valid payroll month.');
    const start=month&&month!=='ALL'?month+'-01':undefined;
    const end=start?new Date(Date.UTC(Number(month!.slice(0,4)),Number(month!.slice(5,7)),0)).toISOString().slice(0,10):undefined;
    return (await this.repository.findAllLeaves(schoolId)).filter(row=>row.status==='APPROVED'&&(row.toJSON().leaveType==='UNPAID'||row.toJSON().isPaid===false)&&(!start||row.toJSON().startDate<=end!&&row.toJSON().endDate>=start)).map(row=>{const data=row.toJSON();return {id:row.id,teacherId:data.teacherId,teacherName:data.teacherName,startDate:data.startDate,endDate:data.endDate,daysCount:data.daysCount,approvedBy:data.approvedBy,monthDays:start&&end?leaveDays(data.startDate>start?data.startDate:start,data.endDate<end?data.endDate:end,data.countWeekends??true):data.daysCount};}).filter(row=>!start||row.startDate<=end!&&row.endDate>=start);
  }
}
