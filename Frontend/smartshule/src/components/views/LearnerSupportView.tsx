import React,{useCallback,useEffect,useRef,useState} from 'react';
import {useAuth} from '../../context/AuthContext';
import {apiService,captureApiRequestScope} from '../../services/api';
import {createRequestGate} from '../../utils/pageData';
import {DataLoadNotice} from '../common/DataLoadNotice';
import {LearnerSupportRegister,SUPPORT_REGISTER_COLUMNS,supportRegisterRows} from '../curriculum/LearnerSupportRegister';
import {SupportEntryForm,HomeActivityForm,ParentActivityFeedback,supportStatuses,supportDate} from '../curriculum/LearnerSupportForms';
import {reportHTML,printHTMLDocument,runDocumentOutput} from '../../utils/documents/reportOutput';
import {loadDocumentSchool} from '../curriculum/SchoolDocumentHeader';
import type {LearnerSupportOverview,SupportOption,SupportFlag,SupportCase,SupportScope,SupportPrintDocument} from '../../types/learnerSupport';
const supervisors=['SUPER_ADMIN','ADMIN','SCHOOL_ADMIN','HEAD_TEACHER','DEPUTY_HEAD_TEACHER','CURRICULUM_TEACHER'];
const baseline=(flag:SupportFlag)=>flag.evidence.map(item=>`${item.date} · ${item.source} · ${item.level}: ${item.note}`).join('\n').slice(0,4000);

function ManualSupportChooser({options,period,onChoose,onCancel}:{options:SupportOption[];period:{academicYearId:string;termId:string};onChoose:(draft:any)=>void;onCancel:()=>void}){
 const [search,setSearch]=useState(''),[studentId,setStudentId]=useState(''),[areaId,setAreaId]=useState(''),[topics,setTopics]=useState<Array<{id:string;type:string;name:string}>>([]),[topic,setTopic]=useState(''),[error,setError]=useState('');
 const student=options.find(option=>option.id===studentId),area=student?.areas.find(item=>item.id===areaId);
 useEffect(()=>{
  let live=true;setTopics([]);setTopic('');setError('');
  if(!areaId)return;
  apiService.getStrandsByLearningArea(areaId,undefined,period).then(async response=>{
    const definitions=await Promise.all((response.data||[]).map(async strand=>({strand,subs:(await apiService.getSubStrandsByStrand(strand.id,period)).data||[]})));
    if(live)setTopics(definitions.flatMap(({strand,subs})=>[{id:strand.id,type:'STRAND',name:strand.title},...subs.map(sub=>({id:sub.id,type:'SUB_STRAND',name:strand.title+' / '+sub.title}))]));
  }).catch(()=>{if(live)setError('Topics could not be loaded. You can record a whole-learning-area observation.');});
  return()=>{live=false;};
 },[areaId,period.academicYearId,period.termId]);
 return <form aria-label="Choose learner support context" className="space-y-4 rounded-xl border border-outline-variant bg-white p-4" onSubmit={event=>{
  event.preventDefault();if(!student||!area)return;
  const chosen=topics.find(item=>item.type+':'+item.id===topic);
  onChoose({scope:{studentId,learningAreaId:areaId,...period,...(chosen?{topicType:chosen.type,topicId:chosen.id}:{})},studentName:student.name,className:student.className,learningAreaName:area.name,topicName:chosen?.name||'Whole learning area'});
 }}>
  <h2 className="text-lg font-semibold">Add a classroom observation</h2>
  <label className="block text-sm">Find a learner<input type="search" className="ui-field mt-1 w-full" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Learner name or class" /></label>
  <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold">Learner<select required className="ui-field mt-1 w-full" value={studentId} onChange={event=>{setStudentId(event.target.value);setAreaId('');}}><option value="">Choose learner</option>{options.filter(option=>option.id===studentId||(option.name+' '+option.className).toLowerCase().includes(search.toLowerCase())).map(option=><option key={option.id} value={option.id}>{option.name} · {option.className}</option>)}</select></label>
  <label className="block text-sm font-semibold">Learning area<select required className="ui-field mt-1 w-full" value={areaId} onChange={event=>setAreaId(event.target.value)}><option value="">Choose learning area</option>{student?.areas.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
  <label className="block text-sm font-semibold">Topic<select className="ui-field mt-1 w-full" value={topic} onChange={event=>setTopic(event.target.value)}><option value="">Whole learning area</option>{topics.map(item=><option key={item.type+item.id} value={item.type+':'+item.id}>{item.name}</option>)}</select></label>
  {error&&<p role="alert" className="text-sm text-error">{error}</p>}
  <div className="flex gap-2"><button type="submit" className="ui-button ui-button-primary" disabled={!student||!area}>Continue</button><button type="button" className="ui-button" onClick={onCancel}>Cancel</button></div>
 </form>;
}

export function LearnerSupportView(){
 const {user,activeViewMode}=useAuth();
 const parent=['PARENT','GUARDIAN'].includes(user?.role||'')||activeViewMode==='PARENT';
 const supervisor=!parent&&supervisors.includes(user?.role||'');
 const [data,setData]=useState<LearnerSupportOverview>(),[loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [contextAttempt,setContextAttempt]=useState(0);
 const [year,setYear]=useState(''),[term,setTerm]=useState(''),[years,setYears]=useState<any[]>([]),[terms,setTerms]=useState<any[]>([]),[contextLoading,setContextLoading]=useState(!parent);
 const [page,setPage]=useState(1);
 const [tab,setTab]=useState('review'),[search,setSearch]=useState(''),[selected,setSelected]=useState<any>(),[draft,setDraft]=useState<any>(),[manual,setManual]=useState(false),[editor,setEditor]=useState<'record'|'home'|undefined>();
 const [review,setReview]=useState(''),[dirty,setDirty]=useState(false);
 const requests=useRef(createRequestGate());
 const detailRequests=useRef(createRequestGate());
 useEffect(()=>{
  const warn=(event:BeforeUnloadEvent)=>{if(dirty){event.preventDefault();event.returnValue='';}};
  window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);
 },[dirty]);
 useEffect(()=>{
  if(parent){setContextLoading(false);return;}
  let live=true;
  Promise.all([apiService.getAcademicYears(),apiService.getCurrentContext()]).then(([available,context])=>{
    if(!live)return;
    setContextLoading(false);setYears(available.data||[]);setYear(context.data?.currentYear?.id||available.data?.find(item=>item.isCurrent)?.id||available.data?.[0]?.id||'');
  }).catch(reason=>{if(live){setError(reason.message);setContextLoading(false);}});
  return()=>{live=false;};
 },[parent,user?.id,user?.schoolId,contextAttempt]);
 useEffect(()=>{
  if(parent||!year)return;
  let live=true;setContextLoading(true);setTerms([]);setTerm('');
  apiService.getTerms(year).then(response=>{if(live){setTerms(response.data||[]);setTerm(response.data?.find(item=>item.isCurrent)?.id||response.data?.[0]?.id||'');}}).catch(reason=>{if(live)setError(reason.message);}).finally(()=>{if(live)setContextLoading(false);});
  return()=>{live=false;};
 },[year,parent,contextAttempt]);
 const load=useCallback(async()=>{
  if(!parent&&(!year||!term))return;
  const latest=requests.current.begin(),currentScope=captureApiRequestScope();
  setLoading(true);setError('');
  try{
    const query=parent?'':'?'+new URLSearchParams({academicYearId:year,termId:term});
    const response=await apiService.learnerSupport<LearnerSupportOverview>(query);
    if(!response.success||!response.data||!Array.isArray(response.data.flags)||!Array.isArray(response.data.cases)||!Array.isArray(response.data.options)||!response.data.stats)throw Error('Learning support records could not be loaded.');
    if(latest()&&currentScope())setData(response.data);
  }catch(reason){if(latest()&&currentScope())setError(reason instanceof Error?reason.message:'Learning support could not be loaded.');}
  finally{if(latest()&&currentScope())setLoading(false);}
 },[parent,year,term]);
 useEffect(()=>{setData(undefined);setSelected(undefined);setDraft(undefined);setManual(false);setEditor(undefined);setDirty(false);setNotice('');void load();return()=>{requests.current.invalidate();detailRequests.current.invalidate();};},[load,user?.id,user?.schoolId]);
 useEffect(()=>{setPage(1);},[tab,search,year,term]);
 useEffect(()=>{
  const refresh=()=>{if(!document.hidden&&!dirty&&!busy&&!selected&&!draft&&!manual)void load();};
  window.addEventListener('focus',refresh);const timer=window.setInterval(refresh,60000);
  return()=>{window.removeEventListener('focus',refresh);window.clearInterval(timer);};
 },[load,dirty,busy,selected,draft,manual]);
 const leave=()=>{
  if(busy||dirty&&!window.confirm('Discard unsaved support edits? Saved records will be retained.'))return;
  detailRequests.current.invalidate();setSelected(undefined);setDraft(undefined);setEditor(undefined);setManual(false);setDirty(false);setNotice('');setError('');
 };
 const open=async(id:string)=>{
  const latest=detailRequests.current.begin(),currentScope=captureApiRequestScope();setError('');setLoading(true);if(selected)setBusy(true);
  try{const response=await apiService.learnerSupport('/'+encodeURIComponent(id));if(!response.success||!response.data?.id||!Array.isArray(response.data.homeActivities)||!parent&&!Array.isArray(response.data.entries))throw Error('Support record could not be opened.');if(latest()&&currentScope()){setSelected(response.data);setDraft(undefined);setEditor(undefined);setNotice('');setDirty(false);}}
  catch(reason){if(latest()&&currentScope())setError(reason instanceof Error?reason.message:'Support record could not be opened.');}
  finally{if(latest()&&currentScope()){setLoading(false);setBusy(false);}}
 };
 const mutate=async(path:string,body:any,message:string)=>{
  const currentScope=captureApiRequestScope();setBusy(true);setError('');setNotice('');let saved=false;
  try{
    const response=await apiService.learnerSupport(path,{method:'POST',body:JSON.stringify(body)});
    if(!response.success||!response.data?.id)throw Error('The support record could not be saved.');
    if(!currentScope())return;
    saved=true;setSelected({...response.data,canEdit:parent?false:selected?.canEdit??true});setDraft(undefined);setManual(false);setEditor(undefined);setDirty(false);setReview('');
    const record=await apiService.learnerSupport('/'+encodeURIComponent(response.data.id));
    if(!currentScope())return;
    if(!record.success||!record.data)throw Error('The support record was saved, but could not be refreshed. Refresh before making another change.');
    setSelected(record.data);setDraft(undefined);setManual(false);setEditor(undefined);setDirty(false);setReview('');setNotice(message);if(!parent)setTab(record.data.archived?'all':['RESOLVED','DISMISSED'].includes(record.data.status)?'closed':'open');
    await load();window.dispatchEvent(new CustomEvent('smartshule:learner-support-updated'));
  }catch(reason){if(currentScope())setError(saved?'Changes were saved. Reload the support record before making another change.':reason instanceof Error?reason.message:'The support record could not be saved.');}
  finally{if(currentScope())setBusy(false);}
 };
 const print=async()=>{
  setBusy(true);setError('');
  try{await runDocumentOutput(async()=>{
    const [response,schoolResponse]=await Promise.all([apiService.learnerSupport('/'+encodeURIComponent(selected.id)+'/print'),apiService.getSchool()]);
    const school=await loadDocumentSchool(schoolResponse.data);
    if(!school?.name)throw Error('Complete the school profile before printing the register.');
    if(!response.success)throw Error('The intervention register could not be loaded.');
    const row=response.data as SupportPrintDocument;
    await printHTMLDocument(reportHTML({title:'4.7 Academic intervention / remedial support record',school:school.name,letterhead:school,serial:row.documentSerial,landscape:true,metadata:[['Learner',row.studentName],['Class',row.className],['Learning area',row.learningAreaName],['Topic',row.topicName]],sections:[{title:'Support sessions',columns:SUPPORT_REGISTER_COLUMNS,rows:supportRegisterRows(row.entries),note:'Controlled school record — protect learner confidentiality.'}]}));
  });}catch(reason){setError(reason instanceof Error?reason.message:'The document could not be printed.');}finally{setBusy(false);}
 };
 const hiddenList=Boolean(selected||draft||manual);
 const matches=(row:any)=>([row.studentName,row.className,row.learningAreaName,row.topicName].join(' ')).toLowerCase().includes(search.toLowerCase());
 const rows=parent?data?.cases||[]:tab==='review'?data?.flags||[]:(data?.cases||[]).filter(row=>tab==='all'||tab==='open'&&!('archived' in row&&row.archived)&&['ACTIVE','MONITORING'].includes(row.status)||tab==='closed'&&['RESOLVED','DISMISSED'].includes(row.status));
 const filteredRows=rows.filter(matches),pageCount=Math.max(1,Math.ceil(filteredRows.length/12)),currentPage=Math.min(page,pageCount);
 const shownRows=filteredRows.slice((currentPage-1)*12,currentPage*12);
 const sectionTitle=parent?'Learning support at home':'Learner support';
 return <section aria-label="Learner support workspace" className="space-y-4">
  <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">{sectionTitle}</h1><p className="mt-1 text-sm text-on-surface-variant">{parent?'Simple activities from your child’s teacher, with a way to share progress.':'Review learning needs, record classroom support and follow progress.'}</p></div>{hiddenList&&<button type="button" className="ui-button" disabled={busy} onClick={leave}>← Back to support list</button>}</header>
  <DataLoadNotice label="Learning support" loading={loading||contextLoading} error={error} hasData={Boolean(data||selected)} onRetry={()=>{if(!parent&&(!year||!term)){setContextAttempt(value=>value+1);setContextLoading(true);}else if(selected){if(dirty&&!window.confirm('Reload the latest record and discard unsaved edits?'))return;void open(selected.id);}else void load();}} />
  {notice&&<p role="status" className="rounded-lg bg-success-container px-4 py-3 text-sm text-on-success-container">{notice}</p>}
  {!parent&&!contextLoading&&(!year||!term)&&!error&&<p role="status" className="rounded-xl border border-outline-variant bg-white p-4 text-sm">Set up an academic year and term before reviewing assessment-based learning support.</p>}
  {!hiddenList&&<>
    {!parent&&<div className="flex flex-wrap items-end gap-3 rounded-xl border border-outline-variant bg-white p-4"><label className="text-sm font-semibold">Academic year<select aria-label="Support academic year" className="ui-field mt-1 block" value={year} onChange={event=>{detailRequests.current.invalidate();setYear(event.target.value);}}>{years.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="text-sm font-semibold">Term<select aria-label="Support term" className="ui-field mt-1 block" value={term} onChange={event=>{detailRequests.current.invalidate();setTerm(event.target.value);}}>{terms.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><button type="button" className="ui-button" disabled={loading||!data} onClick={()=>void load()}>Refresh</button>{Boolean(data?.options.length)&&<button type="button" className="ui-button ui-button-primary sm:ml-auto" onClick={()=>setManual(true)}>Add classroom observation</button>}</div>}
    {!parent&&data&&<><nav aria-label="Learning support views" className="flex flex-wrap gap-2">{[['review',`To review (${data.stats.flagged||0})`],['open',`Receiving support (${data.stats.active||0})`],['closed','Completed / reviewed'],['all','All records']].map(([value,label])=><button type="button" key={value} aria-pressed={tab===value} className={`ui-button ${tab===value?'ui-button-primary':''}`} onClick={()=>setTab(value)}>{label}</button>)}</nav>{Boolean(data.stats.due)&&<p role="status" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{data.stats.due} support record(s) are due for follow-up.</p>}</>}
    {data&&<label className="block text-sm font-semibold">{parent?'Find a child or activity':'Find learner, class, subject or topic'}<input type="search" className="ui-field mt-1 w-full sm:max-w-lg" value={search} onChange={event=>setSearch(event.target.value)} /></label>}
    {data&&!loading&&filteredRows.length===0&&<div className="rounded-xl border border-dashed border-outline-variant bg-white p-6"><h2 className="font-semibold">{search?'No matching records':parent?'No home activities shared yet':tab==='review'?'No recent assessment flags':'No support records in this view'}</h2><p className="mt-2 text-sm text-on-surface-variant">{parent?'Teacher-shared activities will appear here.':tab==='review'?data.options.length?'You can still add a classroom observation when a learner needs help.':'No recent flags are available for the learning areas you can manage. Check teaching assignments with your administrator if a class is missing.':'Choose another view to review existing support records.'}</p></div>}
    <div className="grid gap-3 lg:grid-cols-2">{shownRows.map((row:any)=>{
      const flag=!('status' in row),due=!flag&&!row.archived&&row.reviewDate&&row.reviewDate<=supportDate()&&['ACTIVE','MONITORING'].includes(row.status);
      return <article key={row.id} className="rounded-xl border border-outline-variant bg-white p-4"><div className="flex items-start justify-between gap-3"><div><h2 className="font-bold">{row.studentName}</h2><p className="mt-1 text-sm text-on-surface-variant">{row.className} · {row.learningAreaName}</p><p className="mt-1 text-sm">{row.topicName}</p></div>{!flag&&<span className="text-sm font-semibold text-success">{row.archived?'Archived learner · ':''}{supportStatuses[row.status as keyof typeof supportStatuses]}</span>}</div>
        {flag&&<p className="mt-3 text-sm text-amber-900">{row.reason}</p>}{due&&<p className="mt-2 text-sm font-semibold text-amber-900">Follow-up due: {row.reviewDate}</p>}
        {flag&&<details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Assessment evidence</summary><ul className="mt-2 space-y-2">{row.evidence.map((item:any)=><li key={item.id}>{item.date} · {item.source} · {item.level}<p className="mt-1 text-on-surface-variant">{item.note}</p></li>)}</ul></details>}
        {flag&&row.canEdit===false&&!row.existingCaseId?<p className="mt-3 text-sm text-on-surface-variant">The assigned teacher can record support for this learning area.</p>:<button type="button" className="ui-button mt-4" onClick={()=>{if(flag&&!row.existingCaseId){setDraft({...row,initial:{observedLearningNeed:`Support with ${row.topicName==='Whole learning area'?row.learningAreaName:row.topicName}`,baselineEvidence:baseline(row)}});setNotice('');}else void open(row.existingCaseId||row.id);}}>{flag?row.canEdit===false?'View support record':'Review and plan support':parent?'Open home activities':'Open support record'}</button>}
      </article>;
    })}</div>
    {filteredRows.length>12&&<nav aria-label="Learning support pages" className="flex flex-wrap items-center justify-between gap-3 text-sm"><span>Showing {(currentPage-1)*12+1}–{Math.min(currentPage*12,filteredRows.length)} of {filteredRows.length} learning needs</span><div className="flex gap-2"><button type="button" className="ui-button" disabled={currentPage===1} onClick={()=>setPage(currentPage-1)}>Previous</button><button type="button" className="ui-button" disabled={currentPage===pageCount} onClick={()=>setPage(currentPage+1)}>Next</button></div></nav>}
    {!parent&&<details className="text-sm text-on-surface-variant"><summary className="cursor-pointer">How flags are identified</summary><p className="mt-2">A recent BE result, or AE results on separate dates among the latest assessments, prompts teacher review. Evidence is limited to the last 42 days. Unassessed topics do not trigger a flag. Teachers decide what support is appropriate.</p></details>}
  </>}
  {manual&&!draft&&data?.period&&<ManualSupportChooser options={data.options} period={data.period} onCancel={leave} onChoose={value=>{setDraft(value);setManual(false);}} />}
  {draft&&<><div className="rounded-xl border border-outline-variant bg-white p-4"><h2 className="font-semibold">{draft.studentName}</h2><p className="mt-1 text-sm">{draft.className} · {draft.learningAreaName} · {draft.topicName}</p></div><React.Fragment key={draft.id||JSON.stringify(draft.scope)}><SupportEntryForm initial={draft.initial} busy={busy} onDirty={()=>setDirty(true)} onCancel={leave} onSave={value=>mutate('',{...value,studentId:draft.scope.studentId,learningAreaId:draft.scope.learningAreaId,academicYearId:draft.scope.academicYearId,termId:draft.scope.termId,...(draft.scope.topicId?{topicId:draft.scope.topicId,topicType:draft.scope.topicType}:{})},'Support record saved.')} /></React.Fragment></>}
  {selected&&<>
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-outline-variant bg-white p-4"><div><h2 className="text-lg font-bold">{selected.studentName}</h2><p className="mt-1 text-sm">{selected.className} · {selected.learningAreaName} · {selected.topicName}</p><p className="mt-2 text-sm font-semibold text-success">{supportStatuses[selected.status as keyof typeof supportStatuses]}</p></div>{!parent&&selected.archived&&<p className="mt-2 text-sm text-on-surface-variant">Archived learner — support history retained.</p>}{!parent&&!editor&&<div className="flex flex-wrap gap-2">{selected.canEdit&&<><button type="button" className="ui-button ui-button-primary" onClick={()=>setEditor('record')}>Record follow-up</button><button type="button" className="ui-button" onClick={()=>setEditor('home')}>Share home activity</button></>}<button type="button" className="ui-button" disabled={busy} onClick={()=>void print()}>Print register</button></div>}</div>
    {editor==='record'&&<SupportEntryForm initial={selected.entries[selected.entries.length-1]} busy={busy} onDirty={()=>setDirty(true)} onCancel={()=>{if(!dirty||window.confirm('Discard unsaved support edits?')){setEditor(undefined);setDirty(false);}}} onSave={value=>mutate('/'+selected.id+'/entries',{...value,revision:selected.revision},'Support session saved. Earlier entries are retained.')} />}
    {editor==='home'&&<HomeActivityForm topic={selected.topicName==='Whole learning area'?selected.learningAreaName:selected.topicName} busy={busy} onDirty={()=>setDirty(true)} onCancel={()=>{if(!dirty||window.confirm('Discard unsaved home activity?')){setEditor(undefined);setDirty(false);}}} onSave={value=>mutate('/'+selected.id+'/home-activities',{...value,revision:selected.revision},'Home activity shared with linked parents and guardians.')} />}
    {!parent&&!editor&&<LearnerSupportRegister entries={selected.entries} />}
    {!editor&&<section className="space-y-3" aria-label="Home learning activities"><h2 className="text-lg font-semibold">{parent?'Practise together at home':'Shared home activities'}</h2>{!selected.homeActivities.length&&<p className="text-sm text-on-surface-variant">No home activity has been shared.</p>}{[...selected.homeActivities].reverse().map((activity:any,index:number)=><details key={activity.id} open={index===0} className="rounded-xl border border-success/25 bg-white p-4"><summary className="cursor-pointer font-semibold">{activity.goal} · {activity.minutes} minutes</summary><div className="mt-3 space-y-3 text-sm"><p className="text-on-surface-variant">From {activity.teacherName} · {new Date(activity.sharedAt).toLocaleDateString('en-KE',{timeZone:'Africa/Nairobi'})}</p><p className="whitespace-pre-wrap">{activity.activity}</p>{activity.resources&&<p className="whitespace-pre-wrap"><strong>Resources:</strong> {activity.resources}</p>}<p className="whitespace-pre-wrap"><strong>Check understanding:</strong> {activity.checkUnderstanding}</p>{parent&&index===0&&<React.Fragment key={activity.id+selected.revision}><ParentActivityFeedback busy={busy} onDirty={()=>setDirty(true)} onSave={value=>mutate('/'+selected.id+'/parent-feedback',{...value,activityId:activity.id,revision:selected.revision},'Feedback sent to the teacher.')} /></React.Fragment>}</div></details>)}</section>}
    {!editor&&selected.parentFeedback.length>0&&<details className="rounded-xl border border-outline-variant bg-white p-4"><summary className="cursor-pointer font-semibold">Home feedback ({selected.parentFeedback.length})</summary><div className="mt-3 space-y-3">{[...selected.parentFeedback].reverse().map((feedback:any)=><article key={feedback.id} className="border-t border-outline-variant pt-3 text-sm"><p className="font-semibold">{feedback.parentName} · {new Date(feedback.at).toLocaleDateString('en-KE',{timeZone:'Africa/Nairobi'})} · {feedback.attempted?'Activity tried':'Help requested'}</p>{feedback.note&&<p className="mt-1 whitespace-pre-wrap">{feedback.note}</p>}</article>)}</div></details>}
    {!parent&&!editor&&<details className="rounded-xl border border-outline-variant bg-white p-4"><summary className="cursor-pointer font-semibold">Administrative monitoring ({selected.adminReviews.length})</summary><div className="mt-3 space-y-3">{selected.adminReviews.map((item:any)=><p key={item.id} className="whitespace-pre-wrap text-sm"><strong>{item.actorName}</strong> · {new Date(item.at).toLocaleDateString('en-KE',{timeZone:'Africa/Nairobi'})}<br/>{item.note}</p>)}{supervisor&&<form className="space-y-2" onSubmit={event=>{event.preventDefault();void mutate('/'+selected.id+'/reviews',{revision:selected.revision,note:review},'Monitoring note saved.');}}><label className="block text-sm font-semibold">Follow-up / monitoring note<textarea required rows={2} maxLength={4000} className="ui-field mt-1 w-full font-normal" value={review} onChange={event=>{setReview(event.target.value);setDirty(true);}} /></label><button type="submit" disabled={busy||!review.trim()} className="ui-button">Save monitoring note</button></form>}</div></details>}
  </>}
 </section>;
}
