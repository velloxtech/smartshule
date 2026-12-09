import {execFile} from 'child_process';
import {promises as fs} from 'fs';
import os from 'os';
import path from 'path';
import {ValidationError} from '../../core/domain/shared/Errors';
import {ExtractedSchemeDocument} from './SchemeDocumentParser';
/** Optional host capability. Never invoke a shell or fetch a remote converter. */
export async function extractSchemePdf(bytes:Buffer):Promise<ExtractedSchemeDocument>{
 const converter='/usr/bin/pdftotext';
 try{await fs.access(converter);}catch{throw new ValidationError('PDF text extraction is not installed on this server. Convert the source to a reviewed DOCX or XLSX table. Scanned PDF OCR is not configured.');}
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'smartshule-scheme-pdf-'));
 try{
  const filename=path.join(directory,'source.pdf');await fs.writeFile(filename,bytes,{mode:0o600});
  const content=await new Promise<string>((resolve,reject)=>execFile(converter,['-layout','-enc','UTF-8','-nopgbrk',filename,'-'],{timeout:15000,maxBuffer:4*1024*1024,windowsHide:true},(error,stdout)=>error?reject(new ValidationError('PDF extraction failed. The file may be encrypted, corrupt or require unsupported OCR.')):resolve(stdout)));
  if(!content.trim())throw new ValidationError('This PDF has no extractable text. Scanned PDF OCR is not configured; provide an editable Word or Excel version.');
  const rows=content.split(/\r?\n/).filter(line=>line.trim()).map(line=>line.trim().split(/\s{2,}/));
  if(rows.length>3000||rows.some(row=>row.length>60||row.some(cell=>cell.length>16000)))throw new ValidationError('PDF exceeds import row, column or cell limits.');
  return {text:content,tables:[{label:'PDF — term boundaries require review',rows}],warnings:['PDF extraction uses visual spacing. Verify every column, multiline value and term boundary against the original PDF. Correct uncertain values before import.']};
 }finally{await fs.rm(directory,{recursive:true,force:true});}
}
