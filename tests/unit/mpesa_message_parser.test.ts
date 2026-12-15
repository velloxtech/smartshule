import { parseMpesaMessage } from '../../src/application/finance/MpesaMessageParser';

describe('parseMpesaMessage', () => {
  it('extracts common fields from a pasted confirmation SMS', () => {
    expect(parseMpesaMessage(
      'SH81KL90ZX Confirmed. Ksh 10,000 paid from 0712345678 to Grace Seeds School on 15/2/26.'
    )).toEqual({
      transactionReference: 'SH81KL90ZX',
      amount: 10000,
      paymentDate: '2026-02-15',
      phoneNumber: '0712345678'
    });
  });

  it('supports confirmation codes longer than ten characters', () => {
    expect(parseMpesaMessage('SH88VERIF01 Confirmed. KES 1,250.00 paid to SmartShule.').transactionReference)
      .toBe('SH88VERIF01');
  });
});
