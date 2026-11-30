import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getReportCardSignatures, reportSignatureDate, reportSignatoryHTML } from '../src/utils/reportCardSignatures';
import { ReportCardSignatory } from '../src/components/common/ReportCardSignatory';

const base = { documentId: 'report-1', documentType: 'REPORT_CARD', signatureDataSnapshot: 'data:image/png;base64,c2ln', signedAt: '2026-11-28T12:00:00Z' };
const teacher = { ...base, signerRole: 'TEACHER', signerUserId: 'teacher', signerName: 'Class Teacher' };
const head = { ...base, signerRole: 'HEAD_TEACHER', signerUserId: 'head', signerName: 'Headteacher' };
assert.equal(getReportCardSignatures([], 'report-1').complete, false);
assert.equal(getReportCardSignatures([teacher], 'report-1').complete, false);
assert.equal(getReportCardSignatures([head], 'report-1').complete, false);
const both = getReportCardSignatures([teacher, head], 'report-1');
assert.equal(both.complete, true);
assert.equal(both.classTeacher?.signerUserId, 'teacher');
assert.equal(both.headTeacher?.signerUserId, 'head');
assert.equal(getReportCardSignatures([teacher, { ...head, signerUserId: 'teacher' }], 'report-1').complete, false);
assert.equal(getReportCardSignatures([teacher, head], 'report-2').complete, false);
assert.equal(getReportCardSignatures([{ ...teacher, signatureDataSnapshot: '' }, head], 'report-1').complete, false);
assert.equal(getReportCardSignatures([teacher, { ...head, documentType: 'INVOICE' }], 'report-1').complete, false);
assert.equal(getReportCardSignatures([{ ...teacher, signerRole: 'CLASS_TEACHER' }, { ...head, signerRole: 'PRINCIPAL' }], 'report-1').complete, true);
assert.equal(getReportCardSignatures([teacher, { ...teacher, signedAt: '2026-11-29T12:00:00Z', signerName: 'Latest' }], 'report-1').classTeacher?.signerName, 'Latest');
assert.equal(reportSignatureDate(teacher), 'Date: 28/11/2026');
assert.equal(reportSignatureDate(), 'Pending signature');
for (const [title, signature] of [['CLASS TEACHER', teacher], ['HEADTEACHER / PRINCIPAL', head]] as const) {
  for (const output of [reportSignatoryHTML(title, signature), renderToStaticMarkup(React.createElement(ReportCardSignatory, { title, signature }))]) {
    assert.ok(output.includes(title));
    assert.ok(output.includes(signature.signerName));
    assert.ok(output.includes('28/11/2026'));
    assert.ok(output.includes(signature.signatureDataSnapshot));
  }
}
assert.ok(reportSignatoryHTML('CLASS TEACHER').includes('Pending signature'));
assert.ok(!reportSignatoryHTML('CLASS TEACHER', { ...teacher, signerName: '<script>bad</script>' }).includes('<script>'));
console.log('Report card dual signature checks passed.');
