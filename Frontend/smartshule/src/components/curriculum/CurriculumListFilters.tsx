import React from 'react';
import {curriculumFilterOptions,type CurriculumFilterRow,type CurriculumFilters} from '../../utils/curriculumListFilters';
interface Props {rows:CurriculumFilterRow[];value:CurriculumFilters;onChange:(value:CurriculumFilters)=>void;label?:string}
export function CurriculumListFilters({rows,value,onChange,label='Filter curriculum work'}:Props){
 const classes=curriculumFilterOptions(rows,'class'),areas=curriculumFilterOptions(rows,'area',value.classId);
 return <section aria-label={label} className="no-print rounded-[16px] border border-[#4b5563] bg-[#e2e8f0] p-3 sm:p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_4px_12px_rgba(16,24,40,0.04)]">
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] lg:items-end">
   <label className="block text-xs font-semibold">Class<select className="ui-field mt-1 w-full" value={value.classId} onChange={event=>{const selected=classes.find(row=>row.id===event.target.value);onChange({classId:event.target.value,classLabel:selected?.name,areaId:''});}}>
    <option value="">All classes</option>
    {value.classId&&!classes.some(row=>row.id===value.classId)&&<option value={value.classId}>{value.classLabel||'Selected class'}</option>}
    {classes.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
   </select></label>
   <label className="block text-xs font-semibold">Learning area / subject<select className="ui-field mt-1 w-full" value={value.areaId} onChange={event=>onChange({...value,areaId:event.target.value,areaLabel:areas.find(row=>row.id===event.target.value)?.name})}>
    <option value="">All learning areas</option>
    {value.areaId&&!areas.some(row=>row.id===value.areaId)&&<option value={value.areaId}>{value.areaLabel||'Selected learning area'}</option>}
    {areas.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
   </select></label>
   {(value.classId||value.areaId)&&<button type="button" className="ui-button ui-button-secondary" onClick={()=>onChange({classId:'',areaId:''})}>Clear class & subject</button>}
  </div>
 </section>;
}
