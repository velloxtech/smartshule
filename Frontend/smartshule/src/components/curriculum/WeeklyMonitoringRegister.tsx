import {ResponsiveTable} from '../common/ResponsiveData';
import {SyllabusTeachingProgress} from './SyllabusTeachingProgress';
import React,{useEffect,useState,useRef} from 'react';
import {apiService,captureApiRequestScope} from '../../services/api';
import {useCoverageAutoRefresh} from '../../hooks/useCoverageAutoRefresh';

const headings=['Week','Planned lessons','Taught / verified','Content covered / not covered','Reason for variance / catch-up plan','Teacher','HOD verification'];
export function WeeklyMonitoringRegister({schemeId,scope,onNavigateTab}:{schemeId?:string;scope:any;onNavigateTab?:(tab:string)=>void}){
  const [data,setData]=useState<any>(),[error,setError]=useState(''),[loading,setLoading]=useState(false),[refresh,setRefresh]=useState(0);
  const query=new URLSearchParams(Object.fromEntries(Object.entries(scope).filter(([,value])=>value!==undefined&&value!=='').map(([key,value])=>[key,String(value)]))).toString();
  const requestGeneration=useRef(0);
  useCoverageAutoRefresh(async()=>{
    const request=++requestGeneration.current,current=captureApiRequestScope();
    try{
      const response=await apiService.schemePlanning(`${encodeURIComponent(schemeId!)}/weekly?${query}`);
      if(!response.success||!response.data)throw new Error(response.message||'Could not update coverage progress.');
      if(current()&&request===requestGeneration.current){setData(response.data);setError('');}
    }catch(reason:any){if(current()&&request===requestGeneration.current)setError(reason.message||'Could not update coverage progress.');}
  },Boolean(schemeId),`${schemeId}:${query}`);
  useEffect(()=>{let live=true;setData(undefined);setError('');if(!schemeId)return;setLoading(true);
    const request=++requestGeneration.current,current=captureApiRequestScope();
    apiService.schemePlanning(`${encodeURIComponent(schemeId)}/weekly?${query}`).then(response=>{if(live&&current()&&request===requestGeneration.current){if(!response.success||!response.data)throw new Error(response.message||'Could not load the monitoring register.');setData(response.data);}}).catch(reason=>{if(live&&current())setError(reason.message||'Could not load the monitoring register.');}).finally(()=>{if(live&&current())setLoading(false);});
    return()=>{live=false;++requestGeneration.current;};
  },[schemeId,query,refresh]);
  const download=async(format:'pdf'|'doc')=>{if(!schemeId)return;setError('');try{await apiService.downloadWeeklyMonitoring(schemeId,format,scope);}catch(reason:any){setError(reason.message||'Could not download the register.');}};
  const rows:any[]=data?.monitoringRegister||[];
  const planned=rows.reduce((sum,row)=>sum+row.plannedLessons,0),taught=rows.reduce((sum,row)=>sum+row.taughtLessons,0),reported=rows.reduce((sum,row)=>sum+row.reportedLessons,0);
  return <section aria-label="Weekly syllabus monitoring register" className="ui-editor-panel">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-primary">Weekly Syllabus Monitoring Register</h2><p className="mt-1 text-sm text-on-surface-variant">Updates automatically from teaching records and approvals.</p></div><button type="button" className="ui-button" disabled={loading} onClick={()=>setRefresh(value=>value+1)}>Refresh</button></div>
    {!schemeId&&<div className="rounded-xl bg-surface p-4 text-sm"><p>No syllabus coverage plan is saved for this learning area and period.</p><button type="button" className="mt-2 font-semibold text-primary" onClick={()=>onNavigateTab?.('syllabus-coverage-plan')}>Open Syllabus Planning</button></div>}
    {error&&<p role="alert" className="rounded-lg bg-error/10 p-3 text-sm text-error">{error}</p>}
    {loading&&<p role="status">Loading verified teaching records…</p>}
    {data&&<>
      <SyllabusTeachingProgress schemeId={schemeId} scope={scope} initialData={data} onChanged={async()=>{setRefresh(value=>value+1);}} onNavigateTab={onNavigateTab}/>
      <p className="text-sm font-semibold">{[data.className,data.streamName,data.learningAreaName,data.academicYearName,data.termName].filter(Boolean).join(' · ')}</p>
      <p className="rounded-xl bg-surface p-3 text-sm">{planned} planned scheme lessons · {reported} reported · {taught} verified complete. {planned?Math.round(taught/planned*100):0}% of planned scheme lessons verified. Remediation and repeat practice do not imply new outcomes covered.</p>
      {data.scheduleChanged&&<p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">The timetable changed. Review moved lessons before preparing or reporting further work.</p>}
      <div className="flex flex-wrap gap-2"><button type="button" className="ui-button" onClick={()=>void download('pdf')}>Download register PDF</button><button type="button" className="ui-button" onClick={()=>void download('doc')}>Download register Word</button><button type="button" className="ui-button" onClick={()=>onNavigateTab?.('records-of-work')}>Open Records of Work</button></div>
      <ResponsiveTable className="hidden overflow-x-auto rounded-xl border border-outline-variant xl:block"><table className="w-full min-w-[1000px] border-collapse text-left text-sm"><thead><tr>{headings.map(heading=><th key={heading} scope="col" className="border border-primary bg-primary p-2 text-white">{heading}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.weekNumber}>
        <th scope="row" className="border border-outline-variant/40 p-2 align-top">{row.weekNumber}<span className="mt-1 block text-xs font-normal">{row.startDate}–{row.endDate}</span></th>
        <td className="border border-outline-variant/40 p-2 align-top">{row.plannedLessons}</td><td className="border border-outline-variant/40 p-2 align-top">{row.taughtLessons}<span className="mt-1 block text-xs text-on-surface-variant">{row.reportedLessons} reported</span></td>
        <td className="whitespace-pre-wrap border border-outline-variant/40 p-2 align-top">{row.noInstruction?'No scheme lessons planned':`Covered: ${row.contentCovered||'Not yet verified'}\nNot yet verified: ${row.contentNotCovered||'None'}`}</td>
        <td className="whitespace-pre-wrap border border-outline-variant/40 p-2 align-top">{row.varianceReason||'—'}</td><td className="whitespace-pre-wrap border border-outline-variant/40 p-2 align-top">{row.teacher||'—'}</td><td className="whitespace-pre-wrap border border-outline-variant/40 p-2 align-top">{row.hodVerification||(row.noInstruction?'Not applicable':'Awaiting verification')}</td>
      </tr>)}</tbody></table></ResponsiveTable>
      <div className="grid items-start gap-3 md:grid-cols-2 xl:hidden">{rows.map(row=><section key={row.weekNumber} className="ui-editor-panel">
        <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="font-semibold">Week {row.weekNumber}</h3><span className="text-xs text-on-surface-variant">{row.startDate} – {row.endDate}</span></div>
        <p className="text-sm">{row.plannedLessons} planned · {row.reportedLessons} reported · {row.taughtLessons} verified</p>
        <details className="ui-disclosure"><summary>Coverage and verification</summary><dl className="mt-3 space-y-3 text-sm">{[
          ['Content covered',row.noInstruction?'No scheme lessons planned':row.contentCovered||'Not yet verified'],
          ['Not yet verified',row.contentNotCovered||'None'],['Catch-up plan',row.varianceReason||'—'],['Teacher',row.teacher||'—'],['HOD verification',row.hodVerification||(row.noInstruction?'Not applicable':'Awaiting verification')]
        ].map(([label,value])=><div key={label}><dt className="font-semibold">{label}</dt><dd className="mt-1 whitespace-pre-wrap text-on-surface-variant">{value}</dd></div>)}</dl></details>
      </section>)}</div>
      <p className="text-xs text-on-surface-variant">This register follows the scheme planning weeks. Actual teaching dates are recorded separately; planning weeks are not completion deadlines. Weeks without planned scheme lessons remain visible. A prepared lesson or a submitted record does not count as verified teaching.</p>
    </>}
  </section>;
}
