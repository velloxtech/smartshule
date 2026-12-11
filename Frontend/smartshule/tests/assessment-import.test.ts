import assert from 'node:assert/strict';
import {test} from 'node:test';
import {parseAssessmentCSV} from '../src/utils/assessmentImport.ts';

test('imports named columns in any order, zero scores, escaped quotes and multiline comments', () => {
  const rows=parseAssessmentCSV('\uFEFFTeacher Remarks,Score,Admission Number,Learner Name\r\n"Said ""yes""\nand counted",0,ADM-001,"Achieng, Mary"\r\n');
  assert.deepEqual(rows,[{admissionNumber:'ADM-001',learnerName:'Achieng, Mary',score:'0',teacherRemarks:'Said "yes"\nand counted'}]);
});
test('supports formative levels and preserves blank results without assigning zero', () => {
  assert.deepEqual(parseAssessmentCSV('Adm No,Level,Score\n001,ME,\n002,,\n'),[{admissionNumber:'001',performanceLevel:'ME'},{admissionNumber:'002'}]);
});
test('rejects ambiguous headers, malformed CSV and oversized imports', () => {
  assert.throws(()=>parseAssessmentCSV('Admission Number,Adm No,Score\n001,002,8'),/same assessment field/);
  assert.throws(()=>parseAssessmentCSV('Name,Score\nMary,80'),/Admission Number/);
  assert.throws(()=>parseAssessmentCSV('Adm No,Score\n001,"8'),/unclosed/);
  assert.throws(()=>parseAssessmentCSV('Adm No,Score\n001,8,9'),/more values/);
  assert.throws(()=>parseAssessmentCSV('Adm No,Score\n'+Array.from({length:1001},(_,i)=>`${i},80`).join('\n')),/1,000/);
});
