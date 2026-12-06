export interface CurriculumFilterRow {classId?:string;className?:string;areaId?:string;areaName?:string}
export interface CurriculumFilters {classId:string;areaId:string;classLabel?:string;areaLabel?:string}
export const emptyCurriculumFilters:CurriculumFilters={classId:'',areaId:''};
export function restoreCurriculumFilters(scope:any):CurriculumFilters{
 const value=scope?.curriculumListFilters||{classId:scope?.classRoomId,areaId:scope?.learningAreaId};
 return {classId:typeof value.classId==='string'?value.classId:'',areaId:typeof value.areaId==='string'?value.areaId:'',classLabel:typeof value.classLabel==='string'?value.classLabel:undefined,areaLabel:typeof value.areaLabel==='string'?value.areaLabel:undefined};
}
export function curriculumFilterKey(id?:string,name?:string){return id||(name?.trim()?`name:${name.trim().toLocaleLowerCase()}`:'');}
export function matchesCurriculumFilters(row:CurriculumFilterRow,filters:CurriculumFilters){
 const matches=(selected:string,id?:string,name?:string,label?:string)=>!selected||curriculumFilterKey(id,name)===selected||(!id&&!!name&&!!label&&name.trim().toLocaleLowerCase()===label.trim().toLocaleLowerCase());
 return matches(filters.classId,row.classId,row.className,filters.classLabel)&&matches(filters.areaId,row.areaId,row.areaName,filters.areaLabel);
}
export function curriculumFilterOptions(rows:CurriculumFilterRow[],kind:'class'|'area',classId=''){
 const options=new Map<string,string>();
 for(const row of rows){
  if(kind==='area'&&classId&&curriculumFilterKey(row.classId,row.className)!==classId)continue;
  const id=kind==='class'?row.classId:row.areaId,name=kind==='class'?row.className:row.areaName;
  const key=curriculumFilterKey(id,name);
  if(key)options.set(key,name?.trim()||(kind==='class'?'Class name unavailable':'Learning area name unavailable'));
 }
 return Array.from(options,([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name));
}
