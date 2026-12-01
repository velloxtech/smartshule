# Database Backups & Recovery

Super Admin → Administration & System → Database Backups & Recovery, or use the button on the Super Admin dashboard. All database operations affect the platform database across schools. Other roles cannot use these controls.

## Prepare durable recovery storage

Set `DATABASE_OPERATIONS_DIR` to a **private directory on a persistent disk**, outside `data/uploads` and the frontend distribution. The default is `data/private/database-operations`; this is not durable on an ephemeral hosting filesystem. Deploy this implementation with one backend instance. A switch redirects that backend's repository pool; multiple backend replicas require coordinated maintenance and a shared control plane before using this feature.

The directory holds `backups/*.dump`, the encrypted connection/backup manifest `control.enc`, its `control.key`, and an independent `audit.ndjson` log. Protect and back up **both** control files together, separately from the working database. The manifest contains encrypted database credentials and the Google refresh token. The database dump files are compressed PostgreSQL archives, not application-encrypted files: restrict storage permissions and protect downloaded copies. Losing the control key prevents decrypting the manifest, although downloaded database archives can still be restored with PostgreSQL tools.

Set a random `DATABASE_RECOVERY_KEY` of at least 32 characters. Generate it using `openssl rand -hex 32` and store it as a deployment secret. Do not put the actual key in source control or browser storage. Recovery-key access is accepted only while the working database cannot answer its health query. Normal operation requires an active Super Admin account checked against the current database. Recovery sessions can read their own recent job-completion result briefly after a switch, so the page can reload into normal sign-in; this does not grant other controls on a healthy database. A revoked or downgraded JWT alone cannot enter recovery.

## Configure connections

Add Supabase, Neon, or a local PostgreSQL connection in the page. Give each a clear label and enter its PostgreSQL URL. The optional direct URL is used by `pg_dump`/`pg_restore`; use a provider-supported direct or session connection for these tools. URL-encode password characters. The server encrypts saved URLs and does not return them to the browser. Restarting the service preserves the selected connection when the private directory survives.

Alternatively configure `SUPABASE_DATABASE_URL` / `SUPABASE_DIRECT_URL`, `NEON_DATABASE_URL` / `NEON_DIRECT_URL`, and the existing `LOCAL_DATABASE_URL` / `LOCAL_DIRECT_URL` as deployment secrets. These named environment profiles are refreshed on startup. The existing database resolver supplies the initial `primary` profile. A saved active profile takes precedence for the running application; the old command-line `db-switch.ts` edits environment settings and is not the runtime switch controller.

“Local PostgreSQL” means local to the **backend server**. To keep a backup on the computer operating the browser, use **Download to computer**.

## Create and download backups

Create server backup exports the application's `public` schema in PostgreSQL custom archive format, checks that `pg_restore --list` can read it, calculates SHA-256, and registers the completed file. An incomplete export is never listed as completed. Backups include all schools' application data and document issuance registry; they exclude provider-managed authentication schemas and uploaded files. Keep a separate file-storage backup for photos, attachments, and similar assets. Save both when planning disaster recovery.

The server needs `pg_dump` and `pg_restore`. Use tools at least as new as the source PostgreSQL server. The Docker runtime includes PostgreSQL 19 client tools from the official PostgreSQL Debian repository. Native deployments must install compatible tools; `PG_DUMP_BIN` and `PG_RESTORE_BIN` can name absolute binary paths. Process arguments never include the database password; credentials are supplied through the subprocess environment. Tool errors are redacted before reaching the UI.

Operations run as background jobs in the server process. You can refresh the page to reconnect to a running job. A server restart interrupts unfinished jobs; check the completed backup list before retrying. Completed server backups remain available even when a later Google upload fails. No automatic backup deletion is enabled by this feature; manage capacity and retain offsite copies.

## Connect Google Drive

1. Enable Google Drive API in a Google Cloud project and configure an OAuth **Web application**.
2. Set `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, and `GOOGLE_DRIVE_REDIRECT_URI` as deployment settings.
3. Register the exact URI `https://YOUR_API_HOST/api/v1/system/database/google/callback` (or the corresponding localhost URI during development).
4. Select **Connect Google Drive**, complete Google's consent, close the confirmation tab, and refresh status.

The connection requests `drive.file` access and creates a “SmartShule Backups” folder in the consenting account. The refresh token is encrypted in recovery storage. Uploads use Google's resumable upload endpoint and stream the verified file from server storage. The UI records a Drive file ID only after Google confirms completion. Disconnect removes this server's saved Google credentials; it does not delete existing Drive files or revoke Google's account-side grant. Reconnect if access is revoked or the OAuth credentials change.

## Prepare a standby and switch

A database switch **does not synchronize databases**. The destination must already contain a compatible schema, the intended data, and the same active Super Admin account and school. The check compares destination public-schema column types, nullability and constraints against the last saved source schema and rejects read-only or incompatible destinations. It also displays the learner count, but does not certify that destination data is up to date. Confirm backup time and any later transactions before using a standby. Configure provider replication separately if you need a continuously synchronized standby.

To prepare a destination, restore a saved, checksum-verified backup to an **inactive, separate** connection. Restore replaces the destination's application objects/data in one PostgreSQL transaction. It cannot target the active profile and checks database identity to reject another profile pointing to the active database. The source must be reachable for this check; prepare standbys before an outage. Server-created backups are the only restore inputs; arbitrary uploaded SQL is not accepted by this page. Test the destination after restoration.

Select **Use this database** and confirm the named destination. The server revalidates compatibility and account access, stops admitting ordinary API requests, waits for current requests/background archive work to finish, persists the selection, then changes the pool used by all repositories. If validation, draining, or selection persistence fails, the old pool stays active. It does not silently fall back to an empty database or copy transactions between providers. The browser reloads after success to discard data cached from the previous database. Switching back is available through the same controls but likewise requires you to consider data written since the first switch.

## During an outage

Open `https://YOUR_APP_HOST/#/database-recovery`. It is reachable without loading a database-backed user profile. Enter the configured recovery key; it remains in the page's memory for this session only. Recovery can inspect configured connections, download completed server backups, and switch to a **previously prepared standby**. The destination must contain an active Super Admin account; sign in there after switching.

A PostgreSQL connectivity failure during startup leaves the recovery controls available rather than shutting down the entire HTTP service. Invalid application schema/migrations still fail startup rather than being presented as a healthy application. Recovery requires that the backend server, private control directory, encryption key, and at least one prepared database remain available. This feature cannot export data from a database that is already unreachable. It does not provide a scheduler, cross-server coordination, or continuous replication.

## Implementation references

- [PostgreSQL pg_dump documentation](https://www.postgresql.org/docs/current/app-pgdump.html)
- [Official PostgreSQL Debian packages](https://www.postgresql.org/download/linux/debian/)
- [Google OAuth server flow](https://developers.google.com/identity/protocols/oauth2/web-server)
- [Google Drive upload API](https://developers.google.com/workspace/drive/api/guides/manage-uploads)

### Supabase TLS trust

Supabase pooler and direct connections trust the bundled public Supabase Root 2021 CA in addition to Node's public roots. Default remote connections retain certificate-chain and hostname verification. The same CA is written into the database-operations directory for `pg_dump` and `pg_restore`, which use `verify-full` by default. Other database hosts keep their existing trust configuration; explicit URL SSL modes remain supported. No global TLS verification bypass is used.

The public certificate's source and SHA-256 fingerprint are recorded in `src/infrastructure/database/operations/SupabaseCertificate.json`. It expires on 26 April 2031 and must be reviewed if Supabase rotates its CA.
