import { EnquiryController, EnquirySchema, EnquiryUpdateSchema } from '../../src/infrastructure/http/controllers/EnquiryController';
import { InMemoryEnquiryRepository } from '../../src/infrastructure/database/in-memory/InMemoryEnquiryRepository';
import { PostgresEnquiryRepository } from '../../src/infrastructure/database/postgres/PostgresEnquiryRepository';
import { UserRole } from '../../src/core/domain/user/User';

const enquiry = { name: ' Parent Enquirer ', email: 'parent@example.com', phone: '+254712345678', message: 'Is there space in PP1?' };
const actor = { userId: 'officer', email: 'officer@example.com', role: UserRole.ADMISSIONS, schoolId: 'school-001' };
const response = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });

describe('Admission enquiry inbox', () => {
  let originalEnv: NodeJS.ProcessEnv;
  beforeEach(() => { originalEnv = { ...process.env }; process.env.ENQUIRIES_EMAIL = 'admissions@example.com'; });
  afterEach(() => { process.env = originalEnv; });
  function setup() {
    const send = jest.fn().mockResolvedValue({ success: true, messageId: 'enquiry-email', timestamp: new Date() });
    const repository = new InMemoryEnquiryRepository();
    const controller = new EnquiryController({ send }, repository, async () => 'school-001');
    const next = jest.fn();
    const submit = async (input = enquiry) => { const res = response(); await controller.submit({ body: input } as any, res as any, next); return res.json.mock.calls[0]?.[0]?.data?.reference as string; };
    return { send, repository, controller, next, submit };
  }
  it('accepts contact/message fields and rejects arbitrary destinations or admission payloads', () => {
    const { phone, ...minimal } = enquiry;
    expect(EnquirySchema.parse(minimal).name).toBe('Parent Enquirer');
    for (const field of ['firstName', 'dateOfBirth', 'nationalId', 'schoolId', 'status', 'guardian', 'to', 'subject']) expect(EnquirySchema.safeParse({ ...minimal, [field]: 'Unnecessary data' }).success).toBe(false);
    for (const field of ['name', 'email', 'message']) expect(EnquirySchema.safeParse({ ...minimal, [field]: '   ' }).success).toBe(false);
  });
  it('saves a new enquiry before notifying the school, without creating a learner', async () => {
    const { send, repository, submit, next } = setup();
    const id = await submit();
    expect(id).toBeTruthy();
    expect(await repository.findById('school-001', id)).toMatchObject({ name: 'Parent Enquirer', status: 'NEW', version: 1, notes: [], notificationStatus: 'SENT' });
    expect(send).toHaveBeenCalledWith({ to: 'admissions@example.com', replyTo: 'parent@example.com', subject: 'New school admissions enquiry', text: 'Name: Parent Enquirer\nEmail: parent@example.com\nPhone: +254712345678\n\nIs there space in PP1?' });
    expect(next).not.toHaveBeenCalled();
  });
  it.each(['failure', 'exception', 'unconfigured'])('keeps enquiries available to staff when notification is %s', async mode => {
    const { send, repository, submit } = setup();
    if (mode === 'failure') send.mockResolvedValueOnce({ success: false });
    if (mode === 'exception') send.mockRejectedValueOnce(new Error('SMTP down'));
    if (mode === 'unconfigured') for (const key of ['ENQUIRIES_EMAIL', 'SCHOOL_EMAIL', 'EMAIL_REPLY_TO', 'SMTP_USER', 'EMAIL_FROM']) delete process.env[key];
    const id = await submit();
    expect(id).toBeTruthy();
    expect((await repository.findById('school-001', id))?.notificationStatus).toBe(mode === 'unconfigured' ? 'NOT_CONFIGURED' : 'FAILED');
    if (mode === 'unconfigured') expect(send).not.toHaveBeenCalled();
  });
  it('does not notify or report success when the database save fails', async () => {
    const { repository, controller, send, next } = setup();
    jest.spyOn(repository, 'create').mockRejectedValueOnce(new Error('Database unavailable'));
    const res = response(); await controller.submit({ body: enquiry } as any, res as any, next);
    expect(res.json).not.toHaveBeenCalled(); expect(send).not.toHaveBeenCalled(); expect(next).toHaveBeenCalledWith(expect.any(Error));
  });
  it('lists, searches and counts saved messages in the staff school only', async () => {
    const { submit, repository, controller, next } = setup();
    const id = await submit();
    const original = (await repository.findById('school-001', id))!;
    await repository.create({ ...original, id: 'other-school', schoolId: 'school-other' });
    const res = response(); await controller.list({ user: actor, query: { search: 'PP1', status: 'NEW', limit: '20', page: '1' } } as any, res as any, next);
    expect(res.json.mock.calls[0][0].data).toMatchObject({ total: 1, counts: { NEW: 1 }, items: [expect.objectContaining({ id })] });
  });
  it('records author, status and follow-up note, then allows an enquiry to be reopened', async () => {
    const { submit, controller, repository, next } = setup(); const id = await submit();
    const res = response();
    await controller.update({ user: actor, params: { id }, body: { version: 1, status: 'RESOLVED', note: 'Called the parent and answered their questions.' } } as any, res as any, next);
    expect(res.json.mock.calls[0][0].data).toMatchObject({ version: 2, status: 'RESOLVED', notes: [expect.objectContaining({ authorId: actor.userId, author: actor.email, body: 'Called the parent and answered their questions.', status: 'RESOLVED' })] });
    await controller.update({ user: actor, params: { id }, body: { version: 2, status: 'IN_PROGRESS' } } as any, response() as any, next);
    expect((await repository.findById('school-001', id))?.notes).toHaveLength(2);
    expect((await repository.findById('school-001', id))?.status).toBe('IN_PROGRESS');
    expect(next).not.toHaveBeenCalled();
  });
  it('rejects stale simultaneous edits so follow-up notes cannot overwrite each other', async () => {
    const { submit, controller, repository, next } = setup(); const id = await submit();
    await Promise.all(['First note', 'Second note'].map(note => controller.update({ user: actor, params: { id }, body: { version: 1, note } } as any, response() as any, next)));
    expect((await repository.findById('school-001', id))?.notes).toHaveLength(1);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/another staff member/) }));
  });
  it.each([UserRole.PARENT, UserRole.TEACHER, UserRole.BURSAR])('blocks %s from reading or changing the inbox', async role => {
    const { submit, controller, next } = setup(); const id = await submit(); const user = { ...actor, role };
    for (const handler of [controller.list, controller.detail, controller.update]) { const res = response(); await handler({ user, params: { id }, query: {}, body: { version: 1, status: 'CLOSED' } } as any, res as any, next); expect(res.json).not.toHaveBeenCalled(); }
    expect(next).toHaveBeenCalledTimes(3);
  });
  it('does not expose or update a different school enquiry', async () => {
    const { submit, controller, next, repository } = setup(); const id = await submit();
    for (const handler of [controller.detail, controller.update]) { const res = response(); await handler({ user: { ...actor, schoolId: 'other-school' }, params: { id }, body: { version: 1, status: 'CLOSED' } } as any, res as any, next); expect(res.json).not.toHaveBeenCalled(); }
    expect((await repository.findById('school-001', id))?.status).toBe('NEW');
    expect(next).toHaveBeenCalledTimes(2);
  });
  it('validates status, version and note lengths', () => {
    for (const input of [{ version: 1, status: 'INVALID' }, { version: 0, status: 'NEW' }, { version: 1 }, { version: 1, note: ' ' }, { version: 1, note: 'a'.repeat(3001) }]) expect(EnquiryUpdateSchema.safeParse(input).success).toBe(false);
  });
  it('uses an atomic school/version scoped PostgreSQL update to append notes', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [] }); const repository = new PostgresEnquiryRepository({ query } as any);
    const note = { id: 'note', authorId: 'staff', author: 'Staff', body: 'Called parent', createdAt: new Date().toISOString() };
    expect(await repository.update('school-001', 'enquiry', 3, 'IN_PROGRESS', note)).toBeNull();
    const [sql, values] = query.mock.calls[0];
    expect(sql).toContain('WHERE school_id=$1 AND id=$2 AND version=$3'); expect(sql).toContain('notes=notes || $5::jsonb');
    expect(values.slice(0, 4)).toEqual(['school-001', 'enquiry', 3, 'IN_PROGRESS']); expect(JSON.parse(values[4])).toEqual([note]);
  });
});
