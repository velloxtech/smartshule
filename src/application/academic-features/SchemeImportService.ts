import {ILessonPlanRepository} from '../../core/ports/repositories/ISchemeOfWorkRepository';
import {AcademicSchemeReplacement} from './AcademicRepository';
import { createHash,randomUUID } from 'crypto';
import { Worker } from 'worker_threads';
import path from 'path';
import { AcademicAccessService, ACADEMIC_STAFF, ACADEMIC_MANAGERS, assessmentFingerprint } from './AcademicAccessService';
import { AcademicActor, TeachingScope } from '../shared/TeacherAssignmentAccess';
import { CalendarPlanningService } from '../planning/CalendarPlanningService';
import { ICBCAssessmentRepository } from '../../core/ports/repositories/ICbcAssessmentRepository';
import { IAcademicRepository } from '../../core/ports/repositories/IAcademicRepository';
import { ISchemeOfWorkRepository } from '../../core/ports/repositories/ISchemeOfWorkRepository';
import { SchemeOfWork,SchemeOfWorkEntry,SchemeStatus,TermAllocation } from '../../core/domain/curriculum-plan/SchemeOfWork';
import { ConflictError,ForbiddenError,NotFoundError,ValidationError } from '../../core/domain/shared/Errors';
import type { ExtractedSchemeDocument } from './SchemeDocumentParser';
import { GeminiService } from '../../infrastructure/services/GeminiService';

export interface ImportLesson {sourceRow:number;termNumber:number|null;weekNumber:number;lessonNumber:number;strand:string;subStrand:string;specificLearningOutcomes:string[];keyInquiryQuestions:string[];learningExperiences:string[];learningResources:string[];assessmentMethods:string[];reflection?:string;sourceExtras:Record<string,string>}
export interface ImportConflictChoice {mode:'NEW_DRAFT'|'MERGE_AS_NEW_DRAFT'|'REPLACE_DRAFT';schemeId?:string;expectedFingerprint?:string;selectedEntryIds?:string[]}
export interface ImportScope {academicYearId:string;classRoomId:string;streamId?:string;learningAreaId:string}
const normalize=(value:string)=>value.trim().toLowerCase().replace(/[^a-z0-9]/g,'');
const curriculumKey=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const termNumber=(value:string):number|null=>{const match=value.trim().match(/^(?:term[\s:._-]*)?(1|2|3|one|two|three|i|ii|iii)$/i)||value.match(/\bterm\s*(one|two|three|[123]|iii|ii|i)\b/i);return match?({one:1,two:2,three:3,i:1,ii:2,iii:3} as any)[match[1].toLowerCase()]||Number(match[1]):null;};
const array=(value:string)=>value.split(/\n|\s*;\s*/).map(v=>v.trim()).filter(Boolean);
const aliases:Record<string,string[]>={termNumber:['term','termnumber'],weekNumber:['week','weeknumber'],lessonNumber:['lesson','lessonnumber','period'],strand:['strand','strandtitle','strandid'],subStrand:['substrand','substrandtitle','substrandid'],specificLearningOutcomes:['specificlearningoutcomes','learningoutcomes','specificlearningoutcome','outcomes'],keyInquiryQuestions:['keyinquiryquestions','inquiryquestions'],learningExperiences:['learningexperiences','learningactivities','activities'],learningResources:['learningresources','resources'],assessmentMethods:['assessmentmethods','assessmentmethod','assessment'],reflection:['reflection','remarks']};
export const SCHEME_IMPORT_COLUMNS=Object.keys(aliases);
export function mapSchemeTables(document:ExtractedSchemeDocument,mapping:Record<string,string>={}):ImportLesson[]{
 const result:ImportLesson[]=[];let rowNumber=0;
 for(const table of document.tables){let headers:string[]=[];let sectionTerm=termNumber(table.label);
  for(const row of table.rows){rowNumber++;
   if(row.filter(Boolean).length===1&&termNumber(row.find(Boolean)||'')){sectionTerm=termNumber(row.find(Boolean)||'');continue;}
   const normalized=row.map(normalize);
   if(normalized.some((v,i)=>aliases.strand.includes(v)||mapping.strand===row[i])&&normalized.some((v,i)=>aliases.subStrand.includes(v)||mapping.subStrand===row[i])){headers=row;continue;}
   if(!headers.length){if(row.some(Boolean))continue;}
   else{
    const item:any={sourceRow:rowNumber,sourceExtras:{}};
    for(let index=0;index<row.length;index++){const header=headers[index]||`Column ${index+1}`;const key=Object.keys(aliases).find(key=>mapping[key]?mapping[key]===header:aliases[key].includes(normalize(header)));if(key){if(item[key]!==undefined)throw new ValidationError(`Two columns map to ${key}; correct the mapping.`);item[key]=row[index];}else if(row[index])item.sourceExtras[header]=row[index];}
    result.push({sourceRow:rowNumber,termNumber:termNumber(item.termNumber||'')||sectionTerm,weekNumber:/^\d+$/.test(item.weekNumber||'')?Number(item.weekNumber):0,lessonNumber:/^\d+$/.test(item.lessonNumber||'')?Number(item.lessonNumber):0,strand:item.strand||'',subStrand:item.subStrand||'',specificLearningOutcomes:array(item.specificLearningOutcomes||''),keyInquiryQuestions:array(item.keyInquiryQuestions||''),learningExperiences:array(item.learningExperiences||''),learningResources:array(item.learningResources||''),assessmentMethods:array(item.assessmentMethods||''),reflection:item.reflection,sourceExtras:item.sourceExtras});
   }
  }
 }
 if(!result.length)throw new ValidationError('No lesson rows were found. Use columns for Strand and Sub-strand, or correct the document headers.');
 return result;
}
/** Give rows without positions a provisional five-lesson weekly pace until the real timetable is available. */
export function assignProvisionalWeeklyPacing(rows:ImportLesson[]):{rows:ImportLesson[];assigned:number}{
 const reserved=new Map<string,Set<string>>();
 const groupKey=(row:ImportLesson)=>String(row.termNumber??'unassigned');
 for(const row of rows)if(row.weekNumber>0&&row.lessonNumber>0){const key=groupKey(row);if(!reserved.has(key))reserved.set(key,new Set());reserved.get(key)!.add(`${row.weekNumber}:${row.lessonNumber}`);}
 const cursors=new Map<string,number>();let assigned=0;
 return {rows:rows.map(row=>{
  if(row.weekNumber>0&&row.lessonNumber>0)return row;
  const key=groupKey(row),occupied=reserved.get(key)||new Set<string>();let index=Math.max(cursors.get(key)||0,row.weekNumber>0?(row.weekNumber-1)*5:0);let week=0,lesson=0;
  for(;index<52*5;index++){
   week=Math.floor(index/5)+1;
   lesson=row.lessonNumber>=1&&row.lessonNumber<=5?row.lessonNumber:index%5+1;
   if(!occupied.has(`${week}:${lesson}`))break;
  }
  if(index>=52*5)throw new ValidationError('The provisional pace exceeds 52 weeks. Add explicit week and lesson positions.');
  occupied.add(`${week}:${lesson}`);reserved.set(key,occupied);cursors.set(key,(week-1)*5+lesson);assigned++;
  return {...row,weekNumber:week,lessonNumber:lesson};
 }),assigned};
}
let activeExtractions=0;
export async function extractSchemeOffThread(name:string,bytes:Buffer):Promise<ExtractedSchemeDocument>{
 if(activeExtractions>=2)throw new ConflictError('Two documents are currently being analysed. Retry shortly; your source file is retained.');
 activeExtractions++;
 const extension=__filename.endsWith('.ts')?'.ts':'.js';
 try{return await new Promise<ExtractedSchemeDocument>((resolve,reject)=>{
  const worker=new Worker(`const {parentPort,workerData}=require('worker_threads');try{const {extractSchemeDocument}=require(workerData.module);parentPort.postMessage({data:extractSchemeDocument(workerData.name,Buffer.from(workerData.bytes))});}catch(error){parentPort.postMessage({error:error.message});}`,{eval:true,execArgv:extension==='.ts'?['-r','ts-node/register/transpile-only']:[],workerData:{module:path.join(__dirname,'SchemeDocumentParser'+extension),name,bytes},resourceLimits:{maxOldGenerationSizeMb:128,maxYoungGenerationSizeMb:16}});
  const timer=setTimeout(()=>{void worker.terminate();reject(new ValidationError('Document extraction exceeded the time limit. Reduce the document size and retry.'));},15000);
  worker.once('message',message=>{clearTimeout(timer);void worker.terminate();if(message.error)reject(new ValidationError(message.error));else resolve(message.data);});worker.once('error',error=>{clearTimeout(timer);reject(new ValidationError('Document extraction failed: '+(error instanceof Error?error.message:'Unknown extraction failure')));});worker.once('exit',code=>{if(code!==0){clearTimeout(timer);reject(new ValidationError('Document extraction could not complete.'));}});
 });}finally{activeExtractions--;}
}
export class SchemeImportService {
 constructor(private access:AcademicAccessService,private planning:CalendarPlanningService,private academic:IAcademicRepository,private curriculum:ICBCAssessmentRepository,private schemes:ISchemeOfWorkRepository,private lessons:ILessonPlanRepository,private gemini:GeminiService=new GeminiService()){}
 async authorize(actor:AcademicActor,scope:ImportScope){
  if(!ACADEMIC_STAFF.includes(actor.role))throw new ForbiddenError('Scheme import requires authorized academic staff.');
  const year=await this.academic.findYearById(scope.academicYearId);if(!year||year.schoolId!==actor.schoolId)throw new ForbiddenError('Academic year access denied.');
  const terms=await this.academic.findTermsByYear(year.id);const selected=terms.find(term=>term.isCurrent)||terms.sort((a,b)=>a.termNumber-b.termNumber)[0];
  if(!selected)throw new ValidationError('Configure the academic year terms before importing a scheme.');
  await this.planning.access.assertSubjectTeaching(actor,{...scope,termId:selected.id});
 }
 async session(actor:AcademicActor,id:string){const session=await this.access.repository.get(actor.schoolId!,'import:'+id);if(!session||session.kind!=='IMPORT')throw new NotFoundError('Import',id);if(session.data.ownerId!==actor.userId&&!ACADEMIC_MANAGERS.includes(actor.role))throw new ForbiddenError('Another teacher owns this import.');await this.authorize(actor,session.data.scope);return session;}
 async createFromUpload(actor:AcademicActor,name:string,base64:string,scope:ImportScope,mapping:Record<string,string>={}){
  await this.authorize(actor,scope);
  if(!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)||base64.length%4!==0)throw new ValidationError('Invalid base64 document.');
  const bytes=Buffer.from(base64,'base64');
  if(!bytes.length||bytes.length>15*1024*1024)throw new ValidationError('The source document must be between 1 byte and 15 MB.');
  const extension=path.extname(name).toLowerCase();
  if(!['.pdf','.docx','.xlsx','.csv'].includes(extension))throw new ValidationError('Use a PDF, DOCX, XLSX or CSV source document.');
  if(!this.gemini.isConfigured())throw new ValidationError('Gemini scheme scanning is not configured. Set GEMINI_API_KEY in the server environment before importing.');
  if(extension==='.pdf'&&bytes.length>14*1024*1024)throw new ValidationError('PDFs sent to Gemini must be 14 MB or smaller. Split this PDF and retry.');
  if(extension==='.pdf'&&bytes.subarray(0,5).toString()!=='%PDF-')throw new ValidationError('The file contents do not match the PDF extension.');
  if(['.docx','.xlsx'].includes(extension)&&!bytes.subarray(0,4).equals(Buffer.from([80,75,3,4])))throw new ValidationError('The file contents do not match the Office document extension.');
  if(extension==='.csv'&&(bytes.includes(0)||bytes.toString('utf8').includes('\ufffd')))throw new ValidationError('CSV must be valid UTF-8 text.');
  const sha256=createHash('sha256').update(bytes).digest('hex');
  const id=createHash('sha256').update(JSON.stringify([actor.schoolId,actor.userId,sha256,scope.academicYearId,scope.classRoomId,scope.streamId||'',scope.learningAreaId])).digest('hex');
  const existing=await this.access.repository.get(actor.schoolId!,'import:'+id);if(existing)return {...existing,validation:await this.validate(actor,scope,existing.data.rows,existing.data.committedSourceRows||[])};
  const mimeType=extension==='.pdf'?'application/pdf':extension==='.docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':extension==='.xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv';
  const source=extension==='.pdf'
   ?await this.gemini.scanSchemeDocument({name,mimeType,bytes})
   :await this.gemini.scanSchemeDocument({name,mimeType,extractedText:(await extractSchemeOffThread(name,bytes)).text});
  let rows:ImportLesson[]=[];try{const pacing=assignProvisionalWeeklyPacing(mapSchemeTables(source,mapping));rows=pacing.rows;if(pacing.assigned)source.warnings.push(`${pacing.assigned} lesson(s) without complete week/lesson positions were provisionally paced at five lessons per week. Adjust the draft if your school uses four lessons per week.`);}catch(error){if(!(error instanceof ValidationError))throw error;source.warnings.push(error.message);}
  const detected={academicYears:[...new Set(source.text.match(/\b20\d{2}\b/g)||[])],grades:[...new Set([...source.text.matchAll(/\b(?:grade\s*[1-9]|pp\s*[12])\b/gi)].map(match=>match[0]))],learningAreas:(await this.academic.findAllLearningAreas({schoolId:actor.schoolId})).filter(area=>source.text.toLowerCase().includes(area.name.toLowerCase())).map(area=>({id:area.id,name:area.name})),termNumbers:[...new Set(rows.map(row=>row.termNumber).filter(Boolean))]};
  const document={id:'import:'+id,schoolId:actor.schoolId!,kind:'IMPORT' as const,revision:1,data:{ownerId:actor.userId,fileName:path.basename(name).replace(/[\r\n\x00-\x1f]/g,'').slice(0,160),fileSha256:sha256,scope,source,detected,rows,mapping,status:'PREVIEW',createdAt:new Date().toISOString(),schemeIds:[]}};
  try{await this.access.save(actor,document,0,'SCHEME_IMPORT_PREVIEW_CREATED',{fileName:document.data.fileName,fileSha256:sha256,rowCount:rows.length});}catch(error){if(error instanceof ConflictError){const concurrent=await this.access.repository.get(actor.schoolId!,document.id);if(concurrent)return {...concurrent,validation:await this.validate(actor,scope,concurrent.data.rows,concurrent.data.committedSourceRows||[])};}throw error;}
  return {...document,validation:await this.validate(actor,scope,rows)};
 }
 async update(actor:AcademicActor,id:string,revision:number,rows:ImportLesson[],mapping?:Record<string,string>){
  const session=await this.session(actor,id);if(session.data.status==='COMMITTED')throw new ConflictError('This import has already generated drafts. Edit those drafts in Schemes of Work.');
  const updated=assignProvisionalWeeklyPacing(mapping?mapSchemeTables(session.data.source,mapping):rows).rows;
  const committed=new Set((session.data.committedSourceRows||[]).map(String));for(const sourceRow of committed){const prior=session.data.rows.find((row:ImportLesson)=>String(row.sourceRow)===sourceRow);const next=updated.find((row:ImportLesson)=>String(row.sourceRow)===sourceRow);if(!prior||!next||JSON.stringify(prior)!==JSON.stringify(next))throw new ConflictError(`Source row ${sourceRow} already has a saved scheme draft. Edit that lesson in Schemes of Work instead.`);}
  const next={...session,revision:revision+1,data:{...session.data,rows:updated,mapping:mapping||session.data.mapping}};
  await this.access.save(actor,next,revision,'SCHEME_IMPORT_PREVIEW_SAVED',{rowCount:updated.length});return {...next,validation:await this.validate(actor,session.data.scope,updated,session.data.committedSourceRows||[])};
 }
 async validate(actor:AcademicActor,scope:ImportScope,rows:ImportLesson[],committedSourceRows:string[]=[]){
  await this.authorize(actor,scope);
  const classroom=await this.academic.findClassById(scope.classRoomId);
  const strands=await this.curriculum.findStrandsByLearningArea(scope.learningAreaId,classroom!.gradeLevel);
  const subs=(await Promise.all(strands.map(s=>this.curriculum.findSubStrandsByStrand(s.id)))).flat();
  const strandIndex=new Map<string,typeof strands>();const subIndex=new Map<string,typeof subs>();
  for(const strand of strands)for(const value of [strand.code,strand.title]){const key=curriculumKey(value);strandIndex.set(key,[...(strandIndex.get(key)||[]).filter(item=>item.id!==strand.id),strand]);}
  for(const sub of subs)for(const value of [sub.code,sub.title]){const key=sub.strandId+':'+curriculumKey(value);subIndex.set(key,[...(subIndex.get(key)||[]).filter(item=>item.id!==sub.id),sub]);}
  const outcomeIndex=new Map(subs.map(sub=>[sub.id,new Set(sub.specificLearningOutcomes.map(curriculumKey))]));
  const terms=await this.academic.findTermsByYear(scope.academicYearId);const issues:{row:number;field:string;message:string}[]=[];const seen=new Set<string>();const rowIssues=new Map<number,Array<{field:string;message:string;curriculumPending?:boolean}>>();const committed=new Set(committedSourceRows.map(String));
  const mapped:SchemeOfWorkEntry[]=[];if(!rows.length)issues.push({row:0,field:'mapping',message:'Map the source columns to extract at least one lesson.'});
  for(const row of rows){
   const strandCandidates=strandIndex.get(curriculumKey(row.strand))||[];
   const strand=strands.find(s=>s.id===row.strand.trim())||(strandCandidates.length===1?strandCandidates[0]:undefined);
   const subCandidates=subIndex.get(strand?.id+':'+curriculumKey(row.subStrand))||[];
   const sub=subs.find(s=>s.strandId===strand?.id&&s.id===row.subStrand.trim())||(subCandidates.length===1?subCandidates[0]:undefined);
   const issue=(field:string,message:string,curriculumPending=false)=>{issues.push({row:row.sourceRow,field,message});const list=rowIssues.get(row.sourceRow)||[];list.push({field,message,curriculumPending});rowIssues.set(row.sourceRow,list);};
   if(!row.termNumber||!terms.some(t=>t.termNumber===row.termNumber))issue('termNumber','Confirm the term boundary and configure the selected academic year term.');
   if(!Number.isSafeInteger(row.weekNumber)||row.weekNumber<1||row.weekNumber>52)issue('weekNumber','Choose a week from 1 to 52.');
   if(!Number.isSafeInteger(row.lessonNumber)||row.lessonNumber<1||row.lessonNumber>50)issue('lessonNumber','Choose a lesson from 1 to 50.');
   const key=[row.termNumber,row.weekNumber,row.lessonNumber].join(':');if(seen.has(key))issue('lessonNumber','Duplicate term/week/lesson position.');seen.add(key);
   if(!strand)issue('strand',strandCandidates.length>1?'Ambiguous strand name. Select its exact curriculum ID.':'This strand is not in the school curriculum yet. It will stay staged until the curriculum is reviewed and added.',true);
   if(!sub)issue('subStrand',subCandidates.length>1?'Ambiguous sub-strand name. Select its exact curriculum ID.':'This sub-strand is not under the selected published strand yet. It will stay staged until the curriculum is reviewed and added.',true);
   if(!row.specificLearningOutcomes.length)issue('specificLearningOutcomes','Provide a learning outcome.');
   if(sub&&row.specificLearningOutcomes.some(outcome=>!outcomeIndex.get(sub.id)!.has(curriculumKey(outcome))))issue('specificLearningOutcomes','These outcomes are not published under this sub-strand yet. Keep this lesson staged until the curriculum is reviewed and updated.',true);
   if(!row.learningExperiences.length)issue('learningExperiences','Provide learning experiences.');
   if(!row.assessmentMethods.length)issue('assessmentMethods','Provide assessment methods.');
   mapped.push({id:randomUUID(),weekNumber:row.weekNumber,lessonNumber:row.lessonNumber,strandId:strand?.id,strandTitle:strand?.title||row.strand,subStrandId:sub?.id,subStrandTitle:sub?.title||row.subStrand,specificLearningOutcomes:row.specificLearningOutcomes,keyInquiryQuestions:row.keyInquiryQuestions,learningExperiences:row.learningExperiences,learningResources:row.learningResources,assessmentMethods:row.assessmentMethods,reflection:row.reflection,sourceExtras:row.sourceExtras});
  }
  const unresolvedCurriculum=rows.filter(row=>!committed.has(String(row.sourceRow))&&(rowIssues.get(row.sourceRow)||[]).some(item=>item.curriculumPending)).map(row=>({sourceRow:row.sourceRow,strand:row.strand,subStrand:row.subStrand,outcomes:row.specificLearningOutcomes,issues:(rowIssues.get(row.sourceRow)||[]).filter(item=>item.curriculumPending)}));
  const readyRows=rows.filter(row=>!committed.has(String(row.sourceRow))&&!(rowIssues.get(row.sourceRow)||[]).length&&!unresolvedCurriculum.some(item=>item.sourceRow===row.sourceRow));
  const schedules:any[]=[];
  for(const number of [...new Set(readyRows.map(r=>r.termNumber).filter((n):n is number=>n!==null))]){
   const term=terms.find(t=>t.termNumber===number);if(!term)continue;
   const selectedScope={...scope,termId:term.id};await this.planning.access.assertSubjectTeaching(actor,selectedScope);
   const schedule=await this.planning.draftSchedule(actor,selectedScope);
   const count=readyRows.filter(r=>r.termNumber===number).length;
   const existing=await this.schemes.findAll({...scope,termId:term.id});
   const scopedExisting=existing.filter(s=>(s.streamId||'')===(scope.streamId||''));const coveragePlan=scopedExisting.find(s=>s.planningState?.allocations?.length);const uploadedBySub=new Map<string,number>();for(const row of readyRows.filter(r=>r.termNumber===number)){const entry=mapped[rows.indexOf(row)];if(entry?.subStrandId)uploadedBySub.set(entry.subStrandId,(uploadedBySub.get(entry.subStrandId)||0)+1);}
   const plannedBySub=new Map<string,number>((coveragePlan?.planningState?.allocations||[]).map((allocation:any)=>[allocation.subStrandId,allocation.lessons]));const coverageChecks=[...new Set([...plannedBySub.keys(),...uploadedBySub.keys()])].map(subStrandId=>{const sub=subs.find(item=>item.id===subStrandId);const plannedLessons=plannedBySub.get(subStrandId);const uploadedLessons=uploadedBySub.get(subStrandId)||0;return {subStrandId,strandTitle:strands.find(item=>item.id===sub?.strandId)?.title||'',subStrandTitle:sub?.title||'',plannedLessons,uploadedLessons,matches:plannedLessons===undefined?undefined:plannedLessons===uploadedLessons};});
   schedules.push({termNumber:number,termId:term.id,lessons:count,availablePeriods:schedule.slots.length,setupRequired:schedule.setupRequired,insufficient:!schedule.setupRequired&&count>schedule.slots.length,excessPeriods:Math.max(0,schedule.slots.length-count),fingerprint:schedule.fingerprint,slots:schedule.slots,coveragePlanId:coveragePlan?.id,coverageChecks,existing:scopedExisting.map(s=>({id:s.id,title:s.title,status:s.status,teacherId:s.teacherId,fingerprint:assessmentFingerprint(s.toJSON()),entries:s.entries.map(entry=>({id:entry.id,weekNumber:entry.weekNumber,lessonNumber:entry.lessonNumber,subStrandTitle:entry.subStrandTitle}))}))});
  }
  const dictionary=strands.map(s=>({id:s.id,title:s.title,subStrands:subs.filter(sub=>sub.strandId===s.id).map(sub=>({id:sub.id,title:sub.title,outcomes:sub.specificLearningOutcomes}))}));
  return {issues,unresolvedCurriculum,readyRows:readyRows.map(row=>row.sourceRow),readyCount:readyRows.length,committedCount:committed.size,schedules,canSaveDraft:readyRows.length>0,canAlign:readyRows.length>0&&schedules.every(s=>!s.setupRequired&&!s.insufficient),dictionary,mapped};
 }
 async get(actor:AcademicActor,id:string){const session=await this.session(actor,id);return {...session,validation:await this.validate(actor,session.data.scope,session.data.rows,session.data.committedSourceRows||[])};}
 async suggestRepairs(actor:AcademicActor,id:string){
  const session=await this.session(actor,id);const validation=await this.validate(actor,session.data.scope,session.data.rows,session.data.committedSourceRows||[]);if(!validation.issues.length)return [];
  const issueRows=new Set(validation.issues.map(issue=>issue.row));const rows=session.data.rows.filter((row:ImportLesson)=>issueRows.has(row.sourceRow)).slice(0,100);
  const terms=await this.academic.findTermsByYear(session.data.scope.academicYearId);
  const curriculum=validation.dictionary.flatMap((strand:any)=>strand.subStrands.map((sub:any)=>({strandId:strand.id,strand:strand.title,subStrandId:sub.id,subStrand:sub.title,outcomes:sub.outcomes.slice(0,30)}))).slice(0,500);
  let generated:any[]=[];let geminiError:unknown;try{generated=await this.gemini.suggestSchemeImportRepairs({documentName:String(session.data.fileName||''),sourceText:String(session.data.source?.text||'').slice(0,30000),rows,issues:validation.issues.slice(0,300),terms:terms.map(term=>({termNumber:term.termNumber,name:term.name})),curriculum});}catch(error){geminiError=error;}
  const rowIndex=new Map(session.data.rows.map((row:ImportLesson)=>[row.sourceRow,row]));const validTerms=new Set(terms.map(term=>term.termNumber));const issueKeys=new Set(validation.issues.map(issue=>`${issue.row}:${issue.field}`));const result=new Map<string,any>();
  const fieldName=(value:string)=>{const key=String(value).toLowerCase().replace(/[^a-z]/g,'');return ({term:'termNumber',termno:'termNumber',termnumber:'termNumber',strand:'strand',substrand:'subStrand',assessment:'assessmentMethods',assessmentmethod:'assessmentMethods',assessmentmethods:'assessmentMethods'} as any)[key] as string|undefined;};
  const termFrom=(value:string)=>{const normalized=String(value).replace(/[_-]+/g,' ');const match=normalized.match(/\bterm\s*(1|2|3|one|two|three|i{1,3})\b/i);return match?termNumber(match[0]):null;};
  const add=(sourceRow:number,field:string,value:string,reason:string,confidence:'high'|'medium'|'low')=>{if(issueKeys.has(`${sourceRow}:${field}`)&&String(value).trim())result.set(`${sourceRow}:${field}`,{sourceRow,field,value:String(value),reason,confidence});};
  for(const raw of generated){const field=fieldName(raw.field);const row=rowIndex.get(Number(raw.sourceRow)) as ImportLesson|undefined;if(!row||!field||!issueKeys.has(`${row.sourceRow}:${field}`))continue;let value=String(raw.value??'').trim();
   if(field==='termNumber'){const parsed=termFrom(value)||Number(value);if(validTerms.has(parsed))value=String(parsed);else continue;}
   if(field==='subStrand'){const exact=curriculum.filter(item=>item.subStrandId===value||item.subStrand.toLowerCase()===value.toLowerCase());if(exact.length===1)value=exact[0].subStrandId;else continue;}
   if(field==='strand'){const exact=validation.dictionary.filter((item:any)=>item.id===value||item.title.toLowerCase()===value.toLowerCase());if(exact.length===1)value=exact[0].id;else continue;}
   if(field==='assessmentMethods'&&value.length>500)continue;
   const confidence=['high','medium','low'].includes(raw.confidence)?raw.confidence:'medium';add(row.sourceRow,field,value,String(raw.reason||'Gemini suggestion; review before applying.'),confidence);
  }
  const fileName=String(session.data.fileName||'');const sourceText=String(session.data.source?.text||'');const namedTerm=termFrom(fileName);const observedTerms=[...new Set((sourceText.match(/\bterm\s*(?:1|2|3|one|two|three|i{1,3})\b/gi)||[]).map(termFrom).filter((value):value is number=>Boolean(value)))];const inferredTerm=namedTerm&&validTerms.has(namedTerm)?namedTerm:observedTerms.length===1&&validTerms.has(observedTerms[0])?observedTerms[0]:null;
  for(const issue of validation.issues){if(result.has(`${issue.row}:${issue.field}`))continue;const row=rowIndex.get(issue.row) as ImportLesson|undefined;if(!row)continue;
   if(issue.field==='termNumber'&&inferredTerm)add(issue.row,'termNumber',String(inferredTerm),`Inferred from the document title or its single explicit term heading (${terms.find(term=>term.termNumber===inferredTerm)?.name||`Term ${inferredTerm}`}). Verify this matches the lesson.`,namedTerm?'high':'medium');
   if(issue.field==='subStrand'){const strand=validation.dictionary.find((item:any)=>item.id===row.strand||item.title.toLowerCase()===row.strand.toLowerCase());const outcomeKeys=new Set(row.specificLearningOutcomes.map(curriculumKey));const matches=(strand?.subStrands||[]).filter((sub:any)=>sub.outcomes.some((outcome:string)=>outcomeKeys.has(curriculumKey(outcome))));if(matches.length===1)add(issue.row,'subStrand',matches[0].id,'Matched the lesson outcome to the exact outcome listed under this curriculum sub-strand. Verify the mapping.', 'medium');}
   if(issue.field==='assessmentMethods'&&(row.specificLearningOutcomes.length||row.learningExperiences.length))add(issue.row,'assessmentMethods','Teacher observation of learners during the lesson activity','Suggested assessment method based on the lesson activity; review and edit as needed.','low');
  }
  if(!result.size&&geminiError)throw geminiError;
  return [...result.values()];
 }
 async delete(actor:AcademicActor,id:string){const session=await this.session(actor,id);await this.access.repository.deleteImport(actor.schoolId!,session.id);return {deleted:true};}
 async list(actor:AcademicActor){if(!ACADEMIC_STAFF.includes(actor.role))throw new ForbiddenError('Scheme import access denied.');const sessions=await this.access.repository.list(actor.schoolId!,'IMPORT');return sessions.filter(s=>s.data.ownerId===actor.userId||ACADEMIC_MANAGERS.includes(actor.role)).map(s=>({id:s.id.slice(7),revision:s.revision,status:s.data.status,createdAt:s.data.createdAt,fileName:s.data.fileName,scope:s.data.scope,schemeIds:s.data.schemeIds}));}
 async commit(actor:AcademicActor,id:string,input:{revision:number;reviewConfirmed:boolean;mode:'NEW_DRAFT';alignCalendar:boolean;calendarFingerprints:Record<string,string>;conflicts?:Record<string,ImportConflictChoice>}){
  const session=await this.session(actor,id);if(session.data.status==='COMMITTED')return {schemeIds:session.data.schemeIds,idempotent:true};
  if(!input.reviewConfirmed)throw new ValidationError('Review and confirm every extracted value and unmapped source field before saving.');
  const validation=await this.validate(actor,session.data.scope,session.data.rows,session.data.committedSourceRows||[]);
  if(!validation.canSaveDraft)throw new ValidationError('There are no curriculum-matched lessons ready to save. The remaining rows stay in this import until their curriculum entries are available and their lesson details are valid.');
  if(input.alignCalendar&&!validation.canAlign)throw new ConflictError('Resolve missing calendar/timetable setup or insufficient periods. You may save all content as an unaligned draft.');
  let ownerTeacherId=actor.userId;
  try{ownerTeacherId=(await this.planning.access.assignments(actor,{...session.data.scope,termId:validation.schedules[0]?.termId})).teacher.id;}
  catch(error){if(!ACADEMIC_MANAGERS.includes(actor.role)||!(error instanceof ForbiddenError))throw error;}
  const schemes:SchemeOfWork[]=[];const replacements:AcademicSchemeReplacement[]=[];const replacedSnapshots:any[]=[];
  for(const schedule of validation.schedules){
   if(input.alignCalendar&&input.calendarFingerprints[schedule.termId]!==schedule.fingerprint)throw new ConflictError('The calendar or timetable changed. Review the latest alignment before confirming.');
   const readySourceRows=new Set(validation.readyRows);
   const selected:ImportLesson[]=session.data.rows.filter((r:ImportLesson)=>readySourceRows.has(r.sourceRow)&&r.termNumber===schedule.termNumber);
   let entries:SchemeOfWorkEntry[]=selected.map(row=>validation.mapped[session.data.rows.indexOf(row)]).sort((a:SchemeOfWorkEntry,b:SchemeOfWorkEntry)=>a.weekNumber-b.weekNumber||a.lessonNumber-b.lessonNumber).map((entry:SchemeOfWorkEntry,index:number)=>input.alignCalendar?{...entry,slotId:schedule.slots[index].id,weekNumber:schedule.slots[index].weekNumber,lessonNumber:schedule.slots[index].lessonNumber,scheduledDate:schedule.slots[index].date,scheduledStartTime:schedule.slots[index].startTime,scheduledEndTime:schedule.slots[index].endTime}:{...entry,slotId:`scheme:w${entry.weekNumber}:l${entry.lessonNumber}`});
   const choice=input.conflicts?.[schedule.termId]||{mode:'NEW_DRAFT'};
   let target:SchemeOfWork|null=null;
   if(choice.mode!=='NEW_DRAFT'){
    if(!choice.schemeId)throw new ValidationError('Choose an existing scheme for the selected conflict action.');
    target=await this.schemes.findById(choice.schemeId);
    if(!target||target.classRoomId!==session.data.scope.classRoomId||target.learningAreaId!==session.data.scope.learningAreaId||target.academicYearId!==session.data.scope.academicYearId||target.termId!==schedule.termId||(target.streamId||'')!==(session.data.scope.streamId||''))throw new ForbiddenError('The target scheme does not match this import scope.');
    await this.planning.access.assert(actor,target.toJSON(),true);
    if(choice.expectedFingerprint!==assessmentFingerprint(target.toJSON()))throw new ConflictError('The existing scheme changed. Reload the preview before merging or replacing.');
    if(choice.mode==='REPLACE_DRAFT'&&(target.status!==SchemeStatus.DRAFT||target.planningState?.locked||target.planningState?.approvedEntryIds?.length))throw new ForbiddenError('Approved, submitted or locked schemes cannot be replaced.');
    if(choice.mode==='REPLACE_DRAFT'){const plans=await this.lessons.findAll({classRoomId:target.classRoomId,streamId:target.streamId,learningAreaId:target.learningAreaId});if(plans.some(plan=>target!.entries.some(entry=>entry.id===plan.toJSON().schemeOfWorkEntryId)))throw new ConflictError('This draft already has linked lesson plans. Preserve it and save a new draft version.');}
    if(choice.mode==='MERGE_AS_NEW_DRAFT'){
     const chosen=target.entries.filter(entry=>!entry.archivedAt&&choice.selectedEntryIds?.includes(entry.id));
     if(!chosen.length)throw new ValidationError('Select existing lesson entries to merge into the new draft.');
     const occupied=new Set(entries.map((entry:SchemeOfWorkEntry)=>`${entry.weekNumber}:${entry.lessonNumber}`));
     for(const entry of chosen){if(occupied.has(`${entry.weekNumber}:${entry.lessonNumber}`))throw new ConflictError('Merged lessons have duplicate week/lesson positions. Adjust the imported preview before merging.');occupied.add(`${entry.weekNumber}:${entry.lessonNumber}`);}
     entries=[...entries,...chosen.map(entry=>({...entry,id:randomUUID(),slotId:entry.slotId||`scheme:w${entry.weekNumber}:l${entry.lessonNumber}`,sourceExtras:{...entry.sourceExtras,'Merged source scheme':target!.id,'Merged source lesson':entry.id}}))].sort((a,b)=>a.weekNumber-b.weekNumber||a.lessonNumber-b.lessonNumber);
     if(input.alignCalendar){if(entries.length>schedule.slots.length)throw new ConflictError('Merged content exceeds available teaching periods. Adjust lesson allocation or save an unaligned draft.');entries=entries.map((entry,index)=>{const slot=schedule.slots[index];return {...entry,slotId:slot.id,weekNumber:slot.weekNumber,lessonNumber:slot.lessonNumber,scheduledDate:slot.date,scheduledStartTime:slot.startTime,scheduledEndTime:slot.endTime};});}
    }
   }
   const allocations:TermAllocation[]=[...new Set(entries.map((entry:SchemeOfWorkEntry)=>entry.subStrandId!))].map(subStrandId=>{const selected=entries.filter((entry:SchemeOfWorkEntry)=>entry.subStrandId===subStrandId);return {subStrandId,lessons:selected.length,slotIds:selected.map((entry:SchemeOfWorkEntry)=>entry.slotId!),specificLearningOutcomes:[...new Set<string>(selected.flatMap((entry:SchemeOfWorkEntry)=>entry.specificLearningOutcomes))]};});
   const draft=SchemeOfWork.create({teacherId:choice.mode==='REPLACE_DRAFT'?target!.teacherId:ownerTeacherId,...session.data.scope,termId:schedule.termId,title:choice.mode==='REPLACE_DRAFT'?target!.title:`Imported scheme — Term ${schedule.termNumber}`,entries,status:SchemeStatus.DRAFT,planningState:{revision:0,locked:false,allocations,weeklyPlanningStarted:true,coverageReviewStatus:'SAVED',scheduleFingerprint:input.alignCalendar?schedule.fingerprint:'pending-schedule',history:[],sourceImportId:id,sourceFileName:session.data.fileName,calendarAligned:input.alignCalendar}},choice.mode==='REPLACE_DRAFT'?target!.id:randomUUID(),choice.mode==='REPLACE_DRAFT'?target!.createdAt:undefined);
   if(choice.mode==='REPLACE_DRAFT'&&target){
    const snapshot=target.toJSON();replacedSnapshots.push(snapshot);
    draft.setPlanningState({...draft.planningState!,revision:(target.planningState?.revision||0)+1});
    replacements.push({scheme:draft,expectedEntries:structuredClone(target.entries),expectedRevision:target.planningState?.revision||0,expectedTeacherId:target.teacherId});
   }else schemes.push(draft);
  }
  const committedSourceRows=[...new Set([...(session.data.committedSourceRows||[]).map(String),...validation.readyRows.map(String)])];
  const schemeIds=[...(session.data.schemeIds||[]),...schemes.map(s=>s.id),...replacements.map(r=>r.scheme.id)];
  const complete=committedSourceRows.length>=session.data.rows.length;
  const next={...session,revision:input.revision+1,data:{...session.data,status:complete?'COMMITTED':'PARTIAL',schemeIds,committedSourceRows,replacedSnapshots:[...(session.data.replacedSnapshots||[]),...replacedSnapshots],conflicts:{...(session.data.conflicts||{}),...(input.conflicts||{})},committedAt:complete?new Date().toISOString():session.data.committedAt,calendarAligned:input.alignCalendar}};
  await this.access.repository.save(next,input.revision,{id:randomUUID(),documentId:session.id,schoolId:actor.schoolId!,actorId:actor.userId,at:new Date().toISOString(),action:complete?'SCHEME_IMPORT_COMMITTED':'SCHEME_IMPORT_PARTIALLY_COMMITTED',details:{schemeIds:next.data.schemeIds,sourceFileName:session.data.fileName,sourceFileSha256:session.data.fileSha256,calendarAligned:input.alignCalendar,committedSourceRows,unresolvedCurriculumRows:validation.unresolvedCurriculum.map(item=>item.sourceRow),replacedSchemeIds:replacements.map(r=>r.scheme.id)}},schemes,replacements);
  return {schemeIds:next.data.schemeIds,idempotent:false,status:next.data.status,committedSourceRows,pendingCurriculumRows:validation.unresolvedCurriculum.length,remainingRows:session.data.rows.length-committedSourceRows.length};
 }
 async alignDraft(actor:AcademicActor,id:string,revision:number){
  const scheme=await this.schemes.findById(id);if(!scheme)throw new NotFoundError('Scheme',id);
  await this.planning.access.assert(actor,scheme.toJSON(),true);await this.planning.access.assertSubjectTeaching(actor,scheme.toJSON());
  const state=scheme.planningState;
  if((state?.revision||0)!==revision)throw new ConflictError('Planning changed; reload before aligning.');
  if(!state?.sourceImportId||scheme.status!==SchemeStatus.DRAFT||state.locked||state.approvedEntryIds?.length)throw new ConflictError('Only an unlocked, unapproved imported draft can be aligned.');
  const linked=await this.lessons.findAll({classRoomId:scheme.classRoomId,streamId:scheme.streamId,learningAreaId:scheme.learningAreaId});
  if(linked.some(plan=>scheme.entries.some(entry=>entry.id===plan.toJSON().schemeOfWorkEntryId)))throw new ConflictError('Reschedule linked lesson plans through the existing planning workflow before realigning this draft.');
  const schedule=await this.planning.slots(actor,scheme.toJSON());const active=scheme.entries.filter(entry=>!entry.archivedAt).sort((a,b)=>a.weekNumber-b.weekNumber||a.lessonNumber-b.lessonNumber);
  if(active.length>schedule.slots.length)throw new ConflictError('There are more imported lessons than available instructional periods. Adjust the draft before alignment.');
  const entries=active.map((entry,index)=>{const slot=schedule.slots[index];return {...entry,sourceExtras:{...entry.sourceExtras,'Source planning week':entry.sourceExtras?.['Source planning week']||String(entry.weekNumber),'Source lesson number':entry.sourceExtras?.['Source lesson number']||String(entry.lessonNumber)},slotId:slot.id,weekNumber:slot.weekNumber,lessonNumber:slot.lessonNumber,scheduledDate:slot.date,scheduledStartTime:slot.startTime,scheduledEndTime:slot.endTime};});
  const allocations=state.allocations.map(allocation=>({...allocation,slotIds:entries.filter(e=>e.subStrandId===allocation.subStrandId).map(e=>e.slotId)}));
  const original=structuredClone(scheme.entries);
  scheme.setPlanningState({...state,revision:revision+1,calendarAligned:true,scheduleFingerprint:schedule.fingerprint,allocations,history:[...state.history,{at:new Date().toISOString(),actorId:actor.userId,action:'PACING_ADJUSTED',reason:'Imported lessons aligned to the published calendar and actual timetable.',allocations,scheduleFingerprint:schedule.fingerprint}]},[...entries,...scheme.entries.filter(entry=>entry.archivedAt)]);
  if(this.schemes.savePlanning)await this.schemes.savePlanning(scheme,revision,original);else await this.schemes.update(scheme);return scheme.toJSON();
 }

}
