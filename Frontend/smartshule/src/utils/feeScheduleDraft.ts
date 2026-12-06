import type { AcademicTerm, AcademicYear } from '../types';

export interface FeeScheduleDraft {
  academicYearId: string;
  termId: string;
  title: string;
  dueDate: string;
  items: Array<{ name: string; amount: string; isOptional: boolean }>;
}

export function feeScheduleDueDate(year?: AcademicYear, term?: AcademicTerm, saved?: string) {
  // Use the selected calendar, including future years, rather than the computer's year.
  return (saved || term?.endDate || year?.endDate || '').slice(0, 10);
}

export function validateFeeScheduleDraft(draft: FeeScheduleDraft): string | null {
  if (!draft.academicYearId || !draft.termId) return 'Select an academic year and term before saving.';
  if (!draft.title.trim()) return 'Please provide a schedule title.';
  const date = new Date(`${draft.dueDate}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== draft.dueDate) return 'Select a valid due date.';
  if (!draft.items.length) return 'At least one fee line item is required.';
  for (const item of draft.items) {
    if (!item.name.trim()) return 'Please provide a valid description for all line items.';
    const amount = Number(item.amount);
    if (!Number.isFinite(amount) || amount < 0) return `Enter a valid non-negative amount for "${item.name.trim()}".`;
    if (!item.isOptional && (!item.amount.trim() || amount <= 0)) return `Please specify an amount greater than zero for "${item.name.trim()}", or remove this component if it does not apply.`;
  }
  if (draft.items.reduce((sum, item) => sum + Number(item.amount), 0) <= 0) return 'Total fee amount must be greater than zero.';
  return null;
}
