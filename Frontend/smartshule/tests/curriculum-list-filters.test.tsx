import React from 'react';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {curriculumFilterOptions,matchesCurriculumFilters,restoreCurriculumFilters} from '../src/utils/curriculumListFilters';
import {CurriculumListFilters} from '../src/components/curriculum/CurriculumListFilters';
import {useCurriculumListFilters} from '../src/hooks/useCurriculumListFilters';
import {rememberPlanningScope} from '../src/utils/planningPeriod';
const rows=[
 {classId:'pp1',className:'PP1',areaId:'math',areaName:'Mathematical Activities'},
 {classId:'pp1',className:'PP1',areaId:'language',areaName:'Language Activities'},
 {classId:'g4',className:'Grade 4',areaId:'english',areaName:'English'},
];
const all={classId:'',areaId:''};
test('class and learning area filters combine by exact IDs and clearing returns the full authorized input',()=>{
 assert.deepEqual(rows.filter(row=>matchesCurriculumFilters(row,{classId:'pp1',areaId:'math'})),[rows[0]]);
 assert.equal(rows.filter(row=>matchesCurriculumFilters(row,{classId:'pp1',areaId:'english'})).length,0);
 assert.equal(rows.filter(row=>matchesCurriculumFilters(row,all)).length,3);
 assert.equal(rows.filter(row=>matchesCurriculumFilters(row,{classId:'unassigned',areaId:''})).length,0);
});
test('subject options narrow to the selected class and remain deduplicated',()=>{
 assert.deepEqual(curriculumFilterOptions([...rows,rows[0]],'area','pp1').map(row=>row.id),['language','math']);
 assert.equal(curriculumFilterOptions(rows,'class').length,2);
 assert.equal(curriculumFilterOptions(rows,'area','unassigned').length,0);
});
test('legacy records can match known labels without matching a different explicit class ID',()=>{
 const scope={classId:'pp1',areaId:'math',classLabel:'PP1',areaLabel:'Mathematical Activities'};
 assert.equal(matchesCurriculumFilters({className:'PP1',areaName:'Mathematical Activities'},scope),true);
 assert.equal(matchesCurriculumFilters({...rows[0],classId:'other'},scope),false);
 assert.equal(matchesCurriculumFilters({className:'Grade 4',areaName:'Mathematical Activities'},scope),false);
});
test('selectors remain labelled and clearable when the current page has no matching work',()=>{
 const html=renderToStaticMarkup(<CurriculumListFilters rows={[]} value={{classId:'pp1',areaId:'math',classLabel:'PP1',areaLabel:'Mathematical Activities'}} onChange={()=>{}}/>);
 assert.match(html,/Class<select/);assert.match(html,/Learning area \/ subject<select/);
 assert.match(html,/value="pp1" selected/);assert.match(html,/value="math" selected/);
 assert.match(html,/Clear class &amp; subject/);assert.match(html,/sm:grid-cols-2/);
});
function nodes(node:React.ReactNode):React.ReactElement<any>[]{
 if(!React.isValidElement(node))return Array.isArray(node)?node.flatMap(nodes):[];
 return [node,...React.Children.toArray((node.props as any).children).flatMap(nodes)];
}
test('changing class resets the previous subject; choosing a subject preserves class',()=>{
 let changed:any;
 const controls=nodes(CurriculumListFilters({rows,value:{classId:'pp1',areaId:'math'},onChange:value=>{changed=value;}})).filter(node=>node.type==='select');
 controls[0].props.onChange({target:{value:'g4'}});
 assert.deepEqual(changed,{classId:'g4',classLabel:'Grade 4',areaId:''});
 controls[1].props.onChange({target:{value:'language'}});
 assert.equal(changed.classId,'pp1');assert.equal(changed.areaId,'language');
});
test('saved scope is restored per user and school, and unavailable storage does not break the page',t=>{
 const descriptor=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage'),store=new Map<string,string>();
 t.after(()=>{if(descriptor)Object.defineProperty(globalThis,'sessionStorage',descriptor);else delete (globalThis as any).sessionStorage;});
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:(key:string)=>store.get(key)||null,setItem:(key:string,value:string)=>store.set(key,value)}});
 const user={id:'teacher',schoolId:'school'};
 rememberPlanningScope(user,{academicYearId:'year',termId:'term',classRoomId:'pp1',learningAreaId:'math'});
 function Harness({account}:any){const {filters}=useCurriculumListFilters(account);return <div>{`${filters.classId}|${filters.areaId}`}</div>;}
 assert.match(renderToStaticMarkup(<Harness account={user}/>),/pp1\|math/);
 assert.match(renderToStaticMarkup(<Harness account={{...user,schoolId:'other'}}/>),/>\|</);
 assert.match(renderToStaticMarkup(<Harness account={{...user,id:'other'}}/>),/>\|</);
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,get(){throw Error('Storage blocked');}});
 assert.match(renderToStaticMarkup(<Harness account={user}/>),/>\|</);
});
test('malformed saved filters are ignored instead of crashing list pages',()=>{
 assert.deepEqual(restoreCurriculumFilters({curriculumListFilters:{classId:[],areaId:12}}),{...all,classLabel:undefined,areaLabel:undefined});
 assert.equal(restoreCurriculumFilters(null).classId,'');
});
