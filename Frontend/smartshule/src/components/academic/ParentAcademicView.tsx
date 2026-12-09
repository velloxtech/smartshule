import React,{useEffect,useState} from 'react';
import {apiService,captureApiRequestScope} from '../../services/api';
import {useAuth} from '../../context/AuthContext';
import {AcademicPortfolio} from './AcademicPortfolio';
export function ParentAcademicView({daily=false}:{daily?:boolean}){
 const {user}=useAuth();const [children,setChildren]=useState<any[]>([]),[selected,setSelected]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{let live=true;const scope=captureApiRequestScope();setChildren([]);setSelected('');setError('');setLoading(true);apiService.getGuardianPortalData().then(r=>{if(!live||!scope())return;const rows=(r.data?.children||[]).filter((c:any)=>c.canViewAcademics!==false);setChildren(rows);setSelected(rows[0]?.id||'');}).catch(e=>{if(live&&scope())setError(e.message);}).finally(()=>{if(live&&scope())setLoading(false);});return()=>{live=false;};},[user?.id]);
 return <div className="min-w-0 space-y-4"><h1 className="text-xl font-bold text-primary">{daily?'Daily Learning Assessment':'Academic Portfolio'}</h1>{loading&&<p role="status">Loading linked learners…</p>}{error&&<p role="alert">{error}</p>}{!loading&&!children.length&&<p>No learners with academic viewing permission are linked to this account. Contact the school administration.</p>}{children.length>0&&<label className="block text-sm">Learner<select className="ui-field mt-1 w-full sm:max-w-sm" value={selected} onChange={e=>setSelected(e.target.value)}>{children.map(child=><option key={child.id} value={child.id}>{child.fullName||`${child.firstName} ${child.lastName}`} · {child.admissionNumber}</option>)}</select></label>}{selected&&<AcademicPortfolio key={selected} studentId={selected} daily={daily}/>}</div>;
}
