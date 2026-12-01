import { randomUUID } from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { IEmailService } from '../../../core/ports/services/IEmailService';
import { IEnquiryRepository } from '../../../core/ports/repositories/IEnquiryRepository';
import { Enquiry, ENQUIRY_STATUSES, EnquiryNote, EnquiryReplyResult } from '../../../core/domain/admissions/Enquiry';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../core/domain/shared/Errors';
import { UserRole } from '../../../core/domain/user/User';
import { AuthenticatedRequest } from '../middlewares/authMiddleware';

export const ENQUIRY_MANAGEMENT_ROLES = [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER, UserRole.ADMISSIONS];
export const EnquirySchema = z.object({
  name: z.string().trim().min(1).max(100), email: z.string().trim().email().max(254),
  phone: z.string().trim().max(30).optional(), message: z.string().trim().min(1).max(3000),
}).strict();
export const EnquiryUpdateSchema = z.object({ version: z.number().int().min(1), status: z.enum(ENQUIRY_STATUSES).optional(), note: z.string().trim().min(1).max(3000).optional() }).strict().refine(value => value.status || value.note, 'Choose a status or add a follow-up note.');
export const EnquiryReplySchema = z.object({ version: z.number().int().min(1), requestId: z.string().uuid(), subject: z.string().trim().min(1).max(180).refine(value => !/[\r\n]/.test(value), 'Use a single-line subject.'), message: z.string().trim().min(1).max(10000), statusAfterReply: z.enum(['AWAITING_PARENT', 'RESOLVED']).default('AWAITING_PARENT') }).strict();
const EnquiryListSchema = z.object({ status: z.enum(ENQUIRY_STATUSES).optional(), search: z.string().trim().max(200).optional(), page: z.coerce.number().int().min(1).max(100000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });

export class EnquiryController {
  constructor(private readonly emailService: Pick<IEmailService, 'send'>, private readonly enquiries: IEnquiryRepository, private readonly publicSchoolId: () => Promise<string>, private readonly schoolName: (schoolId: string) => Promise<string> = async () => 'School Admissions Office') {}
  private async staffSchool(req: AuthenticatedRequest) {
    if (!req.user || !ENQUIRY_MANAGEMENT_ROLES.includes(req.user.role)) throw new ForbiddenError('Admissions access is required.');
    if (req.user.schoolId) return req.user.schoolId;
    if (req.user.role === UserRole.SUPER_ADMIN) return this.publicSchoolId();
    throw new ForbiddenError('A school scope is required.');
  }
  public submit = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = EnquirySchema.parse(req.body);
      const schoolId = await this.publicSchoolId();
      if (!schoolId) throw new ValidationError('The school enquiry desk is not configured.');
      const timestamp = new Date().toISOString();
      const entry: Enquiry = { ...input, id: randomUUID(), schoolId, status: 'NEW', notes: [], version: 1, notificationStatus: 'PENDING', createdAt: timestamp, updatedAt: timestamp };
      // A notification failure must not lose an incoming enquiry or prompt a duplicate submission.
      await this.enquiries.create(entry);
      const configuredInbox = process.env.ENQUIRIES_EMAIL || process.env.SCHOOL_EMAIL || process.env.EMAIL_REPLY_TO || process.env.SMTP_USER || process.env.EMAIL_FROM || '';
      const inbox = (configuredInbox.match(/<([^>]+)>/)?.[1] || configuredInbox).trim();
      const mailUnavailable = process.env.NODE_ENV !== 'test' && (!process.env.SMTP_USER || !process.env.SMTP_PASS || process.env.EMAIL_TEST_MODE === 'true');
      let notificationStatus: Enquiry['notificationStatus'] = 'NOT_CONFIGURED';
      if (!mailUnavailable && z.string().email().safeParse(inbox).success) {
        try {
          const result = await this.emailService.send({ to: inbox, replyTo: input.email, subject: 'New school admissions enquiry', text: `Name: ${input.name}\nEmail: ${input.email}\nPhone: ${input.phone || 'Not provided'}\n\n${input.message}` });
          notificationStatus = result.success ? 'SENT' : 'FAILED';
        } catch { notificationStatus = 'FAILED'; }
      }
      try { await this.enquiries.setNotificationStatus(schoolId, entry.id, notificationStatus); }
      catch { /* The enquiry is safely saved; a pending notification remains visible to staff. */ }
      return res.status(200).json({ success: true, message: 'Your enquiry has been received by the admissions office.', data: { reference: entry.id } });
    } catch (error) { next(error); }
  };
  public list = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const schoolId = await this.staffSchool(req);
      const query = EnquiryListSchema.parse(req.query);
      const page = await this.enquiries.list(schoolId, { ...query, offset: (query.page - 1) * query.limit });
      res.json({ success: true, data: { ...page, page: query.page, limit: query.limit } });
    } catch (error) { next(error); }
  };
  public detail = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const schoolId = await this.staffSchool(req);
      const entry = await this.enquiries.findById(schoolId, String(req.params.id));
      if (!entry) throw new NotFoundError('Enquiry', String(req.params.id));
      res.json({ success: true, data: entry });
    } catch (error) { next(error); }
  };
  public update = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const schoolId = await this.staffSchool(req);
      const input = EnquiryUpdateSchema.parse(req.body);
      const current = await this.enquiries.findById(schoolId, String(req.params.id));
      if (!current) throw new NotFoundError('Enquiry', String(req.params.id));
      const status = input.status || current.status;
      const note: EnquiryNote = { id: randomUUID(), authorId: req.user!.userId, author: req.user!.email || 'Admissions staff', body: input.note || `Status changed to ${status.toLowerCase().replace(/_/g, ' ')}.`, status, createdAt: new Date().toISOString() };
      const updated = await this.enquiries.update(schoolId, current.id, input.version, status, note);
      if (!updated) throw new ConflictError('This enquiry was updated by another staff member. Reload it before saving your changes.');
      res.json({ success: true, data: updated });
    } catch (error) { next(error); }
  };
  public reply = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const schoolId = await this.staffSchool(req);
      const input = EnquiryReplySchema.parse(req.body);
      const current = await this.enquiries.findById(schoolId, String(req.params.id));
      if (!current) throw new NotFoundError('Enquiry', String(req.params.id));
      const returnExisting = (entry: Enquiry) => {
        const existing = entry.notes.find(note => note.kind === 'EMAIL_REPLY' && note.requestId === input.requestId);
        if (!existing) return false;
        if (existing.body !== input.message || existing.subject !== input.subject || existing.statusAfterReply !== input.statusAfterReply) {
          throw new ConflictError('This reply attempt already exists. Review its history before writing another reply.');
        }
        const deliveryStatus = existing.deliveryStatus === 'SENDING' ? 'UNKNOWN' : existing.deliveryStatus;
        res.status(deliveryStatus === 'UNKNOWN' ? 202 : 200).json({ success: true, data: { enquiry: entry, replyId: existing.id, deliveryStatus }, message: deliveryStatus === 'SENT' ? 'This reply was already sent.' : 'This reply attempt is recorded in the history. It has not been sent again.' });
        return true;
      };
      // Idempotency is checked before version/configuration so a retry never resends a saved attempt.
      if (returnExisting(current)) return;
      const mailUnavailable = process.env.NODE_ENV !== 'test' && (!process.env.SMTP_USER || !process.env.SMTP_PASS || process.env.EMAIL_TEST_MODE === 'true');
      if (mailUnavailable) { res.status(503).json({ success: false, message: 'School email sending is not configured. Ask the superadmin to configure SMTP before replying.' }); return; }
      if (current.notes.some(note => note.kind === 'EMAIL_REPLY' && note.deliveryStatus === 'SENDING' && Date.now() - new Date(note.createdAt).getTime() < 120000)) {
        throw new ConflictError('Another reply is being sent. Reload the enquiry to check its status before replying again.');
      }
      const name = await this.schoolName(schoolId);
      const timestamp = new Date().toISOString();
      const reply: EnquiryNote = { id: randomUUID(), kind: 'EMAIL_REPLY', requestId: input.requestId, to: current.email, subject: input.subject,
        body: input.message, deliveryStatus: 'SENDING', statusAfterReply: input.statusAfterReply,
        authorId: req.user!.userId, author: req.user!.email || 'Admissions staff', createdAt: timestamp };
      const reserved = await this.enquiries.update(schoolId, current.id, input.version, current.status, reply);
      if (!reserved) {
        const latest = await this.enquiries.findById(schoolId, current.id);
        if (latest && returnExisting(latest)) return;
        throw new ConflictError('This enquiry was updated by another staff member. Reload it before sending your reply.');
      }
      const configuredAddress = process.env.ENQUIRIES_EMAIL || process.env.SCHOOL_EMAIL || process.env.EMAIL_REPLY_TO || process.env.SMTP_USER || process.env.EMAIL_FROM || '';
      const replyTo = (configuredAddress.match(/<([^>]+)>/)?.[1] || configuredAddress).trim();
      let result: EnquiryReplyResult;
      try {
        const delivered = await this.emailService.send({ to: current.email, subject: input.subject,
          text: `Dear ${current.name},\n\n${input.message}\n\nAdmissions Office\n${name}\n\nYour original enquiry:\n${current.message}\n\nEnquiry reference: ${current.id}`,
          ...(z.string().email().safeParse(replyTo).success ? { replyTo } : {}) });
        result = { deliveryStatus: delivered.success ? 'SENT' : 'FAILED', completedAt: new Date().toISOString(), ...(delivered.messageId ? { providerMessageId: delivered.messageId } : {}) };
      } catch { result = { deliveryStatus: 'UNKNOWN', completedAt: new Date().toISOString() }; }
      let completed: Enquiry | null = null;
      try { completed = await this.enquiries.completeReply(schoolId, current.id, reply.id, reserved.version, result, result.deliveryStatus === 'SENT' ? input.statusAfterReply : undefined); }
      catch { /* Persisted SENDING attempts must never be silently resent after an ambiguous outcome. */ }
      const deliveryStatus = completed ? result.deliveryStatus : 'UNKNOWN';
      res.status(deliveryStatus === 'UNKNOWN' ? 202 : 200).json({ success: true, data: { enquiry: completed || reserved, replyId: reply.id, deliveryStatus }, message: deliveryStatus === 'SENT' ? 'Reply sent by email.' : deliveryStatus === 'FAILED' ? 'The email service did not accept this reply. The failed attempt is saved in the history.' : 'Sending could not be confirmed. Check the history and school sent mailbox before sending another reply.' });
    } catch (error) { next(error); }
  };

}
