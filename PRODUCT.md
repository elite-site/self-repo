# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (Student Web — `web/`):** Undergraduate engineering students (Years 1–4, Department of Information Technology, SASI Institute of Technology & Engineering) building their verified recruiter-ready showcase (skills, GitHub repos, CodeChef ratings, LaTeX-built or uploaded resume PDF, 60s intro video), forming standalone or event-linked teams, discovering peers/events, and completing Learning Hub courses and quizzes.
- **Secondary (Public Visitors — `web/`):** Campus recruiters, faculty, and prospective peers browsing the public directory (`/students`), public student showcase (`/students/:rollNo`), sandboxed public resume viewer (`/students/:rollNo/resume`), approved intro videos, and public events (`/events`).
- **Tertiary (Coordinators, Faculty & Reviewers — `admin-client/`):** `SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, and scoped `TEACHER` sub-admin reviewers moderating intro videos/resumes/portfolio items, managing student rosters, GitHub/CodeChef sync, Learning Hub courses/Drive uploads/quizzes, R2 video cache operations, email automations, RBAC roles, and analytics.

## Product Purpose

ELITE Student Portal turns fragmented academic profiles into a live, proof-of-work student showcase—combining automated GitHub & CodeChef verification, portfolio-prefilled LaTeX resume generation and deterministic PDF parsing, moderated self-introduction videos, collaborative teams & events, and structured Learning Hub upskilling under one unified student and admin platform.

## Positioning

Unlike generic college LMSs or static resume forms, ELITE anchors every student profile on **verified proof-of-work** (GitHub repo/language evidence, CodeChef stats, magic-byte-verified resumes & proofs, and moderated 60-second video introductions) paired with an interactive **Live Intro Studio** onboarding experience and an edge-cached **Learning Hub** video pipeline.

## Operating Context

- Desktop and mobile browsers (`375px` to `1440px+`), often in campus computer labs or on student phones under both bright daylight (Light mode) and late-night study lighting (Dark mode).
- Shared design system in `shared/tokens.mjs` -> `shared/tokens.css` & `shared/tailwind-preset.mjs` consumed by both `web/` and `admin-client/`, with synchronized `startViewTransition` theme switching.
- Strict initial bundle performance budget (`tools/check-bundle-size.mjs`: 190 KB initial JS gzip) and automated WCAG AA contrast checks (`tools/check-contrast.mjs`, `tools/check-utilities.mjs`).

## Core Product Capabilities

- **Live Intro Studio & Showcase (`onboarding/`, `profile/`, `video/`, `public-profile/`):** Guided multi-act onboarding with reactive Spark mascot, profile completion tracking, magic-byte-verified photo cropping/video uploads, short-lived video playback tickets, and public recruiter profiles.
- **Learning Hub, Drive Uploads & R2 Video Cache (`learning-*`, `video-cache/`, `resources/`):** Structured courses, YouTube and Google Drive lecture videos, quizzes, transcripts, semester-gated study resources, direct admin Drive folder creation & chunked video upload (`admin-client/src/shared/api/driveUpload.ts`), on-demand single-flight Drive → Cloudflare R2 caching (`VideoCache` + `VideoLease` tab heartbeats), and automatic next-lesson R2 pre-warming (`useNextLessonPrewarm`).
- **Resume Builder with Portfolio Prefill (`resume/`, `backend/src/jobs/resumeWorker.ts`):** 8-step LaTeX-backed Resume Builder (`ResumeDraft` / `ResumeJob`) that prefills personal details, summary, education, skills, projects, and achievements from the student's live profile/portfolio, compiles PDFs asynchronously via a dedicated worker (`backend/src/worker.ts`), and supports one-click adoption to the student's public profile alongside direct PDF upload & parsing.
- **Teams (Standalone & Event-Linked) & Team Projects (`teams/`, `portfolio/`):** Students create standalone or event-linked teams (default 2–6 members), manage double-submit-guarded invitations and rosters, and link portfolio projects to teams so team owners and leaders share project management.
- **GitHub & CodeChef Proof Sync (`github/`, `codechef/`):** PKCE GitHub OAuth (token discarded after identity read, server-token repo sync with rate-limit reserve, top-5 repo showcase, read-only derived skills) and CodeChef handle verification, rating charts, activity heatmaps, contest tables, and admin leaderboards.
- **Events, Registrations & Voting (`events/`, `voting/`):** Deadline/capacity/eligibility-gated events, dynamic registration forms, team attachments, and transactional voting campaigns with database-enforced one-vote-per-student uniqueness.
- **Teacher RBAC (`TEACHER` under `SUPER_ADMIN`):** Scoped `TEACHER` reviewer role managed by `SUPER_ADMIN` in `/admin/roles`, enforced on both backend routes (`adminRoleGuard.ts`) and `admin-client` (`TeacherRouteGuard`, `shared/lib/roles.ts`) for moderation access without exposing full admin settings.
- **Email Automation (Brevo + Resend) (`email/`, `email-automation/`):** Transactional and scheduled reminder emails dispatched through `backend/src/modules/email/email.adapter.ts` using **Brevo HTTP API** as primary provider with **Resend** fallback, plus run history and delivery logs.
- **Security & Accessibility Hardening (`Plans 1–6`):**
  - `SEC-4` closed across public/student endpoints: raw `driveFileId` and direct Drive preview URLs are stripped from public DTOs and served via `/api/public/media/*` with opaque SHA-256 `buildMediaVersionToken` ETags.
  - `#token=` URL-hash OAuth delivery (no long-lived `?token=` query auth), strict `ALLOWED_ORIGINS` allowlists (on both CORS and OAuth `returnTo`), scoped 60s video playback tickets, and `fetch(..., { keepalive: true })` tear-down with `Authorization: Bearer` headers.
  - Strict CSP (`frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy` headers in `vercel.json`, `web/vercel.json`, and Helmet (`web/public/init-theme.js` externalized).
  - Magic-byte upload validation across all media types, `safeUrl()` sanitization in both `web/` and `admin-client/`, sandboxed resume/proof iframes, multi-tab session cache isolation, `44px+` touch targets, WCAG AA contrast in Light & Dark modes, and `prefers-reduced-motion` parity.

## Capabilities and Constraints

- **Portfolio Boundary:** `web/src/features/portfolio/` and `backend/src/modules/portfolio/` remain protected from unrequested general refactors outside explicitly scoped portfolio/team-project work.
- **Security & Privacy (`SEC-1`–`SEC-10`):** Opaque `/api/public/media/...` URLs only (zero exposed Drive IDs), synthetic test data only, full keyboard & screen-reader accessibility (`44px+` touch targets), and `prefers-reduced-motion` parity.
- **Database Stability:** Pooled `DATABASE_URL` with `TtlCache` + `prismaMutationHook.ts` invalidation to prevent `P2024` pool exhaustion under concurrent student and organizer traffic.

## Brand Commitments

- **Brand Name:** ELITE — Department of Information Technology, SASI Institute of Technology and Engineering (`sasi.ac.in`).
- **Pinned Brand Anchor:** ELITE Red (`#E11D48` / `--brand`, derived from `#C41230`) MUST remain the primary interactive brand hue across Light and Dark modes.
- **Theme Parity:** Both Light and Dark themes are mandatory and controlled via `shared/tokens.mjs`.
- **Flat Solid Surfaces:** Zero CSS gradients anywhere (`linear-gradient`, `radial-gradient`, `bg-gradient-*`); flat solid fills only.
- **Aesthetic & Motion Direction:** **Kinetic Studio** precision (Bricolage Grotesque display, Geist/Inter UI & body, JetBrains Mono tabular telemetry, asymmetric Bento grids, Spark mascot + GSAP MorphSVG, GPU-composited `transform`/`opacity` animations) paired with crisp daily Operate surfaces (`Dashboard`, `Learning`, `Admin`).

## Evidence on Hand

- `backend/` Node.js + Express + Prisma (61 models, 41 enums, 35 migrations, 23 modules) + PostgreSQL + Cloudflare R2 + Google Drive + Brevo/Resend + GitHub/CodeChef/LeetCode + standalone `worker.ts` (105 test files).
- `web/` React 18 + Vite + Tailwind + Framer Motion + GSAP (`MorphSVGPlugin`) + `canvas-confetti` + Lucide icons (`lucide-react`) — 19 feature folders, 64 test files.
- `admin-client/` React 18 + Vite + Tailwind + Framer Motion + Lucide icons — 17 feature folders, 28 test files.
- `shared/tokens.mjs`, `shared/tailwind-preset.mjs`, `tools/build-tokens.mjs`, `tools/check-contrast.mjs`, `tools/check-utilities.mjs`, `tools/check-bundle-size.mjs`, `tools/check-migrations.mjs`.

## Product Principles

1. **Proof Over Claims:** Visually separate verified GitHub/CodeChef/moderated artifacts from self-declared claims across every student and admin view.
2. **Zero Blank Canvas:** Guide first-time users into motion and momentum before asking for manual form entry.
3. **One System, Two Modes:** Public showcase surfaces lead with atmospheric expression; daily Operate surfaces (`Dashboard`, `Learning`, `Admin`) lead with crisp scanability, speed, and zero clutter.
4. **Universal Accessibility & Speed:** Every kinetic surface respects `prefers-reduced-motion`, hits WCAG AA contrast in Light & Dark mode, and stays inside the initial JS budget.
