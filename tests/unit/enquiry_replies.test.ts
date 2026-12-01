import { EnquiryController, EnquiryReplySchema } from '../../src/infrastructure/http/controllers/EnquiryController';
import { InMemoryEnquiryRepository } from '../../src/infrastructure/database/in-memory/InMemoryEnquiryRepository';
import { PostgresEnquiryRepository } from '../../src/infrastructure/database/postgres/PostgresEnquiryRepository';
import { Enquiry } from '../../src/core/domain/admissions/Enquiry';
import { UserRole } from '../../src/core/domain/user/User';

const actor = { userId: 'officer', email: 'officer@example.test', role: UserRole.ADMISSIONS, schoolId: 'school-001' };
const command = { version: 1, requestId: '11111111-1111-4111-8111-111111111111', subject: 'Re: Available places', message: 'We have places in PP1. Please visit the admissions office.', statusAfterReply: 'AWAITING_PARENT' };
const response = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });
const request = (body: any = command, user: any = actor) => ({ user, params: { id: 'enquiry-1' }, body } as any);

describe('Replying to admissions enquiries', () => {
  let originalEnv: NodeJS.ProcessEnv;
  beforeEach(() => { originalEnv = { ...process.env }; process.env.NODE_ENV = 'test'; process.env.ENQUIRIES_EMAIL = 'admissions@school.example'; });
  afterEach(() => { process.env = originalEnv; });
  async function setup() {
    const repository = new InMemoryEnquiryRepository();
    const entry: Enquiry = { id: 'enquiry-1', schoolId: 'school-001', name: 'Parent Test', email: 'parent@example.test', message: 'Are places available in PP1?', status: 'NEW', notes: [], version: 1, notificationStatus: 'SENT', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await repository.create(entry);
    const send = jest.fn().mockResolvedValue({ success: true, messageId: 'smtp-message-1', timestamp: new Date() });
    const controller = new EnquiryController({ send }, repository, async () => 'school-001', async () => 'Grace Seeds School');
    const next = jest.fn();
    return { repository, entry, send, controller, next };
  }
  it('emails only the recorded enquirer, logs the response, and updates status after successful sending', async () => {
    const { repository, send, controller, next } = await setup(); const res = response();
    await controller.reply(request(), res as any, next);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'parent@example.test', replyTo: 'admissions@school.example', subject: command.subject, text: expect.stringContaining(command.message) }));
    expect(send.mock.calls[0][0].text).toContain('Grace Seeds School');
    expect(send.mock.calls[0][0].text).toContain('Are places available in PP1?');
    const saved = (await repository.findById('school-001', 'enquiry-1'))!;
    expect(saved.status).toBe('AWAITING_PARENT');
    expect(saved.notes).toHaveLength(1);
    expect(saved.notes[0]).toMatchObject({ kind: 'EMAIL_REPLY', deliveryStatus: 'SENT', authorId: actor.userId, to: 'parent@example.test', body: command.message, providerMessageId: 'smtp-message-1' });
    expect(res.json.mock.calls[0][0].data.deliveryStatus).toBe('SENT'); expect(next).not.toHaveBeenCalled();
  });
  it('can mark the question resolved after replying', async () => {
    const { repository, controller, next } = await setup();
    await controller.reply(request({ ...command, statusAfterReply: 'RESOLVED' }), response() as any, next);
    expect((await repository.findById('school-001', 'enquiry-1'))?.status).toBe('RESOLVED');
  });
  it('does not leak internal notes into outgoing emails', async () => {
    const { repository, controller, send, next } = await setup();
    await repository.update('school-001', 'enquiry-1', 1, 'IN_PROGRESS', { id: 'internal', authorId: 'staff', author: 'Staff', body: 'PRIVATE: internal discussion', createdAt: new Date().toISOString() });
    await controller.reply(request({ ...command, version: 2 }), response() as any, next);
    expect(send.mock.calls[0][0].text).not.toContain('PRIVATE');
    expect((await repository.findById('school-001', 'enquiry-1'))?.notes).toHaveLength(2);
  });
  it('does not resend when a successful attempt is retried with its original version', async () => {
    const { controller, send, next } = await setup();
    await controller.reply(request(), response() as any, next);
    const repeated = response(); await controller.reply(request(), repeated as any, next);
    expect(send).toHaveBeenCalledTimes(1); expect(repeated.json.mock.calls[0][0].data.deliveryStatus).toBe('SENT');
  });
  it('collapses simultaneous duplicate attempts into one email', async () => {
    const { controller, send, next, repository } = await setup();
    await Promise.all([response(), response()].map(res => controller.reply(request(), res as any, next)));
    expect(send).toHaveBeenCalledTimes(1); expect((await repository.findById('school-001', 'enquiry-1'))?.notes).toHaveLength(1); expect(next).not.toHaveBeenCalled();
  });
  it('rejects reuse of an attempt ID for different text', async () => {
    const { controller, send, next } = await setup();
    await controller.reply(request(), response() as any, next);
    await controller.reply(request({ ...command, message: 'Different answer' }), response() as any, next);
    expect(send).toHaveBeenCalledTimes(1); expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/already exists/) }));
  });
  it('keeps a failed email in history without changing the enquiry status', async () => {
    const { controller, send, repository, next } = await setup(); send.mockResolvedValueOnce({ success: false });
    const res = response(); await controller.reply(request(), res as any, next);
    const saved = (await repository.findById('school-001', 'enquiry-1'))!;
    expect(saved.status).toBe('NEW'); expect(saved.notes[0].deliveryStatus).toBe('FAILED'); expect(res.json.mock.calls[0][0].data.deliveryStatus).toBe('FAILED');
    await controller.reply(request(), response() as any, next); expect(send).toHaveBeenCalledTimes(1);
  });
  it('records an unconfirmed transport exception without automatically sending again', async () => {
    const { controller, send, repository, next } = await setup(); send.mockRejectedValueOnce(new Error('Connection lost'));
    const res = response(); await controller.reply(request(), res as any, next);
    expect(res.status).toHaveBeenCalledWith(202); expect((await repository.findById('school-001', 'enquiry-1'))?.notes[0].deliveryStatus).toBe('UNKNOWN');
    await controller.reply(request(), response() as any, next); expect(send).toHaveBeenCalledTimes(1);
  });
  it('does not resend if email succeeds but persisting the final confirmation fails', async () => {
    const { controller, send, repository, next } = await setup(); jest.spyOn(repository, 'completeReply').mockRejectedValueOnce(new Error('Database unavailable'));
    const res = response(); await controller.reply(request(), res as any, next);
    expect(res.json.mock.calls[0][0].data.deliveryStatus).toBe('UNKNOWN');
    expect((await repository.findById('school-001', 'enquiry-1'))?.notes[0].deliveryStatus).toBe('SENDING');
    await controller.reply(request(), response() as any, next); expect(send).toHaveBeenCalledTimes(1);
  });
  it('requires a durable reservation before sending any email', async () => {
    const { controller, send, repository, next } = await setup(); jest.spyOn(repository, 'update').mockRejectedValueOnce(new Error('Database unavailable'));
    await controller.reply(request(), response() as any, next);
    expect(send).not.toHaveBeenCalled(); expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
  it('preserves staff changes made while the email is sending', async () => {
    const { controller, send, repository, next } = await setup();
    let accept!: (value: any) => void; let started!: () => void;
    const sending = new Promise(resolve => { accept = resolve; }); const start = new Promise<void>(resolve => { started = resolve; });
    send.mockImplementationOnce(() => { started(); return sending; });
    const reply = controller.reply(request(), response() as any, next); await start;
    await controller.update(request({ version: 2, status: 'CLOSED', note: 'Handled by phone and closed.' }), response() as any, next);
    accept({ success: true }); await reply;
    const saved = (await repository.findById('school-001', 'enquiry-1'))!;
    expect(saved.status).toBe('CLOSED'); expect(saved.notes).toHaveLength(2); expect(saved.notes[0].deliveryStatus).toBe('SENT'); expect(next).not.toHaveBeenCalled();
  });
  it('rejects stale versions and cross-school or unrelated-role requests before sending', async () => {
    const { controller, send, next } = await setup();
    for (const user of [{ ...actor, schoolId: 'other-school' }, { ...actor, role: UserRole.PARENT }, { ...actor, role: UserRole.TEACHER }]) await controller.reply(request(command, user), response() as any, next);
    await controller.reply(request({ ...command, version: 3 }), response() as any, next);
    expect(send).not.toHaveBeenCalled(); expect(next).toHaveBeenCalledTimes(4);
  });
  it('blocks unconfigured or simulated production email sending', async () => {
    const { controller, send, repository, next } = await setup(); process.env.NODE_ENV = 'production'; process.env.EMAIL_TEST_MODE = 'true';
    const res = response(); await controller.reply(request(), res as any, next);
    expect(res.status).toHaveBeenCalledWith(503); expect(send).not.toHaveBeenCalled(); expect((await repository.findById('school-001', 'enquiry-1'))?.notes).toHaveLength(0);
  });
  it('validates content and rejects arbitrary destinations', () => {
    for (const input of [{ ...command, to: 'someone@example.test' }, { ...command, message: ' ' }, { ...command, subject: 'Header\nInjection' }, { ...command, requestId: 'invalid' }, { ...command, statusAfterReply: 'CLOSED' }]) expect(EnquiryReplySchema.safeParse(input).success).toBe(false);
  });
  it('uses a scoped atomic PostgreSQL completion that preserves newer status updates', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [] }); const repository = new PostgresEnquiryRepository({ query } as any);
    await repository.completeReply('school-001', 'enquiry-1', 'reply-1', 2, { deliveryStatus: 'SENT', completedAt: new Date().toISOString() }, 'RESOLVED');
    const [sql, values] = query.mock.calls[0];
    expect(sql).toContain('WHERE school_id=$1 AND id=$2'); expect(sql).toContain("item->>'deliveryStatus'='SENDING'"); expect(sql).toContain('CASE WHEN version=$5');
    expect(values.slice(0, 3)).toEqual(['school-001', 'enquiry-1', 'reply-1']);
  });
});
