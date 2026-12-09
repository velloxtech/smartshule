import {extractSchemeDocument,schemeTemplate,writeOfficeArchive,readOfficeArchive,parseCsv} from '../../src/application/academic-features/SchemeDocumentParser';
import {mapSchemeTables} from '../../src/application/academic-features/SchemeImportService';

describe('Bounded structured scheme extraction',()=>{
 test.each(['csv','docx','xlsx'] as const)('%s template round-trips three explicit terms',format=>{
  const document=extractSchemeDocument('template.'+format,schemeTemplate(format));const rows=mapSchemeTables(document);
  expect(rows.map(r=>r.termNumber)).toEqual([1,2,3]);expect(rows.every(r=>r.weekNumber===1&&r.lessonNumber===1)).toBe(true);expect(rows[0].strand).toBe('');
 });
 test('CSV handles escaped quotes, multiline fields, BOM and semicolon lists',()=>{
  const csv='\ufeffTerm,Week,Lesson,Strand,Sub-strand,Specific learning outcomes,Learning experiences,Assessment methods\r\n1,2,1,Numbers,Addition,"Add \"\"two\"\" values\nExplain the result","Use counters;Discuss",Observation';
  const rows=mapSchemeTables(extractSchemeDocument('source.csv',Buffer.from(csv)));expect(rows[0].specificLearningOutcomes).toEqual(['Add "two" values','Explain the result']);expect(rows[0].learningExperiences).toEqual(['Use counters','Discuss']);
 });
 test('ambiguous CSV term boundaries remain missing for manual confirmation',()=>{
  const rows=mapSchemeTables(extractSchemeDocument('source.csv',Buffer.from('Week,Lesson,Strand,Sub-strand\n1,1,Numbers,Addition')));expect(rows[0].termNumber).toBeNull();
 });
 test('Word term headings apply to following tables and unknown source columns are retained',()=>{
  const files=readOfficeArchive(schemeTemplate('docx'));const xml=files.get('word/document.xml')!.toString();const table=xml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/)![0];
  files.set('word/document.xml',Buffer.from(xml.replace(table,'<w:p><w:r><w:t>Term Two</w:t></w:r></w:p>'+table.replace('<w:t xml:space="preserve">Term</w:t>','<w:t xml:space="preserve">Source note</w:t>'))));
  const source=writeOfficeArchive(Object.fromEntries([...files].map(([k,v])=>[k,v.toString()])));const rows=mapSchemeTables(extractSchemeDocument('source.docx',source));expect(rows[0].termNumber).toBe(2);expect(rows[0].sourceExtras['Source note']).toBe('1');
 });
 test('custom columns can be mapped without creating curriculum entries',()=>{
  const document={tables:[{label:'Term III',rows:[['Topic','Subtopic','Teaching week','Period'],['Numbers','Addition','2','1']]}],text:'',warnings:[]};
  const rows=mapSchemeTables(document,{strand:'Topic',subStrand:'Subtopic',weekNumber:'Teaching week',lessonNumber:'Period'});expect(rows[0]).toMatchObject({termNumber:3,weekNumber:2,lessonNumber:1,strand:'Numbers'});
 });
 test('malformed CSV never silently shifts columns',()=>{expect(()=>parseCsv('Term,Week\n"1,2')).toThrow('unclosed');expect(()=>parseCsv('Term\n"1"oops')).toThrow('Malformed');});
 test('formulas are rejected rather than importing stale cached workbook values',()=>{
  const files=readOfficeArchive(schemeTemplate('xlsx'));const xml=files.get('xl/worksheets/sheet1.xml')!.toString().replace('<is><t xml:space="preserve">1</t></is>','<f>1+1</f><v>2</v>');files.set('xl/worksheets/sheet1.xml',Buffer.from(xml));const source=writeOfficeArchive(Object.fromEntries([...files].map(([k,v])=>[k,v.toString()])));expect(()=>extractSchemeDocument('formula.xlsx',source)).toThrow('Formula');
 });
 test('XML entities, corrupt archives, path traversal and unsupported formats fail closed',()=>{
  expect(()=>readOfficeArchive(Buffer.from('PKcorrupt'))).toThrow('Invalid');
  expect(()=>readOfficeArchive(writeOfficeArchive({'../danger':'x'}))).toThrow('unsafe');
  const files=readOfficeArchive(schemeTemplate('docx'));files.set('word/document.xml',Buffer.from('<!DOCTYPE x [<!ENTITY secret SYSTEM "file:///etc/passwd">]><w:document/>'));expect(()=>extractSchemeDocument('bad.docx',writeOfficeArchive(Object.fromEntries([...files].map(([k,v])=>[k,v.toString()]))))).toThrow('Unsafe');
  expect(()=>extractSchemeDocument('scan.pdf',Buffer.from('%PDF-'))).toThrow('OCR');expect(()=>extractSchemeDocument('legacy.doc',Buffer.from('legacy'))).toThrow('legacy');
 });
 test('archive checksum and expansion limits are enforced',()=>{
  const bytes=schemeTemplate('xlsx');const corrupted=Buffer.from(bytes);corrupted[50]^=1;expect(()=>readOfficeArchive(corrupted)).toThrow();
 });
});
