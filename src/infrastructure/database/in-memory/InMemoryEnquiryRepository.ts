import { IEnquiryRepository } from '../../../core/ports/repositories/IEnquiryRepository';
import { Enquiry, EnquiryFilters, EnquiryNote, EnquiryStatus, EnquiryReplyResult, emptyEnquiryCounts } from '../../../core/domain/admissions/Enquiry';
export class InMemoryEnquiryRepository implements IEnquiryRepository {
  private entries = new Map<string, Enquiry>();
  async create(enquiry: Enquiry) { this.entries.set(enquiry.id, structuredClone(enquiry)); }
  async findById(schoolId: string, id: string) { const entry = this.entries.get(id); return entry?.schoolId === schoolId ? structuredClone(entry) : null; }
  async list(schoolId: string, filters: EnquiryFilters) {
    const all = [...this.entries.values()].filter(entry => entry.schoolId === schoolId);
    const counts = emptyEnquiryCounts(); all.forEach(entry => counts[entry.status]++);
    const search = (filters.search || '').toLowerCase();
    const filtered = all.filter(entry => (!filters.status || filters.status === entry.status) && (!search || [entry.name, entry.email, entry.phone || '', entry.message].some(value => value.toLowerCase().includes(search)))).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
    return { items: structuredClone(filtered.slice(filters.offset, filters.offset + filters.limit)), total: filtered.length, counts };
  }
  async update(schoolId: string, id: string, version: number, status: EnquiryStatus, note: EnquiryNote) {
    const entry = this.entries.get(id);
    if (!entry || entry.schoolId !== schoolId || entry.version !== version) return null;
    entry.status = status; entry.notes.push(structuredClone(note)); entry.updatedAt = note.createdAt; entry.version++;
    return structuredClone(entry);
  }
  async completeReply(schoolId: string, id: string, noteId: string, reservedVersion: number, result: EnquiryReplyResult, statusAfterReply?: EnquiryStatus) {
    const entry = this.entries.get(id);
    if (!entry || entry.schoolId !== schoolId) return null;
    const note = entry.notes.find(item => item.id === noteId && item.deliveryStatus === 'SENDING');
    if (!note) return null;
    Object.assign(note, result);
    if (statusAfterReply && entry.version === reservedVersion) { entry.status = statusAfterReply; note.status = statusAfterReply; }
    entry.version++; entry.updatedAt = result.completedAt;
    return structuredClone(entry);
  }
  async setNotificationStatus(schoolId: string, id: string, status: Enquiry['notificationStatus']) { const entry = this.entries.get(id); if (entry?.schoolId === schoolId) entry.notificationStatus = status; }
}
