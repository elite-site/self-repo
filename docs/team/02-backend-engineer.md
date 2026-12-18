# Member 2: Backend Engineer Mastery Guide (`backend/`)

## 1. Your Role in Plain Words
You own the **server engine** (`backend/`): every API endpoint, input validation parser, business rule, database query, background cron job, and backend unit/integration test.
When Member 3 (`web/`) or Member 4 (`admin-client/`) clicks a button, your code checks who they are, validates their data, updates PostgreSQL safely, and sends clean JSON back.

---

## 2. Exact Access & Ownership

### Folders You Edit Directly
- **`backend/src/modules/<feature>/`** — All 22 domain modules:
  - Student & Public: `students/`, `public/`, `search/`, `media/`
  - Resume Builder: `resume/` (`prefill.ts`, `service.ts`, `controller.ts`, `repository.ts`)
  - Integrations: `codechef/`, `github/`
  - Learning & Content: `learning-courses/`, `learning-home/`, `learning-progress/`, `learning-quizzes/`, `learning-reports/`, `video-cache/`, `resources/`
  - Engagement & Comms: `events/`, `voting/`, `announcements/`, `email/` (`email.adapter.ts`)
  - Admin Operations: `moderation/`, `admin/` (stats, students, submissions, activity-log, retention, storage, roles)
- **`backend/src/jobs/`** — `announcementScheduler.ts`, `codechefSyncScheduler.ts`, `githubSyncScheduler.ts`, `quizReminder.job.ts`, `resumeWorker.ts`, `retentionJob.ts`
- **`backend/tests/`** — Vitest + Supertest specs (shared with Member 5)

### Read Often, Ask Lead Before Editing
- `backend/prisma/schema.prisma` (source of truth for database tables & relations)
- `backend/src/server.ts` (route mounts, strict CORS, Helmet CSP & feature guards) and `backend/src/worker.ts`
- `backend/src/config/env.ts` & `constants.ts` (all environment variables & global limits)
- `backend/src/middleware/` (`auth.ts`, `adminRoleGuard.ts`, `studentAuth.ts`, `errorHandler.ts`, `rateLimiter.ts`, `upload.ts`, `requestId.ts`)
- `backend/src/infrastructure/` (`prisma.ts`, `prismaMutationHook.ts`, `email.ts`, `r2.ts`, `codechef.client.ts`, `health.ts`)
- `backend/src/services/` (`validation.service.ts`, `limits.service.ts`)
- `backend/src/utils/` (`appError.ts`, `asyncHandler.ts`, `logger.ts`, `rangeParser.ts`, `ttlCache.ts`)

### Protected & Off-Limits
- **`backend/src/modules/portfolio/`** — Avoid unrequested edits outside explicitly scoped portfolio/team-project tasks.
- **`backend/prisma/migrations/*`** — Never edit existing migration files.
- **`.env*`, `*.xlsx`, real student data** — Never open, print, log, or commit.

---

## 3. Master the Backend Architecture (How Every File Works)

Every request flows strictly **downward**:

```text
HTTP Request
   │
   ▼
server.ts (requestId -> helmet -> cors -> cookies -> json -> rateLimiter)
   │
   ▼
<module>.routes.ts        ── maps URL + auth middleware + asyncHandler(controller.fn)
   │
   ▼
<module>.controller.ts    ── parses req via <module>.schemas.ts, calls ONE service fn, sends JSON
   │
   ▼
<module>.service.ts       ── business rules, ownership checks, prisma.$transaction, external adapters
   │
   ▼
<module>.repository.ts    ── ALL prisma.* queries with explicit select projections
   │
   ▼
PostgreSQL (via backend/src/infrastructure/prisma.ts)
```

### What Each File in a Module Must and Must Not Do
| File | Responsibility | Forbidden! |
|---|---|---|
| `<name>.routes.ts` | Attach `Router()`, `requireStudentAuth` / `requireAdminAuth`, rate limiters, and `asyncHandler(controller.x)`. | Any `if/else` business logic or DB calls. |
| `<name>.schemas.ts` | Plain TypeScript parser functions (`parseConnectBody`, `parseAdminFilterQuery`) that validate `unknown` input and throw `ValidationError` (400). | Importing services or repositories. (Note: `zod` is **not** installed in `backend/package.json` — match existing plain-TS validators.) |
| `<name>.controller.ts` | Extract `req.student` / `req.admin` / `req.params` / `req.body`, call schema parser + one service method, return `res.status(...).json(...)`. | Calling `prisma.*`, writing business rules, or wrapping in `try/catch` just to send `res.status(500)`. |
| `<name>.service.ts` | Enforce rules, ownership (`studentId === session.studentId`), multi-step `prisma.$transaction`, call other modules via `../other/index.ts`, map errors to `AppError`. | Importing `express` or reading `req`/`res`. |
| `<name>.repository.ts` | Run Prisma `findMany`, `findUnique`, `create`, `update`, `upsert`, `delete` using explicit `select`. | Business rules, HTTP status codes, or `req`/`res`. |
| `<name>.types.ts` | Shared TypeScript interfaces/DTOs inside the module. | Runtime logic. |
| `<name>.constants.ts` / `.errors.ts` | Limits, regexes, `UPPER_SNAKE_CASE` domain error codes. | Scattering magic numbers in services. |
| `index.ts` | Public exports (routers and services that other modules are allowed to call). | Exporting internal repositories (`ARCH-3`). |

*(Large modules like `admin/`, `students/`, `public/`, `github/` group multiple sub-areas into `controllers/`, `services/`, and `repositories/` folders with the exact same layer separation.)*

---

## 4. How Every Backend Feature Works (Complete Domain Guide)

Know how each module behaves before you touch it:

1. **Auth (`modules/auth/`):**
   - Student Google SSO (`sso.service.ts`, `auth.service.ts`) validates `returnTo` against strict `env.ALLOWED_ORIGINS` + allowed paths (`auth.schemas.ts`), issues signed JWT (`STUDENT_JWT_SECRET`) + `pc_student_session` cookie, and redirects with `#token=` in the URL hash fragment (never `?token=` query auth).
   - Admin login (`auth.service.ts`) verifies bcrypt password, embeds `role` (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`), and sets `httpOnly` `ADMIN_SESSION_COOKIE_NAME` cookie (`sameSite: 'strict'`).
2. **Students (`modules/students/`) & Public (`modules/public/`) & Search (`modules/search/`):**
   - `students/` handles `/api/student/me`, `/dashboard`, `/onboarding` (Live Intro Studio), `/profile`, `/photo`, `/skills`, `/change-request`, `/resume`, `/submission` (intro video + 60s playback tickets via `requireStudentVideoAccess`), `/registrations`, `/teams` (standalone & event-linked), `/team-invitations`, `/notifications`.
   - `public/` serves `/api/branches`, `/sections`, `/years`, `/api/public/events`, `/api/public/students/*`, `/api/public/videos/*`, and `/api/public/media/*`. **Always** filter visibility (`isPublic`, `status: 'OPEN'`, approved content) inside the repository query (`SEC-9`).
   - **`SEC-4` Media Proxy (`mediaStream.helper.ts` & `controllers/public.students.controller.ts`):** `SEC-4` is closed across public endpoints. Public DTOs strip raw `driveFileId` and `previewUrl` and emit `/api/public/media/...` URLs with opaque SHA-256 `buildMediaVersionToken()` ETags and `SAFE_INLINE_MIMES` enforcement.
   - `search/` handles `/api/student/search` behind `requireStudentAuth`.
3. **Media (`modules/media/`) & Validation (`services/validation.service.ts`):**
   - Stores files in Google Drive via `modules/media/drive/` (including folder browsing, resumable uploads, quota, and thumbnails), streams byte ranges (`206 Partial Content`) via `utils/rangeParser.ts`.
   - `validation.service.ts` checks **magic bytes** (`file-type`) + `sharp` image decoding, PDF headers, and leading video buffer magic bytes (`video.service.ts`, `resume.service.ts`, `profilePhoto.service.ts`, `certificate.service.ts`, `achievement.service.ts`). Never trust filename extension or multipart `mimetype` alone.
4. **Resume Builder (`modules/resume/`) & Worker (`jobs/resumeWorker.ts`):**
   - Persists 8-step `ResumeDraft` state, prefills from profile/portfolio/GitHub (`prefill.ts`), queues `ResumeJob` builds (`RESUME_RATE_LIMIT_DAY`), compiles PDFs in `worker.ts`, and supports download & adoption onto the student profile.
5. **GitHub (`modules/github/`) & CodeChef (`modules/codechef/`):**
   - **GitHub:** Uses PKCE OAuth (`GithubOAuthState`), reads GitHub `id` + `login` once, **immediately discards the student's OAuth token**, and syncs public repos via server `GITHUB_API_TOKEN` with `GITHUB_RATE_RESERVE=500` protection. Computes skills server-side from `SkillSourceMap`.
   - **CodeChef:** Validates handle (`codechef.schemas.ts`), fetches stats via `infrastructure/codechef.client.ts`, respects cooldowns and `FEATURE_CODECHEF`, has student, admin, and secret-protected internal tick routes.
6. **Learning Hub (`modules/learning-*`) & Video Cache (`modules/video-cache/`):**
   - `learning-courses` (including Drive course folders & direct uploads), `learning-home`, `learning-progress` (server-side `assertLessonAccess` + watch verification), `learning-quizzes`, `learning-reports` power `/api/student/learning` and `/admin/api/learning` (gated by `FEATURE_LEARNINGHUB`).
   - `video-cache` streams Google Drive lesson videos on-demand into Cloudflare R2 (`infrastructure/r2.ts`) without buffering the whole file in RAM (`claimOrFind` atomic DB claim -> 15 min stale claim recovery -> per-tab `VideoLease` heartbeats -> presigned R2 URLs -> next-lesson pre-warming -> safe transactional eviction when `_count.leases === 0`).
7. **Study Resources (`modules/resources/`):**
   - Enforces student year -> allowed semesters in **both** service (`403 ForbiddenError` if requesting a higher semester) and repository `where: { semester: { in: allowedSemesters } }`.
8. **Events (`modules/events/`) & Voting (`modules/voting/`):**
   - Events manage registration fields, open/close/archive states, and exclude internal test events on public routes.
   - Voting enforces eligibility and one-vote uniqueness via DB unique constraint + `$transaction`, mapping Prisma `P2002` to `409 ConflictError`.
9. **Moderation (`modules/moderation/`), Announcements (`modules/announcements/`), Email (`modules/email/`), Admin (`modules/admin/`):**
   - `moderation/` handles approve/reject/request-changes/hide workflows (accessible to `REVIEWER_ROLES` including `TEACHER` via `adminRoleGuard.ts`) and logs actions to `ActivityLog`.
   - `email/` dispatches via `email.adapter.ts` (**Brevo HTTP API** primary via `BREVO_API_KEY`, **Resend** fallback via `RESEND_API_KEY`). Non-fatal email failures must log at `warn` with context (`ERR-9`), never silent `catch {}`.
   - `admin/` handles stats, student management, RBAC (`roles` including `TEACHER` sub-admins under `SUPER_ADMIN`), portal settings, academic-year promotion, and `retention.service.ts` (daily cleanup at 03:30 IST).

---

## 5. Step-by-Step: How to Build a Backend Feature from Scratch

Suppose the Team Lead asks you to add an endpoint `POST /api/student/codechef/goal` (or a new module `bookmarks`):

1. **Check the Contract:** Confirm table/columns in `backend/prisma/schema.prisma`, route path, request JSON, response DTO, and error codes with the Team Lead.
2. **Create/Update `<module>.types.ts` & `<module>.constants.ts`:**
   - Define `CreateGoalInput` and `GoalDto` (explicit output fields — never raw Prisma row if it has internal columns).
3. **Write Input Validation in `<module>.schemas.ts`:**
   - Accept `body: unknown`, check types/ranges, collect field errors, and throw `new ValidationError('Invalid input', details)` (`400`) or `AppError`.
4. **Write Prisma Queries in `<module>.repository.ts`:**
   - Import `prisma` from `../../infrastructure/prisma`.
   - Always pass explicit `select: { ... }`.
   - For multi-table writes, accept an optional `tx?: Prisma.TransactionClient` or wrap inside `prisma.$transaction` in the service.
5. **Write Business Rules in `<module>.service.ts`:**
   - Check ownership (`if (!record) throw new NotFoundError('...')`; if wrong owner, throw `new ForbiddenError('...')` or `404`).
   - Never import `express`, `req`, or `res`.
6. **Write Thin Handler in `<module>.controller.ts`:**
   ```ts
   export async function createGoal(req: Request, res: Response) {
     const studentId = req.student!.id; // set by requireStudentAuth
     const input = parseGoalBody(req.body);
     const result = await goalService.createGoal(studentId, input);
     res.status(201).json(result);
   }
   ```
7. **Mount Route in `<module>.routes.ts`:**
   - Attach `requireStudentAuth` (or `requireAdminAuth`) and wrap every handler with `asyncHandler(controller.createGoal)`.
   - If it's a brand new module, export the router in `<module>/index.ts` and ask the Team Lead to mount it in `backend/src/server.ts`.
8. **Write Tests in `backend/tests/<feature>.test.ts`:**
   - Test `401` (no auth), `403`/`404` (another student's record), `400` (bad body), `200`/`201` (happy path), `409` (duplicate), and mock external adapters (`vi.mock`).

---

## 6. Error Handling, Logging & Debugging Mastery

- **Never swallow errors:** `catch {}` and `.catch(() => {})` are forbidden (`ERR-9`). If a non-fatal task (like sending an email) fails, write:
  ```ts
  try {
    await emailService.send(...);
  } catch (err) {
    // Non-fatal: record is saved; email notification failure should not fail the request.
    logger.warn({ err, requestId, studentId }, 'Notification email failed');
  }
  ```
- **Never use `console.log`:** Use `logger` from `backend/src/utils/logger.ts`. Never log passwords, tokens, emails, or student personal data (`SEC-5`, `ERR-12`).
- **Debugging a failing request locally:**
  1. Look at the HTTP response JSON: copy its `requestId` (`req_...`).
  2. Search your `[backend]` terminal output for that `requestId` to see the exact stack trace and Prisma error code (`P2002`, `P2025`, etc.).
  3. Run a single test file quickly while iterating: `cd backend && npx vitest run tests/codechef.test.ts`.

---

## 7. Verification Commands (Run Before Every PR)

```sh
cd backend
npx tsc --noEmit
npm run lint
npm test
npx prisma validate
```

---

## 8. Before You Write Any Code — Ask the Team Lead First!

1. **"Are all required columns/indexes already in `backend/prisma/schema.prisma`, or do you need to add an expand migration?"**
2. **"What are the exact route URLs, HTTP status codes, request body fields, and response DTO fields so Web & Admin match?"**
3. **"Who is allowed to call each endpoint (Public, Student, Admin role, or `INTERNAL_SYNC_SECRET`)?"**
4. **"Should this sit behind a `FEATURE_*` flag in `config/env.ts` or a new rate limiter?"**
5. **"Does this touch any other module? Which `modules/<other>/index.ts` export should I call?"**
6. **"Are any files/images/videos returned? Confirm the `/api/public/media/...` URL so zero Drive IDs leak (`SEC-4`)."**
