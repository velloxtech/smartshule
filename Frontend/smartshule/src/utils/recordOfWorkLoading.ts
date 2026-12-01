import {requireWorkRecords,workSummary} from './recordOfWorkDisplay';
type Result={success:boolean;data?:unknown;message?:string};
/** Summary totals are optional; a statistics outage must not hide successfully loaded work. */
export async function loadWorkRecords(readRecords:()=>Promise<Result>,readSummary:()=>Promise<Result>){
  const [records,summary]=await Promise.all([readRecords(),Promise.resolve().then(readSummary).catch(()=>null)]);
  if(!records.success)throw new Error(records.message||'Records of work could not be loaded. Please retry.');
  return {records:requireWorkRecords(records.data),summary:summary?.success?workSummary(summary.data):null};
}
