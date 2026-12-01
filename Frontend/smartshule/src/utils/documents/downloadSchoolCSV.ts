import {captureApiRequestScope} from '../../services/api';
import {schoolCSVHeading} from './schoolLetterhead';
import {runDocumentOutput} from './reportOutput';
/** Human-readable report exports include school details above their unchanged data columns. */
export async function downloadSchoolCSV(content:string,filename:string){
  const currentScope=captureApiRequestScope();
  try{return await runDocumentOutput(async()=>{
    const {apiService}=await import('../../services/api');
    const response=await apiService.getSchool();
    if(!response.success||!response.data?.name)throw new Error('The school details could not be loaded for this report. Try again after reloading.');
    if(!currentScope())return;
    const csv='\ufeff'+schoolCSVHeading(response.data)+content.replace(/^\ufeff/,'');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  });}catch(error:any){window.alert(error.message||'The school report could not be downloaded.');return false;}
}
