import type { AdmissionEnquiryStatus } from '../types';
export const ENQUIRY_STATUS_OPTIONS: { value: AdmissionEnquiryStatus; label: string; style: string }[] = [
  { value: 'NEW', label: 'New', style: 'bg-blue-50 text-blue-800 border-blue-200' },
  { value: 'IN_PROGRESS', label: 'In progress', style: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'AWAITING_PARENT', label: 'Awaiting parent', style: 'bg-purple-50 text-purple-800 border-purple-200' },
  { value: 'RESOLVED', label: 'Resolved', style: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { value: 'CLOSED', label: 'Closed', style: 'bg-slate-100 text-slate-700 border-slate-200' },
];
export const enquiryStatus = (status: AdmissionEnquiryStatus) => ENQUIRY_STATUS_OPTIONS.find(option => option.value === status) || ENQUIRY_STATUS_OPTIONS[0];
