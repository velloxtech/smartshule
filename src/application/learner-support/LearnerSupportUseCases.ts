import {IDeletedStudentRepository} from '../../core/ports/repositories/IDeletedStudentRepository';
import {randomUUID} from 'node:crypto';
import {ILearnerSupportRepository} from '../../core/ports/repositories/ILearnerSupportRepository';
import {IStudentRepository} from '../../core/ports/repositories/IStudentRepository';
import {IAcademicRepository} from '../../core/ports/repositories/IAcademicRepository';
import {ITeacherRepository} from '../../core/ports/repositories/ITeacherRepository';
import {ICBCAssessmentRepository} from '../../core/ports/repositories/ICbcAssessmentRepository';
import {IRecordOfWorkRepository} from '../../core/ports/repositories/IRecordOfWorkRepository';
import {IUserRepository} from '../../core/ports/repositories/IUserRepository';
import {ISystemLogRepository} from '../../core/ports/repositories/ISystemLogRepository';
import {SystemLog} from '../../core/domain/system-log/SystemLog';
import {assessmentResults} from '../../core/domain/cbc/AssessmentScore';
import {SupportCase,SupportScope,SupportEntry,SupportEvidence,SupportFlag,SupportStatus,supportCaseId,detectSupportSignals} from '../../core/domain/learner-support/LearnerSupport';
import {ConflictError,ForbiddenError,NotFoundError,ValidationError} from '../../core/domain/shared/Errors';
import {AcademicActor,TeacherAssignmentAccess} from '../shared/TeacherAssignmentAccess';

export const SUPPORT_SUPERVISORS=['SUPER_ADMIN','ADMIN','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER','CURRICULUM_TEACHER'];
export const isSupportParent=(actor:AcademicActor)=>['PARENT','GUARDIAN'].includes(actor.role);
export const supportToday=(date:Date)=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export interface SupportPeriod {academicYearId?:string;termId?:string;classRoomId?:string;learningAreaId?:string;studentId?:string}
export interface SupportEntryInput {
  date:string;observedLearningNeed:string;baselineEvidence:string;interventionProvided?:string;progressEvidence?:string;nextAction?:string;
  status:SupportStatus;reviewDate?:string;
}
export interface CreateSupportInput extends SupportEntryInput {
  studentId:string;learningAreaId:string;academicYearId:string;termId:string;topicType?:'STRAND'|'SUB_STRAND';topicId?:string;
}
interface Dependencies {
  cases:ILearnerSupportRepository;students:IStudentRepository;academic:IAcademicRepository;teachers:ITeacherRepository;
  assessments:ICBCAssessmentRepository;records:IRecordOfWorkRepository;users:IUserRepository;logs:ISystemLogRepository;
  linkedStudents:(userId:string)=>Promise<string[]>;
  archivedStudents?:IDeletedStudentRepository;
  now?:()=>Date;
}
export class LearnerSupportUseCases {
  private access:TeacherAssignmentAccess;
  constructor(private d:Dependencies){this.access=new TeacherAssignmentAccess(d.academic,d.teachers);}
  private now(){return this.d.now?.()||new Date();}
  private actor(actor:AcademicActor){
    if(!actor.schoolId||!['TEACHER',...SUPPORT_SUPERVISORS,'PARENT','GUARDIAN'].includes(actor.role))throw new ForbiddenError('Learning support access denied.');
    return actor.schoolId;
  }
  private async period(actor:AcademicActor,filters:SupportPeriod){
    this.actor(actor);
    const {year,term}=await this.access.context(actor,filters);
    return {academicYearId:year.id,termId:term.id};
  }
  private async person(actor:AcademicActor){
    const user=await this.d.users.findById(actor.userId);
    if(!user||user.schoolId!==actor.schoolId)throw new ForbiddenError('School access denied.');
    return user.fullName;
  }
  private text(value:unknown,label:string,required=false){
    if(value===undefined&&!required)return '';
    if(typeof value!=='string'||value.length>4000||required&&!value.trim())throw new ValidationError(`Enter ${label} (up to 4,000 characters).`);
    return value.trim();
  }
  private date(value:string,label:string){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T00:00:00Z'))||new Date(value+'T00:00:00Z').toISOString().slice(0,10)!==value)throw new ValidationError(`Enter a valid ${label}.`);
    return value;
  }
  private async resolve(actor:AcademicActor,input:{studentId:string;learningAreaId:string;academicYearId:string;termId:string;topicType?:'STRAND'|'SUB_STRAND';topicId?:string},write=false){
    this.actor(actor);
    if(isSupportParent(actor)||write&&actor.role==='CURRICULUM_TEACHER')throw new ForbiddenError('Only assigned teaching staff can prepare support records.');
    const student=await this.d.students.findById(input.studentId);
    if(!student||student.schoolId!==actor.schoolId)throw new NotFoundError('Learner');
    const period=await this.period(actor,input);
    const stream=student.streamId?await this.d.academic.findStreamById(student.streamId):null;
    const cls=await this.d.academic.findClassById(student.classroomId||stream?.classRoomId||'');
    const area=await this.d.academic.findLearningAreaById(input.learningAreaId);
    if(!cls||cls.schoolId!==actor.schoolId||!area||area.schoolId!==actor.schoolId||area.gradeLevel!==cls.gradeLevel)throw new ForbiddenError('Learning area and class access denied.');
    const scope:SupportScope={schoolId:actor.schoolId!,studentId:student.id,classRoomId:cls.id,streamId:student.streamId,learningAreaId:area.id,...period};
    if(write)await this.access.assertSubjectTeaching(actor,scope);else await this.access.assert(actor,scope);
    let topicName='Whole learning area';
    if(Boolean(input.topicType)!==Boolean(input.topicId))throw new ValidationError('Choose a curriculum topic and its type together.');
    if(input.topicType&&input.topicId){
      if(!['STRAND','SUB_STRAND'].includes(input.topicType))throw new ValidationError('Choose a valid topic type.');
      const sub=input.topicType==='SUB_STRAND'?await this.d.assessments.findSubStrandById(input.topicId):null;
      const strand=await this.d.assessments.findStrandById(sub?.strandId||(input.topicType==='STRAND'?input.topicId:''));
      if(!strand||strand.learningAreaId!==area.id||strand.gradeLevel!==cls.gradeLevel||input.topicType==='SUB_STRAND'&&!sub)throw new ValidationError('The topic does not belong to this learning area and class.');
      scope.topicType=input.topicType;scope.topicId=input.topicId;topicName=sub?.title||strand.title;
    }
    return {scope,studentName:student.fullName,admissionNumber:student.admissionNumber,className:cls.name+(stream?.name?' · '+stream.name:''),learningAreaName:area.name,topicName};
  }
  private async readable(actor:AcademicActor,id:string,write=false){
    const schoolId=this.actor(actor);
    if(write&&actor.role==='CURRICULUM_TEACHER')throw new ForbiddenError('Curriculum reviewers monitor support; the assigned teacher records classroom support.');
    const row=await this.d.cases.find(schoolId,id);
    if(!row)throw new NotFoundError('Support record');
    const student=await this.d.students.findById(row.scope.studentId);
    if(!student||student.schoolId!==schoolId){
      const archived=SUPPORT_SUPERVISORS.includes(actor.role)?await this.d.archivedStudents?.findByStudentId(row.scope.studentId):null;
      if(!archived||archived.schoolId!==schoolId)throw new NotFoundError('Support record');
      if(write)throw new ForbiddenError('Restore the learner before adding classroom support. Archived history is retained.');
      return row;
    }
    if(isSupportParent(actor)){
      if(write||!row.homeActivities.length||!(await this.d.linkedStudents(actor.userId)).includes(student.id))throw new NotFoundError('Support record');
    }else if(write)await this.access.assertSubjectTeaching(actor,row.scope);
    else await this.access.assert(actor,row.scope);
    return row;
  }
  private parentView(row:SupportCase){
    return {id:row.id,studentId:row.scope.studentId,studentName:row.studentName,className:row.className,learningAreaName:row.learningAreaName,topicName:row.topicName,status:row.status,revision:row.revision,reviewDate:row.reviewDate,
      homeActivities:row.homeActivities.map(({sharedBy,...activity})=>activity),
      parentFeedback:row.parentFeedback.map(({parentId,...feedback})=>feedback)};
  }
  private async canEdit(actor:AcademicActor,scope:SupportScope){
    if(actor.role==='CURRICULUM_TEACHER')return false;
    try{await this.access.assertSubjectTeaching(actor,scope);return true;}catch(error){if(error instanceof ForbiddenError)return false;throw error;}
  }
  async get(actor:AcademicActor,id:string){
    const row=await this.readable(actor,id);
    if(isSupportParent(actor))return this.parentView(row);
    const student=await this.d.students.findById(row.scope.studentId),archived=!student||student.schoolId!==row.scope.schoolId;
    return {...row,archived,canEdit:!archived&&await this.canEdit(actor,row.scope)};
  }

  private async evidence(period:{academicYearId:string;termId:string},schoolId:string,studentId?:string):Promise<SupportEvidence[]>{
    const alternate=/-t[1-3]$/.test(period.termId)?period.termId.replace(/-t([1-3])$/,'-$1'):period.termId.replace(/-([1-3])$/,'-t$1');
    const terms=[...new Set([period.termId,alternate])];
    const bundles=await Promise.all(terms.map(termId=>Promise.all([
      this.d.assessments.findFormatives({...period,termId,studentId}),this.d.assessments.findSummatives({...period,termId,studentId}),
      this.d.records.findAll({schoolId,...period,termId}),
    ])));
    const formative=bundles.flatMap(bundle=>bundle[0]),summative=bundles.flatMap(bundle=>bundle[1]),records=bundles.flatMap(bundle=>bundle[2]);
    const evidence:SupportEvidence[]=[];
    const day=(value:unknown)=>{
      const raw=value instanceof Date?value.toISOString().slice(0,10):typeof value==='string'?value.slice(0,10):'';
      const parsed=new Date(raw+'T00:00:00Z');
      return /^\d{4}-\d{2}-\d{2}$/.test(raw)&&Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===raw?raw:'';
    };
    const at=(date:string,value:unknown)=>{const parsed=value instanceof Date?value:new Date(String(value||date));return Number.isFinite(parsed.getTime())?parsed.toISOString():date+'T00:00:00.000Z';};
    for(const row of formative){const item=row.toJSON();evidence.push({id:'formative:'+item.id,studentId:item.studentId,learningAreaId:item.learningAreaId,topicType:'SUB_STRAND',topicId:item.subStrandId,date:day(item.assessmentDate),at:at(day(item.assessmentDate),item.updatedAt),level:item.performanceLevel,source:'Formative assessment',note:item.specificOutcomeTested||item.evidenceNotes||''});}
    const summatives=assessmentResults(summative.map(row=>row.toJSON()));
    for(const item of summatives){
      if(item.scoreIssue||!item.strandScores?.length)continue;
      const common={studentId:item.studentId,learningAreaId:item.learningAreaId,date:day(item.evaluationDate),at:at(day(item.evaluationDate),item.updatedAt),source:'Summative assessment',note:item.teacherRemarks||''};
      evidence.push({...common,id:'summative:'+item.id,level:item.overallPerformanceLevel});
      for(const strand of item.strandScores||[])evidence.push({...common,id:`summative:${item.id}:${strand.strandId}`,topicType:'STRAND',topicId:strand.strandId,level:strand.performanceLevel,note:strand.strandTitle});
    }
    for(const record of records){
      const row=record.toJSON();if(!['SUBMITTED','APPROVED'].includes(row.status)||!row.lessonDate||!row.learningAreaId)continue;
      for(const item of row.reflectionData?.learnerRubricAssessments||[]){
        if(studentId&&item.studentId!==studentId)continue;
        const ratings=item.ratings.filter(rating=>Number.isInteger(rating.level)&&rating.level>=1&&rating.level<=4);
        if(!ratings.length)continue;
        const lowest=Math.min(...ratings.map(rating=>rating.level));
        evidence.push({id:`lesson:${row.id}:${item.studentId}`,studentId:item.studentId,learningAreaId:row.learningAreaId,...(row.subStrandId?{topicType:'SUB_STRAND' as const,topicId:row.subStrandId}:{}),date:day(row.lessonDate),at:at(day(row.lessonDate),item.assessedAt),level:({1:'BE',2:'AE',3:'ME',4:'EE'} as const)[lowest as 1|2|3|4],source:'Recorded lesson rubric',note:[ratings.filter(rating=>rating.level===lowest).map(rating=>rating.criterion||rating.descriptor).filter(Boolean).join(', '),item.evidence].filter(Boolean).join(': ').slice(0,4000)});
      }
    }
    return evidence.filter(item=>typeof item.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.date));
  }
  async overview(actor:AcademicActor,filters:SupportPeriod={}){
    const schoolId=this.actor(actor);
    if(isSupportParent(actor)){
      const linked=new Set(await this.d.linkedStudents(actor.userId));
      const cases=[];
      for(const row of await this.d.cases.list(schoolId,undefined,[...linked])){
        if(!linked.has(row.scope.studentId)||!row.homeActivities.length)continue;
        const child=await this.d.students.findById(row.scope.studentId);
        if(child?.schoolId===schoolId)cases.push(this.parentView(row));
      }
      return {cases,flags:[],options:[],stats:{shared:cases.length}};
    }
    const period=await this.period(actor,filters);
    const [students,areas,classes,stored,sources]=await Promise.all([
      this.d.students.findAll({schoolId}),this.d.academic.findAllLearningAreas({schoolId}),this.d.academic.findAllClasses(),this.d.cases.list(schoolId,period),this.evidence(period,schoolId,filters.studentId),
    ]);
    const classMap=new Map(classes.filter(cls=>cls.schoolId===schoolId).map(cls=>[cls.id,cls]));
    const allowed=new Map<string,Promise<boolean>>();
    const can=(scope:SupportScope)=>{
      const key=JSON.stringify([scope.classRoomId,scope.streamId,scope.learningAreaId]);
      if(!allowed.has(key))allowed.set(key,this.access.can(actor,scope));return allowed.get(key)!;
    };
    const options:any[]=[];
    const valid=new Map<string,any>();
    for(const student of students){
      if(student.schoolId!==schoolId||!['ACTIVE','Active'].includes(student.status)||filters.studentId&&student.id!==filters.studentId)continue;
      const stream=student.streamId?await this.d.academic.findStreamById(student.streamId):null;
      const cls=classMap.get(student.classroomId||stream?.classRoomId||'');
      if(!cls||filters.classRoomId&&cls.id!==filters.classRoomId)continue;
      const permittedAreas=[];
      for(const area of areas){
        if(area.schoolId!==schoolId||area.gradeLevel!==cls.gradeLevel||filters.learningAreaId&&area.id!==filters.learningAreaId)continue;
        const scope:SupportScope={schoolId,studentId:student.id,classRoomId:cls.id,streamId:student.streamId,learningAreaId:area.id,...period};
        if(!await can(scope))continue;
        const editable=await this.canEdit(actor,scope);
        if(editable||SUPPORT_SUPERVISORS.includes(actor.role))valid.set(JSON.stringify([student.id,area.id]),{scope,studentName:student.fullName,admissionNumber:student.admissionNumber,className:cls.name+(stream?.name?' · '+stream.name:''),learningAreaName:area.name,canEdit:editable});
        if(editable)permittedAreas.push({id:area.id,name:area.name});
      }
      if(permittedAreas.length)options.push({id:student.id,name:student.fullName,className:cls.name+(stream?.name?' · '+stream.name:''),areas:permittedAreas});
    }
    const topicCache=new Map<string,Promise<any>>();
    const topic=async(type?:string,id?:string)=>{
      if(!type||!id)return null;
      const key=type+':'+id;
      if(!topicCache.has(key))topicCache.set(key,(async()=>{
        const sub=type==='SUB_STRAND'?await this.d.assessments.findSubStrandById(id):null;
        const strand=await this.d.assessments.findStrandById(sub?.strandId||(type==='STRAND'?id:''));
        return strand&&{name:sub?.title||strand.title,learningAreaId:strand.learningAreaId};
      })());
      return topicCache.get(key)!;
    };
    const flags:SupportFlag[]=[];
    for(const signal of detectSupportSignals(sources,supportToday(this.now()))){
      const latest=signal.latest,base=valid.get(JSON.stringify([latest.studentId,latest.learningAreaId]));if(!base)continue;
      const definition=await topic(latest.topicType,latest.topicId);
      if(latest.topicId&&(!definition||definition.learningAreaId!==latest.learningAreaId))continue;
      const scope={...base.scope,...(latest.topicType?{topicType:latest.topicType,topicId:latest.topicId}:{})};
      const id=supportCaseId(scope),existing=stored.find(row=>row.id===id);
      const lastTeacherReview=existing?.entries.at(-1)?.recordedAt||existing?.createdAt;
      if(existing&&(!['RESOLVED','DISMISSED'].includes(existing.status)||latest.at<=lastTeacherReview!))continue;
      flags.push({id,scope,studentName:base.studentName,className:base.className,learningAreaName:base.learningAreaName,topicName:definition?.name||'Whole learning area',reason:signal.reason,evidence:signal.evidence,latestEvidenceAt:latest.at,canEdit:base.canEdit,...(existing?{existingCaseId:id}:{})});
    }
    const cases:Array<SupportCase&{archived?:boolean}>=[];
    for(const row of stored){
      if(filters.studentId&&row.scope.studentId!==filters.studentId||filters.classRoomId&&row.scope.classRoomId!==filters.classRoomId||filters.learningAreaId&&row.scope.learningAreaId!==filters.learningAreaId)continue;
      const child=await this.d.students.findById(row.scope.studentId);
      if(child?.schoolId===schoolId&&await can(row.scope))cases.push(row);
      else if(SUPPORT_SUPERVISORS.includes(actor.role)){
        const archived=await this.d.archivedStudents?.findByStudentId(row.scope.studentId);
        if(archived?.schoolId===schoolId)cases.push({...row,archived:true});
      }
    }
    const today=supportToday(this.now());
    const summaries=cases.map(({entries,initialEvidence,homeActivities,parentFeedback,adminReviews,...row})=>({...row,sessionCount:entries.length,sharedActivityCount:homeActivities.length,parentFeedbackCount:parentFeedback.length,reviewCount:adminReviews.length}));
    return {period,flags,cases:summaries,options,stats:{flagged:flags.length,active:cases.filter(row=>!row.archived&&['ACTIVE','MONITORING'].includes(row.status)).length,due:cases.filter(row=>!row.archived&&['ACTIVE','MONITORING'].includes(row.status)&&row.reviewDate&&row.reviewDate<=today).length,resolved:cases.filter(row=>row.status==='RESOLVED').length},rules:{windowDays:42,belowExpectations:1,repeatedApproachingDates:2}};
  }
  private async entry(actor:AcademicActor,input:SupportEntryInput):Promise<SupportEntry>{
    const date=this.date(input.date,'teaching date');if(date>supportToday(this.now()))throw new ValidationError('A support record cannot be dated in the future.');
    if(!['ACTIVE','MONITORING','RESOLVED','DISMISSED'].includes(input.status))throw new ValidationError('Choose a valid support status.');
    const progressEvidence=this.text(input.progressEvidence,'progress evidence',input.status==='RESOLVED');
    const interventionProvided=this.text(input.interventionProvided,'the support provided',input.status!=='DISMISSED');
    const nextAction=this.text(input.nextAction,'the next action',input.status==='DISMISSED');
    if(input.reviewDate&&this.date(input.reviewDate,'review date')<date)throw new ValidationError('The review date cannot precede this support session.');
    return {id:randomUUID(),date,observedLearningNeed:this.text(input.observedLearningNeed,'the observed learning need',true),baselineEvidence:this.text(input.baselineEvidence,'baseline evidence',true),interventionProvided,progressEvidence,nextAction,status:input.status,teacherId:actor.userId,teacherName:await this.person(actor),recordedAt:this.now().toISOString()};
  }
  private revision(row:SupportCase,expected:number){if(row.revision!==expected)throw new ConflictError('This support record changed. Refresh it before saving.');}
  private async persist(actor:AcademicActor,row:SupportCase,expected:number|null,action:string){
    if(!await this.d.cases.save(row,expected))throw new ConflictError('This support record changed or already exists. Refresh before saving.');
    await this.d.logs.create(SystemLog.create({schoolId:row.scope.schoolId,level:'AUDIT',category:'ACADEMICS',action,actorUserId:actor.userId,actorRole:actor.role,status:'SUCCESS',details:'Learning support record updated',metadata:{supportId:row.id,revision:row.revision}},randomUUID())).catch(()=>console.warn('[LearnerSupport] Secondary system log unavailable; support history retained.'));
    return row;
  }
  async create(actor:AcademicActor,input:CreateSupportInput){
    const resolved=await this.resolve(actor,input,true);
    const entry=await this.entry(actor,input),now=this.now().toISOString();
    const signals=detectSupportSignals(await this.evidence(resolved.scope,resolved.scope.schoolId,input.studentId),supportToday(this.now()));
    const initial=signals.find(signal=>supportCaseId({...resolved.scope,topicType:signal.latest.topicType,topicId:signal.latest.topicId})===supportCaseId(resolved.scope));
    const row:SupportCase={...resolved,id:supportCaseId(resolved.scope),origin:initial?'ASSESSMENT':'TEACHER',initialEvidence:initial?.evidence||[],status:entry.status,reviewDate:input.reviewDate||undefined,revision:1,createdAt:now,updatedAt:now,entries:[entry],homeActivities:[],parentFeedback:[],adminReviews:[]};
    return this.persist(actor,row,null,'LEARNER_SUPPORT_CREATED');
  }
  async addEntry(actor:AcademicActor,id:string,input:SupportEntryInput&{revision:number}){
    const row=await this.readable(actor,id,true);this.revision(row,input.revision);
    const entry=await this.entry(actor,input);
    return this.persist(actor,{...row,entries:[...row.entries,entry],status:entry.status,reviewDate:input.reviewDate||row.reviewDate,revision:row.revision+1,updatedAt:this.now().toISOString()},row.revision,'LEARNER_SUPPORT_SESSION');
  }
  async shareHomeActivity(actor:AcademicActor,id:string,input:{revision:number;goal:string;activity:string;resources?:string;minutes:number;checkUnderstanding:string}){
    const row=await this.readable(actor,id,true);this.revision(row,input.revision);
    if(!Number.isInteger(input.minutes)||input.minutes<1||input.minutes>30)throw new ValidationError('Choose a home activity lasting 1–30 minutes.');
    const activity={id:randomUUID(),goal:this.text(input.goal,'a home learning goal',true),activity:this.text(input.activity,'the steps to practise at home',true),resources:this.text(input.resources,'home resources'),minutes:input.minutes,checkUnderstanding:this.text(input.checkUnderstanding,'how to check understanding',true),sharedBy:actor.userId,teacherName:await this.person(actor),sharedAt:this.now().toISOString()};
    return this.persist(actor,{...row,homeActivities:[...row.homeActivities,activity],revision:row.revision+1,updatedAt:this.now().toISOString()},row.revision,'LEARNER_SUPPORT_HOME_SHARED');
  }
  async parentFeedback(actor:AcademicActor,id:string,input:{revision:number;activityId:string;attempted:boolean;note?:string}){
    if(!isSupportParent(actor))throw new ForbiddenError('Parent feedback requires a linked parent or guardian account.');
    const row=await this.readable(actor,id);this.revision(row,input.revision);
    if(!row.homeActivities.some(activity=>activity.id===input.activityId))throw new NotFoundError('Shared home activity');
    if(typeof input.attempted!=='boolean')throw new ValidationError('Choose whether you tried the activity.');
    const feedback={id:randomUUID(),activityId:input.activityId,parentId:actor.userId,parentName:await this.person(actor),attempted:input.attempted,note:this.text(input.note,'parent feedback'),at:this.now().toISOString()};
    const saved=await this.persist(actor,{...row,parentFeedback:[...row.parentFeedback,feedback],revision:row.revision+1,updatedAt:this.now().toISOString()},row.revision,'LEARNER_SUPPORT_PARENT_FEEDBACK');
    return this.parentView(saved);
  }
  async review(actor:AcademicActor,id:string,input:{revision:number;note:string}){
    if(!SUPPORT_SUPERVISORS.includes(actor.role))throw new ForbiddenError('Administrative monitoring requires a supervisory account.');
    const row=await this.readable(actor,id);this.revision(row,input.revision);
    const review={id:randomUUID(),actorId:actor.userId,actorName:await this.person(actor),note:this.text(input.note,'the monitoring note',true),at:this.now().toISOString()};
    return this.persist(actor,{...row,adminReviews:[...row.adminReviews,review],revision:row.revision+1,updatedAt:this.now().toISOString()},row.revision,'LEARNER_SUPPORT_ADMIN_REVIEW');
  }
}
