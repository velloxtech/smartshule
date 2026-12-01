import {TEACHING_WEEKDAYS, isTeachingDate} from '../../core/domain/academic/TeachingWeek';
import { createHash } from 'crypto';
import { IAcademicRepository } from '../../core/ports/repositories/IAcademicRepository';
import { ITimetableRepository } from '../../core/ports/repositories/ITimetableRepository';
import { ISchemeOfWorkRepository } from '../../core/ports/repositories/ISchemeOfWorkRepository';
import { AcademicActor, TeachingScope, TeacherAssignmentAccess, sameTerm } from '../shared/TeacherAssignmentAccess';
import { PlanningRepository } from './PlanningRepository';
import { ConflictError, ForbiddenError, ValidationError } from '../../core/domain/shared/Errors';
import { SchemeOfWorkEntry } from '../../core/domain/curriculum-plan/SchemeOfWork';
export interface SchemePacing {weeks:number;lessonsPerWeek:number}
export interface CalendarException { date:string; endDate?:string; reason:string; kind:'HOLIDAY'|'CLOSURE'|'ACTIVITY'; classRoomIds?:string[]; streamIds?:string[]; periodNumbers?:number[]; startTime?:string; endTime?:string }
export interface TermCalendar { guidedWorkflow?:boolean; startDate:string; endDate:string; teachingDays:number[]; extraTeachingDates?:string[]; exceptions:CalendarException[]; published:boolean }
export interface LessonSlot { id:string; date:string; periodNumber:number; startTime:string; endTime:string; weekNumber:number; lessonNumber:number }
const iso=(d:Date)=>d.toISOString().slice(0,10);
const day=(s:string)=>new Date(s+'T00:00:00Z');
const termKey=(s:string)=>s.replace(/-t([1-3])$/,'-$1');
export class CalendarPlanningService {
 constructor(public repository:PlanningRepository, private academic:IAcademicRepository, private timetables:ITimetableRepository, private schemes:ISchemeOfWorkRepository, public access:TeacherAssignmentAccess) {}
 key(kind:string,actor:AcademicActor,s:TeachingScope) {return [kind,actor.schoolId,s.academicYearId,termKey(s.termId || ''),...(kind==='sequence'?[s.classRoomId,s.streamId || '*']:[])].join(':');}
 async admin(actor:AcademicActor,s:TeachingScope) {if(!['SUPER_ADMIN','ADMIN','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER'].includes(actor.role))throw new ForbiddenError('Calendar and sequence configuration require an administrator.');await this.access.context(actor,s);}
 async calendar(actor:AcademicActor,s:TeachingScope) {const {term}=await this.access.context(actor,s);const config=await this.repository.get(this.key('calendar',actor,s));return config?{...config,data:{...config.data,teachingDays:[...TEACHING_WEEKDAYS],extraTeachingDates:[],startDate:term.startDate,endDate:term.endDate}}:null;}
 async saveCalendar(actor:AcademicActor,s:TeachingScope,data:TermCalendar,revision:number) {
  await this.admin(actor,s);const {term}=await this.access.context(actor,s);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(data.startDate)||!/^\d{4}-\d{2}-\d{2}$/.test(data.endDate)||!Number.isFinite(day(data.startDate).getTime())||!Number.isFinite(day(data.endDate).getTime())||iso(day(data.startDate))!==data.startDate||iso(day(data.endDate))!==data.endDate||data.startDate>data.endDate||data.startDate!==term.startDate||data.endDate!==term.endDate)throw new ValidationError('Calendar dates must match the academic term.');
  if(!Array.isArray(data.teachingDays)||data.teachingDays.length!==5||TEACHING_WEEKDAYS.some(n=>!data.teachingDays.includes(n)))throw new ValidationError('Teaching days are fixed to Monday–Friday. Record weekday changes as holidays, closures or activities.');
  if(data.extraTeachingDates?.length)throw new ValidationError('Additional teaching dates are not allowed. Saturdays and Sundays are excluded from teaching.');
  for(const e of data.exceptions){if(!e.reason.trim()||e.date<data.startDate||(e.endDate || e.date)>data.endDate||e.date>(e.endDate || e.date)||!Number.isFinite(day(e.date).getTime())||iso(day(e.date))!==e.date||(e.endDate&&(!Number.isFinite(day(e.endDate).getTime())||iso(day(e.endDate))!==e.endDate)))throw new ValidationError('Calendar exceptions require valid term dates and a reason.');const firstWeekday=day(e.date);while(!isTeachingDate(iso(firstWeekday)))firstWeekday.setUTCDate(firstWeekday.getUTCDate()+1);if(iso(firstWeekday)>(e.endDate||e.date))throw new ValidationError('Calendar activities must affect at least one weekday. Saturdays and Sundays are not teaching days.');if((e.startTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.startTime))||(e.endTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.endTime)))throw new ValidationError('Activity times must be valid hours and minutes.');if((e.startTime&&!e.endTime)||(!e.startTime&&e.endTime)||(e.startTime&&e.endTime&&e.startTime>=e.endTime))throw new ValidationError('Activity times must form a valid interval.');for(const classRoomId of e.classRoomIds || [])await this.access.assert(actor,{...s,classRoomId,streamId:undefined,learningAreaId:undefined});for(const streamId of e.streamIds || [])await this.access.assert(actor,{...s,classRoomId:undefined,streamId,learningAreaId:undefined});}
  const doc={key:this.key('calendar',actor,s),schoolId:actor.schoolId!,kind:'CALENDAR' as const,revision:revision+1,data:{...data,teachingDays:[...TEACHING_WEEKDAYS],extraTeachingDates:[],publishedBy:data.published?actor.userId:undefined}};await this.repository.save(doc,revision);return doc;
 }
 async sequence(actor:AcademicActor,s:TeachingScope){await this.access.assert(actor,s);return this.repository.get(this.key('sequence',actor,s));}
 async saveSequence(actor:AcademicActor,s:TeachingScope,data:{enabled:boolean;learningAreaIds:string[]},revision:number){await this.admin(actor,s);await this.access.assert(actor,s);if(new Set(data.learningAreaIds).size!==data.learningAreaIds.length)throw new ValidationError('A sequence cannot repeat a learning area.');for(const learningAreaId of data.learningAreaIds)await this.access.assert(actor,{...s,learningAreaId});const doc={key:this.key('sequence',actor,s),schoolId:actor.schoolId!,kind:'SEQUENCE' as const,revision:revision+1,data};await this.repository.save(doc,revision);return doc;}
 async draftSchedule(actor:AcademicActor,s:TeachingScope) {
  try { return {...await this.slots(actor,s),setupRequired:undefined as string|undefined}; }
  catch(e) {
   if (!(e instanceof ConflictError) || !/^(An administrator must publish the term calendar|Set up an active class\/stream timetable|Resolve overlapping active timetables|No eligible lessons)/.test(e.message)) throw e;
   return {slots:[] as LessonSlot[],calendarRevision:0,fingerprint:'pending-schedule',setupRequired:e.message};
  }
 }
 /** Scheme weeks are teaching intentions. They require neither a published calendar nor a timetable. */
 async schemeSchedule(actor:AcademicActor,s:TeachingScope,pacing?:SchemePacing,entries:SchemeOfWorkEntry[]=[]) {
  await this.access.assert(actor,s);
  const {term}=await this.access.context(actor,s);
  if(!pacing){
   // Keep existing dated schemes readable; an available timetable is only an initial suggestion.
   try{const suggested=await this.slots(actor,s);if(entries.filter(entry=>!entry.archivedAt).every(entry=>suggested.slots.some(slot=>slot.weekNumber===entry.weekNumber&&slot.lessonNumber===entry.lessonNumber)))return {...suggested,pacing:undefined as SchemePacing|undefined,setupRequired:undefined as string|undefined};}
   catch(e){if(!(e instanceof ConflictError))throw e;}
  }
  const active=entries.filter(entry=>!entry.archivedAt);
  const first=day(term.startDate);first.setUTCDate(first.getUTCDate()-((first.getUTCDay()+6)%7));
  const termWeeks=Math.max(1,Math.floor((day(term.endDate).getTime()-first.getTime())/604800000)+1);
  const selected=pacing||{weeks:Math.max(termWeeks,...active.map(entry=>entry.weekNumber)),lessonsPerWeek:Math.max(5,...active.map(entry=>entry.lessonNumber))};
  if(!Number.isSafeInteger(selected.weeks)||selected.weeks<1||selected.weeks>52||!Number.isSafeInteger(selected.lessonsPerWeek)||selected.lessonsPerWeek<1||selected.lessonsPerWeek>50)throw new ValidationError('Choose 1–52 planning weeks and 1–50 lessons per week.');
  if(active.some(entry=>entry.weekNumber>selected.weeks||entry.lessonNumber>selected.lessonsPerWeek))throw new ConflictError('The planning grid must retain all existing scheme lessons. Increase its weeks or lessons per week.');
  const slots:LessonSlot[]=[];
  for(let week=1;week<=selected.weeks;week++)for(let lesson=1;lesson<=selected.lessonsPerWeek;lesson++){
   const existing=active.find(entry=>entry.weekNumber===week&&entry.lessonNumber===lesson);
   slots.push({id:existing?.slotId||`scheme:w${week}:l${lesson}`,weekNumber:week,lessonNumber:lesson,periodNumber:lesson,date:existing?.scheduledDate||'',startTime:existing?.scheduledStartTime||'',endTime:existing?.scheduledEndTime||''});
  }
  return {slots,pacing:selected,calendarRevision:0,fingerprint:`scheme:${selected.weeks}:${selected.lessonsPerWeek}`,setupRequired:undefined as string|undefined};
 }
 async lessonSuggestions(actor:AcademicActor,s:TeachingScope){
  try{return {...await this.slots(actor,s,true,false),timetableHint:undefined as string|undefined};}
  catch(error){if(!(error instanceof ConflictError))throw error;return {slots:[] as LessonSlot[],calendarRevision:0,fingerprint:'manual-lesson-planning',timetableHint:'No matching timetable suggestions are available. Enter the lesson date, time and duration yourself.'};}
 }
 async slots(actor:AcademicActor,s:TeachingScope,checkAccess=true,requirePublishedCalendar=true) {
  if(checkAccess)await this.access.assert(actor,s);
  const {term}=await this.access.context(actor,s);
  const config=await this.repository.get(this.key('calendar',actor,s));
  if(requirePublishedCalendar&&!config?.data.published)throw new ConflictError('An administrator must publish the term calendar before planning.');
  const calendar={exceptions:[],...config?.data,teachingDays:[...TEACHING_WEEKDAYS],extraTeachingDates:[],startDate:term.startDate,endDate:term.endDate} as TermCalendar;
  const all=(await this.timetables.findByClass(s.classRoomId!)).filter(t=>t.schoolId===actor.schoolId&&t.academicYearId===s.academicYearId&&sameTerm(t.termId,s.termId!)&&t.isActive);
  const exact=all.filter(t=>(t.streamId || '')===(s.streamId || ''));
  const candidates=exact.length?exact:all.filter(t=>!t.streamId);
  if(candidates.length!==1)throw new ConflictError(candidates.length?'Resolve overlapping active timetables before planning.':'Set up an active class/stream timetable for this term.');
  const timetable=candidates[0];
  const days=['SUNDAY','MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'];
  const anchor=day(term.startDate);anchor.setUTCDate(anchor.getUTCDate()-((anchor.getUTCDay()+6)%7));
  const result:LessonSlot[]=[];const weekCounts=new Map<number,number>();
  for(let d=day(calendar.startDate);iso(d)<=calendar.endDate;d.setUTCDate(d.getUTCDate()+1)){
   const date=iso(d);if(!isTeachingDate(date))continue;
   const recurring=timetable.slots.filter(p=>!p.isBreak&&!p.isLunch&&p.learningAreaId===s.learningAreaId&&String(p.dayOfWeek).toUpperCase()===days[d.getUTCDay()]&&timetable.days?.find(x=>(x.dayOfWeek || x.key)?.toUpperCase()===days[d.getUTCDay()])?.isEnabled!==false).sort((a,b)=>a.periodNumber-b.periodNumber);
   const seen=new Set<number>();
   for(const p of recurring){if(seen.has(p.periodNumber))throw new ConflictError('Timetable contains duplicate teaching periods.');seen.add(p.periodNumber);
    if(calendar.exceptions.some(e=>date>=e.date&&date<=(e.endDate || e.date)&&(!e.classRoomIds?.length||e.classRoomIds.includes(s.classRoomId!))&&(!e.streamIds?.length||e.streamIds.includes(s.streamId || ''))&&(!e.periodNumbers?.length||e.periodNumbers.includes(p.periodNumber))&&(!e.startTime || (p.startTime<e.endTime!&&p.endTime>e.startTime))))continue;
    const weekNumber=Math.floor((d.getTime()-anchor.getTime())/604800000)+1;const lessonNumber=(weekCounts.get(weekNumber)||0)+1;weekCounts.set(weekNumber,lessonNumber);result.push({id:`${date}:p${p.periodNumber}`,date,periodNumber:p.periodNumber,startTime:p.startTime,endTime:p.endTime,weekNumber,lessonNumber});
   }
  }
  if(!result.length)throw new ConflictError('No eligible lessons: assign this learning area to teaching periods in the timetable.');
  return {slots:result,calendarRevision:config?.revision||0,fingerprint:createHash('sha256').update(JSON.stringify([config?.revision||0,term.startDate,term.endDate,timetable.toJSON()])).digest('hex')};
 }
 validate(entries:any[],slots:LessonSlot[],complete=false){entries=entries.filter(e=>!e.archivedAt);const ids=new Set<string>();const valid=new Map(slots.map(s=>[s.id,s]));const conflicts:any[]=[];for(const e of entries){const slot=valid.get(e.slotId);if(!slot)conflicts.push({entryId:e.id,slotId:e.slotId,reason:'Slot cancelled, moved, or not linked; reschedule this entry.'});else if(e.weekNumber!==slot.weekNumber || e.lessonNumber!==slot.lessonNumber || e.scheduledDate && e.scheduledDate!==slot.date || e.scheduledStartTime && e.scheduledStartTime!==slot.startTime || e.scheduledEndTime && e.scheduledEndTime!==slot.endTime)conflicts.push({entryId:e.id,slotId:e.slotId,reason:'Timetable or lesson numbering changed; reschedule this entry.'});else if(ids.has(e.slotId))conflicts.push({entryId:e.id,slotId:e.slotId,reason:'Duplicate lesson slot.'});else if(complete&&(!e.strandTitle?.trim()||!e.subStrandTitle?.trim()||!e.specificLearningOutcomes?.some((x:string)=>x.trim())||!e.learningExperiences?.some((x:string)=>x.trim())||!e.assessmentMethods?.some((x:string)=>x.trim())))conflicts.push({entryId:e.id,slotId:e.slotId,reason:'Lesson content is incomplete.'});ids.add(e.slotId);}
  const missing=slots.filter(s=>!ids.has(s.id));return {required:slots.length,filled:entries.filter(e=>valid.has(e.slotId)).length,missing,conflicts,complete:entries.length===slots.length&&!missing.length&&!conflicts.length};
 }
 async assertUnlocked(actor:AcademicActor,s:TeachingScope){
  if(actor.role!=='TEACHER')return;
  const seq=await this.repository.get(this.key('sequence',actor,s));if(!seq?.data.enabled)return;
  const index=seq.data.learningAreaIds.indexOf(s.learningAreaId);
  if(index<0)throw new ConflictError('This learning area is not in the configured planning sequence.');if(index===0)return;
  const previous=seq.data.learningAreaIds[index-1];
  const schemes=await this.schemes.findAll({classRoomId:s.classRoomId,academicYearId:s.academicYearId});
  const applicable=schemes.filter(row=>row.learningAreaId===previous&&sameTerm(row.termId,s.termId!)&&(row.streamId||'')===(s.streamId||''));
  const complete=applicable.some(row=>{
   if(!['SUBMITTED','APPROVED'].includes(row.status))return false;
   const selected=row.planningState?.approvedEntryIds?row.entries.filter(entry=>row.planningState!.approvedEntryIds!.includes(entry.id)||(row.status==='SUBMITTED'&&row.planningState!.submittedEntryIds?.includes(entry.id))):row.entries;
   return selected.some(entry=>!entry.archivedAt)&&selected.filter(entry=>!entry.archivedAt).every(entry=>entry.strandTitle?.trim()&&entry.subStrandTitle?.trim()&&entry.specificLearningOutcomes?.some(value=>value.trim())&&entry.learningExperiences?.some(value=>value.trim())&&entry.assessmentMethods?.some(value=>value.trim()));
  });
  if(!complete)throw new ConflictError('Learning-area sequence: complete and submit the preceding learning area’s scheme lessons. The administrator can change this optional sequence.');
 }
 async inspect(actor:AcademicActor,s:TeachingScope,entries:any[]=[],pacing?:SchemePacing){const scheduled=await this.schemeSchedule(actor,s,pacing,entries);let lockReason:string|undefined;try{await this.assertUnlocked(actor,s);}catch(e:any){lockReason=e.message;}return {...scheduled,...this.validate(entries,scheduled.slots,true),locked:Boolean(lockReason),lockReason};}
}
