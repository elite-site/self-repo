# Backend Internals, DB Calls, Constraints, YouTube & Data Storage

This deep-dive answers five core engineering questions directly from the live codebase:
1. How the full backend boots, processes requests, and runs workers.
2. How database calls, pooling, caching, transactions, and invalidation work.
3. System information, sizing, rate limits, and all hard constraints.
4. How the YouTube Learning Hub features work end-to-end.
5. Where and how every piece of main data is stored.

---

## 1. How the Full Backend Works

### 1.1 Boot Sequence (`backend/src/server.ts`)
```mermaid
flowchart TD
  B1["1. dns.setDefaultResultOrder('ipv4first')<br/>+ BigInt.prototype.toJSON"] --> B2["2. installProcessGuards()<br/>Catch unhandled rejections / exceptions"]
  B2 --> B3["3. Compose Express App<br/>trust proxy = 1, requestId, Helmet CSP, CORS,<br/>slash collapse, cookies, compression (skip video/*),<br/>JSON/urlencoded 1MB limits, rate limiters"]
  B3 --> B4["4. Mount Routes<br/>/health, /ready, /api/internal, /api, /api/public/*,<br/>/api/student/*, /admin, /admin/api/*, /admin/api/portal"]
  B4 --> B5["5. Mount Static SPAs<br/>/admin → backend/public/admin<br/>/ → web/dist or backend/public/web"]
  B5 --> B6["6. Attach Global errorHandler"]
  B6 --> B7["7. connectDatabase() (non-fatal retry warning on boot)"]
  B7 --> B8["8. app.listen(PORT=5001)"]
  B8 --> B9["9. Start In-Process node-cron Schedulers<br/>Announcements | GitHub | CodeChef | Quiz Reminders | Retention"]
  B9 --> B10["10. Optional Boot Toggles<br/>AUTO_MIGRATE_PENDING | SYNC_DRIVE_PERMISSIONS (5s delay)"]
```

### 1.2 Exact HTTP Request Pipeline
Every incoming HTTP request passes through middleware in this exact order:
1. **`requestIdMiddleware`**: Accepts `x-request-id` or generates `req_<hex>`, echoes `X-Request-Id`, and tags every log line and error payload.
2. **Helmet Security Headers**: Explicit CSP (`frame-ancestors 'none'`, `object-src 'none'`, `scriptSrc: ['self', 'https://www.youtube.com']`, `frameSrc: ['https://www.youtube-nocookie.com', 'https://drive.google.com']`), `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`.
3. **CORS Filter**: Checks `env.ALLOWED_ORIGINS` with `credentials: true`. Loopback origins (`localhost`, `127.0.0.1`, `[::1]`) are allowed only in non-production. Exposes `Content-Range`, `Content-Length`, `Accept-Ranges`, `Content-Disposition`, `ETag` for cross-origin video seeking.
4. **Path Normalization**: Collapses duplicate slashes (e.g. `/api//student` → `/api/student`).
5. **Cookie Parser & Compression**: Level-1 gzip/deflate for responses `> 1 KB` (low CPU on shared cores); **skips `video/*`** so already-compressed streams aren't re-compressed.
6. **Body Parsers**: `express.json({ limit: '1mb' })` and `express.urlencoded({ limit: '1mb' })`. Multipart uploads bypass via Multer.
7. **Rate Limiters**: `generalApiRateLimiter` on `/api`, `adminApiRateLimiter` on `/admin/api`, plus route-specific limiters.
8. **Feature Flag Guards**: `learningFlagGuard` (`FEATURE_LEARNINGHUB`) and `codechefFlagGuard` (`FEATURE_CODECHEF`) return `404` when disabled.
9. **Auth & RBAC Guards**: `requireStudentAuth`, `requireStudentVideoAccess`, `requireAdminAuth`, `requireAdminRole(...)` (`requireSuperAdmin`, `requireCoreAdmin`, `requireEventAccess`, `requireModeratorAccess`, `requireFullAdmin`).
10. **Layer Chain**: `route → controller → service → repository → Prisma`. Async errors bubble via `asyncHandler`.
11. **Global `errorHandler`**: Translates `AppError`, Prisma errors (`P2002`/`P2003` → `409`, `P2025` → `404`, pool/connection errors → `503` + `Retry-After`), JWT errors (`401`), and Multer/upload errors (`400`) into a single JSON envelope with `requestId`.

### 1.3 Standalone Resume Worker (`backend/src/worker.ts`)
Runs as a separate process (e.g., Render background worker with TeX Live Docker image) so PDF compilation never blocks HTTP threads:
- Polls `ResumeJob` every `RESUME_WORKER_POLL_INTERVAL_MS` (`2000ms`).
- Claims queued rows safely using PostgreSQL `SELECT ... FOR UPDATE SKIP LOCKED` so multiple workers never double-compile.
- Compiles LaTeX via `latexmk` (`RESUME_LATEX_TIMEOUT_SEC = 60s`).
- Retries failures with exponential backoff (`RESUME_RETRY_BACKOFF_SEC = 30,120,600`).

---

## 2. How Database Calls Work

### 2.1 Single Prisma Client & Connection Pooling (`backend/src/infrastructure/prisma.ts`)
A single global `PrismaClient` instance serves the entire API, using `previewFeatures = ["relationJoins"]`.

**Why the pool is sized to `5` (not 15–20):**  
The server is sized for a **single instance on a 0.1-core / 500 MB heap** container. Large pools waste memory (each connection holds a Prisma engine slot, socket, and prepared-statement cache) and risk OOM crashes or exhausting Supabase project connection limits.

`buildDatabaseUrl()` auto-detects Supabase / PgBouncer transaction poolers (`port === '6543'`, `pooler.supabase.com`, or `?pgbouncer=true`):

| Parameter | Transaction Pooler (PgBouncer) | Direct Connection | Purpose |
|---|---|---|---|
| `pgbouncer` | `true` | not set | Disables incompatible prepared-statement reuse across transactions |
| `statement_cache_size` | `0` | `20` | Prevents `"prepared statement s0 already exists"` crashes on PgBouncer |
| `connection_limit` | `DB_CONNECTION_LIMIT` (`5`) | `DB_CONNECTION_LIMIT` (`5`) | Bounds memory & avoids exhausting Postgres backends |
| `pool_timeout` | `30` (sec) | `30` (sec) | Queues brief bursts instead of failing immediately |
| `connect_timeout` | `15` (sec) | `15` (sec) | Avoids silent socket hangs |
| `socket_timeout` | `45` (sec) | `45` (sec) | Bounds stalled query sockets |

### 2.2 Complete DB Read/Write & Cache Lifecycle
```mermaid
flowchart LR
  Ctrl["Controller"] --> Svc["Service"]
  Svc --> CacheCheck{"TtlCache.wrap(key, load)"}
  CacheCheck -->|Hit| Ret["Return cached DTO<br/>(single-flight dedup)"]
  CacheCheck -->|Miss| Repo["Repository<br/>explicit select projection"]
  Repo --> Prisma["Single PrismaClient<br/>(pool=5, relationJoins)"]
  Prisma --> Timing["dbTimingStorage<br/>slow query > 500ms logged"]
  Timing --> PG[("PostgreSQL")]
  PG -->|Write| Hook["prismaMutationHook.ts<br/>notifyModelMutation(model)"]
  Hook --> Inv["Auto-clear matching<br/>TtlCache entries"]
```

- **Explicit `select` projections**: Repositories never dump raw rows; binary thumbnail bytes and raw `driveFileId` / `driveFolderId` / `r2Key` fields are excluded from client DTOs.
- **Single-flight deduplication**: Concurrent requests for the same uncached key collapse into **one** DB query inside `TtlCache.wrap()`.
- **Automatic invalidation**: Every Prisma mutation emits `notifyModelMutation(model)`, clearing public directory/video caches, moderation queue caches, GitHub/search/skill caches, notification/learning caches, admin stats/roster caches, and the 60s `adminRoleCache`.
- **Transactions & Locks**: Multi-step invariants (votes, team invitations, `VideoCache` claim/eviction) run inside `prisma.$transaction`. Resume job claiming uses `SELECT ... FOR UPDATE SKIP LOCKED`.
- **Slow query monitoring**: `dbTimingStorage` records query timings for `Server-Timing` headers and logs queries exceeding `SLOW_QUERY_THRESHOLD_MS` (`500ms`).
- **`BigInt` safety**: `server.ts` patches `BigInt.prototype.toJSON` so byte counters (`VideoCache.sizeBytes`, `GithubStudentSkill.totalBytes`) serialize cleanly as decimal strings.

---

## 3. System Information & All Constraints

### 3.1 Runtime & Sizing Profile
| Metric | Value / Source |
|---|---|
| Target API Compute | Single Node.js instance (sized for **0.1-core / 500 MB RAM**) |
| Default Port | `5001` (`env.PORT`) |
| DB Engine | PostgreSQL via Prisma 5 (**61 models, 41 enums, 35 migrations**) |
| Frontend Stack | React 18, Vite 6, React Router 7, TanStack Query 5, Tailwind CSS 3 |
| Background Worker | Separate TeX Live container (`backend/src/worker.ts`) |
| Test Suites | Backend: **105** files · Web: **64** files · Admin: **28** files |

### 3.2 Rate Limits (`backend/src/middleware/rateLimiter.ts`)
Rate limits use **`getClientIdentity()`**, which prefers a verified JWT `student_<id>` or `user_<id>` over IP so **200+ students sharing campus Wi-Fi NAT** do not collide.

| Limiter | Window | Max | Keying | Scope |
|---|---|---|---|---|
| `generalApiRateLimiter` | 5 min | 1,000 | Student / User / IP | All `/api` (skips `/health`, `/ready`) |
| `adminApiRateLimiter` | 5 min | 1,500 | User / IP | All `/admin/api` |
| `submissionRateLimiter` | 1 min | 10 | Student / User / IP | Uploads & submissions |
| `videoPlaybackRateLimiter` | 1 min | 180 | Student / User / IP | Video playback & heartbeats |
| `adminLoginRateLimiter` | 15 min | 15 | IP | Admin login brute-force guard |
| `studentLoginRateLimiter` | 5 min | 500 | IP (`skipSuccessfulRequests`) | Student SSO login (auditorium-safe) |
| `searchRateLimiter` | 1 min | 60 | Student / User / IP | Portal-wide search |
| Prewarm limiter | 1 min | 30 | Student | Next-lesson R2 pre-warm |
| Resume job daily limit | 24 h | `5` (`RESUME_RATE_LIMIT_DAY`) | Student | LaTeX PDF compilation jobs |
| GitHub sync limits | 15 min / day | cooldown `15m`, cap `5/day` | Student | Manual GitHub sync |
| CodeChef sync limits | 15 min / day | cooldown `15m`, cap `10/day` | Student | Manual CodeChef sync |

### 3.3 Hard Architectural, Security & File Constraints
- **Upload Limits**: Images `10 MB` (JPG/PNG/WebP magic bytes + `sharp` decode), Audio `10 MB`, Video `25 MB` default (`MAX_VIDEO_SIZE_HARD_CAP_MB = 100`), PDF `10 MB` (`%PDF` header), JSON/urlencoded bodies `1 MB`.
- **Magic-Byte Validation**: File extensions and browser `Content-Type` headers are never trusted; `ValidationService` uses `file-type` sniffing and rejects HTML/SVG/XML/NUL polyglots.
- **No Raw Storage IDs (`SEC-4`)**: `driveFileId`, `driveFolderId`, and `r2Key` never appear in public or student JSON responses.
- **Flat Solid UI Only**: Zero CSS gradients (`linear-gradient`, `radial-gradient`, `bg-gradient-*`). Enforced by design checks & `tools/check-utilities.mjs`.
- **Bundle Budget**: `tools/check-bundle-size.mjs` caps `web/dist` initial JS gzip (190 KB budget).
- **Accessibility**: WCAG AA contrast in Light & Dark modes (`tools/check-contrast.mjs`), `44px+` touch targets, `aria-label` on icon-only buttons, `<MotionConfig reducedMotion="user">`.
- **Frozen Portfolio Boundary**: `backend/src/modules/portfolio/` and `web/src/features/portfolio/` are frozen against general refactors; only targeted security/team-project fixes are permitted.
- **Immutable Migrations**: `tools/check-migrations.mjs` forbids editing/deleting merged migrations and forbids `CONCURRENTLY` inside Prisma transactions.
- **Fail-Closed RBAC**: Unknown/missing admin roles fail closed on both backend (`adminRoleGuard.ts`) and frontend (`roles.ts`).
- **One-Way Dependencies**: Enforced by `.dependency-cruiser.cjs` (`route → controller → service → repository → DB`).
- **Production Boot Guard**: Server refuses to start in `production` if `DATABASE_URL` is missing or `JWT_SECRET` / `STUDENT_JWT_SECRET` match committed dev defaults.

---

## 4. How YouTube Features Work

The Learning Hub uses a **dual-player strategy** to balance fast card rendering against full interactive lecture controls.

```mermaid
flowchart TB
  Lesson["Learning Hub Content"]
  Lesson -->|Card grids / previews| Lite["LiteYouTubeEmbed.tsx<br/>(react-lite-youtube-embed)"]
  Lesson -->|Interactive lesson player| Full["YouTubePlayer.tsx<br/>(YouTube IFrame Player API)"]

  Lite --> Poster["Loads WebP thumbnail only<br/>Avoids ~500KB+ upfront iframe JS"]
  Poster -->|Click Play| NoCookie1["Mounts youtube-nocookie.com iframe"]

  Full --> API["Loads YT.Player API on<br/>youtube-nocookie.com"]
  API --> Controls["Custom Controls:<br/>Play/Pause | ±5s Seek | Volume/Mute<br/>Rates: 0.75x, 1x, 1.25x, 1.5x, 2x<br/>Theater & Fullscreen"]
  API --> Sync["250ms onTimeUpdate tick<br/>Syncs TranscriptViewer.tsx<br/>+ Timeline hover-preview bubble"]
  API --> Prog["Server Progress Sync:<br/>POST /lessons/:id/progress<br/>(initialSeconds, maxPositionSec, completed)"]
  API --> End["End Screen:<br/>Emits onEnded + nextLessonTitle CTA"]
  API --> Err["Embed-Block Guard:<br/>Catches YT errors {2, 5, 101, 150}<br/>Shows ExternalLink fallback to YouTube"]
```

### Exact Implementation Files
- **`web/src/features/learning/components/LiteYouTubeEmbed.tsx`**: Lightweight facade using `react-lite-youtube-embed` with `noCookie={true}`, `webp`, and default `poster="hqdefault"`. Renders only a thumbnail until clicked.
- **`web/src/features/learning/components/YouTubePlayer.tsx`**: Full typed `YTPlayer` wrapper (zero `any` refs) supporting:
  - Playback rates: `[0.75, 1, 1.25, 1.5, 2]`
  - Seek step: `5s` (`SEEK_STEP_SEC`)
  - Real-time transcript sync: emits `onTimeUpdate` every `250ms` to `TranscriptViewer.tsx`
  - Hover preview bubble on the seek bar using `transcriptSegments`
  - Theater mode toggle & auto-hiding controls (`useAutoHideControls`)
  - Resume from `initialSeconds` / `maxPositionSec` and completion tracking
  - Blocked-embed detection (`YT_EMBED_ERROR_CODES = {2, 5, 101, 150}`) with graceful error state and external link fallback
  - Unload-safe progress flush via `fetch(..., { keepalive: true, headers: { Authorization: Bearer ... } })`
- **CSP Allowance (`server.ts`)**: `scriptSrc` allows `https://www.youtube.com` and `frameSrc` allows `https://www.youtube-nocookie.com`.

---

## 5. Where & How Main Data Is Stored

No single store holds everything. Data is intentionally separated by durability, access pattern, and cost:

```mermaid
flowchart TB
  App["ELITE Portal"]

  subgraph Durable["Permanent Sources of Truth"]
    PG[("PostgreSQL (Supabase/Postgres)<br/>61 Prisma models<br/>Users, profiles, skills, portfolios, teams,<br/>events, votes, courses, quizzes, progress,<br/>audit/sync/email logs, ResumeDraft/Job")]
    GD["Google Drive API<br/>Permanent binary blobs:<br/>Students/<ROLLNO> (photos, videos, resumes, proofs)<br/>Courses/<courseKey> (lecture videos, materials)<br/>(IDs stored in DB, NEVER sent to clients)"]
  end

  subgraph Ephemeral["Fast Ephemeral / Cache Layers"]
    R2["Cloudflare R2 (lesson-cache/)<br/>Hot copies of Drive lecture videos<br/>Protected by VideoLease tab heartbeats<br/>Evicted when idle"]
    MEM["Node.js Memory (TtlCache)<br/>Single-flight API read caches<br/>Auto-cleared on Prisma mutations"]
    DISK["Local Disk (RESUME_PDF_DIR)<br/>Temporary LaTeX staging<br/>storage/resumes (dev/worker compile)"]
  end

  subgraph Browser["Client Browser Storage"]
    LS["localStorage<br/>student_token | elite-theme<br/>elite_query_cache_v1 (24h, public-isolated)<br/>elite_admin_query_cache_v1 (24h)"]
    CK["httpOnly Cookies<br/>pc_student_session<br/>pc_admin_session"]
  end

  App --> PG
  App --> GD
  App --> R2
  App --> MEM
  App --> DISK
  App --> LS
  App --> CK
```

### Storage Responsibilities Matrix
| Store | What Lives There | TTL / Retention | Security Boundary |
|---|---|---|---|
| **PostgreSQL** | All structured records across 61 models (students, profiles, skills, GitHub/CodeChef/LeetCode caches, events, teams, votes, Learning Hub, quizzes, `VideoCache`/`VideoLease`, `ResumeDraft`/`ResumeJob`, RBAC, logs) | Durable; logs pruned daily (`30 3 * * *` `Asia/Kolkata`, 60–180d) | Pooled `DATABASE_URL`; explicit `select` DTOs |
| **Google Drive** | Permanent uploaded files: photos, 60s intro videos, PDF resumes, certificates, achievements, study resources, hosted lecture videos | Durable | Server-only `driveFileId`; streamed via `/api/public/media/*` & `/api/student/*/media` |
| **Cloudflare R2** | Ephemeral cached copies of hosted Learning Hub lecture videos (`lesson-cache/*`) | Idle eviction (`6h`–`24h` when no active `VideoLease`) | Strictly scoped key prefix; short-lived presigned URLs (`600s`) |
| **In-Memory `TtlCache`** | Hot public directory/index, videos, moderation queue, search, skills, stats, role guard fallback | 60s+ or immediate clear via `prismaMutationHook` | Per-process bounded `maxEntries` |
| **Local Disk (`RESUME_PDF_DIR`)** | Temporary LaTeX compilation artifacts in dev/worker | Ephemeral per build | Never served directly |
| **`localStorage`** | `student_token`, `elite-theme`, React Query persisted caches (`elite_query_cache_v1`, `elite_admin_query_cache_v1`) | 24h max age (query cache); cleared on logout/401 | Anonymous mode persists only `['public', ...]` queries |
| **`httpOnly` Cookies** | `pc_student_session`, `pc_admin_session` | Session / JWT expiry | Inaccessible to browser JS (`httpOnly`) |
