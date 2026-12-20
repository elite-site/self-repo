# Backend architecture

Scope: the Express 4 + TypeScript API in `backend/`. It is a modular monolith backed by PostgreSQL through Prisma 5. The same process also serves the built `admin-client` bundle under `/admin` and the built `web` bundle under `/` when those builds exist. A separate standalone worker entry (`backend/src/worker.ts`) polls and compiles queued LaTeX resume jobs (`ResumeJob`).

## Source layout

| Path | Responsibility |
|---|---|
| `backend/src/server.ts` | Application composition: middleware order, route mounts, static SPA mounts, startup schedulers. No business rules. |
| `backend/src/worker.ts` | Standalone background worker entrypoint for `jobs/resumeWorker.ts` (`SELECT ... FOR UPDATE SKIP LOCKED` job claiming). |
| `backend/src/config/` | Validated environment (`env.ts`), constants (`constants.ts`), static-asset cache policy (`staticAssets.ts`). |
| `backend/src/modules/<name>/` | One business domain: routes, controllers, services, repositories, schemas, types, public `index.ts`. |
| `backend/src/middleware/` | Cross-cutting HTTP concerns: request ID, student/admin auth, `adminRoleGuard.ts`, rate limits, upload parsing, central error handler. |
| `backend/src/infrastructure/` | Prisma client (`prisma.ts`), model-mutation hook (`prismaMutationHook.ts`), health probes, process guards, and adapters for email flag, R2, CodeChef, and DB timing. |
| `backend/src/jobs/` | `node-cron` schedulers and workers (`announcementScheduler.ts`, `codechefSyncScheduler.ts`, `githubSyncScheduler.ts`, `quizReminder.job.ts`, `retentionJob.ts`, `resumeWorker.ts`). |
| `backend/src/services/` | Cross-module helpers: `validation.service.ts` (magic-byte file validation) and `limits.service.ts` (effective video size limits). |
| `backend/src/utils/` | `AppError`, `asyncHandler`, logger, `TtlCache` (single-flight bounded cache), HTTP range parser. |
| `backend/prisma/` | `schema.prisma`, immutable migrations, seed/script support. |

Current domain modules in `backend/src/modules/` (**23**): `admin`, `announcements`, `auth`, `codechef`, `email`, `events`, `github`, `learning-courses`, `learning-home`, `learning-progress`, `learning-quizzes`, `learning-reports`, `leetcode`, `media`, `moderation`, `portfolio`, `public`, `resources`, `resume`, `search`, `students`, `video-cache`, and `voting`.

## Layer direction

```text
route -> controller -> service -> repository -> Prisma/database
```

- Routes map paths to controller handlers and attach middleware; they do not contain business logic.
- Controllers parse requests, call one service operation, and shape the response; they never call Prisma.
- Services own rules, orchestration, and transactions; they never read `req`/`res`.
- Repositories own Prisma queries and explicit `select` projections.
- Other modules import only from `modules/<name>/index.ts`; services call services across module boundaries.
- One Prisma client instance lives in `backend/src/infrastructure/prisma.ts`.

`backend/src/modules/portfolio/` and `web/src/features/portfolio/` are generally frozen against unrelated refactoring by `AGENTS.md` (with targeted security/team-project additions maintained in place).

## Request pipeline & security headers

`server.ts` composes middleware in this order:

1. Process guards (`installProcessGuards()`) and `BigInt` JSON serialization.
2. `trust proxy` (`1`), `requestIdMiddleware` (`x-request-id` in, `X-Request-Id` out).
3. Helmet with an explicit CSP:
   - `defaultSrc: ["'self'"]`, `objectSrc: ["'none'"]`, `baseUri: ["'self'"]`, `frameAncestors: ["'none'"]`, `xFrameOptions: { action: 'deny' }`, `referrerPolicy: { policy: 'strict-origin-when-cross-origin' }`.
   - `scriptSrc: ["'self'", 'https://www.youtube.com']`, `frameSrc: ['https://www.youtube-nocookie.com', 'https://drive.google.com']`.
   - `mediaSrc` includes `'self'`, `'blob:'`, `'https:'`, plus `new URL(env.R2_ENDPOINT).origin` when a non-HTTPS `R2_ENDPOINT` is configured.
4. CORS with `credentials: true`, exposed range/download headers (`Content-Range`, `Content-Length`, `Accept-Ranges`, `Content-Disposition`, `ETag`), and strict origin filtering:
   - Loopback origins (`localhost`, `127.0.0.1`, `[::1]`) are permitted in non-production environments and rejected in `production` even if present in `ALLOWED_ORIGINS`.
   - Repeated consecutive slashes in request paths are collapsed before routing.
5. Cookie parser, level-1 compression (skipping `video/*` streams), JSON/urlencoded body parsers (`1mb`).
6. Rate limiters: `generalApiRateLimiter` on `/api`, `adminApiRateLimiter` on `/admin/api`, plus scoped limiters (`submissionRateLimiter`, `adminLoginRateLimiter`, `studentLoginRateLimiter`, `searchRateLimiter`, `videoPlaybackRateLimiter`, and a 30/min prewarm limiter).
7. `/health`, `/ready`, internal routers, public/student/admin routers.
8. Static frontend mounts and SPA fallbacks.
9. Central `errorHandler`.

Async handlers are wrapped with `asyncHandler`. Failures are thrown as `AppError` subclasses and rendered once by `errorHandler`; every error JSON includes `requestId`. See [error model decisions](../decisions/0001-single-error-model.md) and [security](../security.md).

## Route mount map

| Mount | Router / purpose |
|---|---|
| `/api` | Public metadata, legacy submissions, public events, thumbnails, and safe media streams (`/api/public/media/:type/:fileId`). |
| `/api/public/students`, `/api/public/videos` | Published directory, public profile/resume, and approved intro-video playback. |
| `/api/internal` | Secret-protected (`INTERNAL_SYNC_SECRET`) GitHub, CodeChef, and video-cache ticks. |
| `/api/student/learning` | LearningHub home, courses, lessons, progress, playback leases/heartbeats, quizzes; gated by `FEATURE_LEARNINGHUB`. |
| `/api/student/resources`, `/api/student/profile`, `/api/student/portfolio`, `/api/student/github`, `/api/student/codechef`, `/api/student/leetcode`, `/api/student/events`, `/api/student/search`, `/api/student/resume` | Student domain routes; CodeChef is gated by `FEATURE_CODECHEF`. |
| `/api/student` | Google SSO/auth, `me`, dashboard, onboarding, intro video, legacy/uploaded resume, voting, notifications, announcements, event registrations, teams. |
| `/admin` | Admin login/logout/me (`adminAuthRouter`) and the built admin SPA. |
| `/admin/api/learning`, `/admin/api/resources`, `/admin/api/codechef`, `/admin/api/leetcode`, `/admin/api/resume` | Admin LearningHub, resources, CodeChef/LeetCode management, and resume-jobs monitoring. |
| `/api/admin` and `/admin/api` | Admin video-cache status, prewarm, retry, and purge endpoints; both mounts are intentional. |
| `/admin/api` | Core admin API: stats, submissions, moderation, events, voting, announcements, storage, email. |
| `/admin/api/portal` and `/admin/api` | Portal management: student details, RBAC/settings, analytics, GitHub overview; both mounts are load-bearing. |
| `/admin/api/academic-year` | Academic-year promotion. |

The endpoint catalogue in [API and data](../api-and-data.md) lists concrete paths from the route files.

## Auth, RBAC, and OAuth

- **Student auth (`middleware/studentAuth.ts`, `modules/auth/`)**:
  - `auth.schemas.ts` (`isAllowedRedirectUrl`) enforces exact allowlisted origins (blocking loopback origins in production, rejecting credentials/backslashes/dot-segments) and restricts `return_to` paths to `/login` or `/events/:id`.
  - `auth.service.ts` signs a 10-minute `state` JWT, verifies Google `id_token` + `GOOGLE_SSO_HD` domain, sets the `pc_student_session` httpOnly cookie, and redirects with the session token in the URL hash fragment (`#token=...`) so tokens stay out of server logs and `Referer` headers.
  - `requireStudentAuth` accepts `pc_student_session` cookie or `Authorization: Bearer <token>`.
  - `requireStudentVideoAccess` accepts a short-lived HMAC-signed playback ticket (`?ticket=...`, 60 s TTL, `submission:video:read` scope) issued by `POST /api/student/submission/media/video-ticket` so `<video src>` never needs a JWT in query parameters.
- **Admin RBAC (`middleware/adminRoleGuard.ts`)**:
  - `AdminRole` supports `SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, and `TEACHER`.
  - `requireFullAdmin` (aliased as `blockTeacherRole`) permits `SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, and `MODERATOR`, blocking `TEACHER` from non-reviewer routes (events, voting, announcements, email, storage, resources, learning courses/quizzes/reports, GitHub/CodeChef admin, resume jobs, academic year, settings, deletions, and exports).
  - `TEACHER` accounts can authenticate and access moderation queues/actions, student roster/detail review, submission list/review/rating, and stats.
  - `requireSuperAdmin` restricts role CRUD/assignment and admin user creation/editing/deletion strictly to `SUPER_ADMIN`.
  - Legacy pre-migration admin JWTs without a `role` claim resolve via a 60 s `TtlCache` invalidated automatically on `AdminUser` mutations.

## Validation, media streaming, caching, and adapters

- **Upload validation (`services/validation.service.ts`)**:
  - Uses dynamic `import('file-type')` (`sniffMime`) to inspect magic bytes rather than trusting browser MIME headers.
  - `validateImage`: JPG/PNG/WebP magic bytes + `sharp` metadata decoding.
  - `validateVideo` / `validateVideoBuffer`: MP4/MOV/WebM/MKV magic-byte sniffing (and AVI in stream buffer checks) + DB/env effective size limit (`limits.service.ts`).
  - `validateResourceFile`: extension-to-magic-byte verification plus `looksLikeText` checks for `.txt`/`.md` (rejecting HTML/SVG/XML/NUL preambles).
  - `validatePdf`: 10 MB cap + `%PDF` magic-byte verification.
  - `validateDocumentOrImage`: accepts PDF or JPG/PNG/WebP only; rejects HTML, SVG, plain text, and polyglots.
- **Safe media streaming & owner previews (`modules/public/mediaStream.helper.ts`)**:
  - `buildMediaVersionToken` hashes raw Drive IDs with SHA-256 (16 hex chars) for opaque `ETag` and cache-busting `?v=` tokens so raw Drive IDs stay server-side.
  - `streamSafeDriveMedia` restricts inline responses to `SAFE_INLINE_MIMES` (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`, `video/mp4`, `video/webm`, `video/quicktime`), forces `X-Content-Type-Options: nosniff`, falls back to `application/octet-stream` + `Content-Disposition: attachment` for other types or `?download=1`, and supports HTTP `206` byte ranges.
  - Signed-in owners can preview private/pending media without exposing raw Drive IDs via `/api/student/profile/photo/media`, `/api/student/resume/media`, `/api/student/portfolio/achievements/:id/media`, and `/api/student/portfolio/certificates/:id/media`.
- **In-process caching (`utils/ttlCache.ts` + `infrastructure/prismaMutationHook.ts`)**:
  - `TtlCache<T>` provides bounded-entry storage (`maxEntries`), periodic expired-entry sweeping, generation-tracked `clear()`, and single-flight `wrap(key, load)` deduplication so concurrent bursts collapse to one DB query.
  - `prisma.ts` notifies `prismaMutationHook.ts` (`notifyModelMutation`) on Prisma writes; services register `onPrismaModelMutation(models, listener)` to clear public directory/video caches, moderation queue caches, GitHub caches, search catalog caches, onboarding skill caches, notifications caches, learning metadata/progress caches, admin stats/roster caches, and admin role guard caches on data change.
- **External system adapters**:
  - **Email (`modules/email/email.adapter.ts`, `infrastructure/email.ts`)**: `sendEmail()` dispatches via the Brevo HTTP v3 API (`https://api.brevo.com/v3/smtp/email` using `BREVO_API_KEY`) and falls back to the `Resend` SDK (`RESEND_API_KEY`) if Brevo is unset or fails. `emailEnabled` checks that either key plus a sender address (`MAIL_FROM`, `EMAIL_FROM_ADDRESS`, or `RESEND_FROM`) is configured.
  - **Google Drive**: `modules/media/drive/`.
  - **Cloudflare R2 / S3**: `infrastructure/r2.ts` (strictly scoped to `lesson-cache/` keys).
  - **CodeChef**: `infrastructure/codechef.client.ts`.

## Configuration and feature gates

- All runtime configuration is read in `backend/src/config/env.ts`; no other backend source reads `process.env`. The authoritative template is `backend/.env.example`.
- Production startup refuses a missing `DATABASE_URL` or missing/default runtime JWT secrets (`JWT_SECRET`, `STUDENT_JWT_SECRET`). `ALLOW_INSECURE_DEFAULT_SECRETS=true` is a temporary recovery escape hatch, not a safe setting.
- Runtime uses `DATABASE_URL`; Prisma migrations and CLI work use `DIRECT_URL`.

| Flag | Current default | Server-side enforcement |
|---|---|---|
| `FEATURE_GITHUB_PORTFOLIO` | `false` | Read in config; GitHub integration env/tuning and sync behavior are conditional. |
| `FEATURE_VIDEO_CACHE` | `false` | Startup requires R2 variables when enabled; playback/admin cache behavior depends on the flag. |
| `FEATURE_LEARNINGHUB` | `true` (`false` disables) | `learningFlagGuard` returns 404 for `/api/student/learning` and `/admin/api/learning`; quiz reminders are skipped. |
| `FEATURE_CODECHEF` | `true` (`false` disables) | `codechefFlagGuard` returns 404 for student/admin CodeChef routers; scheduled sync is skipped. |

New user-facing flags should default OFF; these two ON-by-default flags are existing behavior verified in `config/env.ts`, not a pattern for new work.

## Known deviations

- `server.ts` and `infrastructure/health.ts` import `media/drive` by path instead of routing through `modules/media/index.ts`; routing them through the barrel risks an import cycle (`ARCH-5`). This is documented deliberately.
- Several routers retain path aliases (arrays of routes, duplicate admin mounts) for existing clients; new API work must stay additive.
