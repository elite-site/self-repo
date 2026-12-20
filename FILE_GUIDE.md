# Project File Guide: What Every File Does

Welcome to the **Self-Intro Portal (ELITE Portal)** codebase!

This guide explains **every folder and file in this project** using plain, clear English so anyone on the team can navigate the repository quickly.

---

## Table of Contents

1. [Big Picture: What is this project?](#1-big-picture-what-is-this-project)
2. [How the Project is Organized](#2-how-the-project-is-organized)
3. [Files in the Main Folder (Root)](#3-files-in-the-main-folder-root)
4. [Backend (`backend/`): The Engine & Database](#4-backend-backend-the-engine--database)
   - [Core Files & Folders](#backend-core-files--folders)
   - [Database & Prisma (`backend/prisma/`)](#backend-database--prisma)
   - [Utility Scripts (`backend/scripts/`)](#backend-utility-scripts)
   - [Backend Features (`backend/src/modules/`)](#backend-features-modules)
   - [Backend Helpers, Infrastructure, Middleware & Jobs](#backend-helpers-infrastructure-middleware--jobs)
   - [Backend Tests (`backend/tests/`)](#backend-tests)
5. [Student & Public Website (`web/`)](#5-student--public-website-web)
   - [Core Files](#web-core-files)
   - [Feature Folders (`web/src/features/`)](#web-features)
   - [Public Pages (`web/src/pages/`)](#web-public-pages)
   - [Shared UI, Motion, Mascot & Helpers (`web/src/shared/`)](#web-shared-code)
   - [Browser E2E Tests (`web/tests/`)](#web-e2e-tests)
6. [Admin Control Panel (`admin-client/`)](#6-admin-control-panel-admin-client)
   - [Core Files](#admin-core-files)
   - [Admin Features (`admin-client/src/features/`)](#admin-features)
   - [Shared Admin Tools (`admin-client/src/shared/`)](#admin-shared-tools)
7. [Shared Design & Styling (`shared/`)](#7-shared-design--styling-shared)
8. [Helper Tools (`tools/`)](#8-helper-tools-tools)
9. [Development Scripts (`scripts/`)](#9-development-scripts-scripts)
10. [Documentation (`docs/`)](#10-documentation-docs)
11. [Brand Assets (`assets/`)](#11-brand-assets-assets)
12. [Quick Summary: How It All Works Together](#12-quick-summary-how-it-all-works-together)

---

## 1. Big Picture: What is this project?

The **Self-Intro Portal (ELITE Portal)** is a web platform for engineering students in the Department of Information Technology at SASI Institute of Technology & Engineering.
- **Students (`web/`)** use it to complete the **Live Intro Studio** onboarding, upload a 60-second self-introduction video, build or upload a resume, connect GitHub and CodeChef profiles, form standalone or event-linked teams, complete **Learning Hub** courses and quizzes, and register or vote in campus events.
- **Visitors and Recruiters (`web/`)** can browse the public directory, open public student profiles and resumes, watch approved intro videos, and view public events.
- **College Admins & Teachers (`admin-client/`)** use the admin portal to moderate submissions (with scoped `TEACHER` reviewer RBAC under `SUPER_ADMIN`), manage students, events, teams, Learning Hub courses, R2 video cache, automated emails, roles, and portal settings.

---

## 2. How the Project is Organized

The project is divided into three main software parts plus shared tooling and documentation:

```text
self-intro-portal/
├── backend/          → The Express/Prisma API server + background workers
├── web/              → The main website: used by students and public visitors
├── admin-client/     → The admin panel: used by coordinators, teachers, and admins
├── shared/           → Design tokens, CSS variables, and Tailwind preset used by both frontends
├── tools/            → Scripts that build tokens/icons and verify contrast, bundle size, and migrations
├── docs/             → Architecture docs, security rules, plans, ADRs, runbooks, and team guides
└── scripts/          → Monorepo dev runner (`scripts/dev.js`)
```

---

## 3. Files in the Main Folder (Root)

These files control the whole project and how it builds and deploys.

| File Name | What It Is | What It Does (In Simple Words) |
| :--- | :--- | :--- |
| `package.json` | Project Recipe File | Lists monorepo scripts across `backend/`, `web/`, and `admin-client/` (`npm run dev`, `build`, `lint`, `test`, `tokens`, `verify:all`). |
| `render.yaml` | Cloud Setup File (Render) | Instructions for Render on how to build and run the backend server. |
| `vercel.json` | Root Vercel Config | Builds `web/` (`web/dist`), configures SPA rewrites, and sets strict security headers (`X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `Referrer-Policy`, `Permissions-Policy`, `nosniff`). |
| `.nvmrc` | Node Version Pin | Pins the expected Node.js version for local development and CI. |
| `Students_Master_List.xlsx` | Sample Student List | An Excel spreadsheet template used with roster-import tooling (never commit real student data). |
| `skills-lock.json` | Coding Assistant Settings | Tracks installed skill metadata for coding assistant tooling. |
| `git.env` | Git Environment Settings | Template environment settings for local Git workflows. |
| `PRODUCT.md` | Product Specification | Defines target users, capabilities, brand commitments, and non-negotiable product constraints. |
| `FILE_GUIDE.md` | This Document | Explains every folder and major file in the repository. |

*(Note: Engineering standards and security rules live in [docs/style-and-principles.md](./docs/style-and-principles.md) and [docs/security.md](./docs/security.md); there is no root `AGENTS.md` file in the repository.)*

---

## 4. Backend (`backend/`): The Engine & Database

The **backend** runs on Node.js, Express, TypeScript, and Prisma/PostgreSQL. It handles authentication, database queries, file validation, Google Drive uploads, Cloudflare R2 video caching, GitHub/CodeChef sync, email dispatch (Brevo + Resend), and background jobs.

### Backend Core Files & Folders

| File / Folder | What It Does |
| :--- | :--- |
| `backend/package.json` | Lists backend dependencies (Express, Prisma, JWT, Sharp, Resend, AWS S3 SDK for R2, Google APIs, etc.) and scripts. |
| `backend/tsconfig.json` | TypeScript compiler configuration for `backend/`. |
| `backend/vitest.config.ts` | Configuration for running backend Vitest tests. |
| `backend/eslint.config.mjs` | ESLint configuration for backend code quality and layer checks. |
| `backend/src/server.ts` | The Express entry point: configures `trust proxy`, `requestId`, Helmet CSP/headers, strict `ALLOWED_ORIGINS` CORS, compression, rate limiters, feature-flag guards, all API routes, and static SPA mounting. |
| `backend/src/worker.ts` | Standalone background worker entry point that polls for queued `ResumeJob` records (`FOR UPDATE SKIP LOCKED`) and runs LaTeX PDF compilation via `jobs/resumeWorker.ts`. |
| `backend/src/README.md` | Quick summary of backend folder structure (`infrastructure/`, `modules/`, etc.). |

### Backend Database & Prisma (`backend/prisma/`)

Prisma is the ORM the backend uses to talk to PostgreSQL.

| File / Folder | What It Does |
| :--- | :--- |
| `backend/prisma/schema.prisma` | **The database blueprint.** Defines all 61 Prisma models (41 enums, 35 migrations): students, profiles, skills, projects, teams, events, submissions, Learning Hub courses/lessons/quizzes, `VideoCache`, `VideoLease`, `ResumeDraft`, `ResumeJob`, `LeetCodeAccount`/`LeetCodeProfileData`, RBAC roles, etc. |
| `backend/prisma/seed.ts` | Seeds starter data into a fresh database. |
| `backend/prisma/seedSkillsData.ts` | Seeds the technical skills taxonomy so students can attach skills to their profile. |
| `backend/prisma/seedResources.ts` | Seeds semester study resources data. |
| `backend/prisma/migration-diff.sql` | SQL diff reference for schema updates. |
| `backend/prisma/migrations/` | Versioned history of all database migrations. Never edit already-merged migrations directly. |

### Backend Utility Scripts (`backend/scripts/`)

| Script File | What It Does |
| :--- | :--- |
| `backend/scripts/db-setup.ts` | Verifies that the database connection is working properly. |
| `backend/scripts/import-roster.ts` | Reads a student spreadsheet and imports students into the database. |
| `backend/scripts/roster-parser.ts` | Parses rows and columns from student Excel spreadsheets. |
| `backend/scripts/get-oauth-token.ts` | Helper to obtain Google OAuth refresh tokens for Drive storage. |
| `backend/scripts/verify-drive-folder.ts` | Verifies that the configured Google Drive root folder exists and is accessible. |
| `backend/scripts/transfer-drive-folder.ts` | Moves stored files to another Google Drive folder if needed. |
| `backend/scripts/clear-copy-protection.ts` | Adjusts Drive copy-protection/sharing flags when needed. |
| `backend/scripts/cleanup-internal-event.ts` | Removes temporary internal event records from the database. |
| `backend/scripts/internalEventCleanup.ts` | Helper functions for internal event cleanup. |
| `backend/scripts/cleanup-spring-boot-notification.ts` | One-off cleanup helper for legacy notification rows. |
| `backend/scripts/migrate-if-configured.js` | Runs `prisma migrate deploy` during deployment when configured. |
| `backend/scripts/verify-env-guard.js` | Verifies production environment safety guards. |
| `backend/scripts/verify-esm-interop.js` | Verifies ESM/CJS package interoperability (e.g., `file-type`). |
| `backend/scripts/verify-skills-seed.ts` | Verifies that the seeded skills list exists in the database. |

### Backend Features (`backend/src/modules/`)

The backend contains **22 domain modules**. Inside each module, standard layers point strictly downward (`routes` → `controller` → `service` → `repository`, plus `schemas` and `types`, exported via `index.ts`):

| Module Folder | What It Does |
| :--- | :--- |
| `backend/src/modules/auth/` | **Login & SSO:** Student Google Workspace SSO (`sso.service.ts`), `#token=` hash callback redirect with strict `isAllowedRedirectUrl` (`auth.schemas.ts`), and admin cookie login (`httpOnly`, `sameSite: 'strict'`). |
| `backend/src/modules/students/` | **Student Core:** Profile, dashboard, photo upload, skills, change requests, Live Intro Studio onboarding (`onboarding.service.ts`), video upload/playback tickets, PDF resume upload/parsing, registrations, standalone & event-linked teams (`teams.service.ts`), team invitations, and notifications. |
| `backend/src/modules/portfolio/` | **Portfolio Items:** Projects (including team-linked projects), achievements, and certificates. *(Protected boundary: avoid edits outside scoped portfolio tasks.)* |
| `backend/src/modules/events/` | **Events & Hackathons:** Manages events, scheduling, eligibility, registration fields, and student sign-ups. |
| `backend/src/modules/media/` | **Media & Drive Adapter (`media/drive/`):** Encapsulates Google Drive folder creation, browsing, resumable uploads, quota inspection, thumbnails, and byte-range streaming (`browse.ts`, `folders.ts`, `resumable.ts`, `fileStream.ts`, `quota.ts`, `thumbnail.ts`, `upload.ts`, etc.). |
| `backend/src/modules/github/` | **GitHub Integration:** PKCE OAuth linking (discards student token after reading identity), public repo sync via server token with rate-limit reserve, and derived skills (`SkillSourceMap`). |
| `backend/src/modules/codechef/` | **CodeChef Integration:** Connects and verifies CodeChef handles, syncs profile/contest/heatmap data, and serves student, admin, and internal tick endpoints. |
| `backend/src/modules/leetcode/` | **LeetCode Integration:** Cached GraphQL profile lookups, student/admin leaderboards, and admin resync endpoints (`LeetCodeAccount`, `LeetCodeProfileData`). |
| `backend/src/modules/learning-courses/` | **Learning Courses:** Course/lesson/module CRUD, Drive course-folder binding, direct lecture video uploads, and YouTube playlist import. |
| `backend/src/modules/learning-home/` | **Learning Home Router:** Unified student/admin Learning Hub router (`learning.router.ts`) and personalized Learning Hub feed. |
| `backend/src/modules/learning-progress/` | **Learning Progress:** Enrollment checks, lesson completion, watch-time updates (`keepalive`-safe), and video playback lease orchestration. |
| `backend/src/modules/learning-quizzes/` | **Learning Quizzes:** Quiz authoring, attempt lifecycle, ownership checks, and automated grading (`quizzes.grader.ts`). |
| `backend/src/modules/learning-reports/` | **Learning Reports:** Admin course progress, quiz performance, and enrollment analytics. |
| `backend/src/modules/video-cache/` | **Drive → R2 Video Cache:** Atomic single-flight Drive-to-Cloudflare R2 caching (`cache.service.ts`), active tab `VideoLease` management, next-lesson pre-warming, and idle eviction (`cache-eviction.service.ts`). |
| `backend/src/modules/resources/` | **Study Resources:** Semester-gated study materials (enforces `403` for future semesters and rejects unsafe HTML/SVG/script payloads). |
| `backend/src/modules/resume/` | **Resume Builder:** 8-step draft persistence (`ResumeDraft`), portfolio/profile data prefill (`prefill.ts`), async LaTeX PDF job queue (`ResumeJob`), PDF download, and adopting generated resumes to the student profile. |
| `backend/src/modules/search/` | **Portal Search:** Authenticated student search across peers, skills, and portal entities. |
| `backend/src/modules/moderation/` | **Review Queue:** Lets `MODERATOR` / `ADMIN` / `TEACHER` reviewers inspect videos, profiles, and portfolio items and approve, reject, or request changes. |
| `backend/src/modules/announcements/` | **Announcements:** Admin announcement composer, targeting, and scheduled publishing. |
| `backend/src/modules/voting/` | **Voting:** Voting campaigns, candidate management, and DB-enforced one-vote-per-student ballots. |
| `backend/src/modules/email/` | **Email & Automation:** Transactional email adapter (`email.adapter.ts`) supporting **Brevo HTTP API** (primary) and **Resend** (fallback), plus automated reminder rules, runs, and logs. |
| `backend/src/modules/public/` | **Public Endpoints (`controllers/`, `mediaStream.helper.ts`):** Public directory, public profiles, public events, public videos, and the `/api/public/media/*` proxy with opaque SHA-256 `buildMediaVersionToken` (`SEC-4` compliant — never leaks raw Drive IDs). |
| `backend/src/modules/admin/` | **Admin Operations:** Stats, student management, submission review, `TEACHER` & `SUPER_ADMIN` RBAC (`roles.*`), portal settings, storage health, academic-year promotion, retention, and audit logs. |

### Backend Helpers, Infrastructure, Middleware & Jobs

| Folder / File | What It Does |
| :--- | :--- |
| `backend/src/config/env.ts` | Single reader of `process.env` — validates secrets, `ALLOWED_ORIGINS`, feature flags (`FEATURE_LEARNINGHUB`, `FEATURE_CODECHEF`, `FEATURE_VIDEO_CACHE`, `FEATURE_GITHUB_PORTFOLIO`), R2 credentials, Brevo/Resend keys, and resume builder limits. |
| `backend/src/config/constants.ts` | Shared constants (internal event ID, pagination/file defaults). |
| `backend/src/config/staticAssets.ts` | Serves the built `admin-client` bundle and optional frontend static assets with cache headers. |
| `backend/src/infrastructure/prisma.ts` | Single shared `PrismaClient` instance and connection setup. |
| `backend/src/infrastructure/prismaMutationHook.ts` | Invalidates in-memory `TtlCache` entries automatically when Prisma models mutate. |
| `backend/src/infrastructure/dbTiming.ts` | `AsyncLocalStorage` tracker for per-request `Server-Timing` DB duration headers. |
| `backend/src/infrastructure/r2.ts` | Cloudflare R2 S3-compatible client for streaming uploads, presigned playback URLs, and object eviction. |
| `backend/src/infrastructure/email.ts` | Exposes `emailEnabled` readiness flag based on Brevo/Resend and sender config. |
| `backend/src/infrastructure/codechef.client.ts` | HTTP client for fetching CodeChef stats, ratings, contests, and heatmaps. |
| `backend/src/infrastructure/health.ts` | `/health` and `/ready` probe handlers. |
| `backend/src/infrastructure/processGuards.ts` | Process-level `unhandledRejection` / `uncaughtException` structured logging guards. |
| `backend/src/middleware/auth.ts` | `requireAdminAuth` verifying admin `httpOnly` cookie / Bearer JWT (`JWT_SECRET`). |
| `backend/src/middleware/adminRoleGuard.ts` | Enforces `SUPER_ADMIN`, `FULL_ADMIN_ROLES`, and `REVIEWER_ROLES` (including `TEACHER`) with short-lived mutation-invalidated role cache. |
| `backend/src/middleware/studentAuth.ts` | `requireStudentAuth` (cookie/Bearer JWT) and `requireStudentVideoAccess` (accepts 60s HMAC-signed `?ticket=` for `<video src>` without exposing long-lived JWTs in URLs). |
| `backend/src/middleware/rateLimiter.ts` | `express-rate-limit` rules for `/api`, `/admin/api`, submissions, playback, and login endpoints. |
| `backend/src/middleware/upload.ts` | Multer memory-storage upload handlers with size caps. |
| `backend/src/middleware/errorHandler.ts` | Central error translator mapping `AppError`, Prisma (`P2002`/`P2025`), Multer, and JWT errors to `{ error, message, details?, requestId }`. |
| `backend/src/middleware/requestId.ts` | Attaches `req_<hex>` `X-Request-Id` to every request. |
| `backend/src/services/validation.service.ts` | Magic-byte (`file-type`), Sharp image decoding, PDF signature, video header, and unsafe HTML/SVG/script validation. |
| `backend/src/services/limits.service.ts` | Reads and caches dynamic portal upload limits from `PortalSettings`. |
| `backend/src/jobs/` | Background schedulers and workers: `announcementScheduler.ts`, `codechefSyncScheduler.ts`, `githubSyncScheduler.ts`, `quizReminder.job.ts`, `retentionJob.ts`, and `resumeWorker.ts`. |
| `backend/src/utils/` | `appError.ts`, `asyncHandler.ts`, `logger.ts`, `rangeParser.ts`, and `ttlCache.ts`. |

### Backend Tests (`backend/tests/`)

105 Vitest test files (`*.test.ts`, organized at root plus `infrastructure/`, `integration/`, `modules/`, and `fixtures/`) covering auth error envelopes, `TEACHER` RBAC (`admin.teacher-rbac.test.ts`), Brevo/Resend dispatch (`email.adapter.test.ts`), R2 video cache & pre-warming (`video-cache-prewarm.test.ts`, `modules/video-cache/`), resume builder & prefill (`resume.builder.test.ts`, `resume.prefill.test.ts`), origin/header security (`security.origin-headers.test.ts`), `SEC-4` media proxy security (`public.media.security.test.ts`, `public.media.proxy.test.ts`), teams & team projects (`team.creation.test.ts`, `portfolio.team-projects.test.ts`), CodeChef, GitHub, and Learning Hub.

---

## 5. Student & Public Website (`web/`)

The **web** app is the student and public-facing portal built with **React 18**, **Vite**, **Tailwind CSS**, **TanStack React Query**, **Framer Motion**, and **TypeScript**.

### Web Core Files

| File / Folder | What It Does |
| :--- | :--- |
| `web/index.html` | Main HTML entry point loading fonts and `/init-theme.js`. |
| `web/public/init-theme.js` | External pre-paint script (CSP-compliant) that applies the stored `elite-theme` (`light`/`dark`/`system`) before first paint and fires a non-blocking `/health` wake ping in production. |
| `web/vercel.json` | Vercel SPA rewrites and strict security headers (`X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`). |
| `web/src/main.tsx` | Mounts React, bootstraps session tokens synchronously, and wraps `App` with React Query persistence. |
| `web/src/App.tsx` | Lazy-loaded routes, `PublicThemeProvider` vs `StudentThemeProvider`, `protectedShell()`, and `VITE_FEATURE_*` route guards. |
| `web/src/router/routePrefetch.ts` | Hover/idle chunk prefetchers for student and public routes. |
| `web/src/context/SessionContext.tsx` | Manages verified student session state, multi-tab logout sync (`storage` listener), and `401` cache teardown. |
| `web/src/context/ThemeContext.tsx` | Manages Light/Dark/System theme state across public and student routes. |
| `web/src/index.css` | Master styling entry importing `shared/tokens.css`, Tailwind layers, and view-transition rules. |
| `web/package.json` | Web app dependencies and scripts (`dev`, `build`, `lint`, `test`, `test:e2e`). |
| `web/vite.config.ts`, `web/vitest.config.ts`, `web/playwright.config.ts`, `web/tailwind.config.js` | Build, Vitest, Playwright, and Tailwind configs. |
| `web/public/` | Static icons, logos (light/dark `.png`/`.webp`), `init-theme.js`, `intro.svg`, `site.webmanifest`. |

### Web Features (`web/src/features/`)

Each of the **17 feature folders** follows `pages/ → components/ → hooks/ → api/index.ts`:

| Feature Folder | What It Does |
| :--- | :--- |
| `web/src/features/auth/` | **Login:** Google Workspace SSO entry and login card. |
| `web/src/features/onboarding/` | **Live Intro Studio (`OnboardingStudioPage`):** Interactive multi-act onboarding experience with reactive Spark mascot and guided profile/video/resume setup. |
| `web/src/features/dashboard/` | **Student Dashboard:** Readiness progress, task board, upcoming events, activity feed, GitHub banner, and Learning Hub quick card. |
| `web/src/features/profile/` | **Profile & Settings:** Profile overview, edit profile, photo crop/upload, academic change requests, and theme/account settings. |
| `web/src/features/public-profile/` | **Public Showcase:** Recruiter-facing student showcase (`/students/:rollNo`) displaying verified badges, skills, intro video, CodeChef, GitHub, and portfolio. |
| `web/src/features/video/` | **Self-Intro Video:** Upload, record, preview via short-lived playback tickets, toggle public visibility, and view moderation feedback. |
| `web/src/features/resume/` | **Resume Builder & PDF Upload:** 8-step LaTeX Resume Builder with portfolio prefill (`ResumePage.tsx`, `steps/`), async job polling, PDF adoption, PDF upload (`ResumeUploadSection.tsx`), and sandboxed `PublicResumeViewerPage.tsx`. |
| `web/src/features/portfolio/` | **Portfolio:** Projects (including team-linked projects), awards, and certificates. *(Protected boundary: avoid edits outside scoped portfolio tasks.)* |
| `web/src/features/events/` | **Events & Registrations:** Public and authenticated event browsing, deadline/capacity/eligibility gating, dynamic registration forms, and registration management. |
| `web/src/features/teams/` | **Teams:** Standalone and event-linked team creation, invitations (double-submit guarded), member management, and linked project views. |
| `web/src/features/voting/` | **Voting:** Event voting campaigns and irreversible ballot confirmation. |
| `web/src/features/directory/` | **Student Directory:** Paginated, filterable directory of public student profiles. |
| `web/src/features/notifications/` | **Notifications & Announcements:** Notification center, unread polling, and announcement detail view. |
| `web/src/features/github/` | **GitHub Sync:** OAuth connect, cooldown-guarded sync, top-5 repo showcase picker, and read-only derived skills. |
| `web/src/features/codechef/` | **CodeChef Integration:** Handle connection, rating chart, submission heatmap, contest history table, and public showcase section. |
| `web/src/features/leetcode/` | **LeetCode Integration:** Linked profile view, solved breakdown, and leaderboard. |
| `web/src/features/sub-admin/` | **Sub-Admin Portal (`/sub-admin`):** Scoped login, review queue, analytics, announcements, voting, and heatmap views. |
| `web/src/features/learning/` | **Learning Hub:** Course catalog, enrolled courses, YouTube and R2-cached lesson video players, `usePlayback` active tab lease + `fetch keepalive` tear-down, `useNextLessonPrewarm` automatic next-video pre-warming, quizzes, and transcripts. |
| `web/src/features/resources/` | **Study Resources:** Semester-filtered study materials (`SemesterTabs`, `SubjectCard`, `ResourceItem`). |

### Web Public Pages (`web/src/pages/`)

| File / Folder | What It Does |
| :--- | :--- |
| `web/src/pages/public/HomePage.tsx` | Public landing page with hero, spotlight student strip, directory search band, and upcoming events. |
| `web/src/pages/public/components/` | `HomeHero.tsx`, `HomeSearchBand.tsx`, `HomeSpotlightCard.tsx`, `HomeStudentStrip.tsx`, `HomeEventsBand.tsx`. |

### Web Shared UI, Motion, Mascot & Helpers (`web/src/shared/`)

| Folder / File | What It Does |
| :--- | :--- |
| `web/src/shared/api/` | `client.ts` (Axios + `ApiError` normalization), `upload.ts`, `oauth.ts`, `github.ts`, `publicVideos.ts`, `notificationPolling.ts`. |
| `web/src/shared/layout/` | `AppLayout.tsx`, `PublicLayout.tsx`, `Navbar.tsx`, `Sidebar.tsx`, `TopBar.tsx`, `CategorySubNav.tsx`, `BottomTabBar.tsx`, `PublicBottomTabBar.tsx`, `DoorsMenu.tsx`, `Footer.tsx`, `ThemeToggle.tsx`, `PageTransition.tsx`. |
| `web/src/shared/ui/` | 30 reusable UI primitives (`Button.tsx`, `Input.tsx`, `Modal.tsx`, `ConfirmDialog.tsx`, `Toast.tsx`, `Skeleton.tsx`, `ErrorState.tsx`, `EmptyState.tsx`, `FileField.tsx`, `PhotoCropModal.tsx`, `VideoPlayer.tsx`, etc.). |
| `web/src/shared/motion/` | `BentoCard.tsx`, `KineticHeading.tsx`, `CountUpNumber.tsx`, `MorphAccordion.tsx`, `MorphActionButton.tsx`, `MorphBlob.tsx`, `MorphFilterBar.tsx`, `ViewModeMorph.tsx`. |
| `web/src/shared/mascot/` | `SparkMascot.tsx`, `PublicSparkCompanion.tsx`, `sparkPaths.ts`, `useSparkEyeTracking.ts`. |
| `web/src/shared/lib/` | `queryClient.ts` (persisted cache + `removeQueries` on auth clear), `motion.ts`, `theme.ts`, `celebrate.ts`, `flyToTarget.ts`, `cn.ts`. |
| `web/src/shared/utils/` | `sessionBootstrap.ts` (`#token=` hash capture & clean URL replacement), `safeUrl.ts`, `socialLinks.ts`, `notificationRouting.ts`, `prefetch.ts`, `cropImage.ts`, `formatDate.ts`, `photoStyle.ts`, `status.ts`. |
| `web/src/shared/hooks/` | `useTheme.ts`, `useReducedMotion.ts`, `useCountUp.ts`, `useMediaQuery.ts`, `useScrollCompact.ts`, `useAutoHideControls.ts`, `useKeyboardOpen.ts`, `useSmoothScroll.ts`, `useTypewriter.ts`. |

### Web E2E Tests (`web/tests/`)

| File | What It Does |
| :--- | :--- |
| `web/tests/onboarding-studio.spec.ts` | Playwright end-to-end spec for the Live Intro Studio onboarding flow. |
| `web/tests/sso-smoke.spec.ts` | Local Playwright smoke test for Google SSO login (requires local backend & secret; not run in CI). |

---

## 6. Admin Control Panel (`admin-client/`)

The **admin-client** is a separate, private React application for teachers (`TEACHER`), moderators, event managers, admins, and `SUPER_ADMIN` coordinators, served at `/admin`.

### Admin Core Files

| File / Folder | What It Does |
| :--- | :--- |
| `admin-client/index.html` | Main HTML page for the admin portal. |
| `admin-client/src/main.tsx` | Bootstraps the admin React application. |
| `admin-client/src/App.tsx` | Defines `ProtectedLayout`, `TeacherRouteGuard`, lazy admin routes, and `AuthProvider` re-export. |
| `admin-client/src/context/AuthContext.tsx` | Cookie-based admin authentication state (`/admin/me`, `/admin/login`, `/admin/logout`). |
| `admin-client/src/context/ThemeContext.tsx` | Per-admin Dark/Light/System theme state with synchronized `startViewTransition` parity. |
| `admin-client/src/router/routePrefetch.ts` | Idle and hover route chunk prefetchers for admin pages. |
| `admin-client/src/index.css` | Admin styling entry importing `shared/tokens.css` and view-transition rules. |
| `admin-client/package.json`, `vite.config.ts`, `vitest.config.ts`, `tailwind.config.js` | Admin build, test, proxy (`/admin/api`), and Tailwind configuration (builds into `backend/public/admin/`). |
| `admin-client/public/` | Admin favicons, logos, and `admin-lock.svg`. |

### Admin Features (`admin-client/src/features/`)

All **16 admin feature folders**:

| Feature Folder | What It Does |
| :--- | :--- |
| `admin-client/src/features/moderation/` | **Review Queue:** Accessible to both full admins and `TEACHER` reviewers — inspect videos/submissions, rate, approve, reject, or request changes. |
| `admin-client/src/features/students/` | **Student Management:** Paginated student roster, detail tabs, status/feature toggles, and academic change requests. |
| `admin-client/src/features/events/` | **Events & Voting:** Event CRUD wizard, publish/close/archive controls, voting campaigns, and results. |
| `admin-client/src/features/registrations/` | **Registrations, Teams & Exports:** Event registration rosters, `AdminTeamsPage.tsx`, and CSV/Excel exports (`ExportsPage.tsx`). |
| `admin-client/src/features/resumes/` | **Resume Jobs Monitor:** `AdminResumeJobsPage.tsx` for inspecting LaTeX resume build jobs and status. |
| `admin-client/src/features/analytics/` | **Dashboard & Analytics:** KPI cards, engagement index, quality breakdown, and year distribution. |
| `admin-client/src/features/announcements/` | **Announcements:** Compose, target, and schedule campus notices. |
| `admin-client/src/features/email-automation/` | **Automated Emails:** Manage reminder automation rules, run history (`EmailRunsTable`), and delivery logs (`EmailLogsTable`). |
| `admin-client/src/features/learning/` | **Learning Hub Authoring:** Create/edit courses, bind Google Drive course folders, upload lecture videos directly to Drive, import YouTube playlists, build quizzes, and view enrollments/reports. |
| `admin-client/src/features/resources/` | **Study Resources:** Manage semester/subject study links and materials. |
| `admin-client/src/features/storage/` | **Storage & Video Cache:** Drive connector/quota (`DriveConnectorCard.tsx`), media inventory, and R2 `VideoCacheCard.tsx` (status, pre-warm, retry, purge idle, per-entry evict). |
| `admin-client/src/features/codechef/` | **CodeChef Manager:** Leaderboard, student CodeChef stats, CSV export, verify, resync, and unlink. |
| `admin-client/src/features/leetcode/` | **LeetCode Manager:** Leaderboard, student detail inspection, and resync controls. |
| `admin-client/src/features/github/` | **GitHub Monitor:** Connected GitHub accounts, sync logs, and manual resync. |
| `admin-client/src/features/roles/` | **Roles & RBAC (`SUPER_ADMIN`):** Manage admin users (including creating/managing `TEACHER` accounts), roles, and permissions. |
| `admin-client/src/features/settings/` | **Portal Settings:** Configure upload limits, retention policy, and academic year promotion. |
| `admin-client/src/features/activity-log/` | **Audit Logs:** Filterable audit log table, stats, and exports. |

### Shared Admin Tools (`admin-client/src/shared/`)

| Folder / File | What It Does |
| :--- | :--- |
| `admin-client/src/shared/api/` | `client.ts` (Axios + `ApiError`), `driveUpload.ts` (chunked/progress Drive upload client). |
| `admin-client/src/shared/layout/` | `Sidebar.tsx`, `AdminHeader.tsx`, `AdminBottomTabBar.tsx`, `AdminMoreSheet.tsx`, `AsymGrid.tsx`, `MasonryGrid.tsx`, `PageTransition.tsx`. |
| `admin-client/src/shared/ui/` | `LoginPage.tsx`, `Dialog.tsx`, `ConfirmDialog.tsx`, `BrandedLoading.tsx`, `BrandLogo.tsx`, `ErrorBoundary.tsx`, `PlatformIcons.tsx`. |
| `admin-client/src/shared/lib/` | `queryClient.ts`, `motion.ts`, `activeEvent.ts`, `roles.ts` (`isTeacherRole`, `isTeacherAllowedPath`). |
| `admin-client/src/shared/motion/` & `mascot/` | `BentoCard.tsx`, `KineticHeading.tsx`, `CountUpNumber.tsx`, `MorphAccordion.tsx`, `MorphActionButton.tsx`, `MorphFilterBar.tsx`, `ViewModeMorph.tsx`, `AdminSparkCompanion.tsx`. |
| `admin-client/src/shared/utils/` | `safeUrl.ts` (strict URL protocol sanitizer preventing `javascript:`/`data:` XSS), `formatDate.ts`. |

---

## 7. Shared Design & Styling (`shared/`)

| File Name | What It Does |
| :--- | :--- |
| `shared/tokens.mjs` | Master design tokens (ELITE red `#E11D48` brand, semantic surface/ink/border/status colors, typography, spacing, radii, shadows, motion). |
| `shared/tokens.css` | Generated CSS custom properties for Light (`:root`) and Dark (`[data-theme="dark"]` / `.dark`) themes. Regenerated via `npm run tokens`. |
| `shared/tailwind-preset.mjs` | Shared Tailwind CSS preset mapping semantic utility classes (`bg-surface`, `text-ink`, `bg-brand`, `border-edge`) to CSS variables. |

---

## 8. Helper Tools (`tools/`)

| Tool File | What It Does |
| :--- | :--- |
| `tools/build-tokens.mjs` | Generates `shared/tokens.css` from `shared/tokens.mjs` (or verifies sync with `--check`). |
| `tools/build-icons.py` | Generates favicon, PWA, and Apple touch icons for `web/public/` and `admin-client/public/`. |
| `tools/vendor-fonts.py` | Helper for vendoring fonts locally. |
| `tools/check-contrast.mjs` | Automated WCAG AA/AAA contrast checker across Light and Dark themes. |
| `tools/check-bundle-size.mjs` | Enforces the initial JS bundle size budget on `web/dist`. |
| `tools/check-migrations.mjs` | Guards Prisma migration files against edited history or forbidden `CONCURRENTLY` statements. |
| `tools/check-utilities.mjs` | Verifies Tailwind utility classes align with generated tokens and catches forbidden patterns. |
| `tools/migrate-classes.mjs` | Migration helper for replacing legacy CSS classes with semantic design token classes. |

---

## 9. Development Scripts (`scripts/`)

| File Name | What It Does |
| :--- | :--- |
| `scripts/dev.js` | Starts `backend` (`:5001`), `web` (`:5173`), and `admin-client` (`:5175/admin/`) concurrently with color-coded logs via `npm run dev`. |

---

## 10. Documentation (`docs/`)

`docs/README.md` is the documentation index.

| File / Folder | What It Does |
| :--- | :--- |
| `docs/README.md` | Documentation index and rules summary. |
| `docs/system-architecture.md` | System overview, process boundaries, and request flow. |
| `docs/architecture/` | `layers.md`, `backend.md`, `frontend.md`, and `database.md`. |
| `docs/api-and-data.md` | Route conventions, DTO contracts, error envelopes, and endpoint catalogue. |
| `docs/security.md` | Authentication, authorization, CORS/CSP, upload validation, and privacy controls. |
| `docs/operations.md` | Build, verification checks, health probes, scheduled jobs, and deployment order. |
| `docs/testing.md` | Test tooling, commands, coverage expectations, and known gaps. |
| `docs/style-and-principles.md` | Engineering principles, file/naming conventions, and non-negotiable hard limits. |
| `docs/design-patterns.md` | Recurring design and state patterns across the codebase. |
| `docs/redesign-plan.md` | UI/typography/motion redesign reference. |
| `docs/features/live-intro-studio.md` | Live Intro Studio onboarding architecture and UX blueprint. |
| `docs/decisions/` | Architecture Decision Records (`0001`–`0004`). |
| `docs/runbooks/` | Operational runbooks (`github-sync.md`, `video-cache.md`). |
| `docs/team/` | 5-member onboarding & collaboration guides (`README.md`, `01`–`05`, plus `prompts/`). |
| `docs/research/` & `docs/mcp-reference.md` | Reverse-engineering notes (`28-platform-reverse-engineering.md`) and MCP reference. |

---

## 11. Brand Assets (`assets/`)

| File Name | What It Does |
| :--- | :--- |
| `assets/elite logo.png` | High-resolution logo for the ELITE program. |
| `assets/sasi logo.png` | High-resolution logo for SASI Institute of Technology and Engineering. |

---

## 12. Quick Summary: How It All Works Together

1. **Student opens the browser:** `web/index.html` runs `/init-theme.js` to prevent theme flash, `web/src/main.tsx` bootstraps any `#token=` hash OAuth session via `sessionBootstrap.ts`, and `web/src/App.tsx` renders public or protected routes.
2. **Student logs in:** `web/src/features/auth/` starts Google Workspace SSO; `backend/src/modules/auth/` verifies the `@sasi.ac.in` account, signs a JWT, and redirects back with `#token=<jwt>` to an `ALLOWED_ORIGINS`-validated return URL.
3. **Student builds showcase & learns:** Students complete **Live Intro Studio** (`onboarding/`), upload a magic-byte-verified 60s video (`video/`), build a LaTeX resume prefilled from portfolio/GitHub data (`resume/`), form standalone or event teams (`teams/`), and watch **Learning Hub** lessons cached in Cloudflare R2 with automatic next-lesson pre-warming (`learning/` + `video-cache/`).
4. **Teacher or Admin reviews & operates:** `admin-client/` signs in via `httpOnly` cookie (`/admin/login`); `TEACHER` reviewers access scoped moderation queues (`TeacherRouteGuard` + `adminRoleGuard.ts`), while full admins and `SUPER_ADMIN` manage students, courses, R2 cache, Brevo/Resend email automations, and RBAC roles.
5. **Public showcase goes live:** Visitors browse `/students/:rollNo` (`public-profile/`), where all photos, thumbnails, resumes, and approved videos stream safely through `/api/public/media/*` with opaque SHA-256 `buildMediaVersionToken` ETags and zero raw Drive IDs (`SEC-4`).
