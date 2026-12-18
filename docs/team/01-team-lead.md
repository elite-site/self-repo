# Member 1: Team Lead, Architect & Core Platform Mastery Guide

## 1. Your Role in Plain Words
You are the **Technical Lead, System Architect, and Quality Gatekeeper**.
Your job is not just writing core code — it is making sure **Members 2, 3, 4, and 5 never guess, never clash on shared files, and always ship clean, secure, consistent code** across every feature of the Self-Intro Portal.

---

## 2. Exact Access & Ownership

### Files You Exclusively Own (Team Asks You Before Editing)
- **Database Schema & Migrations:** `backend/prisma/schema.prisma`, `backend/prisma/migrations/`
- **Backend Composition & Core:**
  - `backend/src/server.ts` (middleware order, strict `ALLOWED_ORIGINS` CORS, Helmet CSP/`X-Frame-Options: DENY`, route mounts, feature-flag guards, static SPA serving)
  - `backend/src/worker.ts` (standalone LaTeX resume worker entry point)
  - `backend/src/config/env.ts`, `backend/src/config/constants.ts`, `backend/src/config/staticAssets.ts`
  - `backend/src/middleware/` (`requestId.ts`, `auth.ts`, `adminRoleGuard.ts`, `studentAuth.ts`, `rateLimiter.ts`, `upload.ts`, `errorHandler.ts`)
  - `backend/src/infrastructure/` (`prisma.ts`, `prismaMutationHook.ts`, `health.ts`, `processGuards.ts`, `dbTiming.ts`, `email.ts`, `r2.ts`, `codechef.client.ts`)
  - `backend/src/services/` (`validation.service.ts`, `limits.service.ts`)
  - `backend/src/utils/` (`appError.ts`, `asyncHandler.ts`, `logger.ts`, `rangeParser.ts`, `ttlCache.ts`)
- **Auth & Core Admin Modules:** `backend/src/modules/auth/`, `backend/src/modules/admin/` (`roles`, `settings`, `activity-log`, `retention`)
- **App Shells & Shared Infrastructure:**
  - `web/src/App.tsx`, `web/src/shared/api/`, `web/src/shared/lib/`, `web/src/context/`
  - `admin-client/src/App.tsx`, `admin-client/src/shared/api/`, `admin-client/src/shared/lib/`, `admin-client/src/context/`
- **CI/CD, Scripts & Tooling:** `.github/workflows/` (`ci.yml`, `smoke.yml`, `video-cache-evict.yml`), `vercel.json`, `web/vercel.json`, `tools/`, `scripts/dev.js`, root `package.json`, `docs/`

### Protected Boundaries
- **Portfolio (`backend/src/modules/portfolio/`, `web/src/features/portfolio/`):** Keep untouched unless the task is explicitly scoped to portfolio/team-project work.
- **Secrets & Real Student Data:** Never read/print `.env*` or `*.xlsx`; never edit merged SQL files in `backend/prisma/migrations/`.

---

## 3. Mastering Every Feature & System as Team Lead

You must understand how **every** piece of the portal fits together so you can design contracts and review PRs across all 13 domains + cross-cutting systems:

1. **Auth, SSO, CORS & RBAC (`auth`, `admin/roles`, `adminRoleGuard`, `SessionContext`, `AuthContext`):**
   - **Students (`web/`):** Authenticate via Google SSO (`/api/student/google/authorize` -> `/callback`). OAuth callback validates `returnTo` against strict `env.ALLOWED_ORIGINS` + allowed paths (`auth.schemas.ts`), delivers the signed JWT in the URL hash fragment (`#token=`, captured by `web/src/shared/utils/sessionBootstrap.ts` — never emit `?token=` query auth), and sends `Authorization: Bearer` (plus `pc_student_session` cookie). `<video src>` playback uses short-lived (60s) HMAC tickets (`requireStudentVideoAccess` via `?ticket=`), and page-teardown hooks use `fetch(..., { keepalive: true })` with `Authorization: Bearer` headers.
   - **Admins (`admin-client/`):** Authenticate via `/admin/login`, `/admin/logout`, `/admin/me` using `httpOnly` cookies (`ADMIN_SESSION_COOKIE_NAME`) with `sameSite: 'strict'`.
   - **CORS & Headers:** `backend/src/server.ts` enforces strict `env.ALLOWED_ORIGINS` (loopback allowed in non-production only), and Helmet + `vercel.json` / `web/vercel.json` enforce `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and CSP (`web/public/init-theme.js` externalized).
   - **RBAC:** `AdminRole` (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`) plus `Role`, `RolePermission`, `RoleAssignment` govern admin access. `middleware/adminRoleGuard.ts` (`requireFullAdmin`, `requireSuperAdmin`) and `admin-client` (`TeacherRouteGuard`, `shared/lib/roles.ts`) enforce scoped `TEACHER` moderation access on the server (`SEC-1`).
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
   - `validation.service.ts` validates uploads by **magic bytes** + Sharp decode (images), PDF header checks, extension + magic bytes (videos, enforced in `video.service.ts` too), and rejects HTML/SVG/XML/script preambles in study resources.
   - `SEC-4` is closed across public endpoints: `controllers/public.students.controller.ts` and `public.media.controller.ts` strip raw `driveFileId`/`previewUrl` and emit `/api/public/media/...` URLs with opaque SHA-256 `buildMediaVersionToken` ETags (`mediaStream.helper.ts`).
6. **External Adapters & Internal Cron Routes:**
   - Google Drive (`modules/media/drive/`), R2 (`infrastructure/r2.ts`), Email (`modules/email/email.adapter.ts` — Brevo HTTP API primary + Resend fallback), CodeChef (`infrastructure/codechef.client.ts`), GitHub (`github.api.service.ts`).
   - Internal ticks (`/api/internal/github-sync-tick`, `/api/internal/codechef-sync-tick`, `/api/internal/video-cache/evict`) require `INTERNAL_SYNC_SECRET`.
   - Standalone worker (`backend/src/worker.ts` -> `jobs/resumeWorker.ts`) claims queued `ResumeJob` builds (`FOR UPDATE SKIP LOCKED`) for LaTeX PDF compilation.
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
Review every PR using [docs/style-and-principles.md](../style-and-principles.md) and [docs/security.md](../security.md):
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
