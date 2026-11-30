import { EnquiryController, EnquirySchema } from '../../src/infrastructure/http/controllers/EnquiryController';

const enquiry = { name: ' Parent Enquirer ', email: 'parent@example.com', phone: '+254712345678', message: 'Is there space in PP1?' };

describe('Enquiries without student onboarding', () => {
  let originalEnv: NodeJS.ProcessEnv;
  beforeEach(() => {
    originalEnv = { ...process.env };
    process.env.ENQUIRIES_EMAIL = 'admissions@example.com';
  });
  afterEach(() => { process.env = originalEnv; });

  function setup() {
    const send = jest.fn().mockResolvedValue({ success: true, messageId: 'enquiry-email', timestamp: new Date() });
    const controller = new EnquiryController({ send });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
    const next = jest.fn();
    return { send, controller, res, next };
  }

  it('accepts only contact and message details, without a phone number', () => {
    const { phone, ...minimal } = enquiry;
    expect(EnquirySchema.parse(minimal)).toEqual({ ...minimal, name: 'Parent Enquirer' });
    for (const field of ['firstName', 'dateOfBirth', 'nationalId', 'gradeLevel', 'guardian', 'to', 'subject']) {
      expect(EnquirySchema.safeParse({ ...minimal, [field]: 'Unnecessary data' }).success).toBe(false);
    }
    for (const field of ['name', 'email', 'message']) {
      expect(EnquirySchema.safeParse({ ...minimal, [field]: '   ' }).success).toBe(false);
    }
  });

  it('delivers to the school inbox with the enquirer as the reply recipient', async () => {
    const { send, controller, res, next } = setup();
    await controller.submit({ body: enquiry } as any, res as any, next);
    expect(send).toHaveBeenCalledWith({
      to: 'admissions@example.com', replyTo: 'parent@example.com', subject: 'New school admissions enquiry',
      text: 'Name: Parent Enquirer\nEmail: parent@example.com\nPhone: +254712345678\n\nIs there space in PP1?'
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true, data: null }));
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects an arbitrary destination or admission payload before sending anything', async () => {
    const { send, controller, res, next } = setup();
    await controller.submit({ body: { ...enquiry, to: 'someone@example.com', guardian: {} } } as any, res as any, next);
    expect(send).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.any(Error));
  });

  it('does not report success when delivery fails', async () => {
    const { send, controller, res, next } = setup();
    send.mockResolvedValueOnce({ success: false, error: 'Unavailable' });
    await controller.submit({ body: enquiry } as any, res as any, next);
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
  });

  it('requires a configured school mailbox', async () => {
    const { send, controller, res, next } = setup();
    for (const field of ['ENQUIRIES_EMAIL', 'SCHOOL_EMAIL', 'EMAIL_REPLY_TO', 'SMTP_USER', 'EMAIL_FROM']) delete process.env[field];
    await controller.submit({ body: enquiry } as any, res as any, next);
    expect(send).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(503);
  });
});
