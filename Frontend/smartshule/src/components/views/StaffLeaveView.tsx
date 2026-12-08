import {ResponsiveTable} from '../common/ResponsiveData';
import {useDialogFocus} from '../../hooks/useDialogFocus';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useAuth} from '../../context/AuthContext';
import {apiService} from '../../services/api';
import {LeavePolicy,StaffLeave,StaffLeaveOverview} from '../../types';
import {filterStaffLeave,leaveMatchesView as matchesView,LeaveView as View} from '../../utils/staffLeave';
import {outputReport,requireDocumentSerial} from '../../utils/documents/reportOutput';
const leaveTypes:StaffLeave['leaveType'][]=['ANNUAL','SICK','MATERNITY','PATERNITY','COMPASSIONATE','STUDY','UNPAID'];
const label=(text:string)=>text.toLowerCase().replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const emptyForm={teacherId:'',leaveType:'ANNUAL' as StaffLeave['leaveType'],startDate:'',endDate:'',reason:'',substituteTeacherId:'',handoverNotes:''};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Nairobi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const StaffLeaveView:React.FC=()=>{
  const {user}=useAuth();
  const [data,setData]=useState<StaffLeaveOverview|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [view,setView]=useState<View>('all'),[status,setStatus]=useState('ALL'),[search,setSearch]=useState('');
  const [applying,setApplying]=useState(false),[form,setForm]=useState(emptyForm),[review,setReview]=useState<StaffLeave|null>(null),[decision,setDecision]=useState<'APPROVE'|'REJECT'>('APPROVE'),[remarks,setRemarks]=useState('');
  const [policy,setPolicy]=useState<LeavePolicy|null>(null);
  const generation=useRef(0),mutation=useRef(false);
  const closeApplication=()=>{
    if(busy)return;
    if([form.startDate,form.endDate,form.reason,form.substituteTeacherId,form.handoverNotes].some(value=>value.trim())&&!window.confirm('Discard this unsaved leave application?'))return;
    setApplying(false);
  };
  const applicationDialog=useDialogFocus(applying,closeApplication,busy);
  const reviewDialog=useDialogFocus(Boolean(review),()=>{if(!busy)setReview(null);},busy);
  const load=async()=>{
    const request=++generation.current;setLoading(true);
    try{const res=await apiService.getStaffLeaveOverview();if(!res.success||!res.data)throw new Error('Staff leave could not be loaded.');if(request===generation.current){setData(res.data);setPolicy(res.data.policy);}}
    catch(e:any){if(request===generation.current)setError(e.message||'Staff leave could not be loaded.');}
    finally{if(request===generation.current)setLoading(false);}
  };
  useEffect(()=>{setApplying(false);setReview(null);setForm(emptyForm);setData(null);setPolicy(null);setError('');setNotice('');void load();return()=>{generation.current++;};},[user?.id]);
  const date=today();
  const rows=useMemo(()=>filterStaffLeave(data?.rows||[],view,date,status,search),[data,view,status,search,date]);
  const mutate=async(work:()=>Promise<{success:boolean;message?:string}>,message:string,done?:()=>void)=>{
    if(mutation.current)return;mutation.current=true;setBusy(true);setError('');setNotice('');
    try{const result=await work();if(!result.success)throw new Error(result.message||'The change could not be saved.');done?.();setNotice(message);await load();}
    catch(e:any){setError(e.message||'The change could not be saved.');}
    finally{mutation.current=false;setBusy(false);}
  };
  const apply=(event:React.FormEvent)=>{event.preventDefault();if(form.endDate<form.startDate){setError('Leave end date must be on or after its start date.');return;}void mutate(()=>apiService.applyLeave({...form,teacherId:form.teacherId||user?.id,substituteTeacherId:form.substituteTeacherId||undefined}),'Your leave application has been submitted.',()=>setApplying(false));};
  const exportRegister=async(format:'print'|'pdf')=>{
    if(busy||loading)return;setBusy(true);setError('');
    try{await outputReport(async()=>{
      const [result,school]=await Promise.all([apiService.getStaffLeaveOverview(true),apiService.getSchool()]);if(!result.success||!result.data)throw new Error('The leave register could not be loaded.');
      const filtered=filterStaffLeave(result.data.rows,view,date,status,search);
      return {title:'Staff Leave Register',school:school.data?.name||'School name not recorded',serial:requireDocumentSerial(result.data.documentSerial),landscape:true,period:'All recorded dates',metadata:[['View',label(view)],['Status',status==='ALL'?'All statuses':label(status)],['Search',search.trim()||'None']] as Array<[string,string]>,sections:[{title:'Leave applications',columns:['Staff','Type','Dates','Days','Status','Cover','Handover','Decision / remarks'],rows:filtered.map(row=>[row.teacherName,label(row.leaveType),`${row.startDate} – ${row.endDate}`,row.daysCount,label(row.status),row.substituteTeacherName||'—',row.handoverNotes||'—',[row.approvedBy,row.approvalRemarks].filter(Boolean).join(': ')||'—'])}]};
    },format);}catch(e:any){setError(e.message||'The report could not be exported.');}finally{setBusy(false);}
  };
  const annual=data?.balances.find(balance=>balance.type==='ANNUAL');
  const cards=[{title:'Pending Approval',value:data?.rows.filter(row=>row.status==='PENDING').length||0,view:'pending' as View,icon:'pending_actions'},
    {title:'Currently on Leave',value:data?.rows.filter(row=>matchesView(row,'current',date)).length||0,view:'current' as View,icon:'event_busy'},
    {title:'Upcoming Leave',value:data?.rows.filter(row=>matchesView(row,'upcoming',date)).length||0,view:'upcoming' as View,icon:'date_range'},
    {title:'My Annual Leave Balance',value:annual?.remaining==null?'Not configured':`${annual.remaining} days`,view:'mine' as View,icon:'person'}];
  return <div className="space-y-6 pb-10">
    <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">Staff Management</p><h1 className="text-2xl font-bold">Staff Leave</h1><p className="mt-1 text-sm text-on-surface-variant">Applications, approvals, staff absence and cover planning.</p></div><div className="flex flex-wrap gap-2"><button className="ui-button" disabled={busy||loading} onClick={()=>exportRegister('print')}>Print register</button><button className="ui-button" disabled={busy||loading} onClick={()=>exportRegister('pdf')}>Download PDF</button><button className="ui-button ui-button-primary" disabled={busy||loading||!data} onClick={()=>{setForm({...emptyForm,teacherId:user?.id||''});setError('');setApplying(true);}}>Apply for Leave</button></div></header>
    {error&&<div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}<button className="ml-4 underline" onClick={()=>{setError('');void load();}}>Reload</button></div>}
    {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {loading&&!data?<p className="p-12 text-center">Loading staff leave…</p>:data&&<>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(card=><button key={card.title} onClick={()=>{setView(card.view);setStatus('ALL');}} className={`rounded-2xl border p-5 text-left shadow-sm ${view===card.view?'border-primary bg-primary/5':'border-outline-variant/30 bg-surface-container-lowest'}`}><span className="material-symbols-outlined text-primary">{card.icon}</span><p className="mt-2 text-sm text-on-surface-variant">{card.title}</p><p className="mt-1 text-2xl font-bold">{card.value}</p><p className="mt-1 text-xs text-on-surface-variant">{card.view==='mine'?`${data.year}; pending requests reserve days`:data.permissions.canCoordinate?'School staff':'Your applications'}</p></button>)}</div>
      <section className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5"><h2 className="font-bold">My Leave Balances · {data.year}</h2><p className="mt-1 text-xs text-on-surface-variant">{data.policy.countWeekends?'Calendar days, including weekends.':'Working days, Monday to Friday.'} Entitlements apply per calendar year.</p><ResponsiveTable className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Category','Entitlement','Approved days','Pending days','Available'].map(text=><th className="border-b p-2" key={text}>{text}</th>)}</tr></thead><tbody>{data.balances.map(balance=><tr key={balance.type}><td className="p-2">{label(balance.type)}</td><td className="p-2">{balance.entitlement??'Not configured'}</td><td className="p-2">{balance.used}</td><td className="p-2">{balance.pending}</td><td className="p-2 font-semibold">{balance.remaining??'—'}</td></tr>)}</tbody></table></ResponsiveTable></section>
      <section className="overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-lowest">
        <div className="flex flex-wrap items-center gap-3 border-b p-4"><h2 className="mr-auto font-bold">{data.permissions.canCoordinate?'School Leave Register':'My Applications'}</h2><select aria-label="Leave view" className="ui-field sm:w-auto" value={view} onChange={e=>setView(e.target.value as View)}>{(['all','pending','current','upcoming','mine'] as View[]).map(value=><option value={value} key={value}>{label(value)}</option>)}</select><select aria-label="Application status" className="ui-field sm:w-auto" value={status} onChange={e=>setStatus(e.target.value)}>{['ALL','PENDING','APPROVED','REJECTED','WITHDRAWN'].map(value=><option key={value} value={value}>{value==='ALL'?'All statuses':label(value)}</option>)}</select><input aria-label="Search leave" className="ui-field sm:w-64" placeholder="Search staff, category or cover…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <ResponsiveTable className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-surface"><tr>{['Staff / Type','Dates / Days','Reason / Handover','Cover','Status / Decision','Actions'].map(text=><th key={text} className="p-3">{text}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id} className="border-t border-outline-variant/20"><td className="p-3 font-semibold">{row.teacherName}{row.isOwn&&<span className="ml-1 text-xs text-primary">(You)</span>}<p className="text-xs font-normal">{label(row.leaveType)}</p></td><td className="p-3 whitespace-nowrap">{row.startDate}<br/>{row.endDate}<p className="text-xs">{row.daysCount} {row.countWeekends===false?'working':'calendar'} days</p></td><td className="max-w-xs p-3 whitespace-pre-wrap">{row.reason}{row.handoverNotes&&<p className="mt-2 text-xs"><strong>Handover:</strong> {row.handoverNotes}</p>}</td><td className="p-3">{row.substituteTeacherName||'Not assigned'}</td><td className="max-w-xs p-3"><span className="font-semibold text-primary">{label(row.status)}</span>{row.approvedBy&&<p className="text-xs">{row.approvedBy}</p>}{row.approvalRemarks&&<p className="mt-1 whitespace-pre-wrap text-xs">{row.approvalRemarks}</p>}</td><td className="p-3">{row.status==='PENDING'&&<div className="flex gap-2">{row.isOwn?<button className="ui-button" disabled={busy} onClick={()=>void mutate(()=>apiService.withdrawLeave(row.id),'Application withdrawn.')}>Withdraw</button>:data.permissions.canReview&&<button className="ui-button ui-button-primary" disabled={busy} onClick={()=>{setReview(row);setRemarks('');setDecision('APPROVE');}}>Review</button>}</div>}</td></tr>)}{!rows.length&&<tr><td colSpan={6} className="p-10 text-center text-on-surface-variant">No leave applications match this view.</td></tr>}</tbody></table></ResponsiveTable>
      </section>
      {data.permissions.canManagePolicy&&policy&&<details className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5"><summary className="cursor-pointer font-bold">Leave Policies &amp; Entitlements</summary><form className="mt-4 space-y-4" onSubmit={event=>{event.preventDefault();void mutate(()=>apiService.saveLeavePolicy(policy),'Leave policy saved.');}}><p className="text-sm text-on-surface-variant">Set the school’s yearly entitlements. A blank entitlement records usage without enforcing a day limit. Existing approved requests retain their recorded day-count basis.</p><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={policy.countWeekends} onChange={event=>setPolicy({...policy,countWeekends:event.target.checked})}/>Include Saturdays and Sundays in leave days</label><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{leaveTypes.map(type=><label key={type} className="text-sm">{label(type)} days per year<input className="ui-field mt-1 w-full" type="number" min="0" max="366" step="1" placeholder="Not configured" value={policy.allowances[type]??''} onChange={event=>setPolicy({...policy,allowances:{...policy.allowances,[type]:event.target.value===''?null:Number(event.target.value)}})}/></label>)}</div><button className="ui-button ui-button-primary" disabled={busy||loading} type="submit">Save Leave Policy</button></form></details>}
    </>}
    {applying&&data&&<div className="ui-dialog-backdrop z-50">
      <section ref={applicationDialog} role="dialog" aria-modal="true" aria-labelledby="apply-leave-title" aria-busy={busy} className="ui-dialog max-w-2xl">
        <header className="ui-dialog-header"><h2 id="apply-leave-title" className="text-xl font-bold">Apply for Leave</h2><button type="button" className="ui-button ui-button-secondary" disabled={busy} onClick={closeApplication} aria-label="Close leave application"><span aria-hidden="true" className="material-symbols-outlined">close</span></button></header>
        <form onSubmit={apply} className="flex min-h-0 flex-1 flex-col">
          <div className="ui-dialog-body">
            {error&&<p role="alert" className="rounded-xl bg-error-container p-3 text-sm text-on-error-container">{error}</p>}
            <fieldset disabled={busy} className="min-w-0 space-y-4">
              <div className="ui-editor-grid">
                {data.permissions.canManagePolicy?<label className="block text-sm font-semibold">Staff member<select className="ui-field mt-1 w-full" value={form.teacherId} required onChange={e=>setForm({...form,teacherId:e.target.value})}>{data.staff.map(staff=><option key={staff.id} value={staff.id}>{staff.name}{staff.id===user?.id?' (You)':''}</option>)}</select></label>:<div className="rounded-xl border border-outline-variant/30 bg-white p-3"><p className="text-xs text-on-surface-variant">Staff member</p><p className="mt-1 text-sm font-semibold">{data.staff.find(staff=>staff.id===user?.id)?.name||'Your staff account'}</p></div>}
                <label className="block text-sm font-semibold">Leave category<select className="ui-field mt-1 w-full" value={form.leaveType} onChange={e=>setForm({...form,leaveType:e.target.value as StaffLeave['leaveType']})}>{leaveTypes.map(type=><option key={type} value={type}>{label(type)}</option>)}</select></label>
                <label className="block text-sm font-semibold">Start date<input type="date" required className="ui-field mt-1 w-full" value={form.startDate} onChange={e=>setForm({...form,startDate:e.target.value})}/></label>
                <label className="block text-sm font-semibold">End date<input type="date" required min={form.startDate||undefined} className="ui-field mt-1 w-full" value={form.endDate} onChange={e=>setForm({...form,endDate:e.target.value})}/></label>
              </div>
              <p className="text-xs text-on-surface-variant">{data.policy.countWeekends?'Calendar days, including weekends.':'Working days, Monday to Friday.'} Pending applications reserve available leave days.</p>
              <label className="block text-sm font-semibold">Reason<textarea required maxLength={10000} className="ui-field mt-1 w-full" rows={3} placeholder="Briefly explain the reason for leave" value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})}/></label>
              <details className="ui-disclosure"><summary>Cover &amp; handover <span className="font-normal text-on-surface-variant">(optional)</span></summary><div className="mt-3 space-y-3">
                <label className="block text-sm font-semibold">Proposed substitute / cover<select className="ui-field mt-1 w-full" value={form.substituteTeacherId} onChange={e=>setForm({...form,substituteTeacherId:e.target.value})}><option value="">No cover assigned</option>{data.staff.filter(staff=>staff.id!==form.teacherId).map(staff=><option key={staff.id} value={staff.id}>{staff.name}</option>)}</select></label>
                <label className="block text-sm font-semibold">Handover notes<textarea maxLength={10000} className="ui-field mt-1 w-full" rows={2} placeholder="Tasks or lessons to hand over" value={form.handoverNotes} onChange={e=>setForm({...form,handoverNotes:e.target.value})}/></label>
              </div></details>
            </fieldset>
          </div>
          <footer className="ui-dialog-footer"><button type="button" className="ui-button ui-button-secondary" disabled={busy} onClick={closeApplication}>Cancel</button><button type="submit" className="ui-button ui-button-primary" disabled={busy}>{busy?'Submitting…':'Submit Application'}</button></footer>
        </form>
      </section>
    </div>}
    {review&&<div className="ui-dialog-backdrop z-50"><section ref={reviewDialog} role="dialog" aria-modal="true" aria-labelledby="review-leave-title" className="ui-dialog max-w-lg"><div className="ui-dialog-header"><h2 id="review-leave-title" className="text-xl font-bold">Review Leave Application</h2></div><div className="ui-dialog-body"><p className="mt-2 text-sm">{review.teacherName} · {review.startDate} to {review.endDate} · {review.daysCount} days</p>{error&&<p role="alert" className="mt-3 text-error">{error}</p>}<form className="mt-4 space-y-4" onSubmit={event=>{event.preventDefault();void mutate(()=>apiService.reviewLeave(review.id,decision,remarks),'Leave decision saved.',()=>setReview(null));}}><label className="block text-sm">Decision<select className="ui-field mt-1 w-full" value={decision} onChange={e=>setDecision(e.target.value as 'APPROVE'|'REJECT')}><option value="APPROVE">Approve</option><option value="REJECT">Reject</option></select></label><label className="block text-sm">Decision remarks<textarea required className="ui-field mt-1 w-full" rows={3} value={remarks} onChange={e=>setRemarks(e.target.value)}/></label><div className="flex justify-end gap-2"><button className="ui-button" type="button" disabled={busy} onClick={()=>setReview(null)}>Cancel</button><button className="ui-button ui-button-primary" type="submit" disabled={busy}>Save Decision</button></div></form></div></section></div>}
  </div>;
};
