export interface ReportCardSignature {
  documentId?: string;
  documentType?: string;
  signerRole?: string;
  signerUserId?: string;
  signerName?: string;
  signatureDataSnapshot?: string;
  signedAt?: string;
}

export function getReportCardSignatures(records: ReportCardSignature[], documentId: string) {
  const signatures = records.filter(record =>
    (!record.documentId || record.documentId === documentId) &&
    (!record.documentType || record.documentType === 'REPORT_CARD') && record.signatureDataSnapshot
  ).slice().sort((a, b) => (Date.parse(b.signedAt || '') || 0) - (Date.parse(a.signedAt || '') || 0));
  const classTeacher = signatures.find(record => ['TEACHER', 'CLASS_TEACHER'].includes((record.signerRole || '').toUpperCase()));
  const headTeacher = signatures.find(record => ['HEAD_TEACHER', 'PRINCIPAL', 'SUPER_ADMIN'].includes((record.signerRole || '').toUpperCase()) &&
    (!classTeacher?.signerUserId || record.signerUserId !== classTeacher.signerUserId));
  return { classTeacher, headTeacher, complete: Boolean(classTeacher && headTeacher) };
}

export function reportSignatureDate(signature?: ReportCardSignature): string {
  if (!signature) return 'Pending signature';
  const date = new Date(signature.signedAt || '');
  return Number.isNaN(date.getTime()) ? 'Date not recorded' : `Date: ${date.toLocaleDateString('en-GB', { timeZone: 'Africa/Nairobi' })}`;
}

const escapeHTML = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));

export function reportSignatoryHTML(title: string, signature?: ReportCardSignature): string {
  return `<div class="signatory-inner" style="flex:1;min-width:0">
    ${signature?.signatureDataSnapshot ? `<img src="${escapeHTML(signature.signatureDataSnapshot)}" alt="${escapeHTML(title)} signature" style="max-height:24px;max-width:100%;margin:0 auto 2px;display:block"/><div style="font-size:7pt;color:#047857;font-weight:600">Digitally signed: ${escapeHTML(signature.signerName || '')}</div>` : '<div class="sig-line-rule"></div>'}
    <div class="head-teacher-name">${escapeHTML(title)}</div>
    <div style="font-size:7pt;color:#666;margin-top:1px">${escapeHTML(reportSignatureDate(signature))}</div>
  </div>`;
}
