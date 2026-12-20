# UI Architecture, Wireframes, Tables & Flowcharts

This document reflects the **exact current UI architecture** in `web/`, `admin-client/`, and `shared/`. Every shell, navigation group, route, and table below is taken directly from the live source files.

---

## 1. High-Level Multi-Shell Architecture

```mermaid
flowchart TB
  Browser["Browser (375px – 1440px+)"]

  subgraph WebApp["web/ SPA (served at / or Vercel)"]
    PubShell["PublicLayout<br/>Navbar + PageTransition + PublicBottomTabBar + PublicSpark"]
    Hybrid["Hybrid Routes (/events, /events/:id)<br/>PublicLayout when signed out<br/>PortalShell when signed in"]
    StuShell["PortalShell (StudentThemeProvider)<br/>Sticky TopBar (6 Solea-underline links) +<br/>CategorySubNav + BottomTabBar (mobile) + MascotCompanion"]
    SubAdm["/sub-admin (StudentThemeProvider)<br/>SubAdminPortalPage (Login, Review, Analytics, Voting, Heatmap)"]
  end

  subgraph AdminApp["admin-client/ SPA (served at /admin)"]
    LoginUI["LoginPage (unauthenticated)"]
    RoleGuard["RoleRouteGuard<br/>(isPathAllowedForRole)"]
    FullShell["Full Admin Shell<br/>SUPER_ADMIN / ADMIN<br/>Left Sidebar (8 groups) + AdminHeader + AdminSparkCompanion"]
    ScopedShell["Scoped Sub-Admin Shell<br/>EVENT_MANAGER / MODERATOR / TEACHER<br/>Filtered Sidebar + Mobile Bottom Dock + SubAdminHomePage"]
  end

  Browser --> WebApp
  Browser --> AdminApp
  AdminApp --> LoginUI
  LoginUI -->|pc_admin_session httpOnly| RoleGuard
  RoleGuard -->|SUPER_ADMIN / ADMIN| FullShell
  RoleGuard -->|EVENT_MANAGER / MODERATOR / TEACHER| ScopedShell
```

---

## 2. Current Wireframe Layouts

### 2.1 Public Layout (`web/` — `PublicLayout.tsx`)
Used by `/`, `/login` (`showNavbar=false`), `/students`, `/students/:rollNo` (`showNavbar=false`), `/students/:rollNo/resume`, and signed-out `/events*`.

```text
+-----------------------------------------------------------------------+
| [ELITE]     Home   Directory   Events       [Theme]   [Sign In]       | <- Sticky Navbar
+-----------------------------------------------------------------------+
|                                                                       |
|  Hero / Spotlight / Directory Grid / Profile Showcase / Resume Frame  |
|  +----------------------+  +----------------------+  +--------------+ |
|  | Flat Solid Card      |  | Flat Solid Card      |  | Spotlight    | |
|  | bg-surface / edge    |  | bg-surface / edge    |  | PublicSpark  | |
|  +----------------------+  +----------------------+  +--------------+ |
|                                                                       |
+-----------------------------------------------------------------------+
| Mobile (<md): [Home]  [Directory]  [Events]  [Sign In]                | <- PublicBottomTabBar
+-----------------------------------------------------------------------+
```

### 2.2 Authenticated Student Shell (`web/` — `AppLayout.tsx` + `TopBar.tsx` + `CategorySubNav.tsx`)
> **Note:** The current student portal uses a **full-width sticky `TopBar`** with 6 centered Solea-underline category links (no desktop left sidebar), plus a contextual horizontal `CategorySubNav` pill bar underneath for grouped sections.

```text
+-----------------------------------------------------------------------+
| [ELITE Student Portal]  Dashboard  Learn  Portfolio  Resume  Events   | <- TopBar (h-14, sticky)
|                                          Profile  [Theme][Bell(N)][v] |    backdrop-blur-xl
+-----------------------------------------------------------------------+
| PORTFOLIO  [Projects] [Achievements] [Certificates] [GitHub]          | <- CategorySubNav
|            [CodeChef] [LeetCode] [Intro Video]                        |    (auto-hidden on /)
+-----------------------------------------------------------------------+
|                                                                       |
|  Main Workspace (max-w-canvas, PageTransition, ErrorBoundary)         |
|  +-------------------------------+  +------------------------------+  |
|  | Primary Bento Surface         |  | Proof / Telemetry Surface    |  |
|  | (bg-surface, flat solid fill) |  | (GitHub / CodeChef / LC)     |  |
|  +-------------------------------+  +------------------------------+  |
|  +------------------------------------------------------------------+ |
|  | Active Route View (Dashboard, Resume Steps, LessonPlayer, Teams) | |
|  +------------------------------------------------------------------+ |
|                                                       [Spark] (o o)   | <- MascotCompanion
+-----------------------------------------------------------------------+
| Mobile (<md): [BottomTabBar + More Drawer]                            | <- BottomTabBar
+-----------------------------------------------------------------------+
```

### 2.3 Admin & Reviewer Shell (`admin-client/` — `ProtectedLayout` + `Sidebar.tsx` + `AdminHeader.tsx`)
```text
+--------------------+--------------------------------------------------+
| [ELITE] Admin      | [≡] [Role Badge] [Pending N] [Theme] [Logout]    | <- AdminHeader
+--------------------+--------------------------------------------------+
| OVERVIEW           |                                                  |
|  Home (scoped)     |  Main Workspace (scrollContainerRef, max-w-canvas)
|  Dashboard         |                                                  |
| STUDENTS           |  +--------+ +--------+ +--------+ +-----------+  |
|  All students      |  | KPI 1  | | KPI 2  | | KPI 3  | | KPI 4     |  |
|  GitHub            |  +--------+ +--------+ +--------+ +-----------+  |
|  CodeChef          |                                                  |
|  LeetCode          |  +--------------------------------------------+  |
|  Moderation queue  |  | Data Table / Split Moderation Preview /    |  |
| LEARNING           |  | Course Editor / Drive Upload / RBAC Matrix |  |
|  Courses & Quizzes |  +--------------------------------------------+  |
|  Resources         |                                                  |
| EVENTS             |                                                  |
|  All events        |                                                  |
|  Registrations     |                                                  |
|  Teams             |                                                  |
| VOTING             |                                                  |
|  Voting Management |                                                  |
|  Voting Results    |                                                  |
| COMMUNICATIONS     |                                                  |
|  Announcements     |                                                  |
|  Email Automation  |                                                  |
|  Email History     |                                                  |
| DATA               |                                                  |
|  Analytics         |                                                  |
|  Exports           |                                                  |
| SYSTEM             |                                                  |
|  Storage           |                                                  |
|  Roles & Perms *   |                                   [Ops Spark]    | <- AdminSparkCompanion
|  Audit Logs        |                                                  |
|  Resume Jobs       |                                                  |
|  Settings          |                                                  |
+--------------------+--------------------------------------------------+
| Mobile (<md): Floating AdminBottomTabBar + Draggable AdminMoreSheet   |
+-----------------------------------------------------------------------+
```
`*` `Roles & Permissions` is `superAdminScoped: true` (strictly `SUPER_ADMIN`).

---

## 3. Complete Navigation Tables

### 3.1 Student `TopBar.tsx` + `CategorySubNav.tsx`
| TopBar Link | Default Path | Active Match Prefixes | `CategorySubNav` Items (exact order) |
|---|---|---|---|
| **Dashboard** | `/dashboard` | `/dashboard` | *(none)* |
| **Learn** *(or Resources if LearningHub off)* | `/learning` | `/learning*`, `/resources*` | `LearningHub` (`/learning`), `All Courses` (`/learning/courses`), `My Learning` (`/learning/my-learning`), `Resources` (`/resources`) *(hidden inside `/learning/lessons/*`)* |
| **Portfolio** | `/portfolio` | `/portfolio*`, `/github*`, `/codechef*`, `/leetcode*`, `/intro-video*` | `Projects` (`/portfolio/projects`), `Achievements` (`/portfolio/achievements`), `Certificates` (`/portfolio/certificates`), `GitHub` (`/github`), `CodeChef` (`/codechef`, flag-gated), `LeetCode` (`/leetcode`), `Intro Video` (`/intro-video`) |
| **Resume** | `/resume` | `/resume*` | *(none)* |
| **Events** | `/events` | `/events*`, `/registrations*`, `/teams*`, `/voting*` | `Events` (`/events`), `Registrations` (`/registrations`), `Teams` (`/teams`), `Voting` (`/voting`) |
| **Profile** | `/profile` | `/profile*`, `/notifications*`, `/announcements*`, `/settings*` | `Profile` (`/profile`), `Edit Profile` (`/profile/edit`), `Notifications` (`/notifications`), `Settings` (`/settings`) |

### 3.2 Admin `Sidebar.tsx` (`ADMIN_NAV_GROUPS`) & Role Access Matrix
Source of truth: `admin-client/src/shared/layout/Sidebar.tsx` and `admin-client/src/shared/lib/roles.ts`. Unknown roles fail closed.

| Group | Nav Label | Tab / Path | `SUPER_ADMIN` | `ADMIN` | `EVENT_MANAGER` | `MODERATOR` | `TEACHER` |
|---|---|---|:---:|:---:|:---:|:---:|:---:|
| **Overview** | Home | `/admin/home` | — | — | Yes | Yes | Yes |
| **Overview** | Dashboard | `/admin/dashboard` | Yes | Yes | — | — | — |
| **Students** | All students | `/admin/students` | Yes | Yes | Yes | Yes | Yes |
| **Students** | GitHub | `/admin/github` | Yes | Yes | — | — | — |
| **Students** | CodeChef *(flag-gated)* | `/admin/codechef` | Yes | Yes | — | — | — |
| **Students** | LeetCode | `/admin/leetcode` | Yes | Yes | — | — | — |
| **Students** | Moderation queue | `/admin/moderation` (`/submissions` alias) | Yes | Yes | — | Yes | Yes |
| **Learning** | Courses & Quizzes | `/admin/learning` | Yes | Yes | — | — | — |
| **Learning** | Resources | `/admin/resources` | Yes | Yes | — | — | — |
| **Events** | All events | `/admin/events` | Yes | Yes | Yes | — | — |
| **Events** | Registrations | `/admin/event-registrations` | Yes | Yes | Yes | — | — |
| **Events** | Teams | `/admin/teams` | Yes | Yes | Yes | — | — |
| **Voting** | Voting Management | `/admin/voting` | Yes | Yes | Yes | — | — |
| **Voting** | Voting Results | `/admin/voting-results` | Yes | Yes | Yes | — | — |
| **Communications** | Announcements | `/admin/communications` | Yes | Yes | Yes | — | — |
| **Communications** | Email Automation | `/admin/email-automation` | Yes | Yes | — | — | — |
| **Communications** | Email History | `/admin/email-history` | Yes | Yes | — | — | — |
| **Data** | Analytics | `/admin/analytics` | Yes | Yes | Yes | — | — |
| **Data** | Exports | `/admin/exports` | Yes | Yes | Yes | — | — |
| **System** | Storage | `/admin/storage` | Yes | — | — | — | — |
| **System** | Roles & Permissions * | `/admin/roles` | Yes | — | — | — | — |
| **System** | Audit Logs | `/admin/audit-logs` (`/activity` alias) | Yes | — | — | — | — |
| **System** | Resume Jobs | `/admin/resume-jobs` | Yes | Yes | — | — | — |
| **System** | Settings | `/admin/settings` | Yes | — | — | — | — |

---

## 4. Shared Design System & UI Component Primitives

### 4.1 Token Pipeline (`shared/`)
```mermaid
flowchart LR
  Tokens["shared/tokens.mjs<br/>(Single Source of Truth)"] --> Build["node tools/build-tokens.mjs<br/>(npm run tokens)"]
  Build --> CSS["shared/tokens.css"]
  Build --> Preset["shared/tailwind-preset.mjs<br/>(eliteTheme)"]
  CSS --> WebInit["web/public/init-theme.js<br/>(pre-paint data-theme + .dark)"]
  CSS --> AdmTheme["admin-client ThemeContext.tsx<br/>(startViewTransition)"]
  Preset --> WebTW["web/tailwind.config.js"]
  Preset --> AdmTW["admin-client/tailwind.config.js"]
  Build --> Guards["npm run tokens:check<br/>npm run check:contrast<br/>node tools/check-utilities.mjs"]
```

### 4.2 Key Visual & Accessibility Commitments
| Rule | Enforcement |
|---|---|
| Brand Accent | Pinned ELITE Red (`#E11D48` / `--brand`) across Light & Dark themes |
| Flat Solid Surfaces | Zero CSS gradients (`linear-gradient`, `radial-gradient`, `bg-gradient-*`) |
| Theme Parity | Both Light & Dark mandatory via `shared/tokens.mjs` |
| Touch Targets | Minimum `44px` on mobile (`Button.tsx`, `Modal.tsx` `size-11` close button) |
| Reduced Motion | `<MotionConfig reducedMotion="user">` in `web/src/main.tsx` + `useReducedMotion()` |
| Focus Management | `Modal.tsx` (`initialFocusRef` / `restoreFocusRef`), `ConfirmDialog.tsx` focuses **Cancel** first |
| Safe Rendering | `safeUrl()` in both apps, sandboxed PDF iframes, `rehype-sanitize` markdown notes |

### 4.3 Shared UI Primitive Catalog
- **`web/src/shared/ui/` (31 primitives):** `ActivityHeatmap`, `Avatar`, `Badge`, `BrandLogo`, `Button`, `Card`, `Chip`, `ConfirmDialog`, `EmptyState`, `ErrorBoundary`, `ErrorState`, `FileField`, `FileUploadZone`, `Input`, `MetricTile`, `Modal`, `PhotoCropModal`, `PlatformIcons`, `ProgressBar`, `ProgressSteps`, `RadialRing`, `ReadmeExcerptView`, `Select`, `Skeleton`, `StepIndicator`, `Tabs`, `Textarea`, `Toast`, `ToastProvider`, `TypewriterText`, `VideoPlayer`.
- **`admin-client/src/shared/ui/` (8 primitives):** `BrandLogo`, `BrandedLoading`, `Button`, `ConfirmDialog`, `Dialog`, `ErrorBoundary`, `LoginPage`, `PlatformIcons`.

---

## 5. Core User Journey Flowcharts

### 5.1 Student SSO, Hash-Token Bootstrap & Protected Shell Flow
```mermaid
flowchart TD
  Start([Visit / or /login]) --> HasToken{student_token in localStorage?}
  HasToken -->|No| PublicView[Render PublicLayout immediately]
  PublicView --> ClickSSO[Click Sign in with Google]
  ClickSSO --> Auth["GET /api/student/google/authorize"]
  Auth --> Google[Google Workspace SSO<br/>hd=sasi.ac.in]
  Google --> CB["GET /api/student/google/callback"]
  CB -->|Valid| Hash["Set pc_student_session cookie<br/>Redirect #token=JWT"]
  Hash --> Cap["captureTokenFromUrl()<br/>Save student_token & clear URL hash"]
  Cap --> Verify["GET /api/student/me"]
  HasToken -->|Yes| Verify
  Verify -->|401 / 403| Clear[Purge token + private cache → /]
  Verify -->|5xx / network| Retry[Show Retry Screen]
  Verify -->|200 OK| Onb{onboardingStatus?}
  Onb -->|Pending| Studio["/onboarding<br/>6-Act Live Intro Studio"]
  Onb -->|Complete / Dismissed| Dash["/dashboard"]
  Studio -->|Complete / Dismiss| Dash
```

### 5.2 Live Intro Studio (6-Act Shipped Flow)
Per `web/src/features/onboarding/` and `docs/features/live-intro-studio.md`:
- Uses **data-aware entry step (`utils/entryStep.ts`)** so the studio opens on the first act whose data is missing instead of re-asking completed fields.
- Pairs a **split-stage editor + Live Bento card (`layoutId` handoff)** with the **12-mood SVG Spark mascot (GSAP MorphSVG)**.

```mermaid
flowchart LR
  A1["Act 1: Focus Intent<br/>& Identity"] --> A2["Act 2: Resume Upload<br/>(PDF auto-extract)"]
  A2 --> A3["Act 3: Bio &<br/>Photo Crop"]
  A3 --> A4["Act 4: Skills &<br/>Coding Profiles"]
  A4 --> A5["Act 5: Intro Video<br/>Setup"]
  A5 --> A6["Act 6: Review, Apply Draft<br/>& Complete"]
  A6 --> Dash["/dashboard +<br/>Corner MascotCompanion"]
```

### 5.3 Learning Hub Player Flow (Dual YouTube + R2 Hosted Video)
```mermaid
flowchart TD
  Grid["Course Cards / Previews"] --> Lite["LiteYouTubeEmbed.tsx<br/>(WebP poster until click;<br/>youtube-nocookie.com)"]
  Course["/learning/courses/:slugOrId"] --> Lesson["/learning/lessons/:id<br/>(CategorySubNav hidden)"]
  Lesson --> Type{LessonType}
  Type -->|YOUTUBE| YT["YouTubePlayer.tsx<br/>(YT.Player API, 0.75x–2x, ±5s,<br/>250ms transcript sync, error fallback)"]
  Type -->|VIDEO| R2["VideoLessonPlayer.tsx<br/>POST /playback → Signed R2 URL<br/>+ Heartbeat Lease + Next-Lesson Prewarm"]
  Type -->|NOTES| MD["NotesView.tsx<br/>(react-markdown + rehype-sanitize)"]
  Type -->|QUIZ| QZ["QuizView.tsx<br/>(start → answer → submit)"]
  Type -->|LINK| LK["Safe external link"]
  YT --> Unload["pagehide / unmount → keepalive<br/>progress flush"]
  R2 --> Unload
```

### 5.4 Resume Builder & Async LaTeX Worker Flow
```mermaid
flowchart TD
  Open["/resume"] --> Prefill["GET /api/student/resume/prefill<br/>(Profile + Portfolio + GitHub + CodeChef)"]
  Prefill --> Steps["8-Step Draft Editor<br/>POST /api/student/resume/draft"]
  Steps --> Queue["POST /api/student/resume/jobs<br/>(limit: 5/day, queue cap: 50)"]
  Queue --> Poll["Poll GET /jobs/:id"]
  Poll -->|worker.ts polls 2s<br/>FOR UPDATE SKIP LOCKED| Status{ResumeJobStatus}
  Status -->|DONE| Dl["GET /jobs/:id/download"]
  Dl -->|Adopt| Adopt["POST /jobs/:id/adopt → Public Resume"]
  Dl -->|Discard| Discard["POST /jobs/:id/discard"]
  Status -->|FAILED| Retry["Backoff 30s → 120s → 600s"]
```

### 5.5 Moderation & Event/Team Flows
```mermaid
flowchart LR
  subgraph Mod["Admin Moderation (/admin/moderation)"]
    Q["Unified Queue"] --> P["Sandboxed Preview<br/>(iframe / video)"]
    P --> D1["Approve"]
    P --> D2["Request Changes"]
    P --> D3["Reject"]
    P --> D4["Hide"]
  end
  subgraph Ev["Events & Teams (/events, /teams)"]
    E1["Browse /events/:id"] --> E2["Individual or Team (2–6)"]
    E2 --> E3["Dynamic Form Submit"]
    E3 --> E4["/registrations &<br/>Optional Project.teamId Link"]
  end
```
