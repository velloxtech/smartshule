import { createOnboardingRouter } from '../../src/infrastructure/http/routes/onboarding';
import { UserRole } from '../../src/core/domain/user/User';

function request(router: any, method: string, path: string, role?: UserRole, body: any = {}) {
  return new Promise<any>((resolve) => {
    const req = { method, url: path, originalUrl: path, body, headers: {}, user: role ? { role } : undefined };
    const res: any = { code: 200, status(code: number) { this.code = code; return this; }, json(value: unknown) { resolve({ code: this.code, body: value }); return this; } };
    router.handle(req, res, (error: unknown) => resolve({ error }));
  });
}

describe('Restored admissions email routes', () => {
  const validEmail = { to: 'parent@example.test', subject: 'Admission review', body: 'Your application was received.' };
  it('denies anonymous and unrelated roles before sending email', async () => {
    const sendEmail = jest.fn();
    const router = createOnboardingRouter({ sendEmail } as any, (_req, _res, next) => next());
    for (const role of [undefined, UserRole.PARENT, UserRole.TEACHER, UserRole.ACCOUNTANT]) {
      expect((await request(router, 'POST', '/send-email', role, validEmail)).error).toBeDefined();
    }
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it('validates content and reports provider failure without claiming success', async () => {
    const sendEmail = jest.fn().mockResolvedValue({ success: false });
    const router = createOnboardingRouter({ sendEmail } as any, (_req, _res, next) => next());
    expect((await request(router, 'POST', '/send-email', UserRole.ADMISSIONS, { ...validEmail, to: 'invalid' })).error).toBeDefined();
    expect(sendEmail).not.toHaveBeenCalled();
    const failed = await request(router, 'POST', '/send-email', UserRole.ADMISSIONS, validEmail);
    expect(failed.code).toBe(502);
    expect(failed.body.success).toBe(false);
    sendEmail.mockResolvedValueOnce({ success: true });
    const sent = await request(router, 'POST', '/send-email', UserRole.HEAD_TEACHER, validEmail);
    expect(sent.body).toEqual({ success: true, data: { success: true } });
  });
});
