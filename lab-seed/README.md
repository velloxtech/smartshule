# SmartShule fictional local cybersecurity lab

All reusable lab tools live in this folder. They generate fictional school data, seed existing PostgreSQL tables through Prisma, verify relationships and financial balances, and run the existing backend with external services isolated. They never load the application root `.env` or import production records.

Use a dedicated database on the **local PostgreSQL server**, named `smartshule_lab` or `smartshule_lab_<suffix>`. The existing local `smartshule` database is deliberately excluded because a local database can still contain copied real school records. The main application's configuration and previous teacher-workspace changes are preserved.

## Windows Server 2022 setup

Run these commands inside the Windows Server VirtualBox guest. Use Node.js 24 LTS, the project's existing dependencies, PostgreSQL 17 or later, and PostgreSQL command-line tools on PATH. A host-only or disconnected VM network is suitable after installing dependencies. No live school backup is needed.

```powershell
Set-Location 'C:\SmartShule'
npm ci
npm --prefix Frontend/smartshule ci
Set-Location .\lab-seed
npm install
npm run setup
.\Protect-LabFiles.ps1
```

`setup` creates a private `.env` with a random lab database password, separate JWT keys, and unique account passwords. It uses the application's real `BcryptPasswordHasher` with cost 10. It makes **no database connection**. Account passwords are stored only in `.local/credentials.json`; the database receives password hashes. Existing local secret files are reused. Do not commit, publish or attach these files.

Create a dedicated login and a new empty lab database on your local PostgreSQL instance. For example, open the local SQL shell:

```powershell
$PgBin = 'C:\Program Files\PostgreSQL\17\bin'
$env:Path = $PgBin + ';' + $env:Path
& psql.exe -h 127.0.0.1 -p 5432 -U postgres -d postgres -W
```

In that **local** administration shell, create the new role and database. Replace the password with the private value already generated in `lab-seed/.env`, or choose another strong lab-only password and update that file. Do not reuse production credentials.

```sql
CREATE ROLE smartshule_lab LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD 'your-private-lab-only-password';
CREATE DATABASE smartshule_lab OWNER smartshule_lab;
```

These are provisioning instructions, not commands executed automatically by the seeder. If the role/database already exists, retain it; no DROP, reset or automatic cleanup is provided.

Then, from `lab-seed`:

```powershell
npm run generate
.\Run-Lab.ps1 schema-check
.\Run-Lab.ps1 test
.\Run-Lab.ps1 plan
.\Run-Lab.ps1 init
.\Run-Lab.ps1 seed
.\Run-Lab.ps1 verify
.\Protect-LabFiles.ps1
```

If local script execution policy prevents running a PowerShell script, use `node cli.cjs plan`, `node cli.cjs init`, `node cli.cjs seed`, and `node cli.cjs verify` directly. No policy bypass is required. `node tests/run.cjs` runs the source checks.

`init` accepts only an **empty** authorized lab database and creates a structural snapshot of existing application tables. It never runs historical migrations that insert school data or repair/delete records. The snapshot includes the grade column required by the current learning-area repository but omitted by the older initializer. No application/production migration is added.

`seed` inserts the full dataset in one transaction, obtains an advisory lock, and verifies it before committing. Reruns use stable IDs and `ON CONFLICT DO NOTHING`; they do not overwrite edits made during lab exercises. Invalid financial changes are reported rather than silently repaired. If dataset parameters change, use another empty lab database instead of merging incompatible datasets.

## Local connection troubleshooting

If `init` or `seed` previously aborted with “Connected server is not the authorized
writable local lab database”, update to the corrected `lib/safety.cjs`. PostgreSQL
casts an IPv4 `inet` address to text as `127.0.0.1/32` (IPv6 as `::1/128`). Server
attestation now uses `host(inet_server_addr())` to compare the exact address while
retaining all loopback, database identity and standby checks. Rejections now state
which identity check failed without disclosing credentials.

From `lab-seed`, retry `node cli.cjs init`, `node cli.cjs seed`, then
`node cli.cjs verify`. Skip `init` if the lab schema was already successfully
initialized. The command is `verify`, with a final `y`. The `plan` command only
validates generated fixtures; its counts do not mean the database was seeded.

## Launch the local application

From one PowerShell terminal in `lab-seed`:

```powershell
.\Run-Lab.ps1 start
```

From another:

```powershell
.\Run-Lab.ps1 frontend
```

Open **http://127.0.0.1:5173 inside the VM**. The API listens on `127.0.0.1:3000` by default. The frontend refuses to start unless the API identifies itself as the guarded fictional lab. It uses a separate Vite configuration/environment, an explicit local API address and a browser content security policy that blocks remote requests. This prevents an existing production API setting from being reused accidentally.

The lab backend uses the real authentication, authorization, controllers, domain models and PostgreSQL repositories. It does not call the general database factory, load persisted database-switching/cloud profiles, or run archive cleanup. Its working directory and uploads stay under `.local/runtime`. Database switching/recovery management is intentionally unavailable in this launcher; application role checks are unchanged.

Real email delivery is disabled through the existing email test mode. SMS is simulated and captured in `.local/notification-outbox.jsonl`. WhatsApp and payment operations are disabled, and a network fence permits only the exact local PostgreSQL connection. No M-Pesa/KCB STK push, remote API, SMTP or WhatsApp account connection is performed. Incoming fictional ledger entries are created directly by the seed transaction, not through payment gateways.

Clinic visits, announcements, discipline/clubs and visual learning/help modules currently use in-memory repositories in the application. Their deterministic fixtures are stored in `.local/runtime.json` and hydrated through the actual domain/repository classes on every lab restart. Changes to those memory modules disappear on restart; PostgreSQL changes persist. Notifications have no standalone database table: seeded suppressed notification events appear in system logs and a local runtime outbox captures new messages. Local illustrations contain no real child photographs.

Use `.local/credentials.json` to select accounts. Passwords are never printed to the terminal. `.local/targets.json` contains known assigned/unassigned classes, subjects, parents, learners and the second school's boundary records. See [ACCOUNT_MATRIX.md](ACCOUNT_MATRIX.md) for scenarios and supported-role behavior.

## Learning support in the local lab

Restart the lab backend after installing the learner-support feature. The guarded
launcher creates its additive `learner_support_cases` table in the already
attested local lab. Existing records are retained; do not rerun `init` or reset
the database. Open **Learning Support → Learner support**.

Recent seeded BE/AE assessments can generate review flags automatically for the
selected term and the teacher's assigned learning areas. Support sessions are
created only when a teacher confirms the observation. The baseline therefore has
zero intervention cases, rather than fictional completed interventions. Teacher
records and shared home activities persist in PostgreSQL across lab restarts.
The parent account must be linked to the learner with academic access enabled.

## Dataset and performance settings

Defaults provide **300 learners, 250 guardians, 20 teachers and 10 support staff in the main fictional school**, plus school leadership and administrative role accounts. A small second fictional school adds one learner, one guardian, one teacher profile and three accounts to support tenant-boundary tests. Both ECDE and primary grades, two streams per grade and two learning areas per grade are represented.

Edit only `lab-seed/.env` before initial seeding:

```dotenv
LAB_DATABASE_NAME=smartshule_lab_performance
LAB_DATABASE_URL=postgresql://smartshule_lab:your-lab-password@127.0.0.1:5432/smartshule_lab_performance
LAB_DATASET=perftrial
LAB_SEED=repeatable-performance-1
LAB_LEARNERS=1000
LAB_GUARDIANS=600
LAB_TEACHERS=30
LAB_STAFF=15
LAB_ATTENDANCE_DAYS=20
```

The minimum 17 teaching profiles allow one distinct mathematics teacher per stream plus an unassigned teacher control. Language teaching assignments use separate periods. IDs, names, dates, relationships, amounts and scenarios are deterministic for a fixed dataset configuration. Passwords are deterministic within the private local key, and cached bcrypt hashes are reused; independent lab installations deliberately receive different passwords and JWT secrets.

The fixtures include paid/unpaid/partial fees, prior-term arrears, sponsorship discounts, overpayment credits and credit applications; paid/partial/draft payroll with linked expenses; received/requested stock, stock issues, supplier invoices and assets; absences, archives, suspended and inactive accounts; incomplete teaching, rescheduled lessons and approvals. Payroll fixtures are checked against the application's current calculator, not offered as statutory tax guidance.

## Database safety checks

Every database command, Prisma generation wrapper and application launcher validates the standalone lab configuration. The tools:

- Require `LAB_ACKNOWLEDGEMENT=FICTIONAL_LOCAL_DATA_ONLY` and an exact allowed database name.
- Permit only PostgreSQL URLs with literal loopback hosts; LAN/VirtualBox host addresses, Supabase, arbitrary remote hosts, `postgres`, and the existing `smartshule` database are rejected.
- Reject remote URLs in any configured/inherited database/direct URL, production flags and unsafe libpq/Prisma URL overrides. Accidentally passing the main `.env`, which contains online URLs, fails closed.
- Construct child environments from an allowlist, dropping integration credentials, other database profiles, Node preload options and root dotenv loading.
- Attest `current_database`, the connected server address and writable status before work, and reject non-lab school metadata. Initialization/restoration also require an empty schema.
- Use controlled SQL identifiers and parameterized Prisma values. No reset, truncation, fixture deletion, production copy, schema push or migration reset exists.

On Linux, an explicit `/tmp/smartshule-lab-*` Unix socket directory is supported for local verification. Windows execution uses loopback TCP. The seeder never falls back to another database if local connection/authentication fails.

## Verification and module counts

`verify` checks fixture counts, keys, references, parent-child reciprocity, school scope, invoice/discount/payment/credit reconciliation, payroll, supplier balances, stock movement chains, available library copies, attendance bounds and approved curriculum links. It also lists actual total counts for every recognized database table so records created during security exercises remain visible.

Reports are written to `.local/verification.json`, `.local/plan.json` and `.local/offline-postgres-verification.json`. The last file is produced only by the optional real PostgreSQL test. [MODULE_COUNTS.md](MODULE_COUNTS.md) lists the default per-table and memory-module counts.

The current code has no separate DIRECTOR or generic STAFF role. A school director is a designated SCHOOL_ADMIN account; support staff retain existing ADMISSIONS, ACCOUNTANT or BURSAR permissions and use the existing payroll profile table without teaching duties. Leadership profiles are additional to the 20 teaching profiles. STUDENT-role accounts are supplied for authentication/RBAC tests, but the current schema has no user-to-learner association; the seeder does not invent an authorization shortcut.

No usable WebAuthn private/public credential pairs, live OTPs, preauthenticated sessions or fabricated successful document signatures are seeded. Biometric credentials and successful signature records begin empty. Use fresh authenticated browser enrollment/signing flows to populate them. Consumed, expired signing challenges and unsigned batches support negative workflow tests without weakening security.

## Back up, restore and reseed

Back up only the attested local lab:

```powershell
.\Run-Lab.ps1 backup
```

This invokes `pg_dump` with a private environment and writes a dump plus a checksum/provenance manifest under `.local/backups`. Keep the matching lab `.env`, `.local/secrets.json`, credentials, password-hash cache and runtime fixtures privately alongside the backup. Protect this directory using the provided ACL script. Backups can contain security-test payloads and remain local.

For a clean baseline, provision a **new empty** database, such as `smartshule_lab_restored`, with the same dedicated role. Update `LAB_DATABASE_NAME` and the URL path in the lab `.env`. Restore only a backup created by this tool:

```powershell
.\Run-Lab.ps1 restore -Backup '.local/backups/your-lab-backup.dump'
.\Run-Lab.ps1 verify
```

Restore checks the server, empty target, allowed backup folder, lab provenance and SHA-256 before running `pg_restore --no-owner --no-acl --exit-on-error --single-transaction`. It never uses `--clean`, drops a database or overwrites an existing schema. Keep local fixture files/settings with their matching database backup. For a fresh seed instead of a restore, run `init`, `seed`, and `verify` against the new empty database. Running `seed` again against an unchanged baseline safely fills missing fixtures without duplicating rows.

## Source and implementation checks

`schema.sql` is a reviewed structural snapshot from the PostgreSQL initializer, planning/document/enquiry/message schemas and existing migrations. Historical INSERT/UPDATE/DELETE/DROP repairs are excluded. The root Prisma schema is incomplete and uses historical model/table names. The dedicated Prisma schema generates a client for **parameterized raw access to existing tables**, and is never pushed to a database. Prisma dependencies are isolated here rather than changing the root application's installed Prisma version.

```powershell
node build-schema.cjs --check
node tests/run.cjs
```

After an intentional change to repository/migration structure, regenerate with `node build-schema.cjs`, review `schema.sql`, and rerun checks. Generate no production data from migration INSERTs.

An optional real PostgreSQL test creates a fresh temporary cluster, creates and seeds a separate database, reads back all rows, repeats the inserts and checks the immutable document trigger. It uses single-user PostgreSQL without opening a network listener. It never points at an existing database directory:

```powershell
$env:LAB_RUN_POSTGRES_OFFLINE = 'true'
$env:LAB_POSTGRES_BIN = 'C:\Program Files\PostgreSQL\17\bin'
node tests/postgres-offline.test.cjs
Remove-Item Env:\LAB_RUN_POSTGRES_OFFLINE
Remove-Item Env:\LAB_POSTGRES_BIN
```

The test retains its isolated temporary files for inspection. Its `initdb --no-sync` option applies only to this disposable test cluster. The runtime lab database keeps normal PostgreSQL durability settings.

In this coding environment, the real PostgreSQL SQL/fixture round trip, repeatability, immutable-history test and source/architecture checks passed. Network restrictions prevented downloading the dedicated Prisma dependencies and connecting to the normal local database server. Prisma client execution, live HTTP/browser authorization tests, backup/restore binaries and Windows PowerShell execution therefore still need the Windows lab run above. No production database or production deployment was touched.
