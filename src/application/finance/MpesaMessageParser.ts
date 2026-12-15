export interface ParsedMpesaMessage {
  transactionReference?: string;
  amount?: number;
  paymentDate?: string;
  phoneNumber?: string;
}

const IGNORED_TOKENS = new Set([
  'CONFIRMED', 'COMPLETED', 'MPESA', 'M-PESA', 'MESSAGE', 'PAYBILL', 'ACCOUNT',
  'SENT', 'PAID', 'RECEIVED', 'KSH', 'KES', 'USD'
]);

export function parseMpesaMessage(message?: string): ParsedMpesaMessage {
  if (!message?.trim()) return {};
  const text = message.replace(/\s+/g, ' ').trim();
  const upper = text.toUpperCase();
  const confirmedMatch = upper.match(/\b([A-Z0-9]{8,12})\b(?=\s+CONFIRMED\b)/);
  let transactionReference = confirmedMatch?.[1];

  if (!transactionReference) {
    const candidates = upper.match(/\b[A-Z0-9]{8,12}\b/g) || [];
    transactionReference = candidates.find(token =>
      /[A-Z]/.test(token) && /\d/.test(token) && !IGNORED_TOKENS.has(token)
    );
  }

  const amountMatch = upper.match(/(?:KSH|KES)\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.\d{1,2})?|[0-9]+(?:\.\d{1,2})?)/);
  const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : undefined;
  const dateMatch = text.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
  let paymentDate: string | undefined;
  if (dateMatch) {
    const year = dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3];
    paymentDate = `${year}-${dateMatch[2].padStart(2, '0')}-${dateMatch[1].padStart(2, '0')}`;
  }
  const phoneMatch = text.match(/\b(254\d{9}|0[17]\d{8})\b/);
  return {
    transactionReference,
    amount: amount && Number.isFinite(amount) ? amount : undefined,
    paymentDate,
    phoneNumber: phoneMatch?.[1]
  };
}
