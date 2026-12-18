# Security

This page records the security controls implemented in `backend/src`, `web/`, and deployment headers. For general engineering rules, see [style-and-principles.md](./style-and-principles.md).

## Authentication

| Principal | Session source | Verification |
|---|---|---|
| Admin | `ADMIN_SESSION_COOKIE_NAME` (`pc_admin_session`) cookie, or `Authorization: Bearer` | `requireAdminAuth` verifies with `JWT_SECRET`. |
| Student | `pc_student_session` cookie, or `Authorization: Bearer` | `requireStudentAuth` verifies with `STUDENT_JWT_SECRET` (falls back to `JWT_SECRET`). `?token=` is **not** accepted. |
| Student video `<video src>` | Short-lived `?ticket=` query parameter, cookie, or `Authorization: Bearer` | `requireStudentVideoAccess` (used only on `GET /api/student/submission/media/video`) verifies HMAC-SHA256 tickets (`submission:video:read` scope, 60s TTL, issued by `POST /api/student/submission/media/video-ticket`). |
| Internal scheduler | `x-internal-secret` header or Bearer token | Compared with `INTERNAL_SYNC_SECRET` in GitHub, CodeChef, and video-cache controllers. |

- `auth.controller.ts` sets both session cookies with `httpOnly: true`, `secure` in production, a 12-hour lifetime, and `path: '/'`. Student cookies use `sameSite: 'none'` in production and `'lax'` in development; admin cookies use `'strict'`.
- Unload-time progress saves (`YouTubePlayer`, `VideoLessonPlayer`) and video lease releases (`usePlayback` calling `POST /api/student/learning/lessons/:id/playback/release`) use `fetch(..., { keepalive: true })` with an `Authorization: Bearer` header rather than `sendBeacon` with `?token=`.

## OAuth redirect & origin isolation

- **Google SSO `return_to` allowlist (`auth.schemas.ts`, `auth.service.ts`):** `isAllowedRedirectUrl` rejects credentials, backslashes, `//` or `..` segments, and restricts `return_to` to exact origins in `env.ALLOWED_ORIGINS` (plus `http://localhost` / `http://127.0.0.1` in non-production) and paths matching `/login`, `/events`, or `/events/<id>`.
- **Hash fragment token delivery:** `processGoogleCallback` delivers the student JWT in the URL hash fragment (`#token=...`) rather than query parameters so tokens stay out of server logs and `Referer` headers. `bootstrapToken` / `captureTokenFromUrl` (`web/src/shared/utils/sessionBootstrap.ts`) extracts `#token=` synchronously on boot and strips it from `window.location`.

## Authorization & server gates

- Protected routers mount `requireAdminAuth` or `requireStudentAuth` at the router boundary; public routes stay under `/api`, `/api/public/students`, and `/api/public/videos`.
- **Admin RBAC (`adminRoleGuard.ts`):** `ADMIN_ROLES` comprises `SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, and `TEACHER`.
  - `TEACHER` is a scoped reviewer role (permitted on `/admin/api/stats`, `/submissions`, `/students`, and `/moderation` read/review actions).
  - `requireFullAdmin` (`blockTeacherRole`) restricts management, creation, deletion, exports, announcements, events, voting, learning authoring, resources, video-cache ops, and settings routes to `FULL_ADMIN_ROLES` (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`).
  - `requireSuperAdmin` restricts role creation/assignment/modification/deletion and admin account creation/update/deletion (`/admin/api/portal/roles*`, `/admin/api/portal/admins*`) strictly to `SUPER_ADMIN`.
  - Legacy admin JWTs without a `role` claim fall back to a 60-second `TtlCache` backed by `prisma.adminUser` and cleared automatically via `onPrismaModelMutation(['AdminUser'], ...)`.
- **Ownership & visibility:** Quiz attempts verify `studentId`, GitHub linking validates OAuth state ownership, project team linking verifies team membership (`assertTeamLinkAccess`), and public repository queries (`public.repository.ts`) enforce `status: 'APPROVED'`, `isPublic: true` (plus `isActive: true` for intro videos), and `PUBLIC_STUDENT_STATUS_FILTER` (`ACTIVE` / `GRADUATED`).
- **Lesson access & completion gates (`progress.service.ts`):** `ProgressService.updateProgress` enforces `assertLessonAccess` (published course and `ASSIGNED_ONLY` enrollment check) and derives `completed` server-side for `VIDEO`/`YOUTUBE` (>= 90% of `durationSec`) and `QUIZ` (only via quiz submission), ignoring client-supplied `completed: true`.

## Transport, headers, and CORS

- **Helmet & CSP (`backend/src/server.ts`):** Enforces `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and an explicit CSP with `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `script-src 'self' https://www.youtube.com` (no `'unsafe-inline'`), `frame-src https://www.youtube-nocookie.com https://drive.google.com`, and `media-src` scoped to `'self' blob: https:` (plus non-HTTPS `R2_ENDPOINT` origin in local dev).
- **Vercel edge headers (`vercel.json`, `web/vercel.json`):** Enforce matching `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and strict CSP (`frame-ancestors 'none'`, no `'unsafe-inline'` in `script-src`).
- **Externalized theme script (`web/index.html`, `web/public/init-theme.js`):** Theme initialization runs from `/init-theme.js` with `data-api-base="%VITE_API_BASE_URL%"` instead of an inline `<script>`, keeping CSP free of `'unsafe-inline'` scripts.
- **CORS (`backend/src/server.ts`):** Accepts credentialed requests only from exact origins in `env.ALLOWED_ORIGINS` (plus `http://localhost` / `http://127.0.0.1` in non-production, while rejecting loopback origins in production) and requests without an `Origin` header. Wildcard `*.netlify.app` / `*.onrender.com` / `*.vercel.app` matching is removed.
- `trust proxy` is set to `1` so secure cookies work behind a single reverse proxy.
- CORS exposes `Content-Range`, `Content-Length`, `Accept-Ranges`, `Content-Disposition`, and `ETag` for media range requests.

## Rate limits

All limits use `express-rate-limit` and standard rate-limit headers (`backend/src/middleware/rateLimiter.ts`). `getClientIdentity` keys by authenticated `studentId` / `userId` when available, otherwise token-derived ID, otherwise IP.

| Scope | Limit |
|---|---|
| `/api` general | 1000 requests / 5 min per client |
| `/admin/api` general | 1500 requests / 5 min per client |
| Uploads and submissions | 10 requests / 1 min per client |
| Lesson playback requests and heartbeats | 60 requests / 1 min per client |
| Lesson pre-warm (`progress.routes.ts`) | 30 requests / 1 min per client |
| Portal-wide search (`/api/student/search`) | 60 requests / 1 min per client |
| Admin login | 15 attempts / 15 min |
| Student SSO login | 500 attempts / 5 min, successful requests skipped |

## Secrets and configuration

- `backend/src/config/env.ts` is the only backend file that reads `process.env`; `backend/.env.example` is the documented template.
- Production startup refuses missing `DATABASE_URL` or missing/default runtime JWT secrets (`JWT_SECRET`, `STUDENT_JWT_SECRET`).
- `ALLOW_INSECURE_DEFAULT_SECRETS=true` is an emergency recovery escape hatch and logs a loud warning; it is not safe for production.
- Email adapter configuration (`BREVO_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM`, `MAIL_FROM`, `EMAIL_FROM_ADDRESS`, `MAIL_RATE_PER_MINUTE`, `SMTP_*`), `ALLOWED_ORIGINS`, Drive, GitHub, and CodeChef settings come from `env.ts`.
- `FEATURE_VIDEO_CACHE=true` requires R2 credentials (`R2_ACCOUNT_ID` unless `R2_ENDPOINT` is set, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`) at startup. Internal ticks require `INTERNAL_SYNC_SECRET`.
- CI blocks tracked `.env*`, `.xlsx`, and `backend/storage/` paths and checks tracked env files for secret-looking keys. Never print real values from these files.
- Seed-only defaults (`ADMIN_DEFAULT_PASSWORD`, `ADMIN_DEFAULT_EMAIL`) produce warnings rather than blocking startup because the running server does not consume them.

## Upload validation & XSS defense

Multer uses memory storage with explicit size limits (`backend/src/middleware/upload.ts`). `backend/src/services/validation.service.ts` then inspects real file bytes (`file-type` magic-byte sniffing and Sharp decoding):

| Upload surface | Validation check | Cap |
|---|---|---|
| Profile photos | `ValidationService.validateImage` (JPEG/PNG/WebP magic bytes + Sharp decode) | `MAX_IMAGE_SIZE_MB` (default 10 MB; multer 5 MB on profile photo) |
| Resumes & onboarding resume-extract | `ValidationService.validatePdf` (PDF magic bytes) | 10 MB |
| Certificates & achievement proofs | `ValidationService.validateDocumentOrImage` (PDF, JPG, PNG, WebP magic bytes + Sharp for images) | 10 MB (cert) / 15 MB (proof) |
| Video uploads (`video-stream` & legacy) | `ValidationService.validateVideo` / `validateVideoBuffer` (leading 4100 bytes magic-byte sniff before streaming to Drive) | Admin-configured `MAX_VIDEO_SIZE_MB` (default 25 MB), hard cap 100 MB |
| Study resources | `ValidationService.validateResourceFile` (magic bytes + text check; rejects HTML, SVG, XML, script preambles) | 50 MB |

- **Stored XSS prevention (`assertSafeLink`, `safeUrl`, iframe `sandbox`):** Backend schemas (`portfolio.schemas.ts`, `profile.schema.ts`, `onboarding.schema.ts`) validate external URLs with `assertSafeLink` (absolute `http://` / `https://`, no control characters). Frontend components sanitize rendered links via `safeUrl` (`web/src/shared/utils/safeUrl.ts`), blocking `javascript:`, `data:`, `vbscript:`, control chars, and protocol-relative `//` URLs. `PublicResumeViewerPage.tsx` renders resume previews inside a sandboxed `<iframe>` (`sandbox` + `referrerPolicy="no-referrer"`).

## Client session cache isolation

- `web/src/shared/lib/queryClient.ts` (`elite_query_cache_v1` in `localStorage`) never dehydrates or hydrates non-`['public', ...]` queries when no student token is present (`hasStoredToken()`).
- On 401 (`handleGlobalAuthError` dispatching `elite-session-expired`), fresh OAuth callback tokens, or logout, `SessionContext.tsx` removes the token, purges non-`['public', ...]` queries (or all queries on explicit logout), deletes all `elite:completion:*` localStorage keys, and clears persisted query cache.
- A `storage` event listener on `TOKEN_STORAGE_KEY` synchronizes sign-out and account switching across browser tabs.

## Media isolation & SEC-4 closure

`SEC-4` is **closed**:

- **DTO stripping & opaque URLs:** Public student/video DTOs (`public.students.controller.ts`, `public.service.ts`) and authenticated student DTOs (`profile.serializer.ts`, `resume.service.ts`, `achievement.service.ts`, `certificate.service.ts`) strip `driveFileId`, `photoDriveId`, `proofDriveId`, `fileDriveId`, and raw Drive `previewUrl`s. URLs use `/api/public/media/<type>/<id>`, `/api/public/media/thumbnail/<type>/<id>?v=<token>`, and `/api/public/videos/stream/:id` where `?v=` and `ETag` come from SHA-256 `buildMediaVersionToken` (`mediaStream.helper.ts`).
- **Hardened media proxy (`public.media.controller.ts`, `public.repository.ts`):** `public.media.controller.ts` dropped `mock_`/`drive_` bypasses and raw-ID fallbacks. All public media lookups enforce `status: 'APPROVED'`, `isPublic: true` (and `isActive: true` for intro videos), and `PUBLIC_STUDENT_STATUS_FILTER` (`ACTIVE` / `GRADUATED`).
- **Owner-preview media routes:** Students previewing their own unapproved or private media use `requireStudentAuth`-protected routes: `/api/student/profile/photo/media`, `/api/student/resume/media`, `/api/student/portfolio/achievements/:id/media`, `/api/student/portfolio/certificates/:id/media`, and `/api/student/submission/media/video` (`requireStudentVideoAccess`).
- **Safe streaming headers (`streamSafeDriveMedia`, `streamPublicVideo`):** Responses enforce `SAFE_INLINE_MIMES` (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`, `video/mp4`, `video/webm`, `video/quicktime`) and `X-Content-Type-Options: nosniff`; any other MIME type falls back to `Content-Type: application/octet-stream` with `Content-Disposition: attachment`.
- **R2 video cache isolation:** `video-cache` responses and `r2Adapter` never expose `driveFileId`, `r2Key`, or bucket names; `r2Adapter` enforces the `lesson-cache/` key prefix (`R2_KEY_PREFIX_VIOLATION`).

## Errors, logging, and privacy

- All async handlers are wrapped with `asyncHandler`; typed `AppError` subclasses are translated only by `errorHandler`.
- Production error responses hide internal messages, SQL, stacks, file paths, and provider text; 4xx failures log at `warn`, 5xx at `error` with the `requestId`.
- `utils/logger.ts` emits structured JSON in production and human-readable lines in development. Process guards summarize unhandled rejection values instead of logging raw provider objects; uncaught exceptions are logged and exit so the platform can restart cleanly.
- Student personal data must remain out of source, logs, tests, fixtures, and screenshots.

## Related decisions and runbooks

- [ADR 0001: single error model](decisions/0001-single-error-model.md)
- [ADR 0004: video cache and ephemeral leases](decisions/0004-video-cache.md)
- [GitHub sync runbook](runbooks/github-sync.md)
- [Video cache runbook](runbooks/video-cache.md)
