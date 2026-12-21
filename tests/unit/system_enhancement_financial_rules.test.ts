import {
  calculateOutstandingBalance,
  calculateScholarship,
  calculateTransportCharge,
  summarizeFeePosition,
} from '../../src/core/domain/finance/SystemEnhancementFinancialRules';

describe('IABMS system enhancement financial rules', () => {
  it('calculates approved percentage scholarships without creating cash payments', () => {
    expect(calculateScholarship({ originalFees: 10000, awardType: 'PERCENTAGE', awardValue: 25, approved: true }))
      .toEqual({ originalFees: 10000, scholarshipAmount: 2500, netPayable: 7500 });
  });

  it('caps an approved fixed scholarship at original fees', () => {
    expect(calculateScholarship({ originalFees: 10000, awardType: 'AMOUNT', awardValue: 12000, approved: true }).netPayable)
      .toBe(0);
  });

  it('ignores pending or rejected scholarships in the payable calculation', () => {
    expect(calculateScholarship({ originalFees: 10000, awardType: 'AMOUNT', awardValue: 3000, approved: false }).netPayable)
      .toBe(10000);
  });

  it('calculates balance from verified payments only and never returns a negative arrears amount', () => {
    expect(calculateOutstandingBalance(7500, 2500)).toBe(5000);
    expect(calculateOutstandingBalance(7500, 9000)).toBe(0);
  });

  it('uses configurable transport percentages with the requested defaults', () => {
    expect(calculateTransportCharge(10000, 'TWO_WAY')).toBe(10000);
    expect(calculateTransportCharge(10000, 'ONE_WAY')).toBe(6000);
    expect(calculateTransportCharge(10000, 'ONE_WAY', 50)).toBe(5000);
  });

  it('returns the complete fee position in one backend calculation', () => {
    expect(summarizeFeePosition(10000, { awardType: 'AMOUNT', awardValue: 2000, approved: true }, 3000))
      .toMatchObject({ originalFees: 10000, scholarshipAmount: 2000, netPayable: 8000, verifiedPayments: 3000, outstandingBalance: 5000 });
  });
});
