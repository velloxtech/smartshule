import { inflateRawSync } from 'zlib';
import { ValidationError } from '../../core/domain/shared/Errors';
export interface ExtractedSchemeTable {label:string;rows:string[][]}
export interface ExtractedSchemeDocument {tables:ExtractedSchemeTable[];text:string;warnings:string[]}
const MAX_EXPANDED=32*1024*1024;
const fail=(message:string):never=>{throw new ValidationError(message);};
function crc32(bytes:Buffer){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^(0xedb88320&-(crc&1));}return (crc^0xffffffff)>>>0;}
/** Small, bounded OOXML archive reader. Does not extract paths, execute macros, or follow relationships. */
export function readOfficeArchive(bytes:Buffer):Map<string,Buffer>{
 if(bytes.length>15*1024*1024)fail('Document exceeds the 15 MB import limit.');
 let end=-1;for(let offset=bytes.length-22;offset>=Math.max(0,bytes.length-65557);offset--)if(bytes.readUInt32LE(offset)===0x06054b50){end=offset;break;}
 if(end<0)fail('Invalid Office archive.');
 if(bytes.readUInt16LE(end+4)||bytes.readUInt16LE(end+6))fail('Multi-volume documents are not supported.');
 const count=bytes.readUInt16LE(end+10),directorySize=bytes.readUInt32LE(end+12),directoryOffset=bytes.readUInt32LE(end+16);
 if(count>512||count===0xffff||directoryOffset+directorySize>end||bytes.readUInt16LE(end+8)!==count)fail('Office archive exceeds safe limits.');
 const entries=new Map<string,Buffer>();let cursor=directoryOffset,total=0;
 for(let i=0;i<count;i++){
  if(cursor+46>bytes.length||bytes.readUInt32LE(cursor)!==0x02014b50)fail('Invalid archive directory.');
  const flags=bytes.readUInt16LE(cursor+8),method=bytes.readUInt16LE(cursor+10),crc=bytes.readUInt32LE(cursor+16),compressed=bytes.readUInt32LE(cursor+20),expanded=bytes.readUInt32LE(cursor+24),nameLength=bytes.readUInt16LE(cursor+28),extra=bytes.readUInt16LE(cursor+30),comment=bytes.readUInt16LE(cursor+32),local=bytes.readUInt32LE(cursor+42);
  const name=bytes.subarray(cursor+46,cursor+46+nameLength).toString('utf8');cursor+=46+nameLength+extra+comment;
  if(cursor>directoryOffset+directorySize||name.includes('..')||name.includes('\\')||name.startsWith('/')||entries.has(name)||flags&1||![0,8].includes(method))fail('Unsupported or unsafe archive entry.');
  total+=expanded;if(total>MAX_EXPANDED||expanded>MAX_EXPANDED||expanded>Math.max(1,compressed)*250)fail('Document expansion exceeds safe limits.');
  if(local+30>directoryOffset||bytes.readUInt32LE(local)!==0x04034b50)fail('Invalid archive entry.');
  const start=local+30+bytes.readUInt16LE(local+26)+bytes.readUInt16LE(local+28);
  if(start+compressed>directoryOffset)fail('Archive entry exceeds its bounds.');
  const data=method===0?Buffer.from(bytes.subarray(start,start+compressed)):inflateRawSync(bytes.subarray(start,start+compressed),{maxOutputLength:MAX_EXPANDED});
  if(data.length!==expanded||crc32(data)!==crc)fail('Corrupt Office document.');
  if(/vbaProject\.bin$/i.test(name))fail('Macro-enabled documents are not supported.');
  entries.set(name,data);
 }
 return entries;
}
function xml(bytes:Buffer|undefined){if(!bytes)return fail('Required document content is missing.');const value=bytes.toString('utf8');if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(value)||value.includes('\ufffd'))fail('Unsafe or unsupported XML content.');return value;}
function decode(value:string){return value.replace(/&(?:#(x[0-9a-f]+|\d+)|(amp|lt|gt|quot|apos));/gi,(_,code,named)=>{if(code){const n=code[0].toLowerCase()==='x'?parseInt(code.slice(1),16):Number(code);return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';}return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"} as any)[named.toLowerCase()];});}
function text(value:string){return decode(value.replace(/<(?:w:)?(?:br|tab)\b[^>]*\/?\s*>/g,'\n').replace(/<\/(?:w:)?p>/g,'\n').replace(/<[^>]*>/g,'')).trim();}
function attr(value:string,name:string){const match=value.match(new RegExp('(?:^|\\s)'+name+'=["\\\']([^"\\\']*)["\\\']'));return match?decode(match[1]):'';}
export function parseCsv(value:string):string[][]{
 value=value.replace(/^\ufeff/,'');if(value.includes('\0'))fail('CSV contains binary data.');
 const rows:string[][]=[];let row:string[]=[],cell='',quoted=false,closed=false;
 const pushCell=()=>{row.push(cell.trim());cell='';closed=false;};const pushRow=()=>{pushCell();if(row.some(Boolean))rows.push(row);row=[];if(rows.length>3000)fail('Import is limited to 3,000 rows.');};
 for(let i=0;i<value.length;i++){const c=value[i];if(quoted){if(c==='"'){if(value[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;}
  else if(c==='"'&&!cell&&!closed)quoted=true;else if(c===',')pushCell();else if(c==='\n'||c==='\r'){if(c==='\r'&&value[i+1]==='\n')i++;pushRow();}else if(closed&&!/\s/.test(c))fail('Malformed CSV quotation.');else cell+=c;
  if(cell.length>16000||row.length>60)fail('A source cell or row exceeds import limits.');
 }
 if(quoted)fail('CSV has an unclosed quoted field.');if(cell||row.length)pushRow();return rows;
}
export function extractSchemeDocument(name:string,bytes:Buffer):ExtractedSchemeDocument{
 if(name.toLowerCase().endsWith('.csv'))return {tables:[{label:'CSV',rows:parseCsv(bytes.toString('utf8'))}],text:bytes.toString('utf8'),warnings:[]};
 if(!/\.(docx|xlsx)$/i.test(name))fail('Reliable structured import supports DOCX tables, XLSX worksheets and CSV. Convert PDF or legacy DOC to a reviewed DOCX/XLSX document before importing. Scanned PDF OCR is not configured.');
 const entries=readOfficeArchive(bytes);const tables:ExtractedSchemeTable[]=[];const warnings:string[]=[];
 if(/\.docx$/i.test(name)){
  const content=xml(entries.get('word/document.xml'));let heading='Document';
  for(const part of content.matchAll(/<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g)){
   if(part[0].startsWith('<w:tbl')){
    const rows=[...part[0].matchAll(/<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g)].map(row=>[...row[1].matchAll(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g)].map(cell=>text(cell[1])));
    if(rows.some(r=>r.length===0))fail('A Word table contains merged or nested rows requiring manual correction.');
    tables.push({label:heading,rows});
   }else{const value=text(part[0]);if(/\bterm\s*(?:one|two|three|[123]|i{1,3})\b/i.test(value))heading=value;}
  }
  if([...entries.keys()].some(key=>/^word\/(header|footer|footnotes|endnotes)/.test(key)))warnings.push('Document headers, footers and notes are retained in the original file. Review them for scope or curriculum information not present in the body tables.');
  if(!tables.length)fail('No structured Word tables were found. Use the SmartShule template or paste the content into an Excel/CSV table.');
  if(/w:(?:vMerge|gridSpan)/.test(content))warnings.push('Merged Word cells detected. Review every extracted row and fill missing values; values are never propagated automatically.');
  return bounded({tables,text:text(content),warnings});
 }
 const workbook=xml(entries.get('xl/workbook.xml')),relationships=xml(entries.get('xl/_rels/workbook.xml.rels'));
 const shared=entries.has('xl/sharedStrings.xml')?[...xml(entries.get('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m=>text(m[1])):[];
 for(const sheet of workbook.matchAll(/<sheet\b([^>]*?)\/?\s*>/g)){
  const attributes=sheet[1];const name=attr(attributes,'name');const relationId=attr(attributes,'r:id');
  const relation=[...relationships.matchAll(/<Relationship\b([^>]*?)\/?\s*>/g)].find(m=>attr(m[1],'Id')===relationId);
  if(!relation||attr(relation[1],'TargetMode')==='External')return fail('Unsupported external worksheet relationship.');
  const target=attr(relation[1],'Target').replace(/^\//,'');const key=target.startsWith('xl/')?target:'xl/'+target;
  if(key.includes('..'))fail('Unsafe worksheet path.');const content=xml(entries.get(key));const rows:string[][]=[];
  for(const row of content.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)){
   const cells:string[]=[];
   for(const cell of row[1].matchAll(/<c\b([^>]*?)(?:\/\s*>|>([\s\S]*?)<\/c>)/g)){
    const ref=attr(cell[1],'r').match(/^([A-Z]+)\d+$/);if(!ref)return fail('Worksheet cells need explicit references.');
    let index=0;for(const char of ref[1])index=index*26+char.charCodeAt(0)-64;index--;if(index>=60)fail('Worksheet exceeds 60 columns.');
    const body=cell[2]||'';if(/<f(?:\s|>)/.test(body))fail('Formula cells are not imported. Save reviewed values in the import document.');
    const value=body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1]||'';const type=attr(cell[1],'t');
    cells[index]=type==='s'?shared[Number(value)]??fail('Invalid shared string reference.'):type==='inlineStr'?text(body):decode(value);
   }
   if(cells.some(Boolean))rows.push(Array.from({length:cells.length},(_,i)=>cells[i]||''));
  }
  if(/<mergeCell\b/.test(content))warnings.push(`Merged cells in ${name}: review missing values explicitly.`);
  tables.push({label:name,rows});
 }
 return bounded({tables,text:tables.map(t=>t.label+'\n'+t.rows.map(r=>r.join('\t')).join('\n')).join('\n'),warnings});
}
function bounded(result:ExtractedSchemeDocument){if(result.text.length>4*1024*1024)fail('Extracted text exceeds 4 MB. Split this source into smaller reviewed documents.');if(result.tables.reduce((n,t)=>n+t.rows.length,0)>3000||result.tables.some(t=>t.rows.some(r=>r.length>60||r.some(c=>c.length>16000))))fail('Import exceeds safe row, column or cell limits.');if(!result.tables.some(t=>t.rows.length))fail('No structured rows were extracted.');return result;}

/** Stored ZIP writer used only for generated templates; no source files are rewritten. */
export function writeOfficeArchive(files:Record<string,string>):Buffer{
 const local:Buffer[]=[],directory:Buffer[]=[];let offset=0;
 for(const [name,value] of Object.entries(files)){
  const filename=Buffer.from(name),body=Buffer.from(value);const checksum=crc32(body);
  const header=Buffer.alloc(30);header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);header.writeUInt16LE(0x800,6);header.writeUInt32LE(checksum,14);header.writeUInt32LE(body.length,18);header.writeUInt32LE(body.length,22);header.writeUInt16LE(filename.length,26);
  local.push(header,filename,body);
  const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(0x800,8);central.writeUInt32LE(checksum,16);central.writeUInt32LE(body.length,20);central.writeUInt32LE(body.length,24);central.writeUInt16LE(filename.length,28);central.writeUInt32LE(offset,42);directory.push(central,filename);offset+=header.length+filename.length+body.length;
 }
 const entries=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(Object.keys(files).length,8);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(entries.length,12);end.writeUInt32LE(offset,16);return Buffer.concat([...local,entries,end]);
}
const escapeXml=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
export const TEMPLATE_HEADERS=['Term','Week','Lesson','Strand','Sub-strand','Specific learning outcomes','Key inquiry questions','Learning experiences','Learning resources','Assessment methods','Reflection','Core competencies','Values','Pertinent and contemporary issues'];
export function schemeTemplate(format:'csv'|'docx'|'xlsx'){
 const rows=[TEMPLATE_HEADERS,...[1,2,3].map(n=>[String(n),'1','1',...Array(TEMPLATE_HEADERS.length-3).fill('')])];
 if(format==='csv')return Buffer.from(rows.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n'));
 const relationships=(target:string,type:string)=>`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`;
 if(format==='docx')return writeOfficeArchive({
  '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  '_rels/.rels':relationships('word/document.xml','officeDocument'),
  'word/document.xml':`<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>SmartShule scheme import template. Enter one lesson per row. Use the school's existing curriculum names and outcomes. Keep term boundaries explicit.</w:t></w:r></w:p><w:tbl>${rows.map(row=>'<w:tr>'+row.map(cell=>'<w:tc><w:p><w:r><w:t xml:space="preserve">'+escapeXml(cell)+'</w:t></w:r></w:p></w:tc>').join('')+'</w:tr>').join('')}</w:tbl></w:body></w:document>`
 });
 return writeOfficeArchive({
  '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  '_rels/.rels':relationships('xl/workbook.xml','officeDocument'),
  'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Scheme lessons" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':relationships('worksheets/sheet1.xml','worksheet'),
  'xl/worksheets/sheet1.xml':`<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((row,index)=>`<row r="${index+1}">${row.map((cell,column)=>`<c r="${String.fromCharCode(65+column)}${index+1}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`
 });
}
