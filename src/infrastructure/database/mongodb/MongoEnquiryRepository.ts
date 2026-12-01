import mongoose from 'mongoose';
import { IEnquiryRepository } from '../../../core/ports/repositories/IEnquiryRepository';
import { Enquiry, EnquiryFilters, EnquiryNote, EnquiryStatus, EnquiryReplyResult, ENQUIRY_STATUSES, emptyEnquiryCounts } from '../../../core/domain/admissions/Enquiry';
const schema = new mongoose.Schema({ id: { type: String, unique: true, required: true }, schoolId: { type: String, required: true }, name: String, email: String, phone: String, message: String, status: { type: String, enum: ENQUIRY_STATUSES }, notes: { type: [mongoose.Schema.Types.Mixed], default: [] }, notificationStatus: String, version: Number, createdAt: String, updatedAt: String }, { versionKey: false });
schema.index({ schoolId: 1, status: 1, createdAt: -1 });
const Model = mongoose.models.AdmissionsEnquiry || mongoose.model('AdmissionsEnquiry', schema);
const clean = (entry: any): Enquiry => { const { _id, ...record } = entry; return record as Enquiry; };
export class MongoEnquiryRepository implements IEnquiryRepository {
  async create(entry: Enquiry) { await Model.create(entry); }
  async findById(schoolId: string, id: string) { const entry = await Model.findOne({ schoolId, id }).lean(); return entry ? clean(entry) : null; }
  async list(schoolId: string, filters: EnquiryFilters) {
    const query: any = { schoolId, ...(filters.status ? { status: filters.status } : {}) };
    if (filters.search) { const expression = new RegExp(filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); query.$or = ['name', 'email', 'phone', 'message'].map(field => ({ [field]: expression })); }
    const [items, total, groups] = await Promise.all([Model.find(query).sort({ createdAt: -1, id: -1 }).skip(filters.offset).limit(filters.limit).lean(), Model.countDocuments(query), Model.aggregate([{ $match: { schoolId } }, { $group: { _id: '$status', count: { $sum: 1 } } }])]);
    const counts = emptyEnquiryCounts(); groups.forEach(group => { if (group._id in counts) counts[group._id as EnquiryStatus] = group.count; });
    return { items: items.map(clean), total, counts };
  }
  async update(schoolId: string, id: string, version: number, status: EnquiryStatus, note: EnquiryNote) { const entry = await Model.findOneAndUpdate({ schoolId, id, version }, { $set: { status, updatedAt: note.createdAt }, $push: { notes: note }, $inc: { version: 1 } }, { new: true }).lean(); return entry ? clean(entry) : null; }
  async completeReply(schoolId: string, id: string, noteId: string, reservedVersion: number, result: EnquiryReplyResult, statusAfterReply?: EnquiryStatus) {
    const scope = { schoolId, id, notes: { $elemMatch: { id: noteId, deliveryStatus: 'SENDING' } } };
    const fields: any = { updatedAt: result.completedAt };
    for (const [key, value] of Object.entries(result)) fields[`notes.$[reply].${key}`] = value;
    const options = { new: true, arrayFilters: [{ 'reply.id': noteId, 'reply.deliveryStatus': 'SENDING' }] };
    if (statusAfterReply) {
      const updated = await Model.findOneAndUpdate({ ...scope, version: reservedVersion }, { $set: { ...fields, status: statusAfterReply, 'notes.$[reply].status': statusAfterReply }, $inc: { version: 1 } }, options).lean();
      if (updated) return clean(updated);
    }
    const updated = await Model.findOneAndUpdate(scope, { $set: fields, $inc: { version: 1 } }, options).lean();
    return updated ? clean(updated) : null;
  }
  async setNotificationStatus(schoolId: string, id: string, notificationStatus: Enquiry['notificationStatus']) { await Model.updateOne({ schoolId, id }, { $set: { notificationStatus } }); }
}
