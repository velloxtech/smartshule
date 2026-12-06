import React,{useEffect,useState} from 'react';
import type {LessonPlan} from '../../types';
import {LessonPlanDocument,lessonPlansPDF} from './LessonPlanDocument';

type Context=React.ComponentProps<typeof LessonPlanDocument>['context'];
export function LessonPlanPreview({plan,context}:{plan:LessonPlan;context:Context}){
 const [artifact,setArtifact]=useState<{key:string;url:string}|null>(null);
 const [error,setError]=useState('');
 const key=JSON.stringify({plan,context});
 useEffect(()=>{
  let url='';setError('');
  try{
   const pdf=lessonPlansPDF([plan],context);
   url=URL.createObjectURL(pdf.output('blob'));
   setArtifact({key,url});
  }catch(problem){setArtifact(null);setError(problem instanceof Error?problem.message:'The document preview could not be prepared.');}
  return()=>{if(url)URL.revokeObjectURL(url);};
 },[key]);
 const url=artifact?.key===key?artifact.url:undefined;
 return <section className="space-y-3" aria-label="Lesson plan reading view">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <p className="text-xs text-on-surface-variant">Reading format · PDF downloads keep this layout, paginated for A4.</p>
   {url&&<a className="ui-button ui-button-secondary" href={url} download={`Lesson_Plan_${plan.documentSerial}.pdf`}>Download PDF</a>}
  </div>
  {error&&<p role="alert" className="rounded-xl bg-error-container p-4 text-sm text-on-error-container">{error}</p>}
  <LessonPlanDocument plan={plan} context={context}/>
 </section>;
}
