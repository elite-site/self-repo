# System architecture

The portal is a modular backend with two independently built single-page
frontends. One Express process serves the API and the compiled frontend assets;
nothing in the repository talks to a separate application server.

```mermaid
flowchart TB
  subgraph Clients
    W["web (React 18 + Vite 6)<br/>student and public portal"]
    A["admin-client (React 18 + Vite 6)<br/>admin portal"]
  end

  subgraph API["backend — Express 4 + TypeScript (one process)"]
    MW["middleware<br/>requestId, helmet/CSP, CORS, cookies,<br/>body limits, rate limits, auth, errorHandler"]
    R["routes → controllers<br/>parse request, shape response"]
    S["services<br/>business rules, orchestration, transactions"]
    RP["repositories<br/>all Prisma queries"]
    J["jobs<br/>node-cron schedulers"]
    MW --> R --> S --> RP
    J --> S
  end

  DB[("Postgres via Prisma<br/>pooled URL at runtime,<br/>direct URL for migrations")]
  EXT["external adapters<br/>Google Drive, Cloudflare R2 video cache,<br/>Brevo / Resend email, GitHub API,<br/>CodeChef stats, LeetCode GraphQL, YouTube"]
  ST["static SPA assets<br/>web dist + backend/public/admin"]

  W -->|"REST /api<br/>Bearer + cookie session"| MW
  A -->|"REST /admin/api<br/>httpOnly cookie session"| MW
  MW --> ST
  RP --> DB
  S --> EXT
```

## Request flow

1. `requestIdMiddleware` accepts an incoming request id or generates one. Every
   log line and every error response carries it.
2. Security middleware sets headers, resolves CORS, parses cookies and limits
   request bodies and request rates.
3. The route matches. Feature flags can prevent a router from being mounted at
   all (`FEATURE_LEARNINGHUB`, `FEATURE_CODECHEF`).
4. The controller parses the request and calls one service method. It does not
   query the database.
5. The service applies rules, opens transactions when several writes must move
   together, and calls other modules only through their public `index.ts`.
6. The repository performs Prisma queries with explicit field selection.
7. Failures are thrown as typed `AppError` subclasses and converted to one
   response envelope by the central error handler.

`GET /health` reports that the process is up; `GET /ready` checks the database
and critical dependencies. Both are deliberately cheap and unauthenticated.

## Two frontends, one backend

`web/` serves public pages (home, student directory, public profiles, public
events, resumes, and videos) and the signed-in student app. Public routes must
not pull in authenticated application code. `web/` can be deployed standalone
on Vercel (configured via root `vercel.json` and `web/vercel.json`) or served
by the backend from `web/dist` / `backend/public/web`. Students authenticate
via Google Workspace SSO (`#token=` hash fragment bootstrap + `pc_student_session`
httpOnly cookie) and send `Authorization: Bearer` headers.

`admin-client/` is built into `backend/public/admin` and served under `/admin`.
It authenticates through `/admin/login`, `/admin/logout` and `/admin/me` using
httpOnly cookies (`ADMIN_SESSION_COOKIE_NAME`) and supports role-tiered RBAC
(`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, and scoped `TEACHER`
reviewers enforced via `requireFullAdmin` and `requireSuperAdmin`).

Both apps use React Query for server state and share theme tokens from
`shared/tokens.mjs` / `shared/tokens.css`. Shared UI code may never import a
feature; see [architecture/layers.md](./architecture/layers.md).

## Key domain capabilities

- **Email adapter (`backend/src/modules/email/email.adapter.ts`)**: Single
  transactional email adapter using the Brevo HTTP API (`BREVO_API_KEY`) as
  primary provider with Resend (`RESEND_API_KEY`, `RESEND_FROM`) as fallback,
  configured via `MAIL_FROM`, `EMAIL_FROM_ADDRESS`, `MAIL_RATE_PER_MINUTE`,
  and optional `SMTP_*` variables (`infrastructure/email.ts` exposes `emailEnabled`).
- **Google Drive organization & R2 video cache**: Student uploads are organized
  under `Students/<ROLLNO>` and course assets under `Courses/<courseKey>`
  (`modules/media/drive/folders.ts`). Hosted LearningHub `VIDEO` lessons stream
  through Cloudflare R2 (`infrastructure/r2.ts`, `modules/video-cache/`) using
  ephemeral multi-tab `VideoLease` records keyed on `(studentId, lessonId, clientTabId)`
  and idempotent pre-warming (`/lessons/:id/prewarm`, `/video-cache/prewarm`).
- **Single-flight caches & ETags**: Public read endpoints (`public.service.ts`,
  `public.students.controller.ts`) use bounded `TtlCache` instances with
  single-flight `wrap()` deduplication, automatic invalidation via
  `onPrismaModelMutation`, `ETag` / `If-None-Match` 304 responses, and
  `Server-Timing` metrics.
- **Standalone Teams & Project Linking**: Students can form standalone or
  event-bound teams (`teams.service.ts`) and link portfolio projects to a team
  they belong to (`teamId` validated in `project.service.ts`).
- **Resume Builder**: `modules/resume/` provides profile/portfolio/GitHub/CodeChef
  auto-prefill (`/prefill`), multi-step drafts, rate-limited LaTeX PDF job
  generation, and adopt/discard workflows into the student's showcase resume.
- **Owner-preview media routes**: Signed-in students preview their own
  unapproved or private media via `/api/student/profile/photo/media`,
  `/api/student/resume/media`, `/api/student/portfolio/achievements/:id/media`,
  `/api/student/portfolio/certificates/:id/media`, and
  `/api/student/submission/media/video`.

## Scheduled and internal work

`backend/src/jobs/` holds node-cron schedulers for GitHub sync, CodeChef sync,
announcements, quiz reminders and retention cleanup. They call services and own
no queries. GitHub, CodeChef and video-cache internal routes are guarded by
`INTERNAL_SYNC_SECRET`; the CodeChef tick was unguarded until the cleanup and
now follows the same pattern. See [operations.md](./operations.md).

## Data boundaries

- Clients receive app-owned URLs such as `/api/public/media/<type>/<id>` (with
  SHA-256 version tokens `?v=`), `/api/public/videos/stream/:id`, and
  authenticated owner-preview `/api/student/.../media` routes; Google Drive file
  IDs, folder paths, and R2 object keys stay on the server.
- Responses are explicit DTOs, never raw database rows.
- Student personal data stays out of logs, fixtures and documentation.
- External providers sit behind one adapter each (`email.adapter.ts`,
  `r2Adapter`, `driveService`), so a provider can be replaced without changing
  business rules.

## Frozen area

The portfolio feature (`web/src/features/portfolio/` and
`backend/src/modules/portfolio/`) is frozen against general refactors and
cleanup, even where it has known deviations from the layer rules (only targeted
security/feature fixes such as link validation, upload verification, team
linking, and owner-preview routes touch it).
