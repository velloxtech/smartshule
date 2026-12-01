import type {RecordOfWork,RecordOfWorkSummary} from '../types';
/** Display older structured text without changing the saved record or its assessment evidence. */
export function workText(value:unknown,depth=0):string{
  if(value==null||depth>3)return '';
  if(typeof value==='string')return value;
  if(typeof value==='number'||typeof value==='boolean')return String(value);
  if(Array.isArray(value))return value.map(item=>workText(item,depth+1)).filter(Boolean).join('\n');
  if(typeof value==='object')for(const key of ['text','name','label','title','value']){
    const text=workText((value as Record<string,unknown>)[key],depth+1);if(text)return text;
  }
  return '';
}
export function workReflection(record:Pick<RecordOfWork,'reflection'|'reflectionData'>):string{
  const direct=workText(record.reflection);if(direct)return direct;
  const sources=[record.reflection&&typeof record.reflection==='object'?record.reflection:undefined,record.reflectionData].filter(Boolean);
  const labels={whatWentWell:'What went well',challengesFaced:'Challenges',remedialPlan:'Remedial plan',nextSteps:'Next steps',generalRemarks:'General remarks'};
  for(const source of sources){
    const text=Object.entries(labels).map(([key,label])=>{const value=workText((source as Record<string,unknown>)[key]);return value?`${label}: ${value}`:'';}).filter(Boolean).join('\n');
    if(text)return text;
  }
  return '';
}
export function workRecordDisplay(record:RecordOfWork){
  const fields=['teacherName','className','streamName','subjectName','lessonTopic','strand','subStrand','reference','subjectAndGrade','strandAndWorkCovered','lessonDate','day','academicYear','term','returnReason','reviewRemarks'] as const;
  return {...Object.fromEntries(fields.map(key=>[key,workText(record[key])])) as Record<typeof fields[number],string>,reflection:workReflection(record)};
}
export function workRecordWeek(record:RecordOfWork):number|undefined{
  const number=Number(record.weekNumber||record.week);return Number.isInteger(number)&&number>0?number:undefined;
}
export function requireWorkRecords(data:unknown):RecordOfWork[]{
  if(!Array.isArray(data)||data.some(row=>!row||typeof row!=='object'||typeof row.id!=='string'||!row.id))throw new Error('The saved records could not be read. Refresh the records list and try again.');
  return data;
}
export function workSummary(data:unknown):RecordOfWorkSummary|null{
  if(!data||typeof data!=='object')return null;
  const keys=['totalLessons','draftsCount','submittedCount','approvedCount','returnedCount','reflectionsCount','officialCoveragePercentage'] as const;
  if(keys.some(key=>typeof (data as any)[key]!=='number'||!Number.isFinite((data as any)[key])||(data as any)[key]<0))return null;
  return data as RecordOfWorkSummary;
}
