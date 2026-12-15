import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { Pool, PoolConfig } from 'pg';
import { rootCertificates } from 'node:tls';
import supabaseCertificate from './SupabaseCertificate.json';
import { ControlStore, DatabaseProfile, BackupRecord, publicProfile, validateDatabaseUrl } from './ControlStore';
import { SwitchablePool } from './SwitchablePool';
import { GoogleDriveBackups } from './GoogleDriveBackups';
import { UserRole } from '../../../core/domain/user/User';

export interface DatabaseActor { userId: string; schoolId?: string; role: UserRole; recovery?: boolean }
export interface DatabaseJob { id: string; type: string; status: 'RUNNING' | 'COMPLETED' | 'FAILED'; stage: string; startedAt: string; recovery?: boolean; finishedAt?: string; result?: any; error?: string }
class PostgresToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PostgresToolError';
  }
}

function sanitizePostgresToolOutput(value: string): string {
  return value
    .replace(/\u001b\[[0-9;]*m/g, '')
    .replace(/(?:postgres(?:ql)?|postgres):\/\/[^\s'"<>]+/gi, '[database URL]')
    .replace(/\b(PGPASSWORD|password|passfile)\s*[:=]\s*(?:'[^']*'|"[^"]*"|[^\s,;]+)/gi, '$1=[redacted]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 500);
}

const schemaQuery = `SELECT table_name || '.' || column_name || ':' || data_type || ':' || udt_name || ':' || is_nullable AS field
  FROM information_schema.columns WHERE table_schema='public'
  UNION ALL
  SELECT 'constraint:' || t.relname || ':' || c.contype::text || ':' || pg_get_constraintdef(c.oid,true)
  FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace
  WHERE n.nspname='public' ORDER BY field`;
export function isSupabaseDatabaseHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host.endsWith('.pooler.supabase.com') || host.endsWith('.supabase.co');
}

export function postgresPoolOptions(url: string): PoolConfig {
  const parsed = new URL(url);
  // Remove libpq-specific flags that node-postgres must not reinterpret.
  const sslmode = parsed.searchParams.get('sslmode');
  const channelBinding = parsed.searchParams.get('channel_binding') !== 'disable';
  const cloud = !['localhost', '127.0.0.1', '::1', 'postgres'].includes(parsed.hostname);
  for (const key of ['sslmode', 'schema', 'pgbouncer', 'channel_binding', 'connection_limit', 'pool_timeout']) parsed.searchParams.delete(key);
  // Supabase's private CA is not in Node's public trust store. Keep chain and
  // hostname verification enabled, adding this CA only for Supabase endpoints.
  const ssl = sslmode === 'disable' ? false : cloud || sslmode === 'require' ? {
    rejectUnauthorized: sslmode !== 'require',
    ...(isSupabaseDatabaseHost(parsed.hostname) ? { ca: [...rootCertificates, supabaseCertificate.pem] } : {}),
  } : false;
  return { connectionString: parsed.toString(), enableChannelBinding: channelBinding, ssl,
    connectionTimeoutMillis: 8000, idleTimeoutMillis: 30000, statement_timeout: 15000, query_timeout: 15000, max: 20, keepAlive: true };
}
export function postgresToolEnvironment(url: string): NodeJS.ProcessEnv {
  const parsed = new URL(url);
  const cloud = !['localhost', '127.0.0.1', '::1', 'postgres'].includes(parsed.hostname);
  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    PGHOST: parsed.hostname,
    PGPORT: parsed.port || '5432',
    PGUSER: decodeURIComponent(parsed.username),
    PGPASSWORD: decodeURIComponent(parsed.password),
    PGDATABASE: decodeURIComponent(parsed.pathname.slice(1)),
    PGSSLMODE: parsed.searchParams.get('sslmode') || (cloud ? 'verify-full' : 'disable'),
    PGCONNECT_TIMEOUT: '10',
    PGCHANNELBINDING: parsed.searchParams.get('channel_binding') || 'prefer',
    PGOPTIONS: '',
    PGPASSFILE: '/dev/null',
  };
  // An empty PGSERVICE still makes libpq look up a service named "" and fail.
  // Remove inherited service settings so pg_dump/pg_restore use the explicit PG* values above.
  delete environment.PGSERVICE;
  delete environment.PGSERVICEFILE;
  return environment;
}
export class DatabaseOperations {
  readonly jobs = new Map<string, DatabaseJob>();
  readonly drive: GoogleDriveBackups;
  readonly switchable: SwitchablePool;
  activeId: string;
  recoveryMode = false;
  private busy = false;
  constructor(readonly store: ControlStore, initial: Pool, activeId: string, private poolFactory: (url: string) => Pool = url => DatabaseOperations.createPool(url)) {
    this.activeId = activeId; this.switchable = new SwitchablePool(initial); this.drive = new GoogleDriveBackups(store);
  }
  static createPool(url: string) {
    const pool = new Pool(postgresPoolOptions(url));
    pool.on('error', () => { /* Query failures are reported through health checks; never log URLs or credentials. */ });
    return pool;
  }
  static async create(primaryUrl: string, directUrl: string) {
    const store = new ControlStore(); await store.initialize();
    const profiles = [...store.state.profiles];
    for (const [id, label, url, direct] of [
      ['primary', 'Configured primary', primaryUrl, directUrl],
      ['supabase', 'Supabase', process.env.SUPABASE_DATABASE_URL, process.env.SUPABASE_DIRECT_URL],
      ['neon', 'Neon', process.env.NEON_DATABASE_URL, process.env.NEON_DIRECT_URL],
      ['local', 'Local PostgreSQL', process.env.LOCAL_DATABASE_URL, process.env.LOCAL_DIRECT_URL],
    ]) if (url) {
      const profile = { id: id!, label: label!, url: validateDatabaseUrl(url), directUrl: validateDatabaseUrl(direct || url) };
      const index = profiles.findIndex(p => p.id === id);
      if (index >= 0) profiles[index] = profile; else profiles.push(profile);
    }
    const selected = profiles.find(p => p.id === store.state.activeId) || profiles[0];
    if (!selected) throw new Error('A PostgreSQL connection must be configured.');
    await store.save({ ...store.state, profiles, activeId: selected.id });
    return new DatabaseOperations(store, this.createPool(selected.url), selected.id);
  }
  get activeProfile() { return this.profile(this.activeId); }
  profile(id: string) { const profile = this.store.state.profiles.find(p => p.id === id); if (!profile) throw new Error('Database profile not found.'); return profile; }
  private async audit(action: string, actor?: DatabaseActor, details?: unknown) {
    await fs.appendFile(path.join(this.store.directory, 'audit.ndjson'), JSON.stringify({ at: new Date().toISOString(), action, userId: actor?.userId, recovery: Boolean(actor?.recovery), details }) + '\n', { mode: 0o600 });
  }
  async rememberSchema() {
    const schema = (await this.switchable.current.query(schemaQuery)).rows.map(r => r.field as string);
    await this.store.update(state => ({ ...state, schema }));
  }
  async addProfile(input: { label: string; url: string; directUrl?: string }, actor: DatabaseActor) {
    if (this.busy) throw new Error('Wait for the current database operation to finish.');
    const profile = { id: randomUUID(), label: input.label.trim().slice(0, 80), url: validateDatabaseUrl(input.url), directUrl: validateDatabaseUrl(input.directUrl || input.url) };
    if (!profile.label) throw new Error('A database label is required.');
    await this.audit('PROFILE_ADD_REQUESTED', actor, { id: profile.id, label: profile.label });
    await this.store.update(state => ({ ...state, profiles: [...state.profiles, profile] }));
    await this.audit('PROFILE_ADDED', actor, { id: profile.id, label: profile.label }).catch(() => {});
    return publicProfile(profile);
  }
  async status() {
    let healthy = false;
    try { await this.switchable.current.query('SELECT 1'); healthy = true; } catch { /* Keep recovery controls available. */ }
    return { supported: true, activeId: this.activeId, healthy, recoveryMode: this.recoveryMode, switching: this.switchable.switching,
      profiles: this.store.state.profiles.map(publicProfile), backups: this.store.state.backups, jobs: [...this.jobs.values()].reverse(),
      drive: { configured: this.drive.configured, connected: Boolean(this.store.state.drive), folderId: this.store.state.drive?.folderId },
      recoveryConfigured: Boolean(process.env.DATABASE_RECOVERY_KEY && process.env.DATABASE_RECOVERY_KEY.length >= 32),
      persistentStorageConfigured: Boolean(process.env.DATABASE_OPERATIONS_DIR) };
  }
  async inspect(id: string) {
    const pool = this.poolFactory(this.profile(id).url);
    try {
      await pool.query('SELECT 1');
      const readOnly = (await pool.query('SHOW transaction_read_only')).rows[0]?.transaction_read_only !== 'off';
      const appTables = ['users', 'schools', 'students', 'deleted_students', 'cbc_report_cards'];
      const tableCheck = await pool.query(
        "SELECT count(*)::int AS found FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name = ANY($1::text[])",
        [appTables]
      );
      const coreTablesPresent = Number(tableCheck.rows[0]?.found || 0) === appTables.length;
      const studentCount = coreTablesPresent
        ? String((await pool.query('SELECT count(*)::text AS count FROM students')).rows[0].count)
        : undefined;
      return { connected: true, writable: !readOnly, coreTablesPresent, students: studentCount, checkedAt: new Date().toISOString() };
    }
    finally { await pool.end(); }
  }
  private async check(pool: Pool, actor?: DatabaseActor) {
    await pool.query('SELECT 1');
    const readonly = (await pool.query('SHOW transaction_read_only')).rows[0]?.transaction_read_only;
    if (readonly !== 'off') throw new Error('The destination database must accept writes.');
    const fields: string[] = (await pool.query(schemaQuery)).rows.map(r => r.field);
    const baseline = this.store.state.schema;
    if (baseline?.length) {
      // Constraint definitions returned by pg_get_constraintdef can vary by
      // PostgreSQL version (for example Supabase vs Neon), even when the
      // restored table columns match. Compare the stable column metadata here.
      const expectedColumns = baseline.filter(field => !field.startsWith('constraint:'));
      const actualColumns = new Set(fields.filter(field => !field.startsWith('constraint:')));
      if (expectedColumns.some(field => !actualColumns.has(field))) throw new Error('The destination is missing application tables or has an incompatible column schema. Restore a compatible SmartShule backup first.');
    } else if (!['users', 'schools', 'students', 'deleted_students', 'cbc_report_cards'].every(table => fields.some(field => field.startsWith(table + '.')))) {
      throw new Error('This database does not contain a prepared SmartShule schema.');
    }
    if (actor && !actor.recovery) {
      const user = (await pool.query('SELECT id,role,status,school_id FROM users WHERE id=$1', [actor.userId])).rows[0];
      if (!user || user.role !== 'SUPER_ADMIN' || user.status !== 'ACTIVE' || (user.school_id || undefined) !== actor.schoolId) throw new Error('The destination must contain the same active Super Admin account and school.');
    } else if (actor?.recovery && !(await pool.query("SELECT id FROM users WHERE role='SUPER_ADMIN' AND status='ACTIVE' LIMIT 1")).rowCount) throw new Error('The destination must contain an active Super Admin account.');
    const students = (await pool.query('SELECT count(*)::text AS count FROM students')).rows[0].count;
    return { healthy: true, compatible: true, students: String(students), checkedAt: new Date().toISOString() };
  }
  private job(type: string, actor: DatabaseActor, work: (job: DatabaseJob) => Promise<any>) {
    if (this.busy) throw new Error('Another database operation is running. Wait for it to finish.');
    this.busy = true;
    const job: DatabaseJob = { id: randomUUID(), type, status: 'RUNNING', stage: 'Starting', startedAt: new Date().toISOString(), recovery: Boolean(actor.recovery) };
    this.jobs.set(job.id, job);
    void (async () => {
      try { await this.audit(type + '_STARTED', actor, { jobId: job.id }); job.result = await work(job); job.status = 'COMPLETED'; job.stage = 'Completed'; }
      catch (error: any) {
        const failedStage = job.stage;
        job.status = 'FAILED';
        job.error = this.safeError(error);
        job.stage = `Failed during ${failedStage.toLowerCase()}`;
        console.error(`[DatabaseOperations] ${type} failed during ${failedStage}: ${job.error}`);
      }
      finally {
        job.finishedAt = new Date().toISOString(); this.busy = false;
        await this.audit(type + '_' + job.status, actor, { jobId: job.id, error: job.error }).catch(() => {});
        for (const [id, old] of this.jobs) if (this.jobs.size > 50 && old.status !== 'RUNNING') this.jobs.delete(id);
      }
    })();
    return job;
  }
  safeError(error: any) {
    // Infrastructure errors can embed URLs/passwords. Return only our controlled messages or known safe categories.
    if (error?.name === 'PostgresToolError') return String(error.message || 'PostgreSQL backup tool failed.').slice(0, 520);
    if (error?.code) return error.code === 'ENOENT' ? 'A required backup file or PostgreSQL tool is missing. Check server storage and client-tool installation.' : `Database operation failed (${String(error.code).replace(/[^A-Z0-9_]/g, '').slice(0, 20)}). Check server configuration and connectivity.`;
    const message = String(error?.message || 'Database operation failed.');
    if (/postgres(?:ql)?:\/\/|password|connection string|connect ECONN|certificate|timeout|fetch failed/i.test(message)) return 'Database connection or transfer failed. Check connectivity, TLS, credentials and permissions.';
    return message.slice(0, 400);
  }
  startSwitch(id: string, actor: DatabaseActor) {
    if (id === this.activeId) throw new Error('That database is already active.');
    const target = this.profile(id);
    return this.job('SWITCH_DATABASE', actor, async job => {
      const next = this.poolFactory(target.url);
      let adopted = false;
      try {
        job.stage = 'Checking destination schema and account'; await this.check(next, actor);
        job.stage = 'Waiting for current requests to finish'; await this.switchable.drain();
        // Persist first: a failed disk write must leave the previous pool active.
        await this.store.update(state => ({ ...state, activeId: id }));
        this.switchable.replace(next); this.activeId = id; this.recoveryMode = false; adopted = true;
        return { activeId: id, reloadRequired: true };
      } finally { this.switchable.switching = false; if (!adopted) await next.end(); }
    });
  }
  canReadRecoveryJob(id: string) {
    const job = this.jobs.get(id);
    return Boolean(job?.recovery && Date.now() - Date.parse(job.finishedAt || job.startedAt) < 5 * 60000);
  }
  private async tool(binary: string, args: string[], url?: string) {
    const env = url ? postgresToolEnvironment(url) : process.env;
    if (url && env.PGSSLMODE !== 'disable' && isSupabaseDatabaseHost(new URL(url).hostname)) {
      // libpq tools need a PEM file rather than Node's in-memory CA list.
      const caFile = path.join(this.store.directory, 'supabase-root-2021.crt');
      await fs.writeFile(caFile, supabaseCertificate.pem, { mode: 0o600 });
      env.PGSSLROOTCERT = caFile;
    }
    await new Promise<void>((resolve, reject) => {
      const child = spawn(binary, args, { env, stdio: ['ignore', 'ignore', 'pipe'], shell: false });
      let stderr = '';
      let timedOut = false;
      child.stderr.on('data', chunk => {
        if (stderr.length < 8192) stderr += String(chunk).slice(0, 8192 - stderr.length);
      });
      const timer = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); }, 30 * 60000);
      child.once('error', error => { clearTimeout(timer); reject(error); });
      child.once('close', code => {
        clearTimeout(timer);
        if (code === 0) { resolve(); return; }
        const output = sanitizePostgresToolOutput(stderr);
        const toolName = path.basename(binary);
        const cause = /server version|version mismatch/i.test(output)
          ? 'The PostgreSQL client tools are older than the database server.'
          : output || 'The tool returned no error details.';
        reject(new PostgresToolError(`${toolName} ${timedOut ? 'timed out' : `exited with code ${code ?? 'unknown'}`}: ${cause}`));
      });
    });
  }
  startBackup(toDrive: boolean, actor: DatabaseActor) {
    const source = this.activeProfile;
    return this.job('CREATE_BACKUP', actor, async job => {
      job.stage = 'Checking the direct backup connection';
      const direct = this.poolFactory(source.directUrl);
      try {
        const identity = 'SELECT inet_server_addr()::text AS address,current_database() AS name,pg_postmaster_start_time()::text AS started';
        const active = (await this.switchable.current.query(identity)).rows[0];
        const backupSource = (await direct.query(identity)).rows[0];
        if (JSON.stringify(active) !== JSON.stringify(backupSource)) throw new Error('The direct backup URL points to a different database. Correct the connection profile before backing up.');
      } finally { await direct.end(); }
      job.stage = 'Exporting a consistent database snapshot';
      const id = randomUUID(), filename = `${id}.dump`, filepath = path.join(this.store.backupDir, filename), partial = filepath + '.partial';
      try {
        await this.tool(process.env.PG_DUMP_BIN || 'pg_dump', ['--format=custom', '--schema=public', '--no-owner', '--no-acl', '--file', partial], source.directUrl);
        job.stage = 'Verifying backup archive'; await this.tool(process.env.PG_RESTORE_BIN || 'pg_restore', ['--list', partial]);
        await fs.chmod(partial, 0o600); await fs.rename(partial, filepath);
        const hash = createHash('sha256'); for await (const chunk of createReadStream(filepath)) hash.update(chunk);
        const backup: BackupRecord = { id, filename, profileId: source.id, createdAt: new Date().toISOString(), bytes: (await fs.stat(filepath)).size, sha256: hash.digest('hex') };
        await this.store.update(state => ({ ...state, backups: [backup, ...state.backups] }));
        if (toDrive) { job.stage = 'Uploading verified backup to Google Drive'; await this.uploadBackup(backup); }
        return { backupId: id };
      } finally { await fs.rm(partial, { force: true }); }
    });
  }
  backup(id: string) { const record = this.store.state.backups.find(b => b.id === id); if (!record) throw new Error('Backup not found.'); return { record, filepath: path.join(this.store.backupDir, record.filename) }; }
  private async uploadBackup(record: BackupRecord) {
    const { filepath } = this.backup(record.id);
    const hash = createHash('sha256'); for await (const chunk of createReadStream(filepath)) hash.update(chunk);
    if (hash.digest('hex') !== record.sha256) throw new Error('Backup checksum does not match. Upload was cancelled.');
    const driveFileId = await this.drive.upload(record, filepath);
    await this.store.update(state => ({ ...state, backups: state.backups.map(b => b.id === record.id ? { ...b, driveFileId } : b) }));
  }
  startUpload(id: string, actor: DatabaseActor) { const backup = this.backup(id).record; return this.job('UPLOAD_BACKUP', actor, async job => { job.stage = 'Uploading to Google Drive'; await this.uploadBackup(backup); return { backupId: id }; }); }
  startRestore(backupId: string, profileId: string, actor: DatabaseActor) {
    if (profileId === this.activeId) throw new Error('Restore to an inactive database, then test and switch to it.');
    const { record, filepath } = this.backup(backupId), destination = this.profile(profileId);
    return this.job('RESTORE_BACKUP', actor, async job => {
      const target = this.poolFactory(destination.directUrl);
      try {
        job.stage = 'Checking that the restore destination is separate';
        const identity = 'SELECT inet_server_addr()::text AS address,current_database() AS name,pg_postmaster_start_time()::text AS started';
        const current = (await this.switchable.current.query(identity)).rows[0];
        const other = (await target.query(identity)).rows[0];
        if (JSON.stringify(current) === JSON.stringify(other)) throw new Error('The restore destination points to the active database. Choose a separate database.');
        job.stage = 'Checking backup checksum'; const hash = createHash('sha256'); for await (const chunk of createReadStream(filepath)) hash.update(chunk);
        if (hash.digest('hex') !== record.sha256) throw new Error('Backup checksum does not match. Restore was cancelled.');
        job.stage = 'Restoring application data in one transaction';
        await this.tool(process.env.PG_RESTORE_BIN || 'pg_restore', ['--clean', '--if-exists', '--no-owner', '--no-acl', '--single-transaction', '--exit-on-error', "--dbname=dbname='" + decodeURIComponent(new URL(destination.directUrl).pathname.slice(1)).replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'", filepath], destination.directUrl);
        job.stage = 'Verifying restored schema and Super Admin account';
        await this.check(target, actor);
        return { profileId, backupId, message: 'Backup restored. Test the destination, then switch when ready.' };
      } finally { await target.end(); }
    });
  }
}
