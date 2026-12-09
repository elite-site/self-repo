# Member 1: Team Lead, Architect & Core Platform Mastery Guide

## 1. Your Role in Plain Words
You are the **Technical Lead, System Architect, and Quality Gatekeeper**.
Your job is not just writing core code — it is making sure **Members 2, 3, 4, and 5 never guess, never clash on shared files, and always ship clean, secure, consistent code** across every feature of the Self-Intro Portal.

---

## 2. Exact Access & Ownership

### Files You Exclusively Own (Team Asks You Before Editing)
- **Database Schema & Migrations:** `backend/prisma/schema.prisma`, `backend/prisma/migrations/`
- **Backend Composition & Core:**
  - `backend/src/server.ts` (middleware order, route mounts, feature-flag guards, static SPA serving)
  - `backend/src/config/env.ts`, `backend/src/config/constants.ts`, `backend/src/config/staticAssets.ts`
  - `backend/src/middleware/` (`requestId.ts`, `auth.ts`, `studentAuth.ts`, `rateLimiter.ts`, `upload.ts`, `errorHandler.ts`)
  - `backend/src/infrastructure/` (`prisma.ts`, `health.ts`, `processGuards.ts`, `dbTiming.ts`, `email.ts`, `r2.ts`, `codechef.client.ts`)
  - `backend/src/services/` (`validation.service.ts`, `limits.service.ts`)
  - `backend/src/utils/` (`appError.ts`, `asyncHandler.ts`, `logger.ts`, `rangeParser.ts`, `ttlCache.ts`)
- **Auth & Core Admin Modules:** `backend/src/modules/auth/`, `backend/src/modules/admin/` (`roles`, `settings`, `activity-log`, `retention`)
- **App Shells & Shared Infrastructure:**
  - `web/src/App.tsx`, `web/src/shared/api/`, `web/src/shared/lib/`, `web/src/context/`
  - `admin-client/src/App.tsx`, `admin-client/src/shared/api/`, `admin-client/src/shared/lib/`
- **CI/CD, Scripts & Tooling:** `.github/workflows/` (`ci.yml`, `smoke.yml`, `video-cache-evict.yml`), `tools/`, `scripts/dev.js`, root `package.json`, `AGENTS.md`, `docs/`

### Strictly Off-Limits (Even for Lead Unless Explicitly Tasked)
- **Frozen Portfolio:** `backend/src/modules/portfolio/`, `web/src/features/portfolio/`
- **Secrets & Real Student Data:** Never read/print `.env*` or `*.xlsx`; never edit merged SQL files in `backend/prisma/migrations/`.

---

## 3. Mastering Every Feature & System as Team Lead

You must understand how **every** piece of the portal fits together so you can design contracts and review PRs across all 13 domains + cross-cutting systems:

1. **Auth, SSO & RBAC (`auth`, `admin/roles`, `SessionContext`, `AuthProvider`):**
   - **Students (`web/`):** Authenticate via Google SSO (`/api/student/google/authorize` -> `/callback`). Token arrives via `?token=` bootstrap (`web/src/shared/utils/sessionBootstrap.ts`) and is sent as `Authorization: Bearer` (plus `pc_student_session` cookie). Note: `localStorage`/`?token=` is a known `SEC-8` exception kept intentionally; do **not** copy it to new endpoints.
   - **Admins (`admin-client/`):** Authenticate via `/admin/login`, `/admin/logout`, `/admin/me` using `httpOnly` cookies (`ADMIN_SESSION_COOKIE_NAME`) with `sameSite: 'strict'`.
   - **RBAC:** `Role`, `RolePermission`, `RoleAssignment` tables govern admin access. Never trust client-only role checks — enforce on the server (`SEC-1`).
2. **Dark/Light Theme & Design Tokens (`shared/`):**
   - Master `shared/tokens.mjs` -> generates `shared/tokens.css` via `npm run tokens` -> consumed by `shared/tailwind-preset.mjs`.
   - Enforce: **no CSS gradients**, **ELITE red (`#E11D48`) brand**, **zero hardcoded hex/palette classes (`bg-slate-*`)**, and **WCAG contrast** via `npm run check:contrast`.
3. **Database & Expand/Switch/Contract Migrations (`backend/prisma/schema.prisma`):**
   - Runtime uses pooled `DATABASE_URL`; migrations use `DIRECT_URL`.
   - `backend/package.json` runs `migrate-if-configured.js` in `prebuild`, meaning **old code runs briefly against the new schema during deploy**.
   - Therefore, every schema change follows **Expand (Release N: additive nullable/default columns/tables) -> Switch (Release N+1: code reads/writes new field) -> Contract (Release N+2: drop old field with backup)**.
   - Never use `CONCURRENTLY` inside Prisma's migration transaction (`tools/check-migrations.mjs` blocks it).
4. **Error Envelope & Correlation (`AppError` -> `errorHandler` -> `ApiError`):**
   - `requestIdMiddleware` attaches `req_<hex>` to `X-Request-Id`, logs, and error JSON: `{ error, message, details?, requestId }`.
   - Prisma `P2002`/`P2003` -> `409`, `P2025` -> `404`, pool errors -> `503`, JWT -> `401`, Multer -> `400`, unknown -> sanitized `500` in prod.
5. **Media, Uploads & `SEC-4` Drive Isolation:**
   - `validation.service.ts` validates uploads by **magic bytes** + Sharp decode (images), extension + magic bytes (videos), and rejects HTML/SVG/XML/script preambles in study resources.
   - Clients must only receive app-owned URLs (`/api/public/media/...`), **never** raw Drive IDs. Keep track of the open `SEC-4` debt in `public.students.controller.ts` so new code never repeats it.
6. **External Adapters & Internal Cron Routes:**
   - Google Drive (`modules/media/drive/`), R2 (`infrastructure/r2.ts`), Email (`infrastructure/email.ts`), CodeChef (`infrastructure/codechef.client.ts`), GitHub (`github.api.service.ts`).
   - Internal ticks (`/api/internal/github-sync-tick`, `/api/internal/codechef-sync-tick`, `/api/internal/video-cache/evict`) require `INTERNAL_SYNC_SECRET`.
7. **Feature Flags (`config/env.ts` & `server.ts`):**
   - `FEATURE_GITHUB_PORTFOLIO` (default `false`), `FEATURE_VIDEO_CACHE` (default `false`), `FEATURE_LEARNINGHUB` (default `true`), `FEATURE_CODECHEF` (default `true`).
   - New features must merge **dark** (flag default `false`), with server-side guards returning `404` when disabled.

---

## 4. How You Lead Every Feature (Your Step-by-Step Playbook)

### Step A: Write the Feature Contract (Before Anyone Codes)
Fill this out in a ticket/issue and share it with Members 2–5:
1. **Goal & User Flow:** What Student (`web/`), Admin (`admin-client/`), and Public visitors can do.
2. **Feature Flag Name:** e.g., `FEATURE_<NAME>` (default `false` for new features).
3. **Database Changes (if any):** Exact Prisma model/columns/indexes/uniques. You write and validate `schema.prisma` + generate the additive migration file.
4. **API Contract:**
   - Exact route(s) (nouns, plural, kebab-case, e.g. `GET /api/student/...`, `POST /admin/api/...`).
   - Auth middleware (`requireStudentAuth` vs `requireAdminAuth` vs public).
   - Request body/query fields + validation rules.
   - Response JSON DTO (explicit fields, paginated `{ items, total, page, limit }` for lists, no raw Drive IDs).
   - Domain error codes (`UPPER_SNAKE_CASE`).
5. **UI & Design Specs:**
   - Which shared primitives from `web/src/shared/ui/` or `admin-client/src/shared/ui/` to reuse.
   - Any new semantic tokens needed in `shared/tokens.mjs`.
   - Loading, Error + Retry, Empty, and Success states required.

### Step B: Unblock Parallel Work
- Answer questions from Members 2–5 immediately when they hit edge cases.
- If Member 3 (`web/`) and Member 4 (`admin-client/`) both need a new shared type or utility, lift it cleanly to `shared/` without creating `shared -> feature` imports.

### Step C: Review PRs & Run the Full Gate
Review every PR using the checklist in [AGENTS.md §18](../../AGENTS.md#18-self-review-checklist):
- Backend deploys **before** web (`docs/operations.md`); API changes inside a release must be **additive** so live clients never break.
- Run the full verification suite:
```sh
cd backend && npx tsc --noEmit && npm run lint && npm test && npx prisma validate
cd web && npx tsc --noEmit && npm run lint && npm test && npm run build
node tools/check-bundle-size.mjs web/dist
cd admin-client && npx tsc --noEmit && npm run lint && npm test && npm run build
npm run tokens:check && npm run check:contrast && node tools/check-utilities.mjs
node tools/check-migrations.mjs origin/main
```

---

## 5. Architecture Rules You Must Never Compromise On
1. **Backend layers:** `route -> controller -> service -> repository -> Prisma`. Never let Prisma enter controllers or services (`ARCH-4`).
2. **Module isolation:** Cross-module imports go **only** through `modules/<name>/index.ts` (`ARCH-3`).
3. **Single Prisma & Env:** Only `infrastructure/prisma.ts` creates `PrismaClient`; only `config/env.ts` reads `process.env`.
4. **Cohesion over line count ([ADR 0003](../decisions/0003-file-cohesion-and-size.md)):** Never ask teammates to split files mechanically into `part1.ts` or `utils.ts` buckets. Split only when layers or unrelated concepts mix.
5. **Deployment & Rollback:** Bad feature -> flip feature flag `false`. Bad backend -> roll back Render deploy. Bad migration -> forward-fix with a new migration (never edit applied migrations).
