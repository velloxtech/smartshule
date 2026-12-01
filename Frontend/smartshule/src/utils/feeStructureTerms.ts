import type {AcademicTerm, FeeItem, FeeStructure} from '../types';
import {resolveGradeName} from './formatters';
export type TermNumber=1|2|3;
export type FeeTermFilter='ALL'|'TERM_1'|'TERM_2'|'TERM_3';
export type FeeTermClassification=TermNumber|'ALL'|'UNKNOWN';
const annual=(id?:string)=>!id?.trim()||/^(all|annual|whole[_ ]year)$/i.test(id.trim());
/** Only explicit term tokens are safe; years and arbitrary ID suffixes are not term numbers. */
export function resolveTermNumber(input?:string):FeeTermClassification {
  if(annual(input))return 'ALL';
  const match=String(input).match(/(?:^|[^a-z0-9])(?:term[-_\s]*|t[-_\s]*)([123])(?=$|[^a-z0-9])/i);
  return match?Number(match[1]) as TermNumber:'UNKNOWN';
}
export function academicTermNumber(term:AcademicTerm):TermNumber|undefined {
  if([1,2,3].includes(Number(term.termNumber)))return Number(term.termNumber) as TermNumber;
  const fromName=resolveTermNumber(term.name);
  const parsed=typeof fromName==='number'?fromName:resolveTermNumber(term.id);
  return typeof parsed==='number'?parsed:undefined;
}
export function getStructureTermClassification(s:FeeStructure,terms:AcademicTerm[]=[]):FeeTermClassification {
  // The saved scope takes precedence over a user-editable title or serialized totals.
  if(annual(s.termId))return 'ALL';
  const saved=terms.find(t=>t.id===s.termId&&t.academicYearId===s.academicYearId);
  if(saved)return academicTermNumber(saved)||'UNKNOWN';
  const fromId=resolveTermNumber(s.termId);
  if(typeof fromId==='number')return fromId;
  const fromTitle=resolveTermNumber(s.title);
  return typeof fromTitle==='number'?fromTitle:'UNKNOWN';
}
export function getTermName(id?:string,terms:AcademicTerm[]=[]):string {
  if(annual(id))return 'All Terms';
  const saved=terms.find(t=>t.id===id);
  const number=saved?academicTermNumber(saved):resolveTermNumber(id);
  return typeof number==='number'?`Term ${number}`:'Term not resolved';
}
const amount=(value:unknown)=>Number(value)||0;
export function getItemTermAmount(item:FeeItem,term:TermNumber,isAnnual:boolean):number {
  const total=amount(item.amount);
  // Term-specific items already represent the full charge for that term.
  if(!isAnnual)return total;
  const key=`term${term}` as 'term1'|'term2'|'term3';
  if(item.termBreakdown?.[key]!=null)return amount(item.termBreakdown[key]);
  const division=item.termDivisions?.find(d=>Number(d.termNumber)===term);
  if(division?.amount!=null)return amount(division.amount);
  if(item.termPercentages?.[key]!=null)return Math.round(total*amount(item.termPercentages[key])/100);
  if(term===3)return Math.max(0,total-getItemTermAmount(item,1,true)-getItemTermAmount(item,2,true));
  return Math.round(total/3);
}
export function getStructureTermTotal(s?:FeeStructure,term?:TermNumber,terms:AcademicTerm[]=[]):number {
  if(!s)return 0;
  const total=s.totalAmount!=null?amount(s.totalAmount):(s.items||[]).reduce((sum,item)=>sum+amount(item.amount),0);
  if(!term)return total;
  const classification=getStructureTermClassification(s,terms);
  if(classification!=='ALL')return classification===term?total:0;
  const key=`term${term}` as 'term1'|'term2'|'term3';
  const explicit=s[`${key}Total` as 'term1Total'|'term2Total'|'term3Total'];
  if(explicit!=null)return amount(explicit);
  if(s.termBreakdown?.[key]!=null)return amount(s.termBreakdown[key]);
  if(s.items?.length)return s.items.reduce((sum,item)=>sum+getItemTermAmount(item,term,true),0);
  if(s.termPercentages?.[key]!=null)return Math.round(total*amount(s.termPercentages[key])/100);
  return term===3?Math.max(0,total-getStructureTermTotal(s,1,terms)-getStructureTermTotal(s,2,terms)):Math.round(total/3);
}
export function matchesFeeSearch(s:FeeStructure,search:string) {
  const q=search.toLowerCase().trim();
  return !q||[s.title,s.gradeLevel,resolveGradeName(s.gradeLevel),...(s.items||[]).map(item=>item.name)].some(value=>value?.toLowerCase().includes(q));
}
export function filterFeeStructures(rows:FeeStructure[],filter:FeeTermFilter,search='',terms:AcademicTerm[]=[]){
  const number=resolveTermNumber(filter);
  return rows.filter(s=>matchesFeeSearch(s,search)&&(filter==='ALL'||['ALL',number].includes(getStructureTermClassification(s,terms))));
}
export function buildFeeTiers(rows:FeeStructure[],terms:AcademicTerm[]=[]){
  const groups=new Map<string,{grade:string;year:string;term1?:FeeStructure;term2?:FeeStructure;term3?:FeeStructure;annual?:FeeStructure;documents:FeeStructure[]}>();
  // Pick the latest revision deterministically when old duplicate schedules are present.
  const sorted=[...rows].sort((a,b)=>(a.updatedAt||a.createdAt||'').localeCompare(b.updatedAt||b.createdAt||'')||a.id.localeCompare(b.id));
  for(const s of sorted){
    const key=JSON.stringify([s.academicYearId,s.gradeLevel]);
    const group=groups.get(key)||{grade:s.gradeLevel,year:s.academicYearId,documents:[]};
    const scope=getStructureTermClassification(s,terms);
    if(scope==='ALL')group.annual=s;
    else if(typeof scope==='number')group[`term${scope}` as 'term1'|'term2'|'term3']=s;
    group.documents.push(s);groups.set(key,group);
  }
  return [...groups.values()].map(group=>{
    const term1=group.term1||group.annual,term2=group.term2||group.annual,term3=group.term3||group.annual;
    const totalT1=getStructureTermTotal(term1,1,terms),totalT2=getStructureTermTotal(term2,2,terms),totalT3=getStructureTermTotal(term3,3,terms);
    return {gradeLevel:group.grade,academicYearId:group.year,gradeName:resolveGradeName(group.grade),term1,term2,term3,annual:group.annual,totalT1,totalT2,totalT3,annualTotal:totalT1+totalT2+totalT3,documents:group.documents};
  });
}
export function filterFeeTiers(tiers:ReturnType<typeof buildFeeTiers>,filter:FeeTermFilter,search='') {
  const number=resolveTermNumber(filter);
  return tiers.filter(tier=>{
    const documents=typeof number==='number'?[tier[`term${number}` as 'term1'|'term2'|'term3']].filter(Boolean) as FeeStructure[]:tier.documents;
    return documents.some(s=>matchesFeeSearch(s,search));
  });
}
/** Resolve calendar IDs by exact match before considering legacy term labels. */
export function selectFeeTerm(terms:AcademicTerm[],target?:string):string {
  if(annual(target))return 'ALL';
  const exact=terms.find(t=>t.id===target);if(exact)return exact.id;
  const number=resolveTermNumber(target);
  return typeof number==='number'?terms.find(t=>academicTermNumber(t)===number)?.id||target!:target!;
}
