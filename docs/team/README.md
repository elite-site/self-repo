# Team Handbook: Master Guide for All 5 Members

Welcome to the **Self-Intro Portal (ELITE Portal)** engineering team!
This directory (`docs/team/`) is a complete, beginner-to-mastery guide to the entire project. Even if you have never worked with TypeScript, React, Express, Prisma, Tailwind CSS, or Git before, these guides teach you **how every single feature and UI system works**, **which files you own**, **how to run and edit code safely**, and **what questions to ask the Team Lead before starting**.

> **Golden Rule:** Never guess when you are unsure. Read your role guide, trace a working feature in the code, and ask your questions from the **"Ask Before You Start"** checklist before writing code.
>
> **Using AI Coding Agents?** Open the **[AI Vibe-Coding Playbook (prompts/)](./prompts/README.md)** for copy-pasteable prompts tailored to each of the 5 members!

---

## 1. The 5-Member Cross-Functional Team

Instead of leaving one person alone to figure out database + server + student site + admin site, **all 5 members collaborate together on every feature**:

| # | Role | Primary Ownership | What They Master | Guide |
|---|---|---|---|---|
| **1** | **Team Lead / Architect** | Whole repo (contracts, DB schema, `server.ts`, middleware, CI, reviews) | System architecture, API contracts, Prisma migrations, security, feature flags, PR reviews | [01-team-lead.md](./01-team-lead.md) |
| **2** | **Backend Engineer** | `backend/src/modules/`, `backend/src/jobs/`, `backend/tests/` | Express routes, controllers, services, repositories, Prisma queries, `AppError`, cron jobs | [02-backend-engineer.md](./02-backend-engineer.md) |
| **3** | **Student Web Engineer** | `web/src/features/`, `web/src/pages/`, `web/src/shared/ui/` usage | React 18, React Query, shared UI primitives (`Button`, `Modal`, `Input`, `Toast`, `Skeleton`), Dark/Light theme, responsive UX | [03-web-frontend-engineer.md](./03-web-frontend-engineer.md) |
| **4** | **Admin & Design Engineer** | `admin-client/src/features/`, `shared/tokens.*`, `shared/tailwind-preset.mjs` | Admin portal (`/admin`), httpOnly auth, tables/exports/moderation UI, Design Tokens, WCAG contrast, Dark/Light parity | [04-admin-and-design-engineer.md](./04-admin-and-design-engineer.md) |
| **5** | **QA & Integration Engineer** | `backend/tests/`, `web/**/*.test.*`, `admin-client/**/*.test.*`, `web/tests/`, `tools/` | Vitest, Supertest, React Testing Library, Playwright E2E, security & `SEC-4` audits, theme/a11y QA, CI verification | [05-qa-and-integration-engineer.md](./05-qa-and-integration-engineer.md) |

---

## 2. How All 5 Members Work Together on Any Feature

```text
[1. Contract Freeze] ──► [2. Parallel Build] ──► [3. Local Integration] ──► [4. Verification & Merge]
   (Lead + All)          (M2, M3, M4, M5)        (npm run dev together)       (Checks + PR Review)
```

1. **Stage 1 — Contract Freeze (Day 1, led by Member 1):**
   - Agree on the goal, database fields (`schema.prisma`), API routes (`METHOD /path`), request validation rules, and exact JSON response DTOs.
   - Once written down, Members 2, 3, 4, and 5 work **in parallel** without blocking each other.
2. **Stage 2 — Parallel Build:**
   - **Member 2 (Backend)** builds `schemas -> repository -> service -> controller -> routes` + backend tests.
   - **Member 3 (Student Web)** builds `types -> api/index.ts -> hooks -> components -> pages` with loading/error/empty/success states.
   - **Member 4 (Admin & Design)** builds `admin-client` pages/tables/actions and adds any needed tokens in `shared/tokens.mjs` (`npm run tokens`).
   - **Member 5 (QA)** writes test plans, auth/edge-case tests (`401`, `403`, `400`, `404`, `409`), and helps whichever side hits a blocker.
3. **Stage 3 — Local Integration:**
   - Run `npm run dev` at the repo root (`backend` on `:5001`, `web` on `:5173`, `admin-client` on `:5175/admin/`).
   - Connect Web & Admin to the real local Backend and test both **Light Mode** and **Dark Mode** plus mobile screen widths.
4. **Stage 4 — Verification & Merge:**
   - Every member runs `tsc --noEmit`, `lint`, `test`, `build`, and token/migration checks for what they touched, then opens a PR for Member 1 to review.

---

## 3. Complete Map: Every Feature & Core System Split Across All 5 Members

This table covers **every single domain and cross-cutting system** in the codebase:

| Feature / System | Member 1 (Team Lead) | Member 2 (Backend) | Member 3 (Student Web) | Member 4 (Admin & Design) | Member 5 (QA & Testing) |
|---|---|---|---|---|---|
| **1. Auth & SSO / RBAC** | `middleware/auth.ts`, `middleware/adminRoleGuard.ts`, `middleware/studentAuth.ts`, JWT/cookie secrets in `config/env.ts` | `modules/auth/` (`sso.service.ts`, `auth.service.ts`, `#token=` hash redirect), `modules/admin/` (`roles.*`, `settings.*`) | `features/auth/`, `context/SessionContext.tsx`, `shared/utils/sessionBootstrap.ts` | `context/AuthContext.tsx`, `App.tsx` (`TeacherRouteGuard`), `shared/lib/roles.ts`, `shared/ui/LoginPage.tsx`, `features/roles/`, `features/settings/` | `backend/tests/auth.error-envelope.test.ts`, `admin.teacher-rbac.test.ts`, `security.origin-headers.test.ts`, `web/tests/sso-smoke.spec.ts` |
| **2. Dark / Light Theme & Design Tokens** | Approves token additions & enforces no-gradient / red-brand rules | N/A (API is theme-agnostic) | `web/public/init-theme.js`, `shared/lib/theme.ts`, `shared/hooks/useTheme.ts`, `context/ThemeContext.tsx`, `shared/layout/ThemeToggle.tsx` | **Primary owner** of `shared/tokens.mjs`, `shared/tokens.css`, `shared/tailwind-preset.mjs`, `admin-client/src/context/ThemeContext.tsx` | Runs `npm run tokens:check`, `npm run check:contrast`, `node tools/check-utilities.mjs`; tests both themes |
| **3. Shared UI Primitives (`Button`, `Input`, `Modal`, `Toast`, `Skeleton`, etc.)** | Approves new primitives in `shared/ui/` so no duplicates appear | N/A (returns structured `AppError` `details` for inline errors) | Uses & maintains `web/src/shared/ui/` (`Button.tsx`, `Input.tsx`, `Modal.tsx`, `Toast.tsx`, `ErrorState.tsx`, `EmptyState.tsx`, `Skeleton.tsx`, `RadialRing.tsx`, `MetricTile.tsx`) | Uses & maintains `admin-client/src/shared/ui/` (`Dialog.tsx`, `ConfirmDialog.tsx`, `BrandedLoading.tsx`, `PlatformIcons.tsx`) + token classes | Checks disabled-while-pending buttons, inline errors, 4 view states, keyboard focus, `aria-label` on icon buttons |
| **4. Student Dashboard, Onboarding & Profile** | `Student`, `StudentProfile`, `ChangeRequest` in `schema.prisma` | `modules/students/` (`dashboard.service.ts`, `onboarding.service.ts`, `profile.service.ts`, `profilePhoto.service.ts`, `overview.*`) | `features/dashboard/`, `features/onboarding/` (Live Intro Studio), `features/profile/` (`ProfilePage`, `EditProfilePage`, `SettingsPage`) | `features/students/` (student list, detail view, status/feature toggles, change requests) | Tests profile completion, photo crop/upload validation, `onboarding-studio.spec.ts`, dashboard error isolation |
| **5. Public Portal, Directory & Search** | `server.ts` `/api/public/*` & `/api/student/search` mounts | `modules/public/` (`public.service.ts`, `controllers/public.students.controller.ts`, `mediaStream.helper.ts`), `modules/search/` | `pages/public/` (`HomePage`), `features/directory/`, `features/public-profile/`, `shared/hooks/useSearch.ts` | N/A (public visibility toggled via `features/students/` & `moderation/`) | `public.controller.delegation.test.ts`, `public.media.security.test.ts` (verifies `SEC-4` closed via `/api/public/media/*` + `buildMediaVersionToken` & `SEC-9` visibility) |
| **6. Media, Intro Video & Resume Builder** | `middleware/upload.ts`, `services/validation.service.ts`, `services/limits.service.ts`, `worker.ts`, Drive credentials | `modules/media/`, `modules/resume/` (`prefill.ts`, `service.ts`), `jobs/resumeWorker.ts`, `modules/students/` (`video.service.ts`, `videoStream.service.ts`, `resume.service.ts`) | `features/video/` (60s playback tickets), `features/resume/` (8-step Resume Builder + PDF upload + sandboxed viewer), `shared/ui/VideoPlayer.tsx`, `shared/api/upload.ts` | `features/storage/` (Drive quota, permissions sync, cache clear), `features/resumes/` (`AdminResumeJobsPage`) | `student.video.lifecycle.test.ts`, `resume.builder.test.ts`, `resume.prefill.test.ts`, tests magic-byte upload limits & range streaming (`206`) |
| **7. Portfolio (`PROTECTED`)** | Enforces boundary ([style-and-principles.md](../style-and-principles.md)) | `modules/portfolio/` (avoid unrequested edits; supports team-linked projects) | `features/portfolio/` (avoid unrequested edits) | N/A | `portfolio.proofurl.security.test.ts`, `portfolio.team-projects.test.ts` |
| **8. GitHub Integration** | `Github*` & `Skill*` models in `schema.prisma`, `FEATURE_GITHUB_PORTFOLIO` | `modules/github/` (`github.account.service.ts`, `github.api.service.ts`, `github.sync.service.ts`), `jobs/githubSyncScheduler.ts` | `features/github/` (OAuth connect, repo showcase picker max 5, read-only derived skills, snooze banner) | `features/github/` (`AdminGithubPage`, `GithubAccountsTable`, `GithubSyncLogsTable`, resync) | Tests PKCE state, token discarded, cooldown/daily cap (`429`), rate-limit reserve (`500`) |
| **9. CodeChef Integration** | `CodeChef*` models in `schema.prisma`, `infrastructure/codechef.client.ts`, `FEATURE_CODECHEF` | `modules/codechef/` (`codechef.service.ts`, `codechef.sync.service.ts`, `codechef.schemas.ts`), `jobs/codechefSyncScheduler.ts` | `features/codechef/` (connect card, rating chart, heatmap, contest table, `CodeChefPublicSection`) | `features/codechef/` (`AdminCodeChefPage`, leaderboard, CSV export, verify/resync/unlink) | `backend/tests/codechef.test.ts`, `web/.../codechef/api/index.test.ts`, `admin-client/.../codechef/api/index.test.ts` |
| **10. Learning Hub** | `Course`, `Lesson`, `Quiz*`, `Enrollment` in `schema.prisma`, `FEATURE_LEARNINGHUB` | `modules/learning-courses/`, `learning-home/`, `learning-progress/`, `learning-quizzes/`, `learning-reports/`, `jobs/quizReminder.job.ts` | `features/learning/` (home, courses, lessons, quizzes, transcript, my-learning) | `features/learning/` (course/Drive-folder/lesson/quiz builder, `driveUpload.ts`, enrollments, reports) | Tests quiz ownership, score calculation, enrollment guards, `fetch keepalive` tear-down, `learning/` Vitest suites |
| **11. Video Cache (Drive -> R2)** | `VideoCache`, `VideoLease` models, `infrastructure/r2.ts`, `FEATURE_VIDEO_CACHE`, `.github/workflows/video-cache-evict.yml` | `modules/video-cache/` (`cache.service.ts`, `cache-eviction.service.ts`, `cache.repository.ts`) | `features/learning/` playback & pre-warm hooks (`usePlayback` heartbeats + `fetch keepalive`, `useNextLessonPrewarm`) | `features/storage/` (video-cache telemetry, pre-warm, retry failed copy, purge idle, evict) | `video-cache-prewarm.test.ts`, `modules/video-cache/`, tests `claimOrFind` concurrency, stale claim recovery (15 min), active lease protection, `INTERNAL_SYNC_SECRET` |
| **12. Study Resources** | `Resource` model in `schema.prisma` | `modules/resources/` (semester access guard: throws `403` for future semesters) | `features/resources/` (`ResourcesPage`, `SemesterTabs`, `SubjectCard`, `ResourceItem`) | `features/resources/` (add/edit/delete study links by year/semester/subject) | `web/src/features/resources/tests/resources.test.tsx`, tests semester `403` enforcement & `safeUrl()` rules |
| **13. Events, Teams & Voting** | `Event`, `Team*`, `Voting*` models in `schema.prisma` | `modules/events/`, `modules/voting/`, `modules/students/services/` (`registrations`, `teams` standalone & event-linked, `teamInvitations`) | `features/events/`, `features/teams/`, `features/voting/` | `features/events/` (`AdminEventsPage`, `VotingManagementPage`, `VotingResultsPage`), `features/registrations/` (`AdminTeamsPage`, `ExportsPage`) | `team.creation.test.ts`, `team.invitations.test.ts`, tests concurrent duplicate votes (`409` `P2002`), closed events, team invite acceptance, public `OPEN` filter |
| **14. Moderation, Announcements, Email & Analytics** | `infrastructure/email.ts`, `jobs/retentionJob.ts`, `jobs/announcementScheduler.ts` | `modules/moderation/`, `modules/announcements/`, `modules/email/` (`email.adapter.ts` Brevo + Resend), `modules/admin/` (`stats`, `activity-log`, `submissions`, `retention`) | `features/notifications/` (`NotificationsPage`, `AnnouncementDetailPage`, unread count polling) | `features/moderation/` (incl. `TEACHER` RBAC), `features/announcements/`, `features/email-automation/`, `features/analytics/`, `features/activity-log/` | `email.adapter.test.ts`, tests moderation state transitions, CSV exports, notification retention, email failure non-fatal handling |

---

## 4. Folder Access Matrix (Who Edits What)

| Path | M1 (Lead) | M2 (Backend) | M3 (Web) | M4 (Admin/Design) | M5 (QA) |
|---|---|---|---|---|---|
| `backend/src/modules/<feature>/` | Review | **Edit** | Read | Read | Read |
| `backend/src/jobs/` | Review | **Edit** | Read | Read | Read |
| `backend/tests/` | Review | **Edit** | Read | Read | **Edit** |
| `backend/prisma/schema.prisma`, `server.ts`, `config/`, `middleware/`, `infrastructure/` | **Edit** | Ask Lead first | Read | Read | Read |
| `web/src/features/<feature>/`, `web/src/pages/` | Review | Read | **Edit** | Read | Read |
| `web/src/shared/`, `web/src/App.tsx`, `web/src/context/` | Review | Read | Ask Lead first | Coordinate UI | Read |
| `web/src/**/*.test.*`, `web/tests/` | Review | Read | **Edit** | Read | **Edit** |
| `admin-client/src/features/<feature>/` | Review | Read | Read | **Edit** | Read |
| `admin-client/src/shared/`, `admin-client/src/App.tsx`, `admin-client/src/context/` | Review | Read | Coordinate UI | Ask Lead first | Read |
| `admin-client/src/**/*.test.*` | Review | Read | Read | **Edit** | **Edit** |
| `shared/tokens.*`, `shared/tailwind-preset.mjs` | Review | Read | Read | **Edit** (with `npm run tokens`) | Verify checks |
| `tools/`, `.github/workflows/`, root `package.json` | **Edit** | Read | Read | Read | Run checks |
| `backend/src/modules/portfolio/`, `web/src/features/portfolio/` | **FROZEN** | **FROZEN** | **FROZEN** | **FROZEN** | **FROZEN** |
| `.env*`, `*.xlsx`, `backend/prisma/migrations/*` (already merged), direct push to `main` | **NEVER** | **NEVER** | **NEVER** | **NEVER** | **NEVER** |

---

## 5. Complete Beginner's Crash Course (Zero-to-Working Knowledge)

If you have never used these languages or tools before, read this section end-to-end before touching code.

### A. The 6 Core Technologies in Plain English

1. **TypeScript (`.ts` and `.tsx` files)**
   - TypeScript is JavaScript with a built-in spell-checker for data shapes.
   - Example: if an API returns `{ name: string; rating: number }`, TypeScript stops you immediately if you type `student.ratng` or treat `rating` like an array.
   - `.ts` = pure logic/data file. `.tsx` = React UI file that also contains HTML-like JSX tags (`<div>`, `<Button>`).
   - **Rule:** Never write `: any` or `as any` to silence an error. Fix the actual type or narrow `unknown`.

2. **Node.js + Express (`backend/`)**
   - Express is the web server waiting for HTTP requests (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`).
   - Every backend feature splits into 4 files in one direction:
     - `*.routes.ts`: Which URL goes to which function, and whether login is required (`requireStudentAuth` / `requireAdminAuth`).
     - `*.controller.ts`: Reads inputs from `req.body` / `req.params` / `req.query`, validates them with `*.schemas.ts`, calls **one** service function, and sends JSON back with `res.json(...)`.
     - `*.service.ts`: Holds the actual business logic (permissions, cooldowns, calculations, transactions). Never touches `req` or `res`.
     - `*.repository.ts`: Talks to PostgreSQL using Prisma. Never holds business rules.

3. **PostgreSQL + Prisma (`backend/prisma/schema.prisma`)**
   - PostgreSQL is the database; `schema.prisma` is the blueprint of all 59 tables (models) and their relationships.
   - Prisma lets you read/write safely in TypeScript: `prisma.student.findUnique({ where: { id }, select: { id: true, name: true } })`.
   - **Why `select` matters:** Without `select`, Prisma loads every column — including sensitive or heavy fields. Always select only what the client needs (`DB-1`, `API-5`).

4. **React 18 + Vite 6 (`web/` and `admin-client/`)**
   - React builds screens out of small reusable functions called **components** (e.g., `Button`, `Card`, `CodeChefRatingChart`).
   - **Props** pass data down into a component (`<Button variant="primary" loading={isPending}>Save</Button>`).
   - **Hooks** (`useState`, `useEffect`, custom `useCodeChef`) manage state and data fetching. In this repo, components **never** fetch data directly — hooks do!
   - **Vite** is the local build tool that refreshes the browser instantly when you edit a file (`HMR`).

5. **TanStack React Query + Axios (`shared/api/client.ts`)**
   - **Axios** sends HTTP requests to `/api/...` or `/admin/api/...`.
   - **React Query** wraps those Axios calls inside hooks (`useQuery` for reading, `useMutation` for saving/deleting), caches results automatically, tracks `isLoading` / `isError` / `data`, and refreshes stale views via `queryClient.invalidateQueries(...)`.

6. **Tailwind CSS + Design Tokens (`shared/tokens.mjs` & `shared/tokens.css`)**
   - Instead of writing separate `.css` files for every component, we style with Tailwind utility classes (`p-4`, `rounded-xl`, `flex`, `gap-3`).
   - Colors come from **CSS Variables** (`--brand`, `--surface`, `--text`, `--border`) mapped in `shared/tailwind-preset.mjs` (`bg-surface`, `text-ink`, `bg-brand`, `border-edge`).
   - Because CSS variables flip values automatically when `data-theme="dark"` is set on `<html>`, **both Light Mode and Dark Mode work automatically** when you use semantic tokens!

---

### B. How to Run, Edit, and Debug Locally (Step-by-Step)

1. **Install dependencies (first time or after someone adds a package):**
   ```sh
   npm run install:all
   ```
2. **Start all 3 servers at once (`scripts/dev.js`):**
   ```sh
   npm run dev
   ```
   You will see color-coded terminal logs:
   - `[backend]` (cyan) → `http://localhost:5001` (`GET /health` returns `{ status: "ok" }`)
   - `[web]` (green) → `http://localhost:5173` (proxies `/api/*` → `http://localhost:5001`)
   - `[admin]` (magenta) → `http://localhost:5175/admin/` (proxies `/admin/api/*`, `/admin/login`, `/admin/logout`, `/admin/me` → `http://localhost:5001`)
3. **Create a working Git branch (never work directly on `main`):**
   ```sh
   git status
   git checkout -b feat/short-task-name
   ```
4. **Read before you edit:**
   - Need to build something in `web/src/features/events/`? Read `events/` and a clean neighbor like `resources/` or `codechef/` first.
   - Need a UI piece (Button, Input, Modal, EmptyState)? Look in `web/src/shared/ui/index.ts` or `admin-client/src/shared/ui/index.ts` **before** building your own!
5. **Test your change in the browser & terminal:**
   - Open DevTools (`F12`) → **Console** (must have zero uncaught errors) and **Network** (check HTTP status codes, JSON payload, and `requestId` on errors).
   - Toggle Light/Dark mode and resize the browser to mobile width (`375px`) to verify there is no horizontal page scroll.
6. **Run your verification commands** (listed at the bottom of your role guide) before committing or opening a PR.

---

### C. Tracing a Full Request (Browser → Server → Database → Browser)

Suppose a student updates something in `web/`:
1. User clicks `<Button variant="primary" loading={mutation.isPending}>` inside a feature component.
2. Component calls `mutation.mutate(payload)` from the feature's `hooks/useX.ts`.
3. Hook calls `xApi.update(payload)` in `features/x/api/index.ts`, which uses `client` (`web/src/shared/api/client.ts`).
4. Vite dev proxy forwards `/api/...` to Express (`backend/src/server.ts` on port `5001`).
5. `requestIdMiddleware` stamps `req_<hex>`. Helmet, CORS, cookie parser, rate limiter, and `requireStudentAuth` run.
6. `x.routes.ts` invokes `asyncHandler(controller.update)`.
7. `x.controller.ts` parses/validates input with `x.schemas.ts`, calls `xService.update(studentId, input)`.
8. `x.service.ts` checks business rules/ownership, calls `xRepository.update(...)`.
9. `x.repository.ts` executes `prisma...` and returns only selected fields.
10. If anything throws `ValidationError` (400), `ForbiddenError` (403), `NotFoundError` (404), or `ConflictError` (409), `errorHandler.ts` sends `{ error, message, details?, requestId }`.
11. `web/src/shared/api/client.ts` converts any error into `ApiError`, React Query surfaces it to the hook, field errors render inline, and system errors show a `Toast`.

---

## 6. Hard Limits That Every Member Must Obey

1. **No CSS gradients anywhere** (`linear-gradient`, `radial-gradient`, `conic-gradient`, `bg-gradient-*`, `gradient-to-*`). Flat, solid fills only.
2. **Brand color is ELITE red (`#E11D48`)**, not blue. [style-and-principles.md](../style-and-principles.md) is the reference for design and engineering rules.
3. **Portfolio boundary (`backend/src/modules/portfolio/` and `web/src/features/portfolio/`):** Keep untouched outside explicitly scoped portfolio/team-project work.
4. **Never expose raw storage IDs (`SEC-4`):** No Google Drive file/folder IDs or `drive.google.com` links in API JSON or frontend components. `SEC-4` is closed across public endpoints: `controllers/public.students.controller.ts` and `public.media.controller.ts` strip raw `driveFileId`/`previewUrl` and serve media via `/api/public/media/*` + opaque SHA-256 `buildMediaVersionToken` (`mediaStream.helper.ts`).
5. **Never put real student data or secrets in git (`SEC-5`):** No `.env*`, no `*.xlsx`, no real roll numbers/names/emails in code, tests, logs, or screenshots.
6. **Never edit merged migrations (`DB-4`)** or run `prisma migrate` / `db push` / `seed` / `roster:import` against a shared database.
7. **Always read [style-and-principles.md](../style-and-principles.md) and [security.md](../security.md)** when a rule is unclear.
