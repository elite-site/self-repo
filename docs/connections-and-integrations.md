# Connections, Data Flows & Integrations

This document details every internal and external connection in the ELITE Self Introduction Portal, including protocol boundaries, sequence diagrams, cache invalidation wiring, background jobs, and environment variables.

---

## 1. System Topology Diagram

```mermaid
flowchart TB
  subgraph Clients["Frontend SPAs"]
    WEB["web/ (Student & Public)<br/>React 18 + Vite 6"]
    ADM["admin-client/ (Admin & Teacher)<br/>React 18 + Vite 6"]
  end

  subgraph Backend["backend/ (Express 4 + TS)"]
    API["server.ts<br/>HTTP API + Static SPA Host"]
    CRON["In-Process node-cron Jobs<br/>Announcements | GitHub | CodeChef | Quiz | Retention"]
    WORKER["worker.ts<br/>Standalone TeX Live Resume Worker"]
    CACHE["In-Memory TtlCache<br/>Single-flight wrap() + Mutation Hook"]
  end

  subgraph Data["Persistence & Storage"]
    PG[("PostgreSQL (Prisma 5)<br/>61 models, 41 enums")]
    DRIVE["Google Drive API<br/>Permanent Files & Videos"]
    R2["Cloudflare R2 (S3 API)<br/>Ephemeral lesson-cache/"]
  end

  subgraph External["External APIs & Providers"]
    GSSO["Google Workspace SSO<br/>(hd=sasi.ac.in)"]
    GH["GitHub REST & OAuth PKCE"]
    CC["CodeChef Stats API"]
    LC["LeetCode GraphQL API"]
    BREVO["Brevo HTTP v3 API (Primary)"]
    RESEND["Resend SDK (Fallback)"]
    YT["YouTube No-Cookie Embed"]
    GHA["GitHub Actions<br/>Internal Cron Triggers"]
  end

  WEB -->|"REST /api<br/>Bearer + pc_student_session"| API
  ADM -->|"REST /admin/api<br/>pc_admin_session httpOnly"| API
  GHA -->|"POST /api/internal/*<br/>x-internal-secret"| API
  API --> CACHE
  API --> PG
  CRON --> API
  WORKER -->|"SELECT ... FOR UPDATE SKIP LOCKED"| PG
  WORKER --> DRIVE
  API --> GSSO
  API --> DRIVE
  API --> R2
  API --> GH
  API --> CC
  API --> LC
  API --> BREVO
  BREVO -.->|"Fallback on unset/error"| RESEND
  WEB -.->|"iframe embed"| YT
```

---

## 2. Backend Module Dependency & Layer Map

Enforced by `.dependency-cruiser.cjs` and documented in [architecture/layers.md](./architecture/layers.md).

```mermaid
flowchart LR
  subgraph Entry["HTTP Layer"]
    S["server.ts"]
    MW["middleware/*"]
    R["*.routes.ts"]
    C["*.controller.ts"]
  end

  subgraph Core["Domain Layer"]
    SV["*.service.ts"]
    SH["services/*<br/>(validation, limits)"]
    J["jobs/*"]
  end

  subgraph Data["Persistence & Adapters"]
    RP["*.repository.ts"]
    PR["infrastructure/prisma.ts"]
    MH["infrastructure/prismaMutationHook.ts"]
    TC["utils/ttlCache.ts"]
    AD["adapters:<br/>drive | r2 | email | codechef | leetcode"]
  end

  S --> MW --> R --> C --> SV
  J --> SV
  SV --> SH
  SV --> RP
  SV --> AD
  RP --> PR
  PR -->|"notifyModelMutation"| MH
  MH -->|"clear()"| TC
  SV -->|"wrap(key, load)"| TC
```

### All 23 Backend Modules (`backend/src/modules/`)
`admin`, `announcements`, `auth`, `codechef`, `email`, `events`, `github`, `learning-courses`, `learning-home`, `learning-progress`, `learning-quizzes`, `learning-reports`, `leetcode`, `media`, `moderation`, `portfolio` *(frozen)*, `public`, `resources`, `resume`, `search`, `students`, `video-cache`, `voting`.

---

## 3. Sequence Diagrams

### 3.1 Google Workspace SSO (`#token=` Hash Fragment)
```mermaid
sequenceDiagram
  participant U as Student Browser
  participant W as web/ SPA
  participant B as backend/ (/api/student)
  participant G as Google OAuth 2.0
  participant DB as PostgreSQL

  U->>W: Click "Sign in with Google"
  W->>B: GET /api/student/google/authorize?return_to=/dashboard
  B->>B: Validate return_to (isAllowedRedirectUrl)<br/>Sign 10m state JWT
  B-->>U: 302 Redirect to Google Consent
  U->>G: Authenticate (@sasi.ac.in)
  G-->>B: GET /api/student/google/callback?code=...&state=...
  B->>B: Verify state JWT & exchange code for id_token
  B->>B: Enforce hd == GOOGLE_SSO_HD (sasi.ac.in)
  B->>DB: Upsert / Lookup Student
  B-->>U: Set pc_student_session httpOnly cookie<br/>302 Redirect /login#token=<JWT>
  W->>W: captureTokenFromUrl() reads #token=<br/>Stores localStorage.student_token<br/>history.replaceState clears hash
  W->>B: GET /api/student/me (Authorization: Bearer)
  B-->>W: 200 Student DTO + onboardingStatus
```

### 3.2 GitHub OAuth PKCE & Server-Token Sync
```mermaid
sequenceDiagram
  participant W as web/ SPA
  participant B as backend/ (/api/student/github)
  participant DB as PostgreSQL
  participant GH as GitHub API

  W->>B: POST /api/student/github/connect
  B->>B: Generate PKCE code_verifier & code_challenge
  B->>DB: Save GithubOAuthState (codeVerifier, returnTo)
  B-->>W: Return GitHub authorize URL
  W->>GH: User authorizes identity read
  GH-->>B: GET /api/student/github/callback?code=...&state=...
  B->>DB: Load & consume GithubOAuthState
  B->>GH: Exchange code + code_verifier for short-lived token
  B->>GH: Read GitHub username/id (discard user token!)
  B->>DB: Upsert GithubAccount
  W->>B: POST /api/student/github/sync
  B->>B: Check cooldown (15m) & daily cap (5/day)
  B->>GH: Fetch repos/languages using server GITHUB_API_TOKEN<br/>(respecting GITHUB_RATE_RESERVE=500)
  B->>DB: Upsert GithubRepo, GithubStudentSkill, GithubSyncLog
  B-->>W: 200 Sync Result
```

### 3.3 Safe Public & Owner-Preview Media Streaming
```mermaid
sequenceDiagram
  participant C as Client (web/ or admin-client/)
  participant B as backend/
  participant D as Google Drive API

  Note over C,B: Public Approved Media
  C->>B: GET /api/public/media/:type/:id?v=<sha256-16>
  B->>B: Check If-None-Match vs buildMediaVersionToken(driveId)
  alt ETag Match
    B-->>C: 304 Not Modified
  else Stream
    B->>D: Fetch stream (with optional HTTP Range header)
    B->>B: Enforce SAFE_INLINE_MIMES + X-Content-Type-Options: nosniff
    B-->>C: 200 / 206 Byte-Range Stream (no raw Drive ID exposed)
  end

  Note over C,B: Owner-Only Intro Video Playback
  C->>B: POST /api/student/submission/media/video-ticket (Bearer)
  B-->>C: { ticket: HMAC(60s, scope=submission:video:read) }
  C->>B: GET /api/student/submission/media/video?ticket=<ticket>
  B->>D: Stream private video
  B-->>C: 206 Video Stream (never puts JWT in URL)
```

### 3.4 Cloudflare R2 Video Cache, Leases & Next-Lesson Prewarm
```mermaid
sequenceDiagram
  participant W as web/ LessonPlayerPage
  participant B as backend/ (video-cache)
  participant DB as PostgreSQL
  participant D as Google Drive
  participant R2 as Cloudflare R2

  W->>B: POST /api/student/learning/lessons/:id/playback (clientTabId)
  B->>DB: Lookup VideoCache by driveFileId
  alt Cache Miss
    B->>DB: Insert VideoCache (COPYING) — single-flight lock
    B->>D: Download video stream
    B->>R2: Upload to lesson-cache/<key>
    B->>DB: Update VideoCache (READY, sizeBytes)
  end
  B->>DB: Upsert VideoLease (studentId, lessonId, clientTabId)
  B-->>W: Signed R2 URL (TTL=600s)

  loop Active Playback
    W->>B: POST /lessons/:id/playback/heartbeat
    B->>DB: Extend VideoLease.expiresAt (+180s)
  end

  par Pre-warm next lesson
    W->>B: POST /lessons/:nextId/prewarm (30/min limiter)
    B->>R2: Trigger idempotent background copy if missing
  end

  W->>B: pagehide → fetch(keepalive) POST /lessons/:id/playback/release
  B->>DB: Delete VideoLease

  Note over B,R2: Periodic Eviction
  B->>DB: POST /api/internal/video-cache/evict (x-internal-secret)
  B->>R2: Delete idle objects with zero active leases
```

### 3.5 Asynchronous LaTeX Resume Builder Worker
```mermaid
sequenceDiagram
  participant W as web/ ResumePage
  participant API as backend/ server.ts
  participant DB as PostgreSQL (ResumeJob)
  participant WK as backend/ worker.ts (TeX Live)
  participant D as Google Drive

  W->>API: POST /api/student/resume/jobs
  API->>DB: Check daily limit (5/day) & queue cap (50)
  API->>DB: Insert ResumeJob (status=QUEUED)
  API-->>W: 202 { jobId, status: QUEUED }

  loop Every 2000ms
    WK->>DB: SELECT ... FROM ResumeJob WHERE status='QUEUED'<br/>FOR UPDATE SKIP LOCKED
  end
  WK->>DB: Update status=RENDERING
  WK->>WK: Run latexmk (timeout 60s)
  alt Compile Success
    WK->>D: Upload compiled PDF
    WK->>DB: Update status=DONE, fileDriveId
  else Compile Failure
    WK->>DB: Schedule retry (backoff 30s, 120s, 600s) or FAILED
  end

  W->>API: GET /api/student/resume/jobs/:id
  API-->>W: { status: DONE }
  W->>API: POST /api/student/resume/jobs/:id/adopt
  API->>DB: Promote to public Resume record
```

### 3.6 Email Adapter Failover (Brevo → Resend)
```mermaid
flowchart LR
  Caller["Email Automation /<br/>Quiz Reminder /<br/>Resume Ready /<br/>Moderation Notice"] --> Adapter["modules/email/email.adapter.ts<br/>sendEmail()"]
  Adapter --> BrevoCheck{BREVO_API_KEY set?}
  BrevoCheck -->|Yes| Brevo["Brevo HTTP v3 API<br/>api.brevo.com/v3/smtp/email"]
  Brevo -->|2xx OK| Log["Write EmailLog (SENT)"]
  Brevo -->|Error| Fallback["Resend SDK Fallback"]
  BrevoCheck -->|No| Fallback
  Fallback -->|RESEND_API_KEY set| Resend["Resend HTTP API"]
  Resend -->|2xx OK| Log
  Resend -->|Error / Unset| Fail["Write EmailLog (FAILED)"]
```

---

## 4. Background Jobs & Internal Endpoints

| Job / Endpoint | File | Schedule / Trigger | Purpose |
|---|---|---|---|
| Announcement Scheduler | `jobs/announcementScheduler.ts` | `node-cron` (in-process) | Publishes scheduled `Announcement` rows |
| GitHub Sync Scheduler | `jobs/githubSyncScheduler.ts` | `node-cron` + `POST /api/internal/github-sync-tick` | Syncs linked GitHub accounts within rate limits |
| CodeChef Sync Scheduler | `jobs/codechefSyncScheduler.ts` | `node-cron` + `POST /api/internal/codechef-sync-tick` | Syncs CodeChef profiles when `FEATURE_CODECHEF=true` |
| Quiz Reminder Job | `jobs/quizReminder.job.ts` | `node-cron` (in-process) | Sends quiz reminder emails when `FEATURE_LEARNINGHUB=true` |
| Retention Job | `jobs/retentionJob.ts` | Daily `30 3 * * *` `Asia/Kolkata` | Prunes old notifications, activity/sync/email logs (batch 1000, min 14d) |
| Resume Worker | `worker.ts` → `jobs/resumeWorker.ts` | Standalone loop (2s poll) | Claims & compiles queued `ResumeJob` rows via `latexmk` |
| Video Cache Eviction | `POST /api/internal/video-cache/evict` | External cron (`x-internal-secret`) | Evicts idle unleased R2 video objects |

---

## 5. In-Process Cache & Automatic Invalidation Flow

```mermaid
flowchart LR
  Write["Repository Prisma Write<br/>(create / update / delete)"] --> Hook["prismaMutationHook.ts<br/>notifyModelMutation(model)"]
  Hook --> Listeners["Registered Listeners"]
  Listeners --> C1["Public Directory & Index Cache"]
  Listeners --> C2["Public Videos Cache"]
  Listeners --> C3["Moderation Queue Cache"]
  Listeners --> C4["GitHub / Search / Skills Cache"]
  Listeners --> C5["Notifications & Learning Cache"]
  Listeners --> C6["Admin Stats / Roster / Role Guard Cache"]
```

---

## 6. Environment Variable Connection Matrix (`backend/src/config/env.ts`)

| Group | Variables |
|---|---|
| **Server & CORS** | `PORT` (`5001`), `NODE_ENV`, `ALLOWED_ORIGINS` (alias `ALLOWED_ORIGIN`), `EVENT_YEAR`, `ACTIVE_EVENT_ID` |
| **Database** | `DATABASE_URL` (pooled, required in prod), `DIRECT_URL`, `DB_CONNECTION_LIMIT` (`5`), `SLOW_QUERY_THRESHOLD_MS` (`500`) |
| **Auth & Secrets** | `JWT_SECRET`, `STUDENT_JWT_SECRET`, `ADMIN_SESSION_COOKIE_NAME` (`pc_admin_session`), `ADMIN_DEFAULT_EMAIL`, `ADMIN_DEFAULT_PASSWORD`, `INTERNAL_SYNC_SECRET` |
| **Google Workspace SSO** | `GOOGLE_SSO_CLIENT_ID`, `GOOGLE_SSO_CLIENT_SECRET`, `GOOGLE_SSO_REDIRECT_URI`, `GOOGLE_SSO_HD` (`sasi.ac.in`), `STUDENT_APP_LOGIN_URL` |
| **Google Drive Storage** | `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`, `GOOGLE_DRIVE_ROOT_FOLDER_ID`, `SYNC_DRIVE_PERMISSIONS` |
| **Email** | `BREVO_API_KEY`, `RESEND_API_KEY`, `RESEND_FROM`, `EMAIL_FROM_ADDRESS`, `MAIL_FROM`, `MAIL_RATE_PER_MINUTE` (`30`), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` |
| **Upload Limits** | `MAX_IMAGE_SIZE_MB` (`10`), `MAX_AUDIO_SIZE_MB` (`10`), `MAX_VIDEO_SIZE_MB` (`25`), `MAX_VIDEO_SIZE_HARD_CAP_MB` (`100`) |
| **GitHub** | `FEATURE_GITHUB_PORTFOLIO` (`false`), `GITHUB_OAUTH_CLIENT_ID`, `GITHUB_OAUTH_CLIENT_SECRET`, `GITHUB_OAUTH_REDIRECT_URI`, `GITHUB_API_TOKEN`, `GITHUB_API_VERSION`, `GITHUB_RATE_RESERVE` (`500`), `GITHUB_SYNC_COOLDOWN_MIN` (`15`), `GITHUB_SYNC_DAILY_CAP` (`5`) |
| **CodeChef** | `FEATURE_CODECHEF` (`true`), `CODECHEF_STATS_BASE_URL`, `CODECHEF_SYNC_COOLDOWN_MIN` (`15`), `CODECHEF_SYNC_DAILY_CAP` (`10`) |
| **Learning Hub** | `FEATURE_LEARNINGHUB` (`true`) |
| **Cloudflare R2 Video Cache** | `FEATURE_VIDEO_CACHE` (`false`), `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ENDPOINT`, `R2_REGION` (`auto`), `VIDEO_CACHE_MAX_BYTES` (`9 GB`), `VIDEO_CACHE_IDLE_HOURS` (`6`), `VIDEO_CACHE_MAX_IDLE_HOURS` (`24`), `VIDEO_LEASE_TTL_SEC` (`180`), `VIDEO_URL_TTL_SEC` (`600`), `VIDEO_COPY_CONCURRENCY` (`2`), `VIDEO_MAX_FILE_MB` (`1024`) |
| **Resume Builder** | `RESUME_RATE_LIMIT_DAY` (`5`), `RESUME_QUEUE_CAP` (`50`), `RESUME_PDF_DIR` (`storage/resumes`), `RESUME_LATEX_TIMEOUT_SEC` (`60`), `RESUME_WORKER_POLL_INTERVAL_MS` (`2000`), `RESUME_RETRY_BACKOFF_SEC` (`30,120,600`) |
| **Operational Toggles** | `AUTO_MIGRATE_PENDING` (`false`), `ALLOW_INSECURE_DEFAULT_SECRETS` (emergency only) |

### Frontend Environment Variables
- **`web/`**: `VITE_API_BASE_URL`, `VITE_FEATURE_LEARNINGHUB` (`!== 'false'`), `VITE_FEATURE_CODECHEF` (`!== 'false'`).
- **`admin-client/`**: `VITE_FEATURE_CODECHEF` (`!== 'false'`), uses relative `/admin/api/...` paths.
