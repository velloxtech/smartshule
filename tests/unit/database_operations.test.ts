import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { X509Certificate } from 'node:crypto';
import supabaseCertificate from '../../src/infrastructure/database/operations/SupabaseCertificate.json';
import { ControlStore, publicProfile, validateDatabaseUrl } from '../../src/infrastructure/database/operations/ControlStore';
import { DatabaseOperations, DatabaseJob, postgresToolEnvironment, postgresPoolOptions } from '../../src/infrastructure/database/operations/DatabaseOperations';
import { SwitchablePool } from '../../src/infrastructure/database/operations/SwitchablePool';
import { GoogleDriveBackups } from '../../src/infrastructure/database/operations/GoogleDriveBackups';
import { matchesRecoveryKey, authorizeDatabaseOperator } from '../../src/infrastructure/http/routes/databaseOperations';
import { UserRole } from '../../src/core/domain/user/User';
import { isTabPermitted, getFilteredNavModules } from '../../Frontend/smartshule/src/utils/rbac';

const actor = { userId: 'root', schoolId: 'school', role: UserRole.SUPER_ADMIN };
const primaryUrl = 'postgresql://user:p%40ssword@primary.example.test/smartshule?sslmode=require';
const secondaryUrl = 'postgresql://user:second-secret@standby.example.test/smartshule?sslmode=require';
const fields = ['users.id:text', 'students.id:text'];
function pool(name = 'primary', options: { compatible?: boolean; role?: string; readonly?: boolean } = {}) {
  return {
    query: jest.fn(async (sql: string) => {
      if (sql.includes('information_schema.columns')) return { rows: (options.compatible === false ? [] : fields).map(field => ({ field })) };
      if (sql === 'SHOW transaction_read_only') return { rows: [{ transaction_read_only: options.readonly ? 'on' : 'off' }] };
      if (sql.includes('SELECT id,role,status,school_id')) return { rows: [{ id: actor.userId, role: options.role || 'SUPER_ADMIN', status: 'ACTIVE', school_id: actor.schoolId }] };
      if (sql.includes('pg_postmaster_start_time')) return { rows: [{ address: name, name: 'smartshule', started: 'start' }] };
      if (sql.includes('count(*)')) return { rows: [{ count: '42' }] };
      return { rows: [{ value: name }], rowCount: 1 };
    }),
    connect: jest.fn(), end: async () => {},
  } as any;
}
async function finish(job: DatabaseJob) {
  const deadline = Date.now() + 5000;
  while (job.status === 'RUNNING') { if (Date.now() > deadline) throw new Error('Job did not finish'); await new Promise(resolve => setTimeout(resolve, 5)); }
  return job;
}

describe('Database backups and failover control', () => {
  let directory: string, store: ControlStore;
  beforeEach(async () => {
    directory = await fs.mkdtemp(path.join(os.tmpdir(), 'smartshule-dbops-'));
    store = new ControlStore(directory); await store.initialize();
    await store.save({ profiles: [{ id: 'primary', label: 'Primary', url: primaryUrl, directUrl: primaryUrl }, { id: 'standby', label: 'Neon', url: secondaryUrl, directUrl: secondaryUrl }], activeId: 'primary', schema: fields, backups: [] });
  });
  afterEach(async () => { await fs.rm(directory, { recursive: true, force: true }); });

  it('records the startup schema with PostgreSQL catalog constraint types cast to text', async () => {
    const active = pool();
    const operations = new DatabaseOperations(store, active, 'primary');
    await operations.rememberSchema();
    const sql = active.query.mock.calls[0][0];
    // pg_constraint.contype is the internal "char" type, which is ambiguous with text ||.
    expect(sql).toContain('c.contype::text');
    expect(store.state.schema).toEqual(fields);
    const restored = new ControlStore(directory); await restored.initialize();
    expect(restored.state.schema).toEqual(fields);
  });

  it('encrypts credentials and restores the selected database without the application database', async () => {
    const encrypted = await fs.readFile(path.join(directory, 'control.enc'));
    expect(encrypted.toString()).not.toContain('p%40ssword');
    expect(encrypted.toString()).not.toContain('second-secret');
    const restored = new ControlStore(directory); await restored.initialize();
    expect(restored.state.profiles[1].url).toBe(secondaryUrl);
    expect(restored.state.activeId).toBe('primary');
    expect(publicProfile(restored.state.profiles[0])).toEqual({ id: 'primary', label: 'Primary', host: 'primary.example.test', database: 'smartshule' });
  });

  it('preserves concurrent credential and backup metadata updates', async () => {
    await Promise.all([store.update(state => ({ ...state, activeId: 'standby' })), store.update(state => ({ ...state, drive: { refreshToken: 'offline-secret', folderId: 'folder' } }))]);
    const restored = new ControlStore(directory); await restored.initialize();
    expect(restored.state.activeId).toBe('standby'); expect(restored.state.drive?.refreshToken).toBe('offline-secret');
  });

  it('fails closed if recovery storage loses its original encryption key', async () => {
    await fs.writeFile(path.join(directory, 'control.key'), Buffer.alloc(32, 9));
    await expect(new ControlStore(directory).initialize()).rejects.toThrow('could not be decrypted');
  });

  it('keeps passwords out of command arguments and rejects uncontrolled libpq settings', () => {
    const env = postgresToolEnvironment(primaryUrl);
    expect(env.PGPASSWORD).toBe('p@ssword'); expect(env.PGHOST).toBe('primary.example.test'); expect(env.PGDATABASE).toBe('smartshule');
    expect(() => validateDatabaseUrl('file:///tmp/database')).toThrow('PostgreSQL');
    expect(() => validateDatabaseUrl(primaryUrl + '&options=-c%20role%3Dother')).toThrow('Unsupported');
    const neon = primaryUrl + '&channel_binding=require';
    expect(validateDatabaseUrl(neon)).toBe(neon); expect(postgresPoolOptions(neon).enableChannelBinding).toBe(true); expect(postgresToolEnvironment(neon).PGCHANNELBINDING).toBe('require');
  });

  it('trusts Supabase CA without disabling default certificate or hostname verification', () => {
    const options = postgresPoolOptions('postgresql://user:password@aws-1-eu-west-1.pooler.supabase.com:6543/postgres');
    expect(options.ssl).toMatchObject({ rejectUnauthorized: true });
    expect((options.ssl as any).ca).toContain(supabaseCertificate.pem);
    const cert = new X509Certificate(supabaseCertificate.pem);
    expect(cert.ca).toBe(true);
    expect(cert.fingerprint256).toBe(supabaseCertificate.sha256Fingerprint);
    expect(Date.parse(cert.validTo)).toBeGreaterThan(Date.now());
    expect(postgresPoolOptions('postgresql://user:password@db.project.supabase.co/postgres?sslmode=verify-full').ssl).toMatchObject({ rejectUnauthorized: true, ca: expect.arrayContaining([supabaseCertificate.pem]) });
  });

  it('does not extend CA trust to unrelated or lookalike hosts and preserves explicit SSL modes', () => {
    for (const host of ['ep-example.neon.tech', 'pooler.supabase.com.attacker.test', 'fake-supabase.co']) {
      expect(postgresPoolOptions(`postgresql://user:password@${host}/postgres`).ssl).toEqual({ rejectUnauthorized: true });
    }
    expect(postgresPoolOptions('postgresql://user:password@localhost/postgres').ssl).toBe(false);
    expect(postgresPoolOptions(primaryUrl).ssl).toEqual({ rejectUnauthorized: false });
    expect(postgresPoolOptions('postgresql://user:password@db.project.supabase.co/postgres?sslmode=disable').ssl).toBe(false);
  });

  it('supplies the verified CA file to backup subprocesses using libpq', async () => {
    const operations = new DatabaseOperations(store, pool(), 'primary');
    await (operations as any).tool(process.execPath, ['-e', `
      const fs = require('node:fs');
      const { X509Certificate } = require('node:crypto');
      if (process.env.PGSSLMODE !== 'verify-full') process.exit(2);
      const cert = new X509Certificate(fs.readFileSync(process.env.PGSSLROOTCERT));
      if (cert.fingerprint256 !== ${JSON.stringify(supabaseCertificate.sha256Fingerprint)}) process.exit(3);
    `], 'postgresql://user:password@aws-1-eu-west-1.pooler.supabase.com:6543/postgres');
    expect(await fs.readFile(path.join(directory, 'supabase-root-2021.crt'), 'utf8')).toBe(supabaseCertificate.pem);
  });

  it('switches every repository through the shared facade only after validation and persistence', async () => {
    const first = pool('primary'), next = pool('standby');
    const operations = new DatabaseOperations(store, first, 'primary', () => next);
    const facade = operations.switchable.facade;
    const job = await finish(operations.startSwitch('standby', actor));
    expect(job.status).toBe('COMPLETED'); expect(operations.activeId).toBe('standby'); expect(store.state.activeId).toBe('standby');
    expect((await facade.query('SELECT 1')).rows[0].value).toBe('standby');
  });

  it.each([{ compatible: false }, { role: 'ADMIN' }, { readonly: true }])('rejects an unsafe destination without changing the working pool: %j', async options => {
    const first = pool('primary'), next = pool('standby', options);
    const close = jest.spyOn(next, 'end');
    const operations = new DatabaseOperations(store, first, 'primary', () => next);
    expect((await finish(operations.startSwitch('standby', actor))).status).toBe('FAILED');
    expect(operations.switchable.current).toBe(first); expect(store.state.activeId).toBe('primary'); expect(close).toHaveBeenCalled();
  });

  it('does not switch traffic if saving the selected connection fails', async () => {
    const first = pool('primary'), next = pool('standby');
    const operations = new DatabaseOperations(store, first, 'primary', () => next);
    jest.spyOn(store, 'update').mockRejectedValueOnce(new Error('Disk unavailable'));
    expect((await finish(operations.startSwitch('standby', actor))).status).toBe('FAILED');
    expect(operations.switchable.current).toBe(first); expect(operations.activeId).toBe('primary'); expect(operations.switchable.switching).toBe(false);
  });

  it('pins existing requests, blocks new requests while draining, and uses the new pool afterward', async () => {
    const first = pool('primary'), second = pool('standby'); const managed = new SwitchablePool(first);
    const response = new EventEmitter() as any;
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let ongoing!: Promise<any>;
    managed.middleware({} as any, response, () => { ongoing = (async () => { await gate; return managed.facade.query('SELECT 1'); })(); });
    const drained = managed.drain(); let statusCode = 0;
    managed.middleware({} as any, { status(code: number) { statusCode = code; return this; }, json() {} } as any, () => { throw new Error('Should not admit a new request'); });
    expect(statusCode).toBe(503); response.emit('finish'); await drained;
    managed.replace(second); managed.switching = false;
    expect((await managed.facade.query('SELECT 1')).rows[0].value).toBe('standby');
    release(); expect((await ongoing).rows[0].value).toBe('primary');
  });

  it('exports and verifies a backup before registering a downloadable copy', async () => {
    const operations = new DatabaseOperations(store, pool('primary'), 'primary', () => pool('primary'));
    const tool = jest.spyOn(operations as any, 'tool').mockImplementation(async (_binary: unknown, args: any) => { const index = args.indexOf('--file'); if (index >= 0) await fs.writeFile(args[index + 1], 'PGDMP-test-snapshot'); });
    const result = await finish(operations.startBackup(false, actor));
    expect(result.status).toBe('COMPLETED'); expect(store.state.backups).toHaveLength(1); expect(store.state.backups[0].sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(tool.mock.calls[0][1]).toContain('--format=custom'); expect(tool.mock.calls[1][1]).toContain('--list');
    const copy = operations.backup(store.state.backups[0].id); expect(await fs.readFile(copy.filepath, 'utf8')).toBe('PGDMP-test-snapshot');
  });

  it('does not register an incomplete backup or leave its partial file behind', async () => {
    const operations = new DatabaseOperations(store, pool('primary'), 'primary', () => pool('primary'));
    jest.spyOn(operations as any, 'tool').mockImplementation(async (_binary: unknown, args: any) => { if (args.includes('--file')) { await fs.writeFile(args[args.indexOf('--file') + 1], 'partial'); return; } throw new Error('Archive verification failed'); });
    expect((await finish(operations.startBackup(false, actor))).status).toBe('FAILED');
    expect(store.state.backups).toHaveLength(0); expect(await fs.readdir(store.backupDir)).toEqual([]);
  });

  it('rejects a direct backup connection pointing to a different database', async () => {
    const operations = new DatabaseOperations(store, pool('primary'), 'primary', () => pool('wrong-database'));
    const tool = jest.spyOn(operations as any, 'tool');
    expect((await finish(operations.startBackup(false, actor))).error).toContain('different database'); expect(tool).not.toHaveBeenCalled();
  });

  it('keeps a completed local copy available when a subsequent Google Drive upload fails', async () => {
    const operations = new DatabaseOperations(store, pool('primary'), 'primary', () => pool('primary'));
    jest.spyOn(operations as any, 'tool').mockImplementation(async (_binary: unknown, args: any) => { if (args.includes('--file')) await fs.writeFile(args[args.indexOf('--file') + 1], 'PGDMP-fixture'); });
    jest.spyOn(operations.drive, 'upload').mockRejectedValue(new Error('Google Drive unavailable'));
    expect((await finish(operations.startBackup(true, actor))).status).toBe('FAILED');
    expect(store.state.backups).toHaveLength(1); expect(store.state.backups[0].driveFileId).toBeUndefined();
    expect(await fs.readFile(operations.backup(store.state.backups[0].id).filepath, 'utf8')).toBe('PGDMP-fixture');
  });

  it('will not upload a stored backup after its checksum has changed', async () => {
    const operations = new DatabaseOperations(store, pool(), 'primary');
    await fs.writeFile(path.join(store.backupDir, 'copy.dump'), 'changed');
    await store.update(state => ({ ...state, backups: [{ id: 'copy', filename: 'copy.dump', bytes: 7, sha256: '0'.repeat(64), profileId: 'primary', createdAt: new Date().toISOString() }] }));
    const upload = jest.spyOn(operations.drive, 'upload').mockResolvedValue('drive-file');
    expect((await finish(operations.startUpload('copy', actor))).error).toContain('checksum'); expect(upload).not.toHaveBeenCalled();
  });

  it('streams backup data through a Google resumable upload and requires a confirmed file ID', async () => {
    const previous = [process.env.GOOGLE_DRIVE_CLIENT_ID, process.env.GOOGLE_DRIVE_CLIENT_SECRET, process.env.GOOGLE_DRIVE_REDIRECT_URI];
    process.env.GOOGLE_DRIVE_CLIENT_ID = 'fixture'; process.env.GOOGLE_DRIVE_CLIENT_SECRET = 'secret'; process.env.GOOGLE_DRIVE_REDIRECT_URI = 'https://example.test/callback';
    try {
      await store.update(state => ({ ...state, drive: { refreshToken: 'refresh', folderId: 'folder' } }));
      const filepath = path.join(store.backupDir, 'copy.dump'); await fs.writeFile(filepath, 'payload');
      let call = 0; let transferred = '';
      const request = jest.fn(async (_url: string, init: any) => {
        call++;
        if (call === 1) return new Response(JSON.stringify({ access_token: 'access' }), { status: 200 });
        if (call === 2) return new Response(null, { status: 200, headers: { location: 'https://www.googleapis.com/upload/drive/v3/files/session' } });
        expect(init.method).toBe('PUT'); expect(init.headers['Content-Length']).toBe('7');
        for await (const chunk of init.body) transferred += chunk.toString();
        return new Response(JSON.stringify({ id: 'confirmed-drive-file' }), { status: 200 });
      });
      const drive = new GoogleDriveBackups(store, request as any);
      expect(await drive.upload({ id: 'copy', filename: 'copy.dump', bytes: 7, sha256: 'hash', profileId: 'primary', createdAt: new Date().toISOString() }, filepath)).toBe('confirmed-drive-file');
      expect(transferred).toBe('payload'); expect(request).toHaveBeenCalledTimes(3);
    } finally {
      for (const [i, key] of ['GOOGLE_DRIVE_CLIENT_ID','GOOGLE_DRIVE_CLIENT_SECRET','GOOGLE_DRIVE_REDIRECT_URI'].entries()) { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; }
    }
  });

  it('never sends a backup or Google token to an untrusted resumable-upload location', async () => {
    const previous = [process.env.GOOGLE_DRIVE_CLIENT_ID, process.env.GOOGLE_DRIVE_CLIENT_SECRET, process.env.GOOGLE_DRIVE_REDIRECT_URI];
    process.env.GOOGLE_DRIVE_CLIENT_ID = 'fixture'; process.env.GOOGLE_DRIVE_CLIENT_SECRET = 'secret'; process.env.GOOGLE_DRIVE_REDIRECT_URI = 'https://example.test/callback';
    try {
      await store.update(state => ({ ...state, drive: { refreshToken: 'refresh', folderId: 'folder' } }));
      const request = jest.fn().mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'access' }), { status: 200 })).mockResolvedValueOnce(new Response(null, { status: 200, headers: { location: 'https://attacker.example.test/upload' } }));
      const drive = new GoogleDriveBackups(store, request as any);
      await expect(drive.upload({ id: 'copy', filename: 'copy.dump', bytes: 1, sha256: 'hash', profileId: 'primary', createdAt: new Date().toISOString() }, '/not-read')).rejects.toThrow('invalid upload destination');
      expect(request).toHaveBeenCalledTimes(2);
    } finally {
      for (const [i, key] of ['GOOGLE_DRIVE_CLIENT_ID','GOOGLE_DRIVE_CLIENT_SECRET','GOOGLE_DRIVE_REDIRECT_URI'].entries()) { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; }
    }
  });

  it('refuses an active-profile restore and redacts infrastructure secrets', () => {
    const operations = new DatabaseOperations(store, pool(), 'primary');
    expect(() => operations.startRestore('missing', 'primary', actor)).toThrow('inactive');
    expect(operations.safeError(new Error(`Connection failed: ${primaryUrl}`))).not.toContain('p%40ssword');
    expect(matchesRecoveryKey('short', 'short')).toBe(false); expect(matchesRecoveryKey('a'.repeat(32), 'b'.repeat(32))).toBe(false); expect(matchesRecoveryKey('a'.repeat(32), 'a'.repeat(32))).toBe(true);
  });

  it('rejects a second profile that points to the active database before executing restore', async () => {
    const operations = new DatabaseOperations(store, pool('same-server'), 'primary', () => pool('same-server'));
    await store.update(state => ({ ...state, backups: [{ id: 'copy', filename: 'copy.dump', bytes: 1, sha256: '0'.repeat(64), profileId: 'primary', createdAt: new Date().toISOString() }] }));
    const tool = jest.spyOn(operations as any, 'tool');
    expect((await finish(operations.startRestore('copy', 'standby', actor))).error).toContain('active database');
    expect(tool).not.toHaveBeenCalled();
  });

  it('refuses a changed backup before running a restore command', async () => {
    const operations = new DatabaseOperations(store, pool('primary'), 'primary', () => pool('standby'));
    await fs.writeFile(path.join(store.backupDir, 'copy.dump'), 'modified');
    await store.update(state => ({ ...state, backups: [{ id: 'copy', filename: 'copy.dump', bytes: 8, sha256: '0'.repeat(64), profileId: 'primary', createdAt: new Date().toISOString() }] }));
    const tool = jest.spyOn(operations as any, 'tool');
    expect((await finish(operations.startRestore('copy', 'standby', actor))).error).toContain('checksum'); expect(tool).not.toHaveBeenCalled();
  });

  it('uses a database-writing, single-transaction restore and rechecks the destination afterward', async () => {
    const { createHash } = await import('node:crypto');
    const operations = new DatabaseOperations(store, pool('primary'), 'primary', () => pool('standby'));
    await fs.writeFile(path.join(store.backupDir, 'copy.dump'), 'valid-fixture');
    await store.update(state => ({ ...state, backups: [{ id: 'copy', filename: 'copy.dump', bytes: 13, sha256: createHash('sha256').update('valid-fixture').digest('hex'), profileId: 'primary', createdAt: new Date().toISOString() }] }));
    const tool = jest.spyOn(operations as any, 'tool').mockResolvedValue(undefined);
    expect((await finish(operations.startRestore('copy', 'standby', actor))).status).toBe('COMPLETED');
    const args = tool.mock.calls[0][1] as string[];
    expect(args).toContain('--single-transaction'); expect(args).toContain("--dbname=dbname='smartshule'");
    expect(args.join(' ')).not.toContain('second-secret');
  });

  it('switches away from an unavailable source and lets recovery observe completion briefly', async () => {
    const failed = pool(); failed.query.mockRejectedValue(Object.assign(new Error('offline'), { code: 'ECONNREFUSED' }));
    const operations = new DatabaseOperations(store, failed, 'primary', () => pool('standby'));
    const job = await finish(operations.startSwitch('standby', { userId: 'database-recovery', role: UserRole.SUPER_ADMIN, recovery: true }));
    expect(job.status).toBe('COMPLETED'); expect(operations.canReadRecoveryJob(job.id)).toBe(true); expect(operations.canReadRecoveryJob('other')).toBe(false);
  });

  it('requires a current Super Admin record, or a separate valid recovery key only while the source is unavailable', async () => {
    const recoveryKey = 'r'.repeat(40), previous = process.env.DATABASE_RECOVERY_KEY; process.env.DATABASE_RECOVERY_KEY = recoveryKey;
    try {
      const working = pool('primary');
      const operations = new DatabaseOperations(store, working, 'primary');
      const c: any = { databaseOperations: operations, tokenService: { verifyAccessToken: jest.fn(() => actor) }, userRepository: { findById: jest.fn(async () => ({ ...actor, status: 'ACTIVE' })) } };
      expect(await authorizeDatabaseOperator(c, { authorization: 'Bearer token' })).toMatchObject({ role: UserRole.SUPER_ADMIN });
      c.userRepository.findById.mockResolvedValue({ ...actor, role: UserRole.ADMIN, status: 'ACTIVE' });
      expect(await authorizeDatabaseOperator(c, { authorization: 'Bearer token' })).toBeNull();
      c.userRepository.findById.mockRejectedValue(new Error('offline'));
      expect(await authorizeDatabaseOperator(c, { authorization: 'Bearer token' })).toBeNull();
      expect(await authorizeDatabaseOperator(c, { 'x-database-recovery-key': recoveryKey })).toBeNull();
      working.query.mockRejectedValue(new Error('offline'));
      expect(await authorizeDatabaseOperator(c, { 'x-database-recovery-key': recoveryKey })).toMatchObject({ recovery: true });
      expect(await authorizeDatabaseOperator(c, { 'x-database-recovery-key': 'wrong' })).toBeNull();
      expect(await authorizeDatabaseOperator(c, { authorization: 'Bearer token', 'x-portal-view': 'PARENT', 'x-database-recovery-key': recoveryKey })).toBeNull();
    } finally { if (previous === undefined) delete process.env.DATABASE_RECOVERY_KEY; else process.env.DATABASE_RECOVERY_KEY = previous; }
  });

  it('restricts the page and navigation to Super Admin even though school admins have general tab access', () => {
    for (const role of [UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.HEAD_TEACHER, UserRole.PARENT]) {
      expect(isTabPermitted('database-backups', role as any)).toBe(false);
      expect(getFilteredNavModules(role as any).flatMap(m => m.items).some(i => i.id === 'database-backups')).toBe(false);
    }
    expect(isTabPermitted('database-backups', UserRole.SUPER_ADMIN as any)).toBe(true);
  });

  it('uses one-time OAuth state and PKCE, stores the refresh token encrypted, and rejects replays', async () => {
    const saved = { id: process.env.GOOGLE_DRIVE_CLIENT_ID, secret: process.env.GOOGLE_DRIVE_CLIENT_SECRET, redirect: process.env.GOOGLE_DRIVE_REDIRECT_URI };
    process.env.GOOGLE_DRIVE_CLIENT_ID = 'fixture'; process.env.GOOGLE_DRIVE_CLIENT_SECRET = 'secret'; process.env.GOOGLE_DRIVE_REDIRECT_URI = 'https://example.test/api/v1/system/database/google/callback';
    try {
      const request = jest.fn().mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'access', refresh_token: 'offline-secret' }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ files: [] }), { status: 200 })).mockResolvedValueOnce(new Response(JSON.stringify({ id: 'folder' }), { status: 200 }));
      const drive = new GoogleDriveBackups(store, request as any);
      const url = new URL(await drive.authorizationUrl()); expect(url.searchParams.get('code_challenge_method')).toBe('S256');
      const state = url.searchParams.get('state')!; await drive.callback('code', state);
      expect(store.state.drive?.folderId).toBe('folder'); expect((await fs.readFile(path.join(directory, 'control.enc'))).toString()).not.toContain('offline-secret');
      await expect(drive.callback('code', state)).rejects.toThrow('already used');
      expect((request.mock.calls[0][1].body as URLSearchParams).get('code_verifier')).toBeTruthy();
    } finally {
      for (const [key, value] of Object.entries({ GOOGLE_DRIVE_CLIENT_ID: saved.id, GOOGLE_DRIVE_CLIENT_SECRET: saved.secret, GOOGLE_DRIVE_REDIRECT_URI: saved.redirect })) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    }
  });
});
