import dotenv from 'dotenv';
dotenv.config();

import { AppContainer } from './infrastructure/container';
import { createExpressApp } from './infrastructure/http/app';

async function bootstrap() {
  const container = await AppContainer.create();

  const app = createExpressApp(container);
  const port = Number.parseInt(process.env.PORT || '3000', 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT value: ${process.env.PORT}`);
  }

  // Startup catches expiries while the server was offline; hourly checks run independently of page visits.
  let archiveCleanupRunning = false;
  const cleanExpiredArchives = async () => {
    if (archiveCleanupRunning) return;
    archiveCleanupRunning = true;
    try {
      const cleanup = () => container.studentUseCases.archiveRetention?.purgeExpired() || Promise.resolve([]);
      const deleted = await (container.databaseOperations ? container.databaseOperations.switchable.background(cleanup) : cleanup()) || [];
      for (const row of deleted) await container.systemLogUseCases.log({ schoolId: row.schoolId, level: 'AUDIT', category: 'STUDENTS', action: 'ARCHIVE_AUTO_DELETED', status: 'SUCCESS', details: 'Expired learner archive deleted by the enabled school retention policy.', metadata: { archiveId: row.id } });
    } catch (error) { console.error('Archive retention cleanup failed:', error); }
    finally { archiveCleanupRunning = false; }
  };
  void cleanExpiredArchives();
  setInterval(() => { void cleanExpiredArchives(); }, 60 * 60 * 1000).unref();

  app.listen(port, '0.0.0.0', () => {
    console.log('====================================================');
    console.log(`SmartShule School Management API running on port ${port}`);
    console.log(`URL: http://localhost:${port}`);
    console.log(`Health: http://localhost:${port}/health`);
    console.log(`API Root: http://localhost:${port}/api/v1`);
    console.log('----------------------------------------------------');
    const dbType = process.env.DB_TYPE || 'in-memory';
    const dbTarget = process.env.ACTIVE_DB_TARGET ? ` (${process.env.ACTIVE_DB_TARGET.toUpperCase()})` : '';
    console.log(`Database:       ${dbType}${dbTarget}`);
    console.log(`Fee Collection: PAYBILL ${process.env.KCB_BUNI_SHORTCODE || '522533'} (Direct Settlements & Manual Reconciliation)`);
    console.log(`WhatsApp API:   ${process.env.WHATSAPP_ACCESS_TOKEN ? 'META CLOUD API' : 'REAL WHATSAPP QR MULTI-DEVICE'}`);
    console.log(`SMS Gateway:    ${process.env.SMS_PROVIDER || 'africastalking'} (${process.env.AFRICASTALKING_SENDER_ID || 'GRACESEEDS'})`);
    console.log(`Gemini AI API:  ${process.env.GEMINI_API_KEY ? 'CONFIGURED' : 'OPTIONAL'}`);
    console.log('====================================================');
  });
}

bootstrap().catch(err => {
  console.error('Fatal bootstrapping error:', err);
  process.exit(1);
});
