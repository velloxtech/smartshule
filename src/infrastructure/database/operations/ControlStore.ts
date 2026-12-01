import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

export interface DatabaseProfile { id: string; label: string; url: string; directUrl: string }
export interface BackupRecord { id: string; filename: string; profileId: string; createdAt: string; bytes: number; sha256: string; driveFileId?: string }
export interface ControlState {
  profiles: DatabaseProfile[]; activeId?: string; schema?: string[]; backups: BackupRecord[];
  drive?: { refreshToken: string; folderId: string };
}

/** Recovery configuration must remain readable even when the working database is down. */
export class ControlStore {
  state: ControlState = { profiles: [], backups: [] };
  private key!: Buffer;
  private pending: Promise<void> = Promise.resolve();
  readonly backupDir: string;
  constructor(readonly directory = process.env.DATABASE_OPERATIONS_DIR || path.resolve('data/private/database-operations')) {
    this.backupDir = path.join(directory, 'backups');
  }
  async initialize() {
    await fs.mkdir(this.backupDir, { recursive: true, mode: 0o700 });
    const keyPath = path.join(this.directory, 'control.key');
    try { this.key = await fs.readFile(keyPath); }
    catch (error: any) {
      if (error.code !== 'ENOENT') throw error;
      try { await fs.writeFile(keyPath, randomBytes(32), { flag: 'wx', mode: 0o600 }); }
      catch (writeError: any) { if (writeError.code !== 'EEXIST') throw writeError; }
      this.key = await fs.readFile(keyPath);
    }
    if (this.key.length !== 32) throw new Error('Database operations encryption key is invalid.');
    try {
      const raw = await fs.readFile(path.join(this.directory, 'control.enc'));
      const decipher = createDecipheriv('aes-256-gcm', this.key, raw.subarray(0, 12));
      decipher.setAuthTag(raw.subarray(12, 28));
      this.state = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString());
    } catch (error: any) { if (error.code !== 'ENOENT') throw new Error('Database recovery configuration could not be decrypted. Preserve its encryption key and restore a valid control file.'); }
  }
  update(change: (state: ControlState) => ControlState): Promise<void> {
    const operation = this.pending.then(() => this.persist(change(this.state)));
    this.pending = operation.catch(() => {});
    return operation;
  }
  save(next: ControlState) { return this.update(() => next); }
  private async persist(next: ControlState) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(next)), cipher.final()]);
    const temp = path.join(this.directory, `control-${randomBytes(8).toString('hex')}.tmp`);
    try {
      await fs.writeFile(temp, Buffer.concat([iv, cipher.getAuthTag(), encrypted]), { mode: 0o600 });
      await fs.rename(temp, path.join(this.directory, 'control.enc'));
      this.state = next;
    } finally { await fs.rm(temp, { force: true }); }
  }
}

export function validateDatabaseUrl(value: string) {
  let parsed: URL;
  try { parsed = new URL(value); } catch { throw new Error('Enter a valid PostgreSQL connection URL.'); }
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol) || !parsed.hostname || !parsed.pathname.slice(1)) throw new Error('A PostgreSQL URL with a hostname and database name is required.');
  try { decodeURIComponent(parsed.username); decodeURIComponent(parsed.password); decodeURIComponent(parsed.pathname); }
  catch { throw new Error('The connection URL contains invalid percent encoding.'); }
  if (parsed.hash) throw new Error('URL-encode special characters in the PostgreSQL credentials.');
  // Keep libpq configuration and process arguments under server control.
  for (const key of parsed.searchParams.keys()) if (!['sslmode', 'connect_timeout', 'application_name', 'schema', 'pgbouncer', 'channel_binding', 'connection_limit', 'pool_timeout'].includes(key)) throw new Error(`Unsupported connection option: ${key}`);
  return value.trim();
}

export function publicProfile(profile: DatabaseProfile) {
  const url = new URL(profile.url);
  return { id: profile.id, label: profile.label, host: url.hostname, database: decodeURIComponent(url.pathname.slice(1)) };
}
