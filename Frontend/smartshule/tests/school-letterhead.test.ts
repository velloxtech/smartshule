import assert from 'node:assert/strict';
import {test} from 'node:test';
import {schoolLetterheadHTML,schoolCSVHeading} from '../src/utils/documents/schoolLetterhead';
import {reportPDF,reportCSV} from '../src/utils/documents/reportOutput';
const school={name:'Example & School',address:'Box 12, Kisumu',phone:'+254700000000',email:'school@example.test',motto:'Learn < grow',logoDataUrl:'data:image/png;base64,fixture'};
test('print heading includes school identity, contacts, motto and logo and escapes text',()=>{
 const html=schoolLetterheadHTML(school);for(const text of ['Example &amp; School','Box 12, Kisumu','+254700000000','school@example.test','Learn &lt; grow','data-school-letterhead','alt="School logo"'])assert.ok(html.includes(text));assert.equal(html.split('<header ').length-1,1);
});
test('CSV school heading preserves commas and protects international telephone numbers from spreadsheet formulas',()=>{
 const csv=schoolCSVHeading(school);assert.ok(csv.includes('"Address","Box 12, Kisumu"'));assert.ok(csv.includes('"Telephone","\'+254700000000"'));assert.ok(csv.includes('"School","Example & School"'));
});
test('unconfigured school names cannot silently produce anonymous documents',()=>{
 assert.throws(()=>schoolLetterheadHTML({}),/school name/);assert.throws(()=>schoolCSVHeading({}),/school name/);
});
test('shared report PDF and CSV carry the same configured school details and one school heading',()=>{
 const report={title:'Test Register',school:school.name,letterhead:{...school,logoDataUrl:undefined},serial:'4G82S1S60',sections:[{title:'Records',columns:['Name'],rows:[['Example learner']]}]};
 const csv=reportCSV(report),pdf=reportPDF(report).output();
 for(const item of ['Box 12','school@example.test','Test Register']){assert.ok(csv.includes(item));assert.ok(pdf.includes(item));}
 assert.equal(csv.split(school.name).length-1,1);assert.ok(pdf.includes('Document serial: 4G82S1S60'));
});
