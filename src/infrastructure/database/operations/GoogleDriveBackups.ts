import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { ControlStore, BackupRecord } from './ControlStore';

export class GoogleDriveBackups {
  private states = new Map<string, { expires: number; verifier: string }>();
  constructor(private store: ControlStore, private request: typeof fetch = fetch) {}
  get configured() { return Boolean(process.env.GOOGLE_DRIVE_CLIENT_ID && process.env.GOOGLE_DRIVE_CLIENT_SECRET && process.env.GOOGLE_DRIVE_REDIRECT_URI); }
  private async json(response: Response) {
    if (!response.ok) throw new Error('Google Drive request failed. Check the Google connection and reconnect if needed.');
    return response.json() as Promise<any>;
  }
  async authorizationUrl() {
    if (!this.configured) throw new Error('Configure the Google Drive OAuth client and redirect URI on the server first.');
    // A short-lived, one-use state plus PKCE binds the callback to this consent request.
    for (const [key, value] of this.states) if (value.expires < Date.now()) this.states.delete(key);
    const state = randomBytes(32).toString('hex');
    const verifier = randomBytes(48).toString('base64url');
    const { createHash } = await import('node:crypto');
    this.states.set(state, { expires: Date.now() + 10 * 60000, verifier });
    const query = new URLSearchParams({ client_id: process.env.GOOGLE_DRIVE_CLIENT_ID!, redirect_uri: process.env.GOOGLE_DRIVE_REDIRECT_URI!,
      response_type: 'code', scope: 'https://www.googleapis.com/auth/drive.file', access_type: 'offline', prompt: 'consent', state,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' });
    return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
  }
  private tokenRequest(extra: Record<string, string>) {
    return this.request('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: process.env.GOOGLE_DRIVE_CLIENT_ID!, client_secret: process.env.GOOGLE_DRIVE_CLIENT_SECRET!, ...extra }), signal: AbortSignal.timeout(30000) }).then(response => this.json(response));
  }
  async callback(code: string, state: string) {
    const pending = this.states.get(state); this.states.delete(state);
    if (!pending || pending.expires < Date.now()) throw new Error('Google connection request expired or was already used. Start Connect Google Drive again.');
    const tokens = await this.tokenRequest({ code, code_verifier: pending.verifier, grant_type: 'authorization_code', redirect_uri: process.env.GOOGLE_DRIVE_REDIRECT_URI! });
    if (!tokens.refresh_token) throw new Error('Google did not provide offline access. Reconnect and grant backup access.');
    const search = new URLSearchParams({ q: "mimeType='application/vnd.google-apps.folder' and trashed=false and appProperties has { key='smartshuleDatabaseBackups' and value='v1' }", fields: 'files(id)', pageSize: '1' });
    const existing = await this.json(await this.request(`https://www.googleapis.com/drive/v3/files?${search}`, { headers: { Authorization: `Bearer ${tokens.access_token}` }, signal: AbortSignal.timeout(30000) }));
    const folder = existing.files?.[0] || await this.json(await this.request('https://www.googleapis.com/drive/v3/files?fields=id&supportsAllDrives=true', {
      method: 'POST', headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'SmartShule Backups', mimeType: 'application/vnd.google-apps.folder', appProperties: { smartshuleDatabaseBackups: 'v1' } }), signal: AbortSignal.timeout(30000),
    }));
    await this.store.update(state => ({ ...state, drive: { refreshToken: tokens.refresh_token, folderId: folder.id } }));
  }
  async disconnect() { await this.store.update(state => ({ ...state, drive: undefined })); }
  async upload(backup: BackupRecord, filepath: string) {
    const connection = this.store.state.drive;
    if (!this.configured || !connection) throw new Error('Connect Google Drive before uploading a backup.');
    const tokens = await this.tokenRequest({ refresh_token: connection.refreshToken, grant_type: 'refresh_token' });
    const response = await this.request('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id&supportsAllDrives=true', {
      method: 'POST', headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json', 'X-Upload-Content-Type': 'application/octet-stream', 'X-Upload-Content-Length': String(backup.bytes) },
      body: JSON.stringify({ name: `SmartShule_${backup.createdAt.replace(/[:.]/g, '-')}_${backup.id}.dump`, parents: [connection.folderId], description: `PostgreSQL public-schema backup. SHA-256: ${backup.sha256}` }), signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error('Google Drive could not start the backup upload.');
    const location = response.headers.get('location');
    if (!location || !['www.googleapis.com', 'upload.googleapis.com'].includes(new URL(location).hostname) || new URL(location).protocol !== 'https:') throw new Error('Google Drive returned an invalid upload destination.');
    const uploaded = await this.json(await this.request(location, { method: 'PUT', headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/octet-stream', 'Content-Length': String(backup.bytes) },
      body: fs.createReadStream(filepath), duplex: 'half', signal: AbortSignal.timeout(30 * 60000) } as any));
    if (!uploaded.id) throw new Error('Google Drive did not confirm the uploaded backup.');
    return String(uploaded.id);
  }
}
