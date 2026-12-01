import { Router, RequestHandler } from 'express';
import { z } from 'zod';
import { INotificationService } from '../../../core/ports/services/IExternalServices';
import { UserRole } from '../../../core/domain/user/User';
import { requireRoles } from '../middlewares/authMiddleware';
import { validateBody } from '../middlewares/validateRequest';

export const OnboardingEmailSchema = z.object({
  to: z.string().email(),
  subject: z.string().trim().min(1).max(300).refine(value => !/[\r\n]/.test(value)),
  body: z.string().trim().min(1).max(50000),
  htmlBody: z.string().max(100000).optional(),
});

export function createOnboardingRouter(notificationService: INotificationService, authenticate: RequestHandler) {
  const router = Router();
  router.use(authenticate, requireRoles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.SCHOOL_ADMIN,
    UserRole.HEAD_TEACHER, UserRole.DEPUTY_HEAD_TEACHER, UserRole.ADMISSIONS));
  router.post('/send-email', validateBody(OnboardingEmailSchema), async (req, res, next) => {
    try {
      const { to, subject, body, htmlBody } = req.body;
      const result = await notificationService.sendEmail(to, subject, body, htmlBody);
      if (!result.success) { res.status(502).json({ success: false, message: 'Admission email could not be sent.' }); return; }
      res.json({ success: true, data: { success: true } });
    } catch (error) { next(error); }
  });
  return router;
}
