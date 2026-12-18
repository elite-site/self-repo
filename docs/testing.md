# Testing and verification

Run checks for every package you touch and report the real output (`TEST-5`, `TEST-6`). "Not run" is acceptable; a claimed pass that was not observed is not.

## Commands

| Scope | Command | Notes |
|---|---|---|
| Whole repo tests | `npm test` | Runs `test:backend` → `test:web` → `test:admin` (`vitest run` in each). |
| Whole repo build | `npm run build` | Builds `admin-client` → `web` → `backend`. |
| Whole repo lint | `npm run lint` | Runs `eslint src` in `backend`, `web`, and `admin-client`. |
| Design token checks | `npm run verify:tokens` | Runs `tokens:check` (`node tools/build-tokens.mjs --check`) and `npm run check:contrast`; also `npm run check:utilities`. |
| Backend env guard | `npm run verify:env-guard` | Builds backend and runs `backend/scripts/verify-env-guard.js`. |
| Backend ESM interop | `npm run verify:esm-interop` | Builds backend and runs `backend/scripts/verify-esm-interop.js`. |
| Backend package | `cd backend && npx tsc --noEmit` / `npm test` / `npx vitest run [file]` | `103` test files under `backend/tests/`. |
| Web package | `cd web && npx tsc --noEmit` / `npm run build` / `npm test` | `62` test files under `web/src/`; `web/src/` also supports `npm run test:watch`. |
| Admin package | `cd admin-client && npx tsc --noEmit` / `npm run build` / `npm test` | `27` test files under `admin-client/src/`; supports `npm run test:watch`. |

Note: `npm run build:admin` and `npm run build:web` exist at the repo root (and in `backend/package.json`); inside `admin-client/` itself, use `npm run build`.

Local-only browser check: `cd web && npm run test:e2e` (`playwright test`). It is not part of CI.

## Layout and tooling

- **Vitest** in all three packages (`^5.0.1` backend, `^4.1.11` in both frontends). Frontends use jsdom, `globals: true`, `@/` alias, and include `src/**/*.{test,spec}.{ts,tsx}`. `web/vitest.config.ts` excludes `tests/` so Playwright specs do not run under Vitest.
- Setup files: `web/src/test/setup.ts` and `admin-client/src/test/setup.ts` load `@testing-library/jest-dom/vitest`, set React's act environment, stub `matchMedia`, `ResizeObserver`, `scrollIntoView` (and `IntersectionObserver` in web), clear both storages before each test, then `cleanup()` and restore/clear mocks after each test.
- Backend unit/route tests use Vitest with `supertest`; CI runs them against a real Postgres service. Migration and schema-drift checks are CI-only unless a local database is provisioned.
- Frontend tests sit next to the code they cover (`__tests__/` or a `tests/` folder inside the feature, plus `src/shared/**/*.test.ts*`). Use `vi.mock` at the module boundary; keep assertions on behavior, not implementation.
- **Playwright SSO smoke:** `web/tests/sso-smoke.spec.ts` with `web/playwright.config.ts` (`testDir: ./tests`, dev server on 5173 plus built backend on 5001). It reads a local backend env file for the signing secret and skips itself when unavailable; treat its fixture values as human-review material (`SEC-5`).

## Required coverage

- Authorization failures (401/403), invalid input and field-level `details`, empty data, boundaries (pagination, limits, missing ids) and concurrent updates where they matter (`TEST-3`).
- Every fixed bug gets a failing-first regression test (`TEST-2`). Mock the external provider, not the behavior under test.
- Synthetic data only (`TEST-4`, `SEC-5`). No names, roll numbers, emails, rosters or credentials from real students.
- Frontend view states: loading, error with retry, empty with a next action, success. Session bootstrap distinguishes "signed out" from "server unavailable" and must not turn a 500 into a logout.
- Backend: typed errors and the shared response envelope (`requestId`), server-side ownership checks, transaction rollback on failure, and internal-job authentication.

## Security, RBAC, and hardening regression suites

Notable targeted suites on disk across the three packages:

| Package | Suite file | Coverage focus |
|---|---|---|
| Backend | `backend/tests/security.origin-headers.test.ts` | CORS loopback rejection in production, OAuth `isAllowedRedirectUrl` validation, Helmet CSP/security headers, and `#token=` OAuth callback delivery. |
| Backend | `backend/tests/portfolio.proofurl.security.test.ts` | `assertSafeLink` validation rejecting unsafe schemes (`javascript:`, `data:`, control chars) on portfolio links and `proofUrl`. |
| Backend | `backend/tests/public.media.security.test.ts` | Safe inline MIME allowlist, `X-Content-Type-Options: nosniff`, `Content-Disposition: attachment` fallback, opaque `ETag` hashing, and owner-only media preview isolation. |
| Backend | `backend/tests/learning.progress.security.test.ts` | `ASSIGNED_ONLY` enrollment checks on progress updates and server-derived completion thresholds. |
| Backend | `backend/tests/email.adapter.test.ts` | Brevo HTTP v3 dispatch, Resend fallback, and 503 error when unconfigured. |
| Backend | `backend/tests/admin.teacher-rbac.test.ts` | `TEACHER` RBAC scoping (`requireFullAdmin` blocks vs allowed moderation/student review routes) and `requireSuperAdmin` boundaries. |
| Backend | `backend/tests/student.oauth.routes.test.ts` | Student Google OAuth authorize/callback state validation and cookie/hash redirects. |
| Backend | `backend/tests/auth.error-envelope.test.ts`, `backend/tests/errorHandler.sanitization.test.ts` | Typed error envelopes (`requestId`) and SQL/provider error sanitization. |
| Backend | `backend/tests/codechef.test.ts`, `backend/tests/public.controller.delegation.test.ts`, `backend/tests/validation.service.test.ts` | `INTERNAL_SYNC_SECRET` tick auth, public service delegation, and magic-byte file validation. |
| Web | `web/src/shared/ui/__tests__/FileField.test.tsx` | Suppresses unsafe `javascript:`/`data:`/`vbscript:`/`//` URLs while preserving safe `https:` and `/api/...` links. |
| Web | `web/src/shared/ui/__tests__/SecurityHardening.test.tsx` | Link sanitization in `ReadmeExcerptView`, `VideoPlayer`, `CodeChefBadges`, `PublicProfileAbout`, and `CertificatesTab`. |
| Web | `web/src/context/__tests__/SessionContext.test.tsx`, `web/src/shared/utils/__tests__/safeUrl.test.ts`, `web/src/shared/utils/sessionBootstrap.test.ts`, `web/src/shared/lib/__tests__/queryClient.test.ts` | Cross-tab `storage` sync, `#token=` hash capture, `safeUrl`, and anonymous public-only query cache isolation. |
| Web | `web/src/features/learning/tests/YouTubePlayer.test.tsx`, `VideoLessonPlayer.test.tsx`, `usePlayback.test.ts`, `usePlayback.test.tsx` | `fetch(..., { keepalive: true })` beacons with `Authorization: Bearer` headers (no `?token=`) and unmount deduplication. |
| Admin | `admin-client/src/features/moderation/components/__tests__/ModerationPreview.test.tsx` | `safeUrl` rejection and PDF `iframe` sandboxing (`allow-same-origin` vs `allow-scripts allow-same-origin`, `referrerPolicy="no-referrer"`). |
| Admin | `admin-client/src/shared/layout/__tests__/TeacherRbacShell.test.tsx`, `AdminBottomTabBar.test.tsx`, `admin-client/src/features/activity-log/consolidation.test.tsx` | `TEACHER` route guard/sidebar/bottom-tab filtering and `/admin/activity` redirect consolidation. |
| Admin | `admin-client/src/shared/api/client.test.ts`, `admin-client/src/shared/lib/queryClient.test.ts` | `ApiError` normalization, 401 `admin-session-expired` dispatch, and admin cache persistence. |

## CI: what actually runs

From `.github/workflows/ci.yml` (jobs are scoped by changed paths; `ci-ok` is the single required status check):

| Job | Commands |
|---|---|
| backend | `npm ci --ignore-scripts`, `npx prisma generate`, `npx prisma validate`, `npx tsc`, `npm run lint`, `npx prisma migrate deploy`, `npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url "$SHADOW_DATABASE_URL" --exit-code`, `npm test`, `node scripts/verify-env-guard.js`, `node scripts/verify-esm-interop.js` |
| web | `npm ci --ignore-scripts`, `npm run lint`, `npm test`, `npm run build`, then from the repo root `node tools/check-bundle-size.mjs web/dist` |
| admin | `npm ci --ignore-scripts`, `npm run lint`, `npm test`, `npm run build` |
| design | `node tools/build-tokens.mjs --check`, `node tools/check-contrast.mjs`, `node tools/check-utilities.mjs` |
| migrations (PRs only) | `node tools/check-migrations.mjs "origin/${{ github.base_ref }}"` |
| security | tracked-secret scan, then `npm audit --omit=dev --audit-level=high` in each package as an advisory (`\|\| echo` warns instead of failing) |

CI does **not** run dependency-cruiser, and it does not run the Playwright smoke. Import-cycle checks are local/manual.
