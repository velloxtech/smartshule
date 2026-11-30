import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { IEmailService } from '../../../core/ports/services/IEmailService';

export const EnquirySchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(30).optional(),
  message: z.string().trim().min(1).max(3000)
}).strict();

export class EnquiryController {
  constructor(private readonly emailService: Pick<IEmailService, 'send'>) {}

  public submit = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const enquiry = EnquirySchema.parse(req.body);
      const configuredInbox = process.env.ENQUIRIES_EMAIL || process.env.SCHOOL_EMAIL || process.env.EMAIL_REPLY_TO || process.env.SMTP_USER || process.env.EMAIL_FROM || '';
      const inbox = (configuredInbox.match(/<([^>]+)>/)?.[1] || configuredInbox).trim();
      const mailUnavailable = process.env.NODE_ENV !== 'test' && (!process.env.SMTP_USER || !process.env.SMTP_PASS || process.env.EMAIL_TEST_MODE === 'true');
      if (mailUnavailable || !z.string().email().safeParse(inbox).success) {
        return res.status(503).json({ success: false, message: 'The enquiry inbox is unavailable. Please contact the school by phone.' });
      }
      const result = await this.emailService.send({
        to: inbox,
        replyTo: enquiry.email,
        subject: 'New school admissions enquiry',
        text: `Name: ${enquiry.name}\nEmail: ${enquiry.email}\nPhone: ${enquiry.phone || 'Not provided'}\n\n${enquiry.message}`
      });
      if (!result.success) {
        return res.status(502).json({ success: false, message: 'Your enquiry could not be delivered. Please try again or contact the school by phone.' });
      }
      return res.status(200).json({ success: true, message: 'Your enquiry has been sent to the admissions office.', data: null });
    } catch (error) {
      next(error);
    }
  };
}
