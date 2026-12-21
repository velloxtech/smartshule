export type ScholarshipAwardType = 'AMOUNT' | 'PERCENTAGE';
export type TransportDirection = 'ONE_WAY' | 'TWO_WAY';

export interface ScholarshipCalculationInput {
  originalFees?: number;
  awardType: ScholarshipAwardType;
  awardValue: number;
  approved: boolean;
}

export interface ScholarshipCalculation {
  originalFees: number;
  scholarshipAmount: number;
  netPayable: number;
}

function money(value: number): number {
  if (!Number.isFinite(value)) throw new Error('Financial amounts must be finite numbers');
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateScholarship(input: ScholarshipCalculationInput): ScholarshipCalculation {
  const originalFees = money(input.originalFees ?? 0);
  if (originalFees < 0 || input.awardValue < 0) throw new Error('Financial amounts cannot be negative');
  if (!input.approved) return { originalFees, scholarshipAmount: 0, netPayable: originalFees };
  if (input.awardType === 'PERCENTAGE' && input.awardValue > 100) {
    throw new Error('Scholarship percentage cannot exceed 100');
  }
  const scholarshipAmount = money(input.awardType === 'PERCENTAGE'
    ? originalFees * input.awardValue / 100
    : input.awardValue);
  const boundedScholarship = Math.min(originalFees, scholarshipAmount);
  return {
    originalFees,
    scholarshipAmount: money(boundedScholarship),
    netPayable: money(originalFees - boundedScholarship),
  };
}

export function calculateOutstandingBalance(netPayable: number, verifiedPayments: number): number {
  const payable = money(netPayable);
  const paid = money(verifiedPayments);
  if (payable < 0 || paid < 0) throw new Error('Financial amounts cannot be negative');
  return money(Math.max(0, payable - paid));
}

export function calculateTransportCharge(fullFee: number, direction: TransportDirection, oneWayPercentage = 60): number {
  const fee = money(fullFee);
  const percentage = money(oneWayPercentage);
  if (fee < 0) throw new Error('Transport fee cannot be negative');
  if (percentage <= 0 || percentage > 100) throw new Error('One-way percentage must be greater than 0 and at most 100');
  return money(direction === 'TWO_WAY' ? fee : fee * percentage / 100);
}

export function summarizeFeePosition(originalFees: number, scholarship: ScholarshipCalculationInput, verifiedPayments: number) {
  const calculation = calculateScholarship({ ...scholarship, originalFees });
  return {
    ...calculation,
    verifiedPayments: money(verifiedPayments),
    outstandingBalance: calculateOutstandingBalance(calculation.netPayable, verifiedPayments),
  };
}
