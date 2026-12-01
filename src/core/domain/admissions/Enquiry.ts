export const ENQUIRY_STATUSES = ['NEW', 'IN_PROGRESS', 'AWAITING_PARENT', 'RESOLVED', 'CLOSED'] as const;
export type EnquiryStatus = typeof ENQUIRY_STATUSES[number];
export type EnquiryReplyDelivery = 'SENDING' | 'SENT' | 'FAILED' | 'UNKNOWN';
export interface EnquiryReplyResult { deliveryStatus: Exclude<EnquiryReplyDelivery, 'SENDING'>; completedAt: string; providerMessageId?: string; }
export interface EnquiryNote { id: string; authorId: string; author: string; body: string; createdAt: string; status?: EnquiryStatus; kind?: 'EMAIL_REPLY'; requestId?: string; to?: string; subject?: string; deliveryStatus?: EnquiryReplyDelivery; completedAt?: string; providerMessageId?: string; statusAfterReply?: 'AWAITING_PARENT' | 'RESOLVED'; }
export interface Enquiry {
  id: string;
  schoolId: string;
  name: string;
  email: string;
  phone?: string;
  message: string;
  status: EnquiryStatus;
  notes: EnquiryNote[];
  notificationStatus: 'PENDING' | 'SENT' | 'FAILED' | 'NOT_CONFIGURED';
  version: number;
  createdAt: string;
  updatedAt: string;
}
export interface EnquiryFilters { status?: EnquiryStatus; search?: string; limit: number; offset: number; }
export interface EnquiryPage { items: Enquiry[]; total: number; counts: Record<EnquiryStatus, number>; }
export const emptyEnquiryCounts = (): Record<EnquiryStatus, number> => ({ NEW: 0, IN_PROGRESS: 0, AWAITING_PARENT: 0, RESOLVED: 0, CLOSED: 0 });
