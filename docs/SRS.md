# Software Requirements Specification (SRS)

**Project:** ELITE Self Introduction Portal (Department of Information Technology, SASI Institute of Technology & Engineering)  
**Version:** 2.0 (synced with live repository)  
**Status:** Active / Authoritative  
**Last Verified Against Code:** `backend/` (23 modules, 61 Prisma models, 41 enums, 35 migrations, 105 test files), `web/` (19 feature folders, 64 test files), `admin-client/` (17 feature folders, 28 test files)

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the complete functional, non-functional, interface, data, security, and operational requirements for the **ELITE Self Introduction Portal** as implemented in the repository. It serves as the single reference for developers, QA engineers, reviewers, faculty coordinators, and architects.

### 1.2 Scope
The portal is a unified monorepo platform consisting of:
- **`backend/`**: Modular Express 4 + TypeScript API backed by PostgreSQL (Prisma 5), serving both REST APIs and compiled frontend SPAs, plus a standalone background worker (`backend/src/worker.ts`) for LaTeX PDF resume compilation.
- **`web/`**: React 18 + Vite 6 + Tailwind CSS 3 student & public portal SPA, deployable either standalone (Vercel) or served by `backend/` at `/`.
- **`admin-client/`**: React 18 + Vite 6 + Tailwind CSS 3 administrative & reviewer portal SPA, built into `backend/public/admin` and served at `/admin`.
- **`shared/`**: Single-source-of-truth design tokens (`tokens.mjs` → `tokens.css` & `tailwind-preset.mjs`).
- **`tools/`**: Automated verification and build scripts (`build-tokens.mjs`, `check-contrast.mjs`, `check-utilities.mjs`, `check-bundle-size.mjs`, `check-migrations.mjs`, `build-icons.py`).

### 1.3 Definitions, Acronyms, and Abbreviations
| Term | Definition |
|---|---|
| **DTO** | Data Transfer Object — explicit response shape that strips internal/raw storage IDs |
| **E2E** | End-to-End testing (Playwright smoke tests) |
| **ETag** | HTTP entity tag used for conditional `304 Not Modified` caching (`buildMediaVersionToken`) |
| **FR / NFR** | Functional Requirement / Non-Functional Requirement |
| **IdP** | Identity Provider (Google Workspace SSO restricted to `GOOGLE_SSO_HD`, default `sasi.ac.in`) |
| **Lease** | Ephemeral multi-tab `VideoLease` record keyed on `(studentId, lessonId, clientTabId)` preventing premature R2 eviction |
| **PKCE** | Proof Key for Code Exchange (used for GitHub OAuth `GithubOAuthState`) |
| **R2** | Cloudflare R2 S3-compatible object storage used for ephemeral Learning Hub video caching |
| **RBAC** | Role-Based Access Control (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`) |
| **SPA** | Single-Page Application |
| **SSO** | Single Sign-On |
| **SRS** | Software Requirements Specification |
| **WCAG AA** | Web Content Accessibility Guidelines Level AA contrast and accessibility standard |

### 1.4 References
- [System Architecture](./system-architecture.md)
- [Backend Architecture](./architecture/backend.md)
- [Frontend Architecture](./architecture/frontend.md)
- [Database Architecture](./architecture/database.md)
- [API and Data Contracts](./api-and-data.md)
- [UI Diagrams & Flowcharts](./ui-and-flows.md)
- [Connections & Integrations](./connections-and-integrations.md)
- [Security](./security.md)
- [Operations](./operations.md)
- [Testing](./testing.md)

---

## 2. Overall Description

### 2.1 Product Perspective
```mermaid
flowchart LR
  Public["Public Visitors / Recruiters"] -->|Browse Directory, Profiles, Events, Resumes, Videos| Web["web/ SPA"]
  Student["Authenticated Students (sasi.ac.in)"] -->|SSO, Onboarding, Portfolio, Resume, Teams, Learning, Sync| Web
  Reviewer["ADMIN / SUPER_ADMIN / EVENT_MANAGER / MODERATOR / TEACHER"] -->|Cookie Auth, RBAC Guarded Workspace| Admin["admin-client/ SPA"]
  Web -->|"REST /api (Bearer + httpOnly cookie)"| API["backend/ Express API"]
  Admin -->|"REST /admin/api (httpOnly cookie)"| API
  API --> DB[("PostgreSQL (Prisma 5, 61 models)")]
  Worker["backend/src/worker.ts"] -->|"FOR UPDATE SKIP LOCKED"| DB
  API --> External["Google Drive | Cloudflare R2 | Brevo/Resend | GitHub | CodeChef | LeetCode | YouTube"]
```

### 2.2 User Classes & Role Matrix (RBAC)
Enforced identically on backend (`backend/src/middleware/adminRoleGuard.ts`) and admin frontend (`admin-client/src/shared/lib/roles.ts`). Unknown roles fail closed.

| Role | Default Landing | Permitted Admin Tabs / Capabilities | Backend Guard |
|---|---|---|---|
| **Public Visitor** | `/` | Public home, directory (`/students`), public profile (`/students/:rollNo`), sandboxed resume (`/students/:rollNo/resume`), public events (`/events`, `/events/:id`), approved intro videos | None (public routes only) |
| **Student** | `/dashboard` | Google Workspace SSO, Live Intro Studio onboarding, profile/skills/photo, portfolio CRUD, GitHub/CodeChef/LeetCode sync, Resume Builder, intro video, events/registrations, teams, voting, notifications, resources, Learning Hub, portal search | `requireStudentAuth` |
| **`TEACHER`** | `/admin/home` | Scoped reviewer shell (`home`, `moderation`, `submissions`, `students`). Can review, rate, request changes, approve/reject/hide moderation items & submissions, view roster/stats. Blocked from events, voting, emails, storage, resources, learning, integrations, exports, deletions, settings, roles | `requireModeratorAccess` / blocked by `requireFullAdmin` |
| **`MODERATOR`** | `/admin/home` | Scoped reviewer shell (`home`, `moderation`, `submissions`, `students`). Full moderation review actions and student roster viewing | `requireModeratorAccess` / `requireFullAdmin` |
| **`EVENT_MANAGER`** | `/admin/home` | Scoped shell (`home`, `students`, `events`, `event-registrations`, `teams`, `voting`, `voting-results`, `communications`, `analytics`, `exports`) | `requireEventAccess` / `requireFullAdmin` |
| **`ADMIN`** | `/admin/dashboard` | Full portal operations except `storage`, `roles`, `audit-logs`, `settings` (`dashboard`, `moderation`, `submissions`, `students`, `github`, `codechef`, `leetcode`, `learning`, `resources`, `events`, `event-registrations`, `teams`, `voting`, `voting-results`, `communications`, `email-automation`, `email-history`, `analytics`, `exports`, `resume-jobs`) | `requireCoreAdmin` |
| **`SUPER_ADMIN`** | `/admin/dashboard` | Full unrestricted access including `storage`, `roles` (RBAC CRUD & admin user management), `audit-logs`, `settings`, academic-year promotion | `requireSuperAdmin` |

### 2.3 Operating Environment
- **Runtime:** Node.js (see `.nvmrc`), Express 4, TypeScript, Prisma 5, PostgreSQL (pooled `DATABASE_URL` + direct `DIRECT_URL`).
- **Clients:** Modern evergreen desktop & mobile browsers (`375px` to `1440px+`), Light & Dark modes.
- **Hosting:** Render/Railway-compatible Express server (`render.yaml`) with optional standalone `web/` Vercel deployment (`vercel.json`, `web/vercel.json`) and dedicated TeX Live Docker background worker (`backend/src/worker.ts`).

### 2.4 Design & Implementation Constraints
- **Layer direction:** Backend `route → controller → service → repository → Prisma`. Frontend `page → component → hook → API client → shared`.
- **Frozen domain:** `backend/src/modules/portfolio/` and `web/src/features/portfolio/` are protected against general refactors; only targeted security/feature fixes are made there.
- **Flat solid design system:** Zero CSS gradients anywhere (`linear-gradient`, `radial-gradient`, `bg-gradient-*`); semantic tokens from `shared/tokens.mjs`.
- **Bundle budget:** `web/dist` initial JS gzip enforced by `tools/check-bundle-size.mjs`.
- **Immutable migrations:** `tools/check-migrations.mjs` blocks edits/deletes of merged migrations and forbids `CONCURRENTLY` inside Prisma transactions.

---

## 3. Functional Requirements

### FR-01: Authentication, SSO & Session Management
- **FR-01.1:** Students sign in via Google Workspace SSO (`GET /api/student/google/authorize` → `GET /api/student/google/callback`), restricted to `GOOGLE_SSO_HD` (`sasi.ac.in`).
- **FR-01.2:** `isAllowedRedirectUrl` strictly validates `return_to` origins (no loopback in production, no credentials/backslashes/dot-segments) and paths (`/login` or `/events/:id`).
- **FR-01.3:** OAuth callback signs a session JWT, sets the `pc_student_session` httpOnly cookie, and redirects with `#token=` in the URL hash fragment (never `?token=` in server logs or `Referer`).
- **FR-01.4:** Multi-tab `storage` listener synchronizes logout and user switches across tabs, purging private React Query caches and `elite:completion:*` keys on user change.
- **FR-01.5:** Admins/teachers authenticate via `POST /admin/login` using httpOnly cookie `ADMIN_SESSION_COOKIE_NAME` (`pc_admin_session`), inspected via `GET /admin/me`, cleared via `POST /admin/logout`.
- **FR-01.6:** `adminRoleGuard.ts` verifies the live DB `AdminUser.role` (with 60s `TtlCache` invalidated on `AdminUser` mutation) so demotions/deletions take effect immediately.
- **Code:** `modules/auth/`, `middleware/studentAuth.ts`, `middleware/auth.ts`, `middleware/adminRoleGuard.ts`, `web/src/context/SessionContext.tsx`, `admin-client/src/context/AuthContext.tsx`.

### FR-02: Public Directory, Showcase Profiles & Media Streaming
- **FR-02.1:** Unauthenticated visitors browse published student directory (`/students`), compact ETag-cached student index (`/api/public/students/index`), random spotlight (`/random`, years 2–3), skills, and public events.
- **FR-02.2:** Public profile pages (`/students/:rollNo`) display approved bio, verified GitHub/CodeChef/LeetCode evidence, projects, achievements, certificates, intro video, and resume link.
- **FR-02.3:** Public resume viewer (`/students/:rollNo/resume`) renders resumes in a sandboxed iframe (`sandbox="allow-same-origin"`, `referrerPolicy="no-referrer"`).
- **FR-02.4:** All public and owner-preview media stream via opaque app-owned routes (`/api/public/media/:type/:fileId`, `/api/public/videos/stream/:id`, `/api/student/.../media`) with SHA-256 `buildMediaVersionToken` ETags, `SAFE_INLINE_MIMES` enforcement, `X-Content-Type-Options: nosniff`, and HTTP `206` byte-range support. Raw Drive IDs and R2 keys never leave the server.
- **Code:** `modules/public/`, `modules/search/`, `web/src/features/directory/`, `web/src/features/public-profile/`.

### FR-03: Guided Onboarding (Live Intro Studio)
- **FR-03.1:** First-time students step through a guided multi-act onboarding studio (`/onboarding`) with progress persisted on `Student` (`onboardingStatus`, `onboardingStep`, `focusIntent`).
- **FR-03.2:** Supports resume text/PDF extraction (`POST /api/student/onboarding/resume-extract`), draft application (`POST /onboarding/apply-draft`), completion (`POST /onboarding/complete`), and dismissal (`POST /onboarding/dismiss`).
- **FR-03.3:** Features a reactive Spark mascot (`MascotCompanion` + GSAP MorphSVG + eye tracking) respecting `prefers-reduced-motion`.
- **Code:** `modules/students/`, `web/src/features/onboarding/`.

### FR-04: Student Profile, Skills & Change Requests
- **FR-04.1:** Students view/update profile details (`GET|PUT /api/student/profile`), profile photo (`POST|DELETE /photo`, owner-preview `/photo/media`), and curated skills (`GET|PUT /skills`).
- **FR-04.2:** Protected/identity fields require a formal `ChangeRequest` (`POST /change-request`, `GET /change-requests`) reviewed by moderators/admins.
- **FR-04.3:** Profile images undergo magic-byte sniffing and `sharp` metadata decoding (`validation.service.ts`).
- **Code:** `modules/students/`, `web/src/features/profile/`.

### FR-05: Portfolio (Projects, Achievements, Certificates) *(Frozen Boundary)*
- **FR-05.1:** Students manage Projects, Achievements, and Certificates under `/api/student/portfolio`.
- **FR-05.2:** Projects optionally link to synced GitHub repositories (`githubRepoId`) and teams (`teamId`, validated for membership).
- **FR-05.3:** Proof files are magic-byte validated (PDF or JPG/PNG/WebP only; HTML/SVG/polyglots rejected) and previewable by owners via `/achievements/:id/media` and `/certificates/:id/media`.
- **FR-05.4:** External links are sanitized with `assertSafeLink` (backend) and `safeUrl()` (frontend).
- **Code:** `modules/portfolio/`, `web/src/features/portfolio/`.

### FR-06: Self-Introduction Video & Legacy Submission
- **FR-06.1:** Students upload/delete 60s intro videos (capped by effective DB/env limit via `limits.service.ts`, default `25 MB`, hard cap `MAX_VIDEO_SIZE_HARD_CAP_MB`), supporting direct/chunked upload sessions (`/submission/video-session`, `/complete`, `/stream`).
- **FR-06.2:** Visibility toggle (`PATCH /submission/video-visibility`) lets students control public listing after approval.
- **FR-06.3:** Owner playback uses short-lived HMAC-signed playback tickets (`POST /submission/media/video-ticket` → 60s TTL, `submission:video:read` scope → `GET /submission/media/video?ticket=...`) so JWTs are never placed in `<video src>` query strings.
- **FR-06.4:** Legacy public submission form (`POST /api/submissions`) remains supported with rate limiting and magic-byte validation.
- **Code:** `modules/students/`, `modules/media/`, `web/src/features/video/`.

### FR-07: Resume Builder (LaTeX Worker) & Direct PDF Upload
- **FR-07.1:** Direct PDF upload/download/delete (`GET|POST|DELETE /api/student/resume`, owner-preview `/resume/media`, 10 MB `%PDF` check).
- **FR-07.2:** 8-step Resume Builder (`GET /api/student/resume/prefill`, `GET|POST /draft`) prefills details from the live profile, portfolio, GitHub, and CodeChef data.
- **FR-07.3:** Compilation requests (`POST /jobs`) are daily rate-limited (`RESUME_RATE_LIMIT_DAY`, default `5`) with soft queue cap (`RESUME_QUEUE_CAP`, default `50`).
- **FR-07.4:** Standalone worker (`backend/src/worker.ts` → `jobs/resumeWorker.ts`) polls every `RESUME_WORKER_POLL_INTERVAL_MS` (`2000ms`), claims jobs with `SELECT ... FOR UPDATE SKIP LOCKED`, compiles with `latexmk` (`RESUME_LATEX_TIMEOUT_SEC`, default `60s`), retries with backoff (`30,120,600s`), and stores finished PDFs.
- **FR-07.5:** Students adopt (`POST /jobs/:id/adopt`) or discard (`POST /jobs/:id/discard`) compiled PDFs. Admins monitor jobs via `GET /admin/api/resume/jobs`.
- **Code:** `modules/resume/`, `jobs/resumeWorker.ts`, `worker.ts`, `web/src/features/resume/`, `admin-client/src/features/resumes/`.

### FR-08: GitHub Portfolio Integration
- **FR-08.1:** Students connect GitHub via PKCE OAuth (`POST /api/student/github/connect`, `GET /callback`, state persisted in `GithubOAuthState`). The user OAuth token is discarded after identity read; syncing uses server-side `GITHUB_API_TOKEN` with `GITHUB_RATE_RESERVE` protection.
- **FR-08.2:** Sync is cooldown- and daily-cap-guarded (`GITHUB_SYNC_COOLDOWN_MIN=15`, `GITHUB_SYNC_DAILY_CAP=5`) and also triggered by cron/internal tick (`POST /api/internal/github-sync-tick`).
- **FR-08.3:** Supports top-5 repository showcase (`showcaseRank`), README excerpts (`/repos/:id/readme`), derived skills (`SkillSourceMap`, `GithubStudentSkill`), reminder snoozing, and admin overview/resync/logs.
- **Code:** `modules/github/`, `jobs/githubSyncScheduler.ts`, `web/src/features/github/`, `admin-client/src/features/github/`.

### FR-09: CodeChef Competitive Programming Integration
- **FR-09.1:** Feature-gated by `FEATURE_CODECHEF` (default `true`; returns 404 when `false`).
- **FR-09.2:** Students link/unlink handles, toggle visibility, trigger cooldown/cap-guarded sync (`CODECHEF_SYNC_COOLDOWN_MIN=15`, `CODECHEF_SYNC_DAILY_CAP=10`), and view ratings, heatmaps, and contest tables.
- **FR-09.3:** Admins view leaderboards, verify/unlink accounts, trigger resyncs, inspect stats, and export reports.
- **FR-09.4:** Background sync runs via `jobs/codechefSyncScheduler.ts` and `POST /api/internal/codechef-sync-tick`.
- **Code:** `modules/codechef/`, `infrastructure/codechef.client.ts`, `jobs/codechefSyncScheduler.ts`, `web/src/features/codechef/`, `admin-client/src/features/codechef/`.

### FR-10: LeetCode Integration
- **FR-10.1:** Authenticated students fetch their linked LeetCode profile (`GET /api/student/leetcode/me`), browse leaderboard (`GET /leaderboard?limit=50`), or lookup a validated handle (`GET /profile/:username`, alphanumeric/`_`/`-`, max 40 chars).
- **FR-10.2:** Cached profile data is stored in `LeetCodeAccount` and `LeetCodeProfileData`.
- **FR-10.3:** Admins view leaderboard (`GET /admin/api/leetcode/leaderboard`), inspect student detail (`GET /students/:studentId`), and trigger resync (`POST /students/:studentId/resync`).
- **Code:** `modules/leetcode/`, `web/src/features/leetcode/`, `admin-client/src/features/leetcode/`.

### FR-11: Learning Hub (Courses, Lessons, Quizzes, Transcripts)
- **FR-11.1:** Feature-gated by `FEATURE_LEARNINGHUB` (default `true`; returns 404 when `false`).
- **FR-11.2:** Supports structured `Course` → `Lesson` (`YOUTUBE`, `LINK`, `NOTES`, `QUIZ`, `VIDEO`) → `CourseTarget` audience targeting, `Enrollment`, and `LessonProgress`.
- **FR-11.3:** Quizzes support `QuizQuestion`, `QuizOption`, `QuizAttempt`, timed/attempt workflows, and configurable answer visibility (`QuizShowAnswers`).
- **FR-11.4:** Admins manage course CRUD, Drive folder binding, chunked direct Drive video uploads (`/courses/:id/videos/{session,complete,stream}`), pre-warming (`/courses/:id/prewarm`), quiz authoring, enrollments, and progress reports.
- **FR-11.5:** Lesson markdown notes are sanitized via `react-markdown` + `remark-gfm` + `rehype-sanitize`.
- **Code:** `modules/learning-home/`, `modules/learning-courses/`, `modules/learning-progress/`, `modules/learning-quizzes/`, `modules/learning-reports/`, `jobs/quizReminder.job.ts`, `web/src/features/learning/`, `admin-client/src/features/learning/`.

### FR-12: Ephemeral Cloudflare R2 Video Cache & Multi-Tab Leases
- **FR-12.1:** Feature-gated by `FEATURE_VIDEO_CACHE` (default `false`; requires R2 env vars when `true`).
- **FR-12.2:** On-demand single-flight copy from Google Drive to Cloudflare R2 (`lesson-cache/` key prefix) tracked by `VideoCache` (`COPYING`, `READY`, `FAILED`).
- **FR-12.3:** Active viewers hold tab-scoped `VideoLease` rows keyed on `@@unique([studentId, lessonId, clientTabId])`, renewed via `/lessons/:id/playback/heartbeat` (`VIDEO_LEASE_TTL_SEC=180`).
- **FR-12.4:** On `pagehide`/`beforeunload`, clients send `fetch(..., { keepalive: true, headers: { Authorization: Bearer ... } })` to `/lessons/:id/playback/release` to release leases cleanly without query-string tokens.
- **FR-12.5:** Supports next-lesson pre-warming (`/lessons/:id/prewarm`, 30/min limiter), idle eviction (`POST /api/internal/video-cache/evict`), and admin health/retry/purge controls (`/admin/api/video-cache*`, `/api/admin/video-cache*`).
- **Code:** `modules/video-cache/`, `infrastructure/r2.ts`, `docs/runbooks/video-cache.md`.

### FR-13: Study Resources Library
- **FR-13.1:** Semester- and course-gated study materials (`Resource`, `/api/student/resources`).
- **FR-13.2:** Admins upload/create/update/delete resources under `/admin/api/resources` with magic-byte and text-preamble validation (`looksLikeText` rejects HTML/SVG/XML/NUL in `.txt`/`.md`).
- **Code:** `modules/resources/`, `web/src/features/resources/`, `admin-client/src/features/resources/`.

### FR-14: Events & Dynamic Registrations
- **FR-14.1:** Admins create/manage events with status (`EventStatus`), deadlines, capacity, eligibility, and dynamic `RegistrationFormField` schemas.
- **FR-14.2:** Public users view open/closed public events (`/api/public/events`). Signed-in students register (`POST /api/student/events/:id/register`), attach teams, submit `RegistrationAnswer` records, and cancel registrations.
- **FR-14.3:** Admins inspect registrations, manage rosters, and export CSV/Excel sheets (blocked for `TEACHER`).
- **Code:** `modules/events/`, `web/src/features/events/`, `admin-client/src/features/registrations/`.

### FR-15: Teams (Standalone & Event-Linked)
- **FR-15.1:** Students create standalone (`eventId = null`) or event-linked teams (default `minMembers=2`, `maxMembers=6`).
- **FR-15.2:** Double-submit-guarded invitations (`TeamInvitation`), accept/decline workflows, member removal, and leave actions.
- **FR-15.3:** Portfolio projects can be linked to teams (`Project.teamId`).
- **Code:** `modules/students/` (interactions router), `web/src/features/teams/`, `admin-client/src/features/registrations/`.

### FR-16: Transactional Voting Campaigns
- **FR-16.1:** Admins create `VotingCampaign` records with `VotingCandidate` lists and `VotingRule` settings.
- **FR-16.2:** Signed-in students cast votes via `POST /api/student/voting/:id/vote` enforced transactionally with database-level uniqueness so one student cannot double-vote.
- **FR-16.3:** Admins inspect live voting status and results under `/admin/voting` and `/admin/voting-results`.
- **Code:** `modules/voting/`, `web/src/features/voting/`, `admin-client/src/features/events/`.

### FR-17: Notifications, Announcements & Email Automation
- **FR-17.1:** In-app `Notification` feed with unread count badge, mark-read/read-all, and deletion.
- **FR-17.2:** Scheduled `Announcement` publishing (`jobs/announcementScheduler.ts`).
- **FR-17.3:** Transactional & automated email (`EmailTemplate`, `EmailAutomation`, `EmailAutomationRun`, `EmailLog`) dispatched via `modules/email/email.adapter.ts`: **Brevo HTTP v3 API** primary, **Resend SDK** fallback.
- **Code:** `modules/announcements/`, `modules/email/`, `jobs/announcementScheduler.ts`, `web/src/features/notifications/`, `admin-client/src/features/announcements/`, `admin-client/src/features/email-automation/`.

### FR-18: Portal-Wide Search
- **FR-18.1:** Authenticated portal search (`GET /api/student/search`) guarded by `searchRateLimiter` (60 req/min) and cached via `TtlCache` invalidated on model mutations.
- **Code:** `modules/search/`.

### FR-19: Moderation, Audit Logs, Storage & Academic Year Promotion
- **FR-19.1:** Unified moderation queues for submissions, intro videos, resumes, projects, achievements, certificates, and change requests with approve/reject/hide/request-changes actions.
- **FR-19.2:** Comprehensive `ActivityLog` audit trail with CSV/Excel export (`SUPER_ADMIN`).
- **FR-19.3:** Google Drive storage inspection, cache clearing, and viewer-permission sweeping (`SYNC_DRIVE_PERMISSIONS`).
- **FR-19.4:** Academic year promotion (`POST /admin/api/academic-year/promote`).
- **FR-19.5:** Daily retention cleanup (`jobs/retentionJob.ts`, `30 3 * * *` `Asia/Kolkata`, batch size 1000, 14-day minimum) pruning read notifications (60d), all notifications (180d), activity logs (90d), GitHub sync logs (60d), and email logs (60d).
- **Code:** `modules/moderation/`, `modules/admin/`, `jobs/retentionJob.ts`, `admin-client/src/features/moderation/`, `admin-client/src/features/activity-log/`, `admin-client/src/features/storage/`.

### FR-20: Sub-Admin Portal Surface (`web/src/features/sub-admin/`)
- **FR-20.1:** Dedicated route `/sub-admin` inside `web/` provides a lightweight sub-admin login/review/analytics/announcements/voting/heatmap experience (`SubAdminPortalPage.tsx`) styled with `StudentThemeProvider`.
- **Code:** `web/src/features/sub-admin/`.

---

## 4. Non-Functional Requirements

| ID | Category | Requirement | Verification |
|---|---|---|---|
| **NFR-01** | Performance | Web initial JS gzip bundle stays within budget; public routes never load authenticated chunks; level-1 compression skips `video/*`. | `node tools/check-bundle-size.mjs web/dist`, route lazy-splitting |
| **NFR-02** | Scalability & DB Safety | Pooled `DATABASE_URL` (`DB_CONNECTION_LIMIT=5` default), `TtlCache` single-flight `wrap()` deduplication, automatic mutation-hook invalidation, ETag 304 responses. | `utils/ttlCache.ts`, `infrastructure/prismaMutationHook.ts` |
| **NFR-03** | Security | Helmet CSP (`frame-ancestors 'none'`), `X-Frame-Options: DENY`, `nosniff`, strict CORS allowlist (no loopback in prod), `#token=` OAuth hash, HMAC video tickets, magic-byte file sniffing, `safeUrl()`, zero raw Drive/R2 IDs in DTOs, rate limiting on `/api`, `/admin/api`, auth, search, submissions, prewarm. | `server.ts`, `services/validation.service.ts`, `docs/security.md` |
| **NFR-04** | Accessibility | WCAG AA contrast in Light & Dark modes, `44px+` mobile touch targets, `aria-label` enforced on icon-only buttons, focus restoration in modals, Cancel focused first in confirm dialogs, `<MotionConfig reducedMotion="user">`. | `npm run check:contrast`, `npm run check:utilities`, `Button.tsx`, `Modal.tsx` |
| **NFR-05** | Reliability | `installProcessGuards()`, `/health` (liveness) and `/ready` (DB + Drive readiness), Prisma `P2024`/pool errors mapped to `503` with `Retry-After`, central `errorHandler` with `requestId` correlation. | `infrastructure/health.ts`, `middleware/errorHandler.ts` |
| **NFR-06** | Maintainability | Strict TypeScript, ESLint, dependency-cruiser layer checks (`.dependency-cruiser.cjs`), file cohesion & size limits, single error model (`AppError`). | `npx tsc --noEmit`, `npm run lint`, `.dependency-cruiser.cjs` |
| **NFR-07** | Compatibility | Additive API changes within a release; expand/switch/contract DB migrations enforced by CI. | `tools/check-migrations.mjs` |
| **NFR-08** | Observability | Structured logger with `X-Request-Id` on every request/error, `Server-Timing` metrics on cached reads, slow query logging (`SLOW_QUERY_THRESHOLD_MS=500`). | `middleware/requestId.ts`, `infrastructure/dbTiming.ts` |
| **NFR-09** | Privacy | Zero real student data, credentials, or spreadsheets in source, logs, tests, fixtures, or docs. Synthetic data only. | PR review & `.gitignore` |
| **NFR-10** | Visual Consistency | Flat solid fills only (zero CSS gradients), pinned ELITE Red (`#E11D48` / `--brand`) across Light & Dark themes, regenerated tokens from `shared/tokens.mjs`. | `npm run tokens:check`, `npm run check:utilities` |

---

## 5. External Interface Requirements

### 5.1 User Interfaces
Full screen maps, wireframes, shell layouts, and navigation flowcharts are documented in [ui-and-flows.md](./ui-and-flows.md).

### 5.2 Software & External Service Interfaces
| Service | Direction | Adapter / Client | Auth Mechanism | Purpose |
|---|---|---|---|---|
| PostgreSQL | Read/Write | `infrastructure/prisma.ts` | `DATABASE_URL` / `DIRECT_URL` | Primary relational store (61 models) |
| Google Workspace SSO | Outbound/Callback | `modules/auth/` | `GOOGLE_SSO_CLIENT_ID` / `SECRET` + `GOOGLE_SSO_HD` | Student domain login |
| Google Drive API | Read/Write | `modules/media/drive/` | OAuth 2.0 refresh token (fallback: Service Account) | Permanent file/video/course storage |
| Cloudflare R2 (S3 API) | Read/Write | `infrastructure/r2.ts` | `R2_ACCOUNT_ID` / `ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Ephemeral Learning Hub video cache (`lesson-cache/`) |
| Brevo HTTP v3 API | Outbound | `modules/email/email.adapter.ts` | `BREVO_API_KEY` | Primary transactional/automated email |
| Resend API | Outbound | `modules/email/email.adapter.ts` | `RESEND_API_KEY`, `RESEND_FROM` | Fallback email provider |
| GitHub REST API | Outbound/Callback | `modules/github/` | PKCE OAuth (`GITHUB_OAUTH_*`) + server `GITHUB_API_TOKEN` | Identity link, repo/language sync, README excerpts |
| CodeChef Stats API | Outbound | `infrastructure/codechef.client.ts` | `CODECHEF_STATS_BASE_URL` | Rating, heatmap, contest history |
| LeetCode GraphQL API | Outbound | `modules/leetcode/leetcode.client.ts` | Public GraphQL lookup | Solved counts, contest/profile telemetry |
| YouTube Embed | Client iframe | `frameSrc` CSP | `https://www.youtube-nocookie.com` | External Learning Hub lecture playback |

Complete connection topology and sequence diagrams are documented in [connections-and-integrations.md](./connections-and-integrations.md).

---

## 6. Requirements Traceability Matrix

| Requirement | Backend Module(s) | Web Feature(s) | Admin Feature(s) | Key Prisma Model(s) |
|---|---|---|---|---|
| FR-01 Auth/SSO/RBAC | `auth` | `auth` | `roles` | `Student`, `AdminUser`, `Role`, `RolePermission`, `RoleAssignment` |
| FR-02 Public Showcase | `public`, `search` | `directory`, `public-profile` | — | `Student`, `StudentProfile`, `IntroVideo`, `Resume` |
| FR-03 Onboarding Studio | `students` | `onboarding` | — | `Student`, `Skill`, `StudentSkill` |
| FR-04 Profile & Skills | `students` | `profile` | `students` | `StudentProfile`, `StudentSkill`, `SkillRequest`, `ChangeRequest` |
| FR-05 Portfolio | `portfolio` *(frozen)* | `portfolio` *(frozen)* | `moderation` | `Project`, `Achievement`, `AchievementCategory`, `Certificate` |
| FR-06 Intro Video | `students`, `media` | `video` | `moderation` | `Submission`, `IntroVideo` |
| FR-07 Resume Builder | `resume`, `worker.ts` | `resume` | `resumes` | `Resume`, `ResumeDraft`, `ResumeJob` |
| FR-08 GitHub Sync | `github` | `github` | `github` | `GithubAccount`, `GithubRepo`, `SkillSourceMap`, `GithubStudentSkill`, `GithubSyncLog`, `GithubOAuthState` |
| FR-09 CodeChef Sync | `codechef` | `codechef` | `codechef` | `CodeChefAccount`, `CodeChefProfileData`, `CodeChefSyncLog` |
| FR-10 LeetCode | `leetcode` | `leetcode` | `leetcode` | `LeetCodeAccount`, `LeetCodeProfileData` |
| FR-11 Learning Hub | `learning-home`, `learning-courses`, `learning-progress`, `learning-quizzes`, `learning-reports` | `learning` | `learning` | `Course`, `Lesson`, `CourseTarget`, `Enrollment`, `LessonProgress`, `Quiz`, `QuizQuestion`, `QuizOption`, `QuizAttempt` |
| FR-12 Video Cache | `video-cache` | `learning` | `storage` | `VideoCache`, `VideoLease` |
| FR-13 Resources | `resources` | `resources` | `resources` | `Resource` |
| FR-14 Events & Regs | `events` | `events` | `events`, `registrations` | `Event`, `RegistrationFormField`, `EventRegistration`, `RegistrationAnswer` |
| FR-15 Teams | `students` (interactions) | `teams` | `registrations` | `Team`, `TeamMember`, `TeamInvitation` |
| FR-16 Voting | `voting` | `voting` | `events` | `VotingCampaign`, `VotingCandidate`, `Vote` |
| FR-17 Comms & Email | `announcements`, `email` | `notifications` | `announcements`, `email-automation` | `Notification`, `Announcement`, `EmailTemplate`, `EmailAutomation`, `EmailAutomationRun`, `EmailLog` |
| FR-18 Search | `search` | shared UI | — | cross-domain projections |
| FR-19 Ops & Audit | `moderation`, `admin` | — | `moderation`, `activity-log`, `analytics`, `storage`, `settings` | `ActivityLog`, `PortalSettings`, `DriveFolderCache` |
| FR-20 Sub-Admin UI | `admin`, `auth` | `sub-admin` | — | `AdminUser`, `Role`, `RoleAssignment` |
