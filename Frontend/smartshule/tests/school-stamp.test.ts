import assert from 'node:assert/strict';
import { formatSchoolStampDate, schoolStampHTML } from '../src/utils/schoolStamp';

assert.equal(formatSchoolStampDate('2026-11-28'), '28 NOV 2026');
assert.equal(formatSchoolStampDate('2026-11-28T22:30:00Z'), '29 NOV 2026');
assert.equal(formatSchoolStampDate(new Date('2026-01-01T00:00:00Z')), '01 JAN 2026');
assert.equal(formatSchoolStampDate('not-a-date'), '');
(globalThis as any).window = { location: { href: 'https://school.example/reports' } };
const printed = schoolStampHTML('2026-11-28');
assert.ok(printed.includes('28 NOV 2026'));
assert.ok(printed.includes('https://school.example/assets/grace-seeds-school-stamp-transparent.png'));
assert.ok(!schoolStampHTML().includes('<span'));
assert.ok(printed.includes('mix-blend-mode:multiply'));
assert.ok(printed.includes('opacity:0.62'));
assert.ok(!printed.includes('background:white'));
assert.ok(printed.includes('scale(1.7)'));
console.log('School stamp dates and print markup passed.');

// Exercise actual PDF output: transparent pixels and ink opacity must survive export.
(globalThis as any).window.atob=globalThis.atob;
(globalThis as any).window.btoa=globalThis.btoa;
const {jsPDF}=await import('jspdf');
const {readFile}=await import('node:fs/promises');
const {drawSchoolStamp}=await import('../src/utils/schoolStamp');
const asset=await readFile(new URL('../public/assets/grace-seeds-school-stamp-transparent.png',import.meta.url));
const originalFetch=globalThis.fetch;
const originalReader=(globalThis as any).FileReader;
try {
  globalThis.fetch=(async()=>({ok:true,blob:async()=>new Blob([asset],{type:'image/png'})})) as any;
  (globalThis as any).FileReader=class {
    result='';onload?:()=>void;onerror?:()=>void;
    readAsDataURL(blob:Blob){blob.arrayBuffer().then(bytes=>{this.result='data:image/png;base64,'+Buffer.from(bytes).toString('base64');this.onload?.();}).catch(()=>this.onerror?.());}
  };
  const pdf=new jsPDF();pdf.text('UNDERLYING DOCUMENT TEXT',30,40);
  pdf.rect=(()=>{throw new Error('A stamp must not paint a background rectangle.');}) as any;
  await drawSchoolStamp(pdf,20,20,40,'2026-11-30');
  const output=pdf.output();
  assert.ok(output.includes('/SMask'),'PDF must retain the transparent stamp alpha channel');
  assert.ok(output.includes('/ca 0.62'),'PDF ink must remain translucent');
  assert.ok(output.includes('UNDERLYING DOCUMENT TEXT'));
  assert.ok(output.includes('30 NOV 2026'));
  console.log('Transparent PDF stamp and background text checks passed.');
} finally {
  globalThis.fetch=originalFetch;(globalThis as any).FileReader=originalReader;
}
