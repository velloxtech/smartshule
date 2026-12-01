import { Enquiry, EnquiryFilters, EnquiryNote, EnquiryPage, EnquiryStatus, EnquiryReplyResult } from '../../domain/admissions/Enquiry';
export interface IEnquiryRepository {
  create(enquiry: Enquiry): Promise<void>;
  findById(schoolId: string, id: string): Promise<Enquiry | null>;
  list(schoolId: string, filters: EnquiryFilters): Promise<EnquiryPage>;
  update(schoolId: string, id: string, version: number, status: EnquiryStatus, note: EnquiryNote): Promise<Enquiry | null>;
  completeReply(schoolId: string, id: string, noteId: string, reservedVersion: number, result: EnquiryReplyResult, statusAfterReply?: EnquiryStatus): Promise<Enquiry | null>;
  setNotificationStatus(schoolId: string, id: string, status: Enquiry['notificationStatus']): Promise<void>;
}
