# Lab implementation verification

The seeding implementation is contained in `lab-seed/`. The existing application database, production environment, root dependency manifest and previous teacher workspace implementation were not changed by this task.

## Passed checks

- 23 source and architecture tests cover local-only URLs, inherited remote connections, production flags, URL overrides, server attestation behavior, browser/backend identity, deterministic populations, foreign references, finance tampering, enum compatibility, bcrypt passwords, real document hashing, real payroll calculations and memory-repository hydration.
- A real PostgreSQL 17.6 single-user integration test created a new temporary cluster and separate database, initialized the structural schema, inserted 3561 fictional rows into 72 tables, read them back and verified relationships and financial arithmetic.
- The same insert statements were executed again. Counts and balances remained unchanged; no fixture updates/deletions/resets were used.
- The existing immutable document trigger rejected an attempted history change in that temporary test database.
- The structural snapshot matches 74 recognized application tables. Two security tables intentionally start empty: biometric credentials and successful signature records.
- Git ignore checks confirm private lab environment, credentials, password hashes, JWT secrets, generated clients and local reports are excluded.
- Source syntax and whitespace checks pass. All emitted application enum/status/category values tested match the actual domain definitions.

The requested main school contains 300 learners, 250 guardians, 20 teaching profiles and 10 support profiles. The second-school control adds one learner, one guardian and one teacher profile. Total user accounts are 335; see MODULE_COUNTS.md and ACCOUNT_MATRIX.md for the complete breakdown.

## Verification still required in the Windows lab

The package registry could not be reached here (EAI_AGAIN), and normal TCP/Unix database sockets are denied by the execution environment. Dedicated Prisma client generation and the Prisma-connected seed/verify commands could not run here. The PostgreSQL integration test exercises the emitted SQL and full read-back verification, rather than claiming to exercise the unavailable Prisma connection.

Run the README setup/generation/init/seed/verify sequence on the Windows VM. PowerShell execution, live HTTP/browser authorization cases, and pg_dump/pg_restore require that Windows run. The source includes guards and tests for these paths, but these unexecuted operational checks are not represented as passing.

Current fixtures use synthetic names and safe contacts. No production school records were accessed, copied or modified, and no production deployment was attempted.
