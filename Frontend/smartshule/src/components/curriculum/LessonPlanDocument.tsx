import {ResponsiveTable} from '../common/ResponsiveData';
import {LessonLearnerAssessmentRecord} from './LessonLearnerAssessmentRecord';
import {lessonRubricCode,lessonAssessmentCriteria} from '../../utils/lessonRubric';
import {pciCategoryName} from '../../utils/pciMatrix';
import {requireDocumentSerial,documentFooters,uniqueDocuments} from '../../utils/documents/reportOutput';
import React from 'react';
import {jsPDF} from 'jspdf';
import {autoTable} from 'jspdf-autotable';
import { LessonPlan, SchemeOfWork } from '../../types';
import {SchoolDocumentHeader,drawSchoolDocumentHeader,documentMaroon,DocumentSchool} from './SchoolDocumentHeader';

type Context = { school?: DocumentSchool; classes?: any[]; areas?: any[]; schemes?: SchemeOfWork[]; teacher?: {id?:string;userId?:string;name?:string;registrationNumber?:string} };
const text = (value: unknown): string => Array.isArray(value) ? value.map(text).join('\n') : value == null || value === '' ? 'Not recorded' : String(value).replace(/_/g, ' ');
export function lessonPlanSections(plan: LessonPlan, context: Context) {
  const entry = context.schemes?.flatMap(s => s.entries || []).find(e => e.id === plan.schemeOfWorkEntryId);
  const roll = (plan as any).roll;
  const boys = plan.rollBoys ?? roll?.boys;
  const girls = plan.rollGirls ?? roll?.girls;
  return {
    metadata: [context.school?.name, plan.afterClassReport?.className||context.classes?.find(c => c.id === plan.classRoomId)?.name,
      plan.afterClassReport?.learningAreaName||context.areas?.find(a => a.id === plan.learningAreaId)?.name, plan.lessonDate,
      plan.lessonTime ? `${plan.lessonTime} (${plan.durationMinutes} minutes)` : `${plan.durationMinutes} minutes`, boys == null || girls == null ? undefined : `${boys} boys, ${girls} girls; Total ${boys + girls}`].map(text),
    opening: [
      ['Week and Lesson Number', plan.weekNumber || entry ? `Week ${plan.weekNumber ?? entry?.weekNumber ?? 'Not recorded'}, Lesson ${plan.lessonNumber ?? entry?.lessonNumber ?? 'Not recorded'}` : undefined],
      ['Strand', plan.strand], ['Sub Strand', plan.subStrand],
      ['Specific Learning Outcomes', plan.specificLearningOutcomes], ['Key Inquiry Question(s)', plan.keyInquiryQuestions],
      ['Learning Experiences', plan.learningExperiences ?? entry?.learningExperiences],
      ['Assessment Methods', plan.assessmentMethods ?? entry?.assessmentMethods],
    ].map(([label, value]) => [text(label), text(value)]),
    competencies: [plan.coreCompetenciesAddressed, plan.valuesAddressed, (plan as any).pcis].map(text),
    resources: text(plan.learningResources),
    steps: (plan.steps || []).map(s => [s.stepTitle, `${s.durationMinutes} minutes`, `Teacher: ${s.teacherActivities}\nLearners: ${s.learnerActivities}${s.assessmentCriterion ? `\nAssessment: ${s.assessmentCriterion}` : ''}`]),
    extended: text(plan.extendedActivity), reflection: plan.teacherSelfReflection || 'No after-class comment recorded.',
  };
}

const flowHead=['Stage and time','Learning experiences','Learning points','Resources'];
const rubricHead=['Assessment criterion','EE: Exceeding expectations','ME: Meeting expectations','AE: Approaching expectations','BE: Below expectations'];
export function templateLessonSections(plan:LessonPlan,context:Context) {
  const s=lessonPlanSections(plan,context);
  const teacher=context.teacher && [context.teacher.id,context.teacher.userId].includes(plan.teacherId) ? context.teacher : undefined;
  return {...s,
    identity:[['Name',plan.teacherName||teacher?.name||'Not recorded'],['Reg. No.',plan.teacherRegistrationNumber||teacher?.registrationNumber||'Not recorded'],['Grade',s.metadata[1]],['Learning area',s.metadata[2]],['Strand',plan.strand],['Sub-strand',plan.subStrand],['Date',plan.lessonDate],['Time',s.metadata[4]],['Roll',s.metadata[5]]],
    focus:[['Learning outcomes',text(plan.specificLearningOutcomes)],['Resources',s.resources],['Core competencies to be developed',text(plan.coreCompetenciesAddressed)],['Link to pertinent and contemporary issues (PCIs)',text([...(plan.pcis||[]),...(plan.pciIntegrations||[]).map(row=>`${pciCategoryName(row.categoryCode)}: ${row.specificIssue}`)])],['Values to be developed',text(plan.valuesAddressed)],['Link to other learning areas',text(plan.otherLearningAreas)],['Key inquiry question',text(plan.keyInquiryQuestions)],['Learning experiences',s.opening.find(row=>row[0]==='Learning Experiences')?.[1]||''],['Assessment methods',s.opening.find(row=>row[0]==='Assessment Methods')?.[1]||'']],
    flow:(plan.steps||[]).map(step=>[`${step.stepTitle}\n${step.durationMinutes} minutes`,`Teacher: ${step.teacherActivities}\nLearners: ${step.learnerActivities}`,`${step.learningPoints||''}${step.assessmentCriterion?`\nAssessment: ${step.assessmentCriterion}`:''}`,step.resources||'']),
    application:[['Learner differentiation',plan.differentiation||''],['Suggested community service learning activities',plan.communityServiceActivities||''],['Suggested non-formal activity to support learning through application',plan.nonFormalActivity||''],['Extended activities',plan.extendedActivity||''],['Remarks / After-class reflection',plan.teacherSelfReflection||''],...(plan.afterClassReport?[['After-class teaching status',text(plan.afterClassReport.teachingStatus)],['Actual teaching / postponement date',plan.afterClassReport.actualDate],['Work covered / what happened',plan.afterClassReport.notes],['Outcomes actually covered',text(plan.afterClassReport.outcomesCovered)],['Remaining work / follow-up',plan.afterClassReport.remainingWork||''],['Report submitted',plan.afterClassReport.submittedAt]]:[])],
    pciNotes:(plan.pcis||[]).filter(value=>typeof value==='string'&&value.trim()).join('\n'),
    pciIntegrations:(plan.pciIntegrations||[]).map(row=>[`${row.categoryCode.replace('_',' ')} · ${pciCategoryName(row.categoryCode)}\n${row.specificIssue}`,`Learning outcome: ${row.learningOutcome}\nActivity: ${row.learningActivity}\nCompetency: ${text(row.coreCompetency)}\nValue: ${text(row.valuePromoted)}\nAssessment: ${row.assessmentMethod}\nEvidence to collect: ${row.evidence}\nReference: Grace Seeds School PCI Integration Matrix 2027`]),
    learnerAssessments:(plan.afterClassReport?.learnerRubricAssessments||[]).flatMap(row=>row.ratings.map((rating,index)=>[index===0?`${row.studentName}\nAdm. ${row.admissionNumber}`:row.studentName,rating.criterion,`${lessonRubricCode(rating.level)}\n${rating.descriptor}`,index===0?`Evidence: ${row.evidence}${row.followUp?`\nFollow-up: ${row.followUp}`:''}`:''])),
    rubric:lessonAssessmentCriteria(plan.assessmentRubric).map(row=>[row.criterion,row.exceeds,row.meets,row.approaching,row.below]),
  };
}
export function LessonPlanDocument({plan,context}:{plan:LessonPlan;context:Context}) {
  const s=templateLessonSections(plan,context);
  const table=(head:string[],rows:string[][])=><ResponsiveTable className="overflow-x-auto"><table className="w-full min-w-[650px] table-fixed border-collapse text-left text-sm"><thead><tr>{head.map(label=><th key={label} className="border border-primary bg-primary p-2 align-top font-bold text-white">{label}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j} className="min-h-10 whitespace-pre-wrap break-words border border-primary/50 p-2 align-top">{value}</td>)}</tr>)}</tbody></table></ResponsiveTable>;
  return <article className="space-y-4 bg-white p-4 font-sans text-gray-950 sm:p-6" aria-label="CBC Lesson Plan document">
    <SchoolDocumentHeader school={context.school} title="CBC Lesson Plan"/><p className="mb-2 text-xs">Document serial: {plan.documentSerial || 'Save and reopen to issue a serial'}</p>
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{s.identity.map(([label,value])=><div key={label} className="grid min-w-0 grid-cols-[7rem_minmax(0,1fr)] items-baseline gap-2 text-sm"><dt className="font-bold">{label}:</dt><dd className="min-w-0 whitespace-pre-wrap break-words border-b border-dotted border-primary/50 pb-1">{value}</dd></div>)}</dl>
    {s.focus.map(([label,value])=><section key={label}><h4 className="font-bold text-primary">{label}:</h4><p className="mt-1 min-h-7 whitespace-pre-wrap border-b border-dotted border-primary/40 pb-2 text-sm">{value}</p></section>)}
    <section aria-label="Recorded PCIs"><h4 className="mb-2 font-bold text-primary">PCI integration record</h4>{s.pciNotes&&<p className="mb-3 whitespace-pre-wrap text-sm">{s.pciNotes}</p>}{s.pciIntegrations.length?table(['PCI category / issue','Integration, assessment and evidence'],s.pciIntegrations):!s.pciNotes&&<p className="text-sm text-on-surface-variant">No PCIs were recorded in this saved lesson copy.</p>}</section>
    <section><h4 className="mb-2 font-bold text-primary">Lesson flow</h4>{table(flowHead,s.flow)}</section>
    {s.application.map(([label,value])=><section key={label}><h4 className="font-bold text-primary">{label}:</h4><p className="mt-1 min-h-9 whitespace-pre-wrap border-b border-dotted border-primary/40 text-sm">{value}</p></section>)}
    <section><h4 className="mb-2 font-bold text-[#7a1228]">Assessment rubric</h4>{table(rubricHead,s.rubric)}<p className="mt-2 text-xs">EE = Exceeding expectations; ME = Meeting expectations; AE = Approaching expectations; BE = Below expectations.</p></section>
    {plan.afterClassReport&&<section><h4 className="mb-2 font-bold text-primary">Individual learner rubric assessments</h4><LessonLearnerAssessmentRecord assessments={plan.afterClassReport.learnerRubricAssessments||[]}/><p className="mt-2 text-xs text-stone-500">Lesson observations are retained with this submitted report; they do not automatically change report-card marks.</p></section>}
  </article>;
}
/** Reading-format PDF: labels and ruled text stay as text, tables only for tabular records. */
export function lessonPlansPDF(plans:LessonPlan[],context:Context) {
  const doc=new jsPDF({unit:'mm',format:'a4'});
  const left=14,right=196,width=right-left,bottom=277,line=5;
  let y=14;
  const ink=()=>{doc.setFont('helvetica','normal');doc.setFontSize(10.5);doc.setTextColor(17,24,39);};
  const room=(height:number)=>{if(y+height>bottom){doc.addPage();y=14;}};
  const heading=(value:string)=>{doc.setFont('helvetica','bold');doc.setFontSize(12);const lines=doc.splitTextToSize(value,width) as string[];room(lines.length*line+18);doc.setTextColor(...documentMaroon);doc.text(lines,left,y);y+=lines.length*line+1;};
  const paragraph=(value:string,ruled=false)=>{
    ink();const lines=doc.splitTextToSize(value||' ',width) as string[];
    for(const part of lines){room(line);doc.text(part,left,y);y+=line;}
    if(ruled){room(2);doc.setDrawColor(...documentMaroon);doc.setLineWidth(.15);doc.setLineDashPattern([.5,.7],0);doc.line(left,y-2,right,y-2);doc.setLineDashPattern([],0);}
    y+=4;
  };
  const section=(label:string,value:string)=>{heading(label+':');paragraph(value,true);};
  const table=(head:string[],body:string[][])=>{
    room(16);autoTable(doc,{startY:y,head:[head],body,theme:'grid',margin:{top:14,bottom:20,left,right:14},
      styles:{font:'helvetica',fontSize:10.5,cellPadding:2.1,overflow:'linebreak',lineColor:[122,18,40],lineWidth:.15,textColor:[17,24,39]},
      headStyles:{fillColor:documentMaroon,textColor:[255,255,255],fontStyle:'bold'},rowPageBreak:'avoid'});
    y=(doc as any).lastAutoTable.finalY+7;
  };
  uniqueDocuments(plans).forEach((plan,index)=>{
    requireDocumentSerial(plan.documentSerial);
    if(index)doc.addPage();const firstPage=doc.getNumberOfPages();const s=templateLessonSections(plan,context);
    y=drawSchoolDocumentHeader(doc,context.school,'CBC Lesson Plan');
    ink();doc.setFontSize(8.5);doc.text(`Document serial: ${plan.documentSerial}`,left,y);y+=8;
    // Match the reading view's paired identity fields and dotted writing rules.
    for(let i=0;i<s.identity.length;i+=2){
      ink();
      const cells=s.identity.slice(i,i+2).map(([label,value])=>({label,value,lines:doc.splitTextToSize(value||' ',width/2-34) as string[]}));
      const height=Math.max(...cells.map(cell=>cell.lines.length))*line+5;room(height);
      cells.forEach((cell,column)=>{
        const x=left+column*(width/2+2),valueX=x+31;
        doc.setFont('helvetica','bold');doc.setFontSize(10.5);doc.setTextColor(17,24,39);doc.text(cell.label+':',x,y);
        ink();doc.text(cell.lines,valueX,y);doc.setDrawColor(...documentMaroon);doc.setLineWidth(.15);doc.setLineDashPattern([.5,.7],0);doc.line(valueX,y+height-5,x+width/2-3,y+height-5);doc.setLineDashPattern([],0);
      });y+=height;
    }
    y+=3;
    for(const [label,value] of s.focus)section(label,value);
    heading('PCI integration record');
    if(s.pciNotes)paragraph(s.pciNotes);
    if(s.pciIntegrations.length)table(['PCI category / issue','Integration, assessment and evidence'],s.pciIntegrations);
    else if(!s.pciNotes)paragraph('No PCIs were recorded in this saved lesson copy.');
    heading('Lesson flow');table(flowHead,s.flow);
    for(const [label,value] of s.application)section(label,value);
    heading('Assessment rubric');table(rubricHead,s.rubric);
    paragraph('EE = Exceeding expectations; ME = Meeting expectations; AE = Approaching expectations; BE = Below expectations.');
    if(plan.afterClassReport){
      heading('Individual learner rubric assessments');
      const assessments=plan.afterClassReport.learnerRubricAssessments||[];
      paragraph(`${assessments.length} ${assessments.length===1?'learner assessed':'learners assessed'}`);
      if(assessments.length)table(['Learner','Selected rubric','Evidence & follow-up'],assessments.map(row=>[
        `${row.studentName}\nAdm. ${row.admissionNumber||'Not recorded'}`,
        row.ratings.map(rating=>`${rating.criterion}\n${lessonRubricCode(rating.level)} · ${({4:'Exceeding expectations',3:'Meeting expectations',2:'Approaching expectations',1:'Below expectations'} as Record<number,string>)[rating.level]||'Level not recorded'}\n${rating.descriptor}`).join('\n\n'),
        `${row.evidence||'Not recorded'}${row.followUp?`\nFollow-up: ${row.followUp}`:''}${row.assessedAt?`\nAssessed ${row.assessedAt.slice(0,10)}`:''}`,
      ]));
      else paragraph('No individual learner assessments were recorded for this lesson.');
      paragraph('Lesson observations are retained with this submitted report; they do not automatically change report-card marks.');
    }
    documentFooters(doc,plan.documentSerial!,firstPage);
  });return doc;
}
