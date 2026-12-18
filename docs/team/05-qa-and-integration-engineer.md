# Member 5: QA, Testing & Integration Engineer Mastery Guide

## 1. Your Role in Plain Words
You are the **quality, security, and end-to-end verification specialist**.
While Members 2, 3, and 4 build features, you master **every test suite, security invariant, UI state check, and CI tool** across the whole monorepo so nothing broken, insecure, or unstyled ever reaches `main`.

---

## 2. Exact Access & Ownership

### Files You Edit Directly
- **`backend/tests/`** — Backend unit, service, and HTTP API integration tests (Vitest + Supertest)
- **`web/src/**/*.test.{ts,tsx}`** — Web component, hook, API client, and utility tests (Vitest + Testing Library)
- **`web/tests/`** — Playwright end-to-end browser specs (`onboarding-studio.spec.ts`, `sso-smoke.spec.ts`)
- **`admin-client/src/**/*.test.{ts,tsx}`** — Admin component, hook, API client, and routing tests (Vitest + Testing Library)

### Read & Execute Access
- Read any file in `backend/src/`, `web/src/`, `admin-client/src/`, `shared/`, and `.github/workflows/ci.yml` to design tests and verify fixes.
- Run all verification tools in `tools/` (`check-contrast.mjs`, `check-utilities.mjs`, `check-bundle-size.mjs`, `check-migrations.mjs`, `build-tokens.mjs --check`).
- When helping Member 2, 3, or 4 fix a failing test or bug, coordinate with the Team Lead before editing production source files.

### Protected & Off-Limits
- **`backend/src/modules/portfolio/` & `web/src/features/portfolio/`** — Avoid unrequested edits outside explicitly scoped portfolio/team-project tasks.
- **Real student data & secrets (`SEC-5`):** Never open `.env*` or `*.xlsx`. **Never** copy real student names, roll numbers, emails, or tokens into any test fixture or screenshot. Use synthetic values only (e.g., `22TEST001`, `synthetic@example.edu`). *(Note: `web/tests/sso-smoke.spec.ts` is local-only and flagged for human review; never copy its fixture pattern.)*

---

## 3. Master All 4 Test Layers in This Codebase

### Layer 1: Backend Tests (`backend/tests/` — Vitest + Supertest)
- **What it tests:** Business rules in services, validation in schemas, `AppError` envelopes + `requestId`, auth (`401`/`403`), ownership checks, transactions, and internal cron secrets.
- **Reference Examples to Read First:**
  - `backend/tests/codechef.test.ts` (service + `INTERNAL_SYNC_SECRET` tick tests)
  - `backend/tests/auth.error-envelope.test.ts` (`requestId` + typed auth errors)
  - `backend/tests/errorHandler.sanitization.test.ts` (never leaking SQL/stack traces)
  - `backend/tests/public.controller.delegation.test.ts` & `public.media.security.test.ts` (`SEC-4` closed via `/api/public/media/*` + `buildMediaVersionToken`)
  - `backend/tests/security.origin-headers.test.ts` (strict `ALLOWED_ORIGINS` CORS, OAuth `returnTo`, Helmet/CSP headers)
  - `backend/tests/admin.teacher-rbac.test.ts` (`TEACHER` RBAC under `SUPER_ADMIN`)
  - `backend/tests/email.adapter.test.ts` (Brevo HTTP API primary + Resend fallback)
  - `backend/tests/resume.builder.test.ts` & `resume.prefill.test.ts` (8-step drafts, prefill, job lifecycle)
  - `backend/tests/video-cache-prewarm.test.ts` & `student.video.lifecycle.test.ts` (pre-warming, upload & streaming lifecycle)
- **Command:** `cd backend && npx vitest run` (or single file: `npx vitest run tests/codechef.test.ts`)

### Layer 2: Student Web Tests (`web/src/**/*.test.{ts,tsx}` — Vitest + jsdom + RTL)
- **Setup (`web/src/test/setup.ts`):** Auto-stubs `matchMedia`, `ResizeObserver`, `IntersectionObserver`, `scrollIntoView`, clears storages before each test, and runs `cleanup()` after each test.
- **What it tests:** API error normalization, React Query hooks, component rendering across **loading / error / empty / success** states, dev-mock gating (`import.meta.env.DEV`), URL safety (`safeUrl.test.ts`), and theme/motion helpers (`animations.test.tsx`).
- **Reference Examples:** `web/src/features/codechef/api/index.test.ts`, `web/src/features/learning/tests/`, `web/src/features/resources/tests/resources.test.tsx`, `web/src/features/video/pages/VideoPage.test.tsx`.
- **Command:** `cd web && npm test` (watch mode: `npm run test:watch`)

### Layer 3: Admin Portal Tests (`admin-client/src/**/*.test.{ts,tsx}` — Vitest + jsdom + RTL)
- **Setup (`admin-client/src/test/setup.ts`):** Same jsdom setup (without `IntersectionObserver`).
- **Reference Examples:** `admin-client/src/shared/api/client.test.ts` (`ApiError` normalization, `401` vs `500` vs network error), `admin-client/src/features/codechef/api/index.test.ts`, `admin-client/src/features/activity-log/consolidation.test.tsx`.
- **Command:** `cd admin-client && npm test`

### Layer 4: Browser End-to-End & Live Local QA (`web/tests/` + `npm run dev`)
- **Playwright local smoke:** `cd web && npm run test:e2e` (not run in CI; requires local backend + secret).
- **Live manual integration via `npm run dev`:** Start `backend:5001`, `web:5173`, and `admin:5175` together, open DevTools (`F12`), and inspect every request, console error, Light/Dark theme, and mobile viewport (`375px`).

---

## 4. Complete Feature-by-Feature QA Playbook (All 14 Areas)

Use this checklist whenever a feature is built or modified:

| Feature / System | Mandatory Test Cases & Edge Cases You Verify |
|---|---|
| **1. Auth, CORS, Headers & `TEACHER` RBAC** | Unauthenticated -> `401` with `requestId`; student calling admin route -> `403`; `TEACHER` hitting non-moderation admin route -> `403` (`TeacherRouteGuard` + `adminRoleGuard`); OAuth callback delivers `#token=` hash (never `?token=`) and rejects untrusted `returnTo`; CORS enforces `ALLOWED_ORIGINS`; `vercel.json` & `web/vercel.json` enforce `X-Frame-Options: DENY` & CSP `frame-ancestors 'none'`; multi-tab logout clears persisted query cache (`removeQueries()`); `500` from `/student/me` or `/admin/me` shows retry screen instead of signing user out. |
| **2. Dark / Light Theme & Tokens** | Toggle light <-> dark <-> system in both `web` and `admin-client`; reload page (no white flash via `web/public/init-theme.js`); run `npm run tokens:check` & `npm run check:contrast`; grep diff for forbidden CSS gradients (`bg-gradient-`, `linear-gradient`) or raw palette classes (`bg-slate-`, `text-rose-`). |
| **3. Shared UI & `Button`** | `Button` disabled & `aria-busy` while mutation `isPending` (cannot double-submit!); icon-only buttons have `aria-label`; inline field errors render from `ApiError.details`; non-field errors trigger `Toast`; loading/error+retry/empty/success states all exist; keyboard Tab/Enter/Escape work; `safeUrl()` sanitizes all external links & iframes. |
| **4. Dashboard, Onboarding, Profile & Directory** | Profile completion % accurate (pending video not counted as 100%); search debounced with min length; directory pagination `page` & `limit` bounded; public profile respects `isPublic` visibility in DB query (`SEC-9`). |
| **5. Media, Video, Resume Builder & `SEC-4`** | Invalid file type / spoofed extension rejected (`400`, magic-byte check on images, PDFs, videos, certs, achievements); oversized file rejected; `<video src>` uses 60s `?ticket=` playback ticket (never long-lived JWT); range requests (`Range: bytes=0-...`) return `206`; **NO raw Drive IDs or `drive.google.com` URLs** in any public API response (`SEC-4` closed via `/api/public/media/*` + SHA-256 `buildMediaVersionToken`); resume drafts/prefill/adoption tested (`resume.builder.test.ts`). |
| **6. GitHub Integration** | Invalid/reused PKCE OAuth state rejected; linking already-linked GitHub ID to second student rejected (`409`); student token NOT stored; client-submitted skills ignored; cooldown & daily cap return `429`; disconnect deletes `GITHUB` skills but keeps `LEGACY`. |
| **7. CodeChef Integration** | Invalid handle rejected (`400`); internal `/api/internal/codechef-sync-tick` rejects missing/bad `INTERNAL_SYNC_SECRET`; prod API ignores `VITE_CODECHEF_MOCK=true`; `FEATURE_CODECHEF=false` returns `404`. |
| **8. Learning Hub** | Enrolled vs non-enrolled access enforced server-side (`assertLessonAccess` in `ProgressService.updateProgress`); quiz attempt ownership verified (`studentId`); tear-down uses `fetch keepalive` with `Authorization: Bearer` (no `?token=`); `FEATURE_LEARNINGHUB=false` returns `404`. |
| **9. Video Cache (R2) & Pre-Warming** | Concurrent play triggers only one copy (`claimOrFind` -> winner copies, concurrent callers get `PREPARING`); stale `COPYING` > 15 min recovers; active per-tab `VideoLease` prevents eviction; `useNextLessonPrewarm` pre-warms next `VIDEO` lesson without creating a `VideoLease`; `/api/internal/video-cache/evict` requires `INTERNAL_SYNC_SECRET`; no R2 key or Drive ID in playback response. |
| **10. Study Resources** | 1st/2nd year student requesting semester 7 returns `403 Forbidden`; HTML/SVG/script resource uploads rejected; list only shows allowed semesters; `safeUrl()` blocks `javascript:`/`data:`. |
| **11. Events, Teams & Team Projects** | Public `/api/public/events` only returns `OPEN` events (excludes internal test events); deadline/capacity/eligibility enforced; standalone & event-linked team capacity (`min`/`max`), double-submit-guarded invites, and team-linked project permissions verified. |
| **12. Voting** | Closed campaign rejects vote; irreversible ballot confirmation shown; duplicate vote prevented by DB unique constraint (`409 Conflict`, never two votes even under concurrent requests); results match counts. |
| **13. Announcements, Email & Retention** | Scheduled announcement only visible after publish time; Brevo HTTP API primary + Resend fallback (`email.adapter.test.ts`); failed email send logs `warn` without crashing request; retention cleanup keeps at least 14 days minimum. |
| **14. Moderation & Admin Logs** | Approve/reject/request-changes updates status + writes `ActivityLog`; `TEACHER` reviewer access scoped properly; CSV exports escape safely; wide tables scroll inside container without horizontal page scroll. |

---

## 5. Step-by-Step: How to Write a Test from Scratch

### A. Fixing Any Bug (`TEST-2` — Always Red-Green!)
1. **Reproduce First (Red):** Write a test that triggers the exact bug and run `npx vitest run <file>` — confirm it **FAILS** right now.
2. **Share with Dev (or Fix):** Have the owning engineer fix the bug (or fix it with Lead approval).
3. **Verify (Green):** Re-run the test — confirm it **PASSES** and catches any future regression.

### B. Minimal Backend Supertest Template (Synthetic Data Only)
```ts
import { describe, it, expect, vi } from 'vitest';
// Mock external adapters (never hit live Google Drive, GitHub, CodeChef, Brevo, or Resend)
// Assert status codes (401, 403, 400, 404, 409, 200), response DTO shape, and `requestId` on errors.
```
*(Read `backend/tests/codechef.test.ts` and `backend/tests/auth.error-envelope.test.ts` to copy the exact app/supertest setup.)*

### C. Minimal Frontend Hook/Component Test Template
- Wrap components in `QueryClientProvider` (with `retry: false` in test client) + `MemoryRouter` if using routes.
- Mock the feature's `api/index.ts` via `vi.mock(...)`.
- Assert **user-visible behavior** (`screen.getByRole('button', { name: ... })`, `screen.getByText(...)`), not CSS class names or internal state.

---

## 6. Known Priority Test Gaps (Your Backlog From `docs/testing.md`)

Whenever you have spare capacity between feature sprints, strengthen tests in these partially covered areas:
- **Backend:** `email` automation, `voting` rules & concurrency, `codechef` sync tick edge cases, `learning-home` feed
- **Web:** `public-profile`, `codechef`, `events`, `voting`
- **Admin:** `students`, `codechef`, `email-automation`, `github`, `resources`

---

## 7. Complete Verification Suite (What CI Runs in `ci-ok`)

Run these before signing off on any release PR:

```sh
# 1. Backend
cd backend && npx tsc --noEmit && npm run lint && npm test && npx prisma validate

# 2. Web + bundle budget
cd web && npx tsc --noEmit && npm run lint && npm test && npm run build
cd .. && node tools/check-bundle-size.mjs web/dist

# 3. Admin
cd admin-client && npx tsc --noEmit && npm run lint && npm test && npm run build

# 4. Design System & Migration Safety (from repo root)
npm run tokens:check
npm run check:contrast
node tools/check-utilities.mjs
node tools/check-migrations.mjs origin/main
```

**Honesty Rule (`TEST-6`):** Report only what you actually ran and saw pass. If something could not run (e.g., Playwright without local backend secret, or DB migration diff without local Postgres), state `"Not run — <exact reason>"`.

---

## 8. Before You Write Any Test or Sign Off — Ask the Team Lead First!

1. **"What are all valid & invalid inputs, auth roles (`401`/`403`), and concurrency edge cases for this feature?"**
2. **"Should the backend tests mock the repository or run against a local Postgres test DB?"**
3. **"I spotted a `SEC-4` (raw Drive ID), missing `403`, or dark-mode contrast issue — who should fix it before merge?"**
4. **"Are these synthetic test payloads (`22TEST001`, etc.) clean of any real student data (`SEC-5`)?"**
5. **"Which feature flags (`FEATURE_*`) need to be tested in BOTH `true` and `false` states?"**
