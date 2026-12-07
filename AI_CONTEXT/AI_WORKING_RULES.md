# AI Working Rules & Change Tracking Protocol

> **MANDATORY INSTRUCTIONS FOR ALL FUTURE AI CODING AGENTS**  
> Failure to follow these rules risks breaking multi-tenant school isolation, parent/teacher security boundaries, financial ledger integrity, or production deployments.

---

## RULE 1: DOCUMENTATION FIRST

Before starting any development task:

1. Read `AI_CONTEXT/INDEX.md`.
2. Read `AI_CONTEXT/PROJECT_OVERVIEW.md`.
3. Read `AI_CONTEXT/AI_WORKING_RULES.md` (this file).
4. Consult the relevant module section in `AI_CONTEXT/MODULES_DOCUMENTATION.md` and `AI_CONTEXT/CURRENT_SYSTEM_STATE.md`.
5. Consult `AI_CONTEXT/SYSTEM_ARCHITECTURE.md`, `AI_CONTEXT/API_DOCUMENTATION.md`, `AI_CONTEXT/DATABASE_SCHEMA.md`, and `AI_CONTEXT/DEPENDENCY_MAP.md` as applicable.

Do not automatically scan the entire project. Use the documentation to locate exact files first.

---

## RULE 2: TARGETED SOURCE CODE INSPECTION

Use documentation to identify the relevant source files.

Only inspect:
- Files directly related to the requested change.
- Their necessary dependencies (use cases, repositories, shared helpers).
- Related API routes, controllers, and Zod validation schemas.
- Related database schemas/migrations and repository implementations (`postgres` AND `in-memory` if tested).
- Relevant authentication and authorization mechanisms (`authMiddleware.ts`, `accessBoundary.ts`, `teacherAssignmentGuard.ts`, `rbac.ts`).

Expand inspection only when necessary.

---

## RULE 3: MINIMAL MODIFICATIONS

Preserve the existing Hexagonal Architecture and React/Vite structure.

Do not unnecessarily:
- Rewrite working components or views.
- Replace existing services (`apiService`, `AppContainer`, `DatabaseOperations`).
- Change database structures or drop columns/constraints without additive migrations.
- Modify unrelated modules.
- Change API response shapes (`{ success, data, message, error }`) or URL contracts.
- Introduce new dependencies without explicit approval.
- Rename existing files or move directories.
- Rewrite authentication, JWT, WebAuthn, or boundary middleware logic.

---

## RULE 4: DEPENDENCY AWARENESS

Before modifying a file, understand what depends on it (consult `AI_CONTEXT/DEPENDENCY_MAP.md`).

Always check impact on:
- **Other frontend components**: Shared modals, `App.tsx` global state, `api.ts` caching/in-flight deduplication, `AuthContext.tsx` portal-view switching (`X-Portal-View`).
- **Backend controllers & use cases**: Shared helpers in `src/application/shared/`, `AppContainer.ts` wiring order.
- **API consumers**: Web SPA, Electron desktop (`electron/main.cjs` CSP & `file://` API base URL), Capacitor Android (`capacitor.config.ts`).
- **Database models & adapters**: Updating a domain entity or port often requires updating `PostgresRepositories.ts` / `Postgres*Repository.ts`, `InMemory*Repository.ts`, and `MongooseRepositories.ts`.
- **User permissions**: Any new route MUST be evaluated against `createAccessBoundary`, `createFinanceAccessBoundary`, `teacherAssignmentGuard`, and `requireRoles`.
- **Document serialization & audit logging**: Routes matching `documentSerialization.ts` automatically issue permanent serials; mutating routes are automatically logged by `accountabilityMiddleware.ts`.

---

## RULE 5: KEEP DOCUMENTATION SYNCHRONIZED

After every successfully completed development task:

- Update `AI_CONTEXT/CHANGELOG.md` using the mandatory Change Tracking Protocol format.
- Update `AI_CONTEXT/CURRENT_SYSTEM_STATE.md` when implementation status changes.
- Update the relevant section in `AI_CONTEXT/MODULES_DOCUMENTATION.md`.
- Update `AI_CONTEXT/API_DOCUMENTATION.md` when endpoints, parameters, or consumers change.
- Update `AI_CONTEXT/DATABASE_SCHEMA.md` when tables, columns, indexes, or migrations change.
- Update `AI_CONTEXT/DIRECTORY_STRUCTURE.md` when files are added, removed, or moved.
- Update `AI_CONTEXT/DEPENDENCY_MAP.md` when cross-module dependencies change.
- Update `AI_CONTEXT/KNOWN_ISSUES.md` when issues are resolved or new ones are discovered.

Update only affected documentation. Never regenerate everything unnecessarily.

---

## RULE 6: DOCUMENTATION IS NOT A SUBSTITUTE FOR VERIFICATION

The actual source code is always the source of truth.

- Always read the target source files before editing to confirm exact symbols, types, and behavior.
- If documentation is outdated or disagrees with source code, investigate the relevant source files and correct the documentation before implementing changes.
- Never assume undocumented functionality exists.

---

## RULE 7: PROTECT THE RUNNING APPLICATION

During documentation generation and future modifications:

- Do not delete existing files or database records.
- Do not modify `.env` or production configurations (`render.yaml`, `Dockerfile`, `ControlStore` encrypted state) unless explicitly tasked.
- Do not read or expose secrets (`.env`, `JWT_SECRET`, database URLs with passwords, API keys, `DATABASE_RECOVERY_KEY`, `PAYMENT_WEBHOOK_TOKEN`, `data/private/`).
- Do not modify package versions unnecessarily.
- Do not execute destructive commands (`purge-all`, `DROP TABLE`, `git reset --hard`, etc.).
- Do not change existing application behavior when performing pure analysis/documentation tasks.

---

## CHANGE TRACKING PROTOCOL

For every future development task, record an entry in `AI_CONTEXT/CHANGELOG.md` capturing:

1. **Requested feature** (Date & Feature/Module title)
2. **Description** (What changed and modules affected)
3. **Files inspected & modified** (Exact paths)
4. **Dependencies affected**
5. **API impact** (Endpoints added/changed/removed)
6. **Database impact** (Schema/migration changes, if any)
7. **Testing** (Exact tests/commands executed and observed results)
8. **Status** (`Completed` / `Pending` / `Requires verification` + any remaining issues)

Only record actual implemented and verified changes—never proposed or failed changes as completed.
