# Backend Architecture (`backend/src`)

Express 4 + TypeScript modular monolith backed by PostgreSQL (Prisma 5), with a separate standalone LaTeX resume worker entrypoint (`worker.ts`).

## Directory layout
- `config/`: Validated environment (`env.ts`), shared constants (`constants.ts`), and static frontend asset cache policy (`staticAssets.ts`).
- `infrastructure/`: Single Prisma client (`prisma.ts`), model-mutation invalidation hook (`prismaMutationHook.ts`), health/readiness probes (`health.ts`), process guards (`processGuards.ts`), Cloudflare R2 adapter (`r2.ts`), CodeChef HTTP client (`codechef.client.ts`), email configuration check (`email.ts`), and DB timing storage (`dbTiming.ts`).
- `middleware/`: Cross-cutting Express middleware — request ID (`requestId.ts`), student/admin JWT & cookie auth (`studentAuth.ts`, `auth.ts`), role guards (`adminRoleGuard.ts` with `requireFullAdmin` / `requireSuperAdmin` and `TEACHER` scoping), rate limiters (`rateLimiter.ts`), multer upload parsers (`upload.ts`), and centralized error envelope (`errorHandler.ts`).
- `services/`: Cross-module helpers — `validation.service.ts` (magic-byte sniffing via `file-type` for images, videos, PDFs, resources, and document-or-image uploads) and `limits.service.ts` (effective DB/env video size limits).
- `utils/`: `AppError` hierarchy (`appError.ts`), `asyncHandler.ts`, structured `logger.ts`, HTTP `rangeParser.ts`, and `TtlCache` (`ttlCache.ts`, bounded single-flight in-memory cache).
- `jobs/`: In-process `node-cron` schedulers (`announcementScheduler.ts`, `codechefSyncScheduler.ts`, `githubSyncScheduler.ts`, `quizReminder.job.ts`, `retentionJob.ts`) and `resumeWorker.ts`.
- `types/`: Shared Express/TypeScript ambient declarations.
- `modules/<name>/`: Feature domains, each following `routes -> controller -> service -> repository` with a public `index.ts` barrel:
  `admin`, `announcements`, `auth`, `codechef`, `email`, `events`, `github`, `learning-courses`, `learning-home`, `learning-progress`, `learning-quizzes`, `learning-reports`, `media`, `moderation`, `portfolio`, `public`, `resources`, `resume`, `search`, `students`, `video-cache`, `voting`.

## Key cross-cutting patterns
- **Email dispatch (`modules/email/email.adapter.ts`)**: Uses the Brevo HTTP v3 API when `BREVO_API_KEY` is configured and falls back to Resend (`RESEND_API_KEY`).
- **Safe media streaming (`modules/public/mediaStream.helper.ts`)**: Streams Drive media with `SAFE_INLINE_MIMES` enforcement, `X-Content-Type-Options: nosniff`, `206` byte-range support, and SHA-256 `buildMediaVersionToken` ETags so raw Drive IDs are never exposed.
- **Automatic cache busting**: `prisma.ts` emits model write events through `prismaMutationHook.ts` (`onPrismaModelMutation`) to clear affected `TtlCache` instances across modules.
