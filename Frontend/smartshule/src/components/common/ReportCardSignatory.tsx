import React from 'react';
import { ReportCardSignature, reportSignatureDate } from '../../utils/reportCardSignatures';

export function ReportCardSignatory({ title, signature }: { title: string; signature?: ReportCardSignature }) {
  return <div className="flex-1 min-w-0 text-center">
    {signature?.signatureDataSnapshot ? <div className="mb-1">
      <img src={signature.signatureDataSnapshot} alt={`${title} signature`} className="max-h-7 max-w-full mx-auto object-contain" />
      <span className="text-[9px] print:text-[6pt] font-semibold text-emerald-700 block">Digitally signed: {signature.signerName}</span>
    </div> : <div className="border-b border-gray-500 w-full mx-auto mb-1 h-5" />}
    <div className="font-bold text-gray-900 text-[11px] print:text-[7pt]">{title}</div>
    <div className="text-gray-500 text-[9px] print:text-[6pt]">{reportSignatureDate(signature)}</div>
  </div>;
}
