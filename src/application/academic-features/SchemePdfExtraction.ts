import {execFile} from 'child_process';
import {promises as fs} from 'fs';
import os from 'os';
import path from 'path';
import {ValidationError} from '../../core/domain/shared/Errors';
import {ExtractedSchemeDocument} from './SchemeDocumentParser';
/** Bounded temporary PDF extraction. Never invoke a shell or fetch a remote converter. */
let activePdfExtractions=0;
export async function extractSchemePdf(bytes:Buffer):Promise<ExtractedSchemeDocument>{
 if(activePdfExtractions>=1)throw new ValidationError('A scanned PDF is currently being analysed. Retry shortly.');
 activePdfExtractions++;
 try{
 const converter='/usr/bin/pdftotext';
 try{await fs.access(converter);}catch{throw new ValidationError('PDF text extraction is not installed on this server. Convert the source to a reviewed DOCX or XLSX table. Scanned PDF OCR is not configured.');}
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'smartshule-scheme-pdf-'));
 try{
  const filename=path.join(directory,'source.pdf');await fs.writeFile(filename,bytes,{mode:0o600});
  const content=await new Promise<string>((resolve,reject)=>execFile(converter,['-layout','-enc','UTF-8','-nopgbrk',filename,'-'],{timeout:15000,maxBuffer:4*1024*1024,windowsHide:true},(error,stdout)=>error?reject(new ValidationError('PDF extraction failed. The file may be encrypted, corrupt or require unsupported OCR.')):resolve(stdout)));
  let extracted=content;
  let ocr=false;
  const pdfInfo=await new Promise<string>((resolve,reject)=>execFile('/usr/bin/pdfinfo',[filename],{timeout:10000,maxBuffer:256*1024,windowsHide:true},(error,stdout)=>error?reject(new ValidationError('Could not inspect the PDF. Check that it is readable and not encrypted.')):resolve(stdout)));
  const pageCount=Number(pdfInfo.match(/^Pages:\s+(\d+)/m)?.[1]||0);
  if(!pageCount)throw new ValidationError('Could not determine the PDF page count.');
  if(!content.trim()||content.trim().length<pageCount*80){
   if(pageCount>20)throw new ValidationError('Scanned PDF OCR is limited to 20 pages per import. Split the document and import each part.');
   const prefix=path.join(directory,'page');
   await new Promise<void>((resolve,reject)=>execFile('/usr/bin/pdftoppm',['-f','1','-l','20','-r','150','-png',filename,prefix],{timeout:30000,maxBuffer:256*1024,windowsHide:true},error=>error?reject(new ValidationError('Could not prepare scanned PDF pages for OCR.')):resolve()));
   const pages=(await fs.readdir(directory)).filter(file=>/^page-\d+\.png$/.test(file)).sort((a,b)=>Number(a.match(/page-(\d+)/)?.[1])-Number(b.match(/page-(\d+)/)?.[1]));
   if(pages.length!==pageCount)throw new ValidationError('Could not prepare every scanned PDF page for OCR.');
   const recognized:string[]=[];
   for(const page of pages){
    const pageText=await new Promise<string>((resolve,reject)=>execFile('/usr/bin/tesseract',[path.join(directory,page),'stdout','-l','eng','--psm','6','-c','preserve_interword_spaces=1'],{timeout:15000,maxBuffer:1024*1024,windowsHide:true,env:{...process.env,OMP_THREAD_LIMIT:'1'}},(error,stdout)=>error?reject(new ValidationError('OCR could not read one of the scanned pages. Check image quality and try a clearer scan.')):resolve(stdout)));
    recognized.push(pageText);
   }
   extracted=recognized.join('\n');ocr=true;
  }
  if(!extracted.trim())throw new ValidationError('No readable text was found in this PDF. Try a clearer scan or an editable DOCX/XLSX file.');
  if(extracted.length>4*1024*1024)throw new ValidationError('Extracted PDF text exceeds 4 MB. Split the source into smaller documents.');
  const rows=extracted.split(/\r?\n/).filter(line=>line.trim()).map(line=>line.trim().split(/\s{2,}/));
  if(rows.length>3000||rows.some(row=>row.length>60||row.some(cell=>cell.length>16000)))throw new ValidationError('PDF exceeds import row, column or cell limits.');
  return {text:extracted,tables:[{label:ocr?'Scanned PDF — OCR, verify all extracted values':'PDF — term boundaries require review',rows}],warnings:[ocr?'OCR was applied to a scanned PDF. Verify every extracted word, column, number and term boundary before saving.':'PDF extraction uses visual spacing. Verify every column, multiline value and term boundary before saving.']};
 }finally{await fs.rm(directory,{recursive:true,force:true});}
 }finally{activePdfExtractions--;}
}
