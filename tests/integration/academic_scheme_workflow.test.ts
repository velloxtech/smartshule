import {SubStrand} from '../../src/core/domain/cbc/CbcAssessment';
import {AppContainer} from '../../src/infrastructure/container';
import {setupTestFixtures} from '../helpers/testFixtures';
import {mkdtempSync,rmSync,existsSync} from 'fs';
import os from 'os';
import path from 'path';
import {schemeTemplate,readOfficeArchive,writeOfficeArchive,TEMPLATE_HEADERS} from '../../src/application/academic-features/SchemeDocumentParser';
import {extractSchemePdf} from '../../src/application/academic-features/SchemePdfExtraction';
import {SchemeOfWork,SchemeStatus} from '../../src/core/domain/curriculum-plan/SchemeOfWork';
import {assessmentFingerprint} from '../../src/application/academic-features/AcademicAccessService';

const teacher={userId:'usr-teacher-01',role:'TEACHER',schoolId:'school-001'},admin={userId:'usr-admin-01',role:'SUPER_ADMIN',schoolId:'school-001'};
const scope={academicYearId:'year-2026',classRoomId:'class-grade-7',streamId:'stream-g7-east',learningAreaId:'la-science-7'};
const outcome='Identify parts of a light microscope and state their functions';
const row=(lesson=1)=>['1','1',String(lesson),'Living Things and Their Environment','Microscope and Cell Structure',outcome,'How does magnification help?','Observe microscope','Microscope','Observation','','Critical thinking','Respect','Health'];
function officeSource(format:'docx'|'xlsx'){
 const files=readOfficeArchive(schemeTemplate(format)),rows=[TEMPLATE_HEADERS,row()];
 if(format==='docx')files.set('word/document.xml',Buffer.from(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Grade 7 Integrated Science 2026 Term One</w:t></w:r></w:p><w:tbl>${rows.map(r=>'<w:tr>'+r.map(v=>`<w:tc><w:p><w:r><w:t>${v}</w:t></w:r></w:p></w:tc>`).join('')+'</w:tr>').join('')}</w:tbl></w:body></w:document>`));
 else files.set('xl/worksheets/sheet1.xml',Buffer.from(`<worksheet><sheetData>${rows.map((r,i)=>`<row r="${i+1}">${r.map((v,j)=>`<c r="${String.fromCharCode(65+j)}${i+1}" t="inlineStr"><is><t>${v}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`));
 return writeOfficeArchive(Object.fromEntries([...files].map(([key,value])=>[key,value.toString()])));
}
function textPdf(lines:string[]){const escape=(s:string)=>s.replace(/[\\()]/g,'\\$&');const content='BT /F1 8 Tf 20 840 Td '+lines.map((line,index)=>(index?'0 -18 Td ':'')+'('+escape(line)+') Tj').join('\n')+' ET';const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 2000 900] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',`<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`];let result='%PDF-1.4\n';const offsets:number[]=[0];objects.forEach((value,index)=>{offsets.push(Buffer.byteLength(result));result+=`${index+1} 0 obj\n${value}\nendobj\n`;});const xref=Buffer.byteLength(result);result+=`xref\n0 6\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;return Buffer.from(result);}

describe('Imported schemes use existing editing, calendar and approval workflows',()=>{
 let c:AppContainer;let counter=0;const directory=mkdtempSync(path.join(os.tmpdir(),'smartshule-scheme-workflow-'));
 beforeAll(async()=>{process.env.ACADEMIC_PRIVATE_STORAGE_ROOT=directory;c=new AppContainer();await setupTestFixtures(c);});afterAll(()=>{rmSync(directory,{recursive:true,force:true});delete process.env.ACADEMIC_PRIVATE_STORAGE_ROOT;});
 async function preview(lesson=1,activity='Observe microscope'){
  const values=row(lesson);values[7]=activity;const csv=[TEMPLATE_HEADERS,values].map(r=>r.join(',')).join('\n');const source=await c.academicFiles.upload(teacher,{purpose:'SCHEME_SOURCE',name:`source-${counter++}.csv`,base64:Buffer.from(csv).toString('base64')});return c.schemeImports.create(teacher,source.id,scope);
 }
 const input=(session:any,extra:any={})=>({revision:session.revision,reviewConfirmed:true,mode:'NEW_DRAFT' as const,alignCalendar:false,calendarFingerprints:{},...extra});
 test.each(['docx','xlsx'] as const)('%s source is extracted, curriculum-validated and persisted as an editable existing scheme',async format=>{
  const file=await c.academicFiles.upload(teacher,{purpose:'SCHEME_SOURCE',name:'scheme.'+format,base64:officeSource(format).toString('base64')});const session=await c.schemeImports.create(teacher,file.id,scope);expect(session.validation.issues).toEqual([]);const result=await c.schemeImports.commit(teacher,session.id.slice(7),input(session));const scheme=await c.schemeOfWorkRepository.findById(result.schemeIds[0]);expect(scheme!.entries[0].sourceExtras?.Values).toBe('Respect');expect(scheme!.planningState?.allocations[0].lessons).toBe(1);
  const weekly=await c.termAllocations.weekly(teacher,scheme!.id);expect(weekly.weeks.flatMap((week:any)=>week.lessons).some((lesson:any)=>lesson.entry?.id===scheme!.entries[0].id)).toBe(true);
 });
 test('missing calendar prevents final alignment and submission but preserves the full draft',async()=>{
  const session=await preview(3,'Retain source sequence');expect(session.validation.schedules[0].setupRequired).toBeTruthy();
  await expect(c.schemeImports.commit(teacher,session.id.slice(7),input(session,{alignCalendar:true}))).rejects.toThrow('calendar');
  const draft=await c.schemeImports.commit(teacher,session.id.slice(7),input(session));const scheme=await c.schemeOfWorkRepository.findById(draft.schemeIds[0]);expect(scheme!.entries[0].lessonNumber).toBe(3);
  await expect(c.curriculumUseCases.submitSchemeForReview(scheme!.id,teacher)).rejects.toThrow('Align');
 });
 let alignedSchemeId:string;
 test('alignment excludes configured holidays and retains source content before school review',async()=>{
  const term=await c.academicRepository.findTermById('term-2026-1');await c.calendarPlanning.saveCalendar(admin,{...scope,termId:term!.id},{startDate:term!.startDate,endDate:term!.endDate,teachingDays:[1,2,3,4,5],exceptions:[{date:'2026-01-05',reason:'Opening-day closure',kind:'CLOSURE'}],published:true},0);
  const session=await preview(4,'Actual calendar alignment');expect(session.validation.canAlign).toBe(true);const schedule=session.validation.schedules[0];expect(schedule.slots.every((slot:any)=>slot.date!=='2026-01-05')).toBe(true);
  const result=await c.schemeImports.commit(teacher,session.id.slice(7),input(session,{alignCalendar:true,calendarFingerprints:{[schedule.termId]:schedule.fingerprint}}));alignedSchemeId=result.schemeIds[0];const scheme=await c.schemeOfWorkRepository.findById(alignedSchemeId);expect(scheme!.entries[0].scheduledDate).toBe('2026-01-12');expect(scheme!.entries[0].learningExperiences).toEqual(['Actual calendar alignment']);
 });
 test('imported lessons can be edited, submitted, returned, resubmitted and approved through the existing workflow',async()=>{
  let scheme=await c.schemeOfWorkRepository.findById(alignedSchemeId);const entry=scheme!.entries[0];await c.curriculumUseCases.updateSchemeEntry(scheme!.id,entry.id,{learningResources:['Microscope','Prepared slides']},teacher);await c.curriculumUseCases.submitSchemeForReview(scheme!.id,teacher);
  await c.curriculumUseCases.reviewScheme(scheme!.id,admin.userId,false,'Clarify supporting resources.',admin);scheme=await c.schemeOfWorkRepository.findById(alignedSchemeId);expect(scheme!.status).toBe('REJECTED');
  await c.curriculumUseCases.submitSchemeForReview(scheme!.id,teacher);await c.curriculumUseCases.reviewScheme(scheme!.id,admin.userId,true,'Reviewed against curriculum.',admin);expect((await c.schemeOfWorkRepository.findById(scheme!.id))!.status).toBe('APPROVED');
 });
 test('approved schemes are protected against replacement and preview fingerprints prevent stale writes',async()=>{
  const session=await preview(5,'Protect approved content');const target=await c.schemeOfWorkRepository.findById(alignedSchemeId);const before=JSON.stringify(target!.toJSON());
  await expect(c.schemeImports.commit(teacher,session.id.slice(7),input(session,{conflicts:{'term-2026-1':{mode:'REPLACE_DRAFT',schemeId:alignedSchemeId,expectedFingerprint:assessmentFingerprint(target!.toJSON())}}}))).rejects.toThrow('cannot be replaced');expect(JSON.stringify((await c.schemeOfWorkRepository.findById(alignedSchemeId))!.toJSON())).toBe(before);
 });
 test('an unlocked draft can be replaced transactionally with its complete original snapshot retained',async()=>{
  const originalSession=await preview(7,'Original replacement snapshot');const original=await c.schemeImports.commit(teacher,originalSession.id.slice(7),input(originalSession));const target=await c.schemeOfWorkRepository.findById(original.schemeIds[0]);
  const replacementSession=await preview(8,'Corrected replacement content');const replacement=await c.schemeImports.commit(teacher,replacementSession.id.slice(7),input(replacementSession,{conflicts:{'term-2026-1':{mode:'REPLACE_DRAFT',schemeId:target!.id,expectedFingerprint:assessmentFingerprint(target!.toJSON())}}}));expect(replacement.schemeIds).toEqual([target!.id]);expect((await c.schemeOfWorkRepository.findById(target!.id))!.entries[0].learningExperiences).toEqual(['Corrected replacement content']);const saved=await c.schemeImports.get(teacher,replacementSession.id.slice(7));expect(saved.data.replacedSnapshots[0].entries[0].learningExperiences).toEqual(['Original replacement snapshot']);
 });
 test('selected existing entries merge into a new draft without modifying their source scheme',async()=>{
  const target=(await c.schemeOfWorkRepository.findAll()).find(s=>s.planningState?.sourceImportId&&s.status==='DRAFT'&&s.entries[0].lessonNumber===8)!;const before=JSON.stringify(target.toJSON());const session=await preview(9,'Selected merge lesson');const result=await c.schemeImports.commit(teacher,session.id.slice(7),input(session,{conflicts:{'term-2026-1':{mode:'MERGE_AS_NEW_DRAFT',schemeId:target.id,expectedFingerprint:assessmentFingerprint(target.toJSON()),selectedEntryIds:[target.entries[0].id]}}}));const merged=await c.schemeOfWorkRepository.findById(result.schemeIds[0]);expect(merged!.entries).toHaveLength(2);expect(merged!.id).not.toBe(target.id);expect(JSON.stringify((await c.schemeOfWorkRepository.findById(target.id))!.toJSON())).toBe(before);
 });
 test('calendar changes invalidate an import confirmation instead of silently shifting lessons',async()=>{
  const session=await preview(10,'Stale calendar review');const term=await c.academicRepository.findTermById('term-2026-1');await c.calendarPlanning.saveCalendar(admin,{...scope,termId:term!.id},{startDate:term!.startDate,endDate:term!.endDate,teachingDays:[1,2,3,4,5],exceptions:[],published:true},1);
  const schedule=session.validation.schedules[0];await expect(c.schemeImports.commit(teacher,session.id.slice(7),input(session,{alignCalendar:true,calendarFingerprints:{[schedule.termId]:schedule.fingerprint}}))).rejects.toThrow('changed');
 });
 test('uncertain outcomes and duplicate lessons remain blocked without growing the curriculum dictionary',async()=>{
  const session=await preview(11,'Validate explicit corrections');const invalid={...session.data.rows[0],specificLearningOutcomes:['Unmatched invented curriculum text']};const result=await c.schemeImports.update(teacher,session.id.slice(7),1,[invalid]);expect(result.validation.canSaveDraft).toBe(false);await expect(c.schemeImports.commit(teacher,session.id.slice(7),input(result))).rejects.toThrow('Resolve');expect((await c.CBCAssessmentRepository.findSubStrandsByStrand('strand-scie-01'))).toHaveLength(1);
 });
 (existsSync('/usr/bin/pdftotext')?test:test.skip)('text-based PDF extraction returns review warnings and scanned PDFs fail clearly',async()=>{
  const document=await extractSchemePdf(textPdf([TEMPLATE_HEADERS.join('    '),row().join('    ')]));expect(document.text).toContain('Microscope');expect(document.warnings[0]).toContain('Verify every column');await expect(extractSchemePdf(textPdf([]))).rejects.toThrow('OCR');
 });
 test('insufficient teaching periods are reported without discarding lessons',async()=>{
  const session=await preview(12,'Retain excess instructional content');const rows=Array.from({length:20},(_,index)=>({...session.data.rows[0],sourceRow:index+1,lessonNumber:index+1}));const updated=await c.schemeImports.update(teacher,session.id.slice(7),session.revision,rows);expect(updated.validation.canSaveDraft).toBe(true);expect(updated.validation.canAlign).toBe(false);expect(updated.validation.schedules[0].insufficient).toBe(true);
  const saved=await c.schemeImports.commit(teacher,session.id.slice(7),input(updated));expect((await c.schemeOfWorkRepository.findById(saved.schemeIds[0]))!.entries).toHaveLength(20);
 });
 test('ambiguous names and punctuation changes require explicit curriculum correction',async()=>{
  const session=await preview(13,'Explicit ambiguity correction');const original=await c.CBCAssessmentRepository.findSubStrandById('substrand-scie-01');await c.CBCAssessmentRepository.saveSubStrand(SubStrand.create({...original!.toJSON(),code:'OTHER-SUB'},'ambiguous-sub'));
  const ambiguous=await c.schemeImports.validate(teacher,scope,session.data.rows);expect(ambiguous.issues.some(issue=>issue.message.includes('Ambiguous sub-strand'))).toBe(true);
  const exact={...session.data.rows[0],subStrand:'substrand-scie-01'};expect((await c.schemeImports.validate(teacher,scope,[exact])).canSaveDraft).toBe(true);
  const punctuation={...exact,specificLearningOutcomes:[outcome.replace('light microscope','light-microscope')]};expect((await c.schemeImports.validate(teacher,scope,[punctuation])).issues.some(issue=>issue.field==='specificLearningOutcomes')).toBe(true);
 });

});
