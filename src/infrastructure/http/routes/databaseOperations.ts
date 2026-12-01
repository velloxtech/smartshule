import type { IncomingHttpHeaders } from 'node:http';
import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { AppContainer } from '../../container';
import { UserRole, UserStatus } from '../../../core/domain/user/User';
import { DatabaseActor } from '../../database/operations/DatabaseOperations';

export function matchesRecoveryKey(value: unknown, expected = process.env.DATABASE_RECOVERY_KEY) {
  if (typeof value !== 'string' || !expected || expected.length < 32) return false;
  const a = Buffer.from(value), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function authorizeDatabaseOperator(c: AppContainer, headers: IncomingHttpHeaders, method = 'GET', routePath = '/status'): Promise<DatabaseActor | null> {
  if (String(headers['x-portal-view'] || '').toUpperCase() === 'PARENT') return null;
  const token = headers.authorization?.startsWith('Bearer ') ? headers.authorization.slice(7) : '';
  let actor = null;
  try { actor = token ? c.tokenService.verifyAccessToken(token) : null; } catch { /* The independent recovery key may still authorize an outage session. */ }
  if (actor?.role === UserRole.SUPER_ADMIN) {
    try {
      const user = await c.userRepository.findById(actor.userId);
      return user?.status === UserStatus.ACTIVE && user.role === UserRole.SUPER_ADMIN && user.schoolId === actor.schoolId ? actor : null;
    } catch { /* A stale JWT alone cannot authorize control after an outage. */ }
  }
  const operations = c.databaseOperations;
  if (operations && matchesRecoveryKey(headers['x-database-recovery-key'])) {
    const job = method === 'GET' ? /^\/jobs\/([^/]+)$/.exec(routePath) : null;
    if (job && operations.canReadRecoveryJob(job[1])) return { userId: 'database-recovery', role: UserRole.SUPER_ADMIN, recovery: true };
    try { await operations.switchable.current.query('SELECT 1'); }
    catch { return { userId: 'database-recovery', role: UserRole.SUPER_ADMIN, recovery: true }; }
  }
  return null;
}

export function databaseOperationsRouter(c: AppContainer) {
  const router = Router();
  const operations = c.databaseOperations;
  // Google redirects cannot carry the app Authorization header; state and PKCE authenticate this one-use callback.
  router.get('/google/callback', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('Referrer-Policy', 'no-referrer');
    try {
      if (!operations || req.query.error || typeof req.query.code !== 'string' || typeof req.query.state !== 'string') throw new Error('Google connection was cancelled or is unavailable.');
      await operations.drive.callback(req.query.code, req.query.state);
      res.type('html').send('<!doctype html><html><body><p>Google Drive connected. You can close this tab and refresh Database Backups & Recovery.</p></body></html>');
    } catch { res.status(400).type('html').send('<!doctype html><html><body><p>Google Drive connection failed or expired. Close this tab and try Connect Google Drive again.</p></body></html>'); }
  });
  router.use(rateLimit({ windowMs: 15 * 60000, max: 15, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false, validate: { trustProxy: false } }));
  router.use(async (req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    try {
      const actor = await authorizeDatabaseOperator(c, req.headers, req.method, req.path);
      if (!actor) { res.status(403).json({ success: false, message: 'Active Super Admin access is required. During a database outage, use the configured database recovery key.' }); return; }
      (req as any).databaseActor = actor; (req as any).user = actor; next();
    } catch { res.status(403).json({ success: false, message: 'Database operations authentication failed.' }); }
  });
  router.get('/status', async (_req, res, next) => { try { res.json({ success: true, data: operations ? await operations.status() : { supported: false, message: 'Backups and live database switching require the PostgreSQL backend.' } }); } catch (error) { next(error); } });
  router.use((_req, res, next) => { if (!operations) { res.status(409).json({ success: false, message: 'Configure a PostgreSQL backend to use database operations.' }); return; } next(); });
  const actor = (req: any) => req.databaseActor as DatabaseActor;
  router.post('/profiles', async (req, res, next) => { try { const input = z.object({ label: z.string().trim().min(1).max(80), url: z.string().min(1).max(4096), directUrl: z.string().max(4096).optional() }).parse(req.body); res.json({ success: true, data: await operations!.addProfile(input, actor(req)) }); } catch (error) { next(error); } });
  router.post('/profiles/:id/test', async (req, res, next) => { try { res.json({ success: true, data: await operations!.inspect(String(req.params.id), actor(req)) }); } catch (error) { next(error); } });
  router.post('/switch', (req, res, next) => { try { const input = z.object({ profileId: z.string(), confirmation: z.literal('SWITCH DATABASE') }).parse(req.body); res.status(202).json({ success: true, data: operations!.startSwitch(input.profileId, actor(req)) }); } catch (error) { next(error); } });
  router.post('/backups', (req, res, next) => { try { const input = z.object({ toDrive: z.boolean().default(false) }).parse(req.body); res.status(202).json({ success: true, data: operations!.startBackup(input.toDrive, actor(req)) }); } catch (error) { next(error); } });
  router.get('/jobs/:id', (req, res) => { const job = operations!.jobs.get(String(req.params.id)); if (!job) { res.status(404).json({ success: false, message: 'Operation not found. It may have ended during a server restart. Refresh the backup list.' }); return; } res.json({ success: true, data: job }); });
  router.get('/backups/:id/download', (req, res, next) => { try { const { filepath, record } = operations!.backup(String(req.params.id)); res.setHeader('X-Backup-SHA256', record.sha256); res.download(filepath, `SmartShule_${record.createdAt.slice(0,10)}_${record.id}.dump`, error => { if (error && !res.headersSent) next(error); }); } catch (error) { next(error); } });
  router.post('/backups/:id/google-drive', (req, res, next) => { try { res.status(202).json({ success: true, data: operations!.startUpload(String(req.params.id), actor(req)) }); } catch (error) { next(error); } });
  router.post('/restore', (req, res, next) => { try { const input = z.object({ backupId: z.string(), profileId: z.string(), confirmation: z.literal('RESTORE BACKUP') }).parse(req.body); res.status(202).json({ success: true, data: operations!.startRestore(input.backupId, input.profileId, actor(req)) }); } catch (error) { next(error); } });
  router.post('/google/connect', async (_req, res, next) => { try { res.json({ success: true, data: { url: await operations!.drive.authorizationUrl() } }); } catch (error) { next(error); } });
  router.post('/google/disconnect', async (_req, res, next) => { try { await operations!.drive.disconnect(); res.json({ success: true }); } catch (error) { next(error); } });
  router.use((error: any, _req: any, res: any, _next: any) => { if (res.headersSent) return; res.status(400).json({ success: false, message: error instanceof z.ZodError ? 'Check the operation inputs and confirmation text.' : operations?.safeError(error) || 'Database operation failed.' }); });
  return router;
}
