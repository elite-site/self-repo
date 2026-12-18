# Design Patterns

This document describes the core architectural, backend, and frontend design patterns implemented across the Self Introduction Portal.

## 1. Layered Modular Backend (`route -> controller -> service -> repository`)

Every backend domain under `backend/src/modules/<name>/` follows a strict unidirectional dependency flow:

- **Routes (`*.routes.ts` / `routes.ts`):** Mount auth/RBAC middleware, rate limiters, Multer upload middleware, and `asyncHandler` wrappers. Zero business logic or Prisma imports.
- **Controllers (`*.controller.ts`):** Unpack HTTP inputs, invoke schema validators and one service method, set cache/streaming headers, and serialize responses.
- **Services (`*.service.ts`):** Enforce domain rules, ownership checks, transactions, and cross-module coordination (importing other modules only through their root `index.ts`).
- **Repositories (`*.repository.ts`):** Encapsulate all Prisma queries with explicit `select` projections and transaction helpers.
- **Schemas & Types (`*.schemas.ts`, `*.types.ts`):** Pure boundary validation (`assertSafeLink`, payload parsers) and TypeScript contracts.

## 2. Single Error Model & Correlation

- Operational failures throw typed `AppError` subclasses (`ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `RateLimitError`, `UpstreamError`) from `backend/src/utils/appError.ts`.
- Async routes wrap handlers in `asyncHandler` so rejections flow into the single `errorHandler` middleware (`backend/src/middleware/errorHandler.ts`), returning `{ error, message, details?, requestId }`.
- `requestIdMiddleware` propagates or generates `req_<hex>` IDs across response headers, JSON error envelopes, and structured JSON logs (`utils/logger.ts`).

## 3. External Infrastructure Adapter Pattern

External providers sit behind single, replaceable adapters that translate provider failures into `UpstreamError`:

- **Single Email Adapter (`backend/src/modules/email/email.adapter.ts`):** `sendEmail` uses the Brevo HTTP API (`BREVO_API_KEY`) as primary transport and automatically falls back to Resend (`RESEND_API_KEY`, `RESEND_FROM`) if Brevo fails and Resend is configured. Sender identity is resolved from `MAIL_FROM` / `EMAIL_FROM_ADDRESS`, with `MAIL_RATE_PER_MINUTE` controlling campaign pacing and `infrastructure/email.ts` exposing `emailEnabled`.
- **Cloudflare R2 Adapter (`backend/src/infrastructure/r2.ts`):** Lazily constructs `@aws-sdk/client-s3` when `FEATURE_VIDEO_CACHE=true`, enforces the `lesson-cache/` object key prefix (`R2_KEY_PREFIX_VIOLATION`) on every operation, and exposes `putObjectStream`, `headObject`, `deleteObject`, `listObjects`, and `presignGet`.
- **Google Drive Adapter (`backend/src/modules/media/drive/`):** Organizes student files under `Students/<ROLLNO>` and course videos under `Courses/<courseKey>` (`folders.ts`), caches folder IDs in memory and DB, and supports resumable direct upload sessions (`resumable.ts`) as well as streamed proxy uploads (`upload.ts`).

## 4. Single-Flight TTL Caching & Mutation Invalidation

To protect the shared Postgres connection pool under concurrent traffic bursts (`backend/src/utils/ttlCache.ts`):

- **`TtlCache.wrap(key, loader)`:** Coalesces concurrent cache misses onto one in-flight promise so 200 simultaneous hits trigger only one database query, with generation-stamped `clear()` preventing stale in-flight writes.
- **Bounded capacity:** Every `TtlCache` caps `maxEntries` and runs a background expiry sweep (`unref()`'d interval) to keep heap usage predictable on memory-constrained instances.
- **Automatic invalidation (`backend/src/infrastructure/prismaMutationHook.ts`):** `onPrismaModelMutation(['ModelA', ...], clearFn)` hooks Prisma writes (`create`, `update`, `upsert`, `delete`, etc.) to clear `studentListCache`, `studentProfileCache`, `skillsCache`, `studentIndexCache`, `videoListCache`, `mediaDriveIdCache`, `videoFileIdCache`, `lessonMetadataCache`, `courseProgressCache`, and `adminRoleCache`.
- **HTTP ETags & `Server-Timing`:** Public student index (`getPublicStudentsIndex`) and media streams compute deterministic `ETag` headers and return `304 Not Modified` on matching `If-None-Match` requests.

## 5. Media Isolation, Safe Streaming & Short-Lived Tickets (`SEC-4`)

- **App-owned URLs & SHA-256 version tokens:** Public and student serializers strip raw `driveFileId`, `photoDriveId`, `proofDriveId`, `fileDriveId`, and Drive `previewUrl`s, emitting `/api/public/media/<type>/<id>` and `/api/public/media/thumbnail/<type>/<id>?v=<token>` where `buildMediaVersionToken` (`mediaStream.helper.ts`) hashes the underlying ID with SHA-256.
- **Owner-preview routes:** Unapproved or private student assets are previewed exclusively behind `requireStudentAuth` at `/api/student/profile/photo/media`, `/api/student/resume/media`, `/api/student/portfolio/achievements/:id/media`, and `/api/student/portfolio/certificates/:id/media`.
- **Allowlisted inline MIME streaming:** `streamSafeDriveMedia` and `streamPublicVideo` enforce `SAFE_INLINE_MIMES` + `X-Content-Type-Options: nosniff`, downgrading any non-allowlisted MIME type to `application/octet-stream` with `Content-Disposition: attachment`.
- **Short-lived video tickets:** `requireStudentAuth` rejects `?token=` everywhere. Only `GET /api/student/submission/media/video` accepts a 60-second HMAC-SHA256 `?ticket=` (`createVideoPlaybackTicket` / `requireStudentVideoAccess`) for `<video src>` elements.

## 6. Ephemeral Video Leases & Pre-Warming

- **Atomic claiming & zero-buffer copy (`modules/video-cache/cache.service.ts`):** `claimOrFind` uses Postgres unique constraints to elect one writer per `driveFileId`, streaming Drive -> MD5 `Transform` -> R2 multipart upload under an in-process `VIDEO_COPY_CONCURRENCY` semaphore.
- **Multi-tab `VideoLease`:** Leases use the composite unique key `@@unique([studentId, lessonId, clientTabId])` so opening a lesson in multiple browser tabs does not overwrite or prematurely release another tab's lease.
- **Keepalive unload release:** Tab/page unload fires `fetch(..., { keepalive: true })` with `Authorization: Bearer` to `POST /api/student/learning/lessons/:id/playback/release` (and progress endpoints), deduplicated against normal React unmount `DELETE /playback` calls (`usePlayback.ts`).
- **Pre-warming:** `POST /api/student/learning/lessons/:id/prewarm` and `POST /admin/api/video-cache/prewarm` call `ensureCached(..., { prewarm: true })`, skipping gracefully when the copy semaphore is saturated or cache pressure exceeds 95% without creating a `VideoLease`.

## 7. Role-Based Access Control (`TEACHER` & `SUPER_ADMIN`)

- `ADMIN_ROLES` (`auth.ts`, `adminRoleGuard.ts`) defines `SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, and `TEACHER`.
- `TEACHER` accounts have scoped access to review submissions, rosters, stats, and moderation queues; `requireFullAdmin` (`blockTeacherRole`) blocks `TEACHER` on all administrative authoring, export, deletion, settings, and infrastructure routes; `requireSuperAdmin` restricts role and admin account lifecycle endpoints strictly to `SUPER_ADMIN`.

## 8. Standalone Teams, Project Linking & Resume Prefill

- **Teams (`teams.service.ts`, `portfolio/services/project.service.ts`):** Teams can be created standalone (`eventId: null`) or attached to an open team-enabled event (`minMembers`/`maxMembers` bounds). Portfolio projects can link to a `teamId` after verifying membership via `assertTeamLinkAccess`.
- **Resume Builder prefill (`modules/resume/prefill.ts`):** Aggregates student profile, verified skills, approved/pending projects, achievements, certificates, GitHub, and CodeChef data into normalized resume sections (`GET /api/student/resume/prefill`), backed by step-based drafts and queued LaTeX PDF jobs.

## 9. Frontend State, Cache Isolation & Design Tokens (`web/` & `admin-client/`)

- **Isolated React Query persistence (`queryClient.ts`, `SessionContext.tsx`):** `elite_query_cache_v1` persists only `['public', ...]` queries when unauthenticated; 401 errors (`elite-session-expired`), fresh OAuth `#token=` callbacks, logout, and cross-tab `storage` events purge all non-public queries and `elite:completion:*` keys.
- **Design tokens (`shared/tokens.mjs` -> `shared/tokens.css`):** Both `web/` and `admin-client/` consume semantic tokens (`--brand`, `--surface`, `--text`, `--border-edge`, etc.) via `shared/tailwind-preset.mjs`. Solid flat fills only (no CSS gradients).
- **Accessible motion & UI states:** Transitions stay short (150–300ms) and respect `prefers-reduced-motion`; views provide explicit loading skeletons, empty states, and retryable error states, and sanitize all rendered external links with `safeUrl`.
