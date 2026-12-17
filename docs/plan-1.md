# Plan 1 — Database Stability, Query Optimization, Student-Parity Admin Typography, and `TEACHER` Sub-Admin Under `SUPER_ADMIN`

**Status:** Proposed Blueprint  
**Scope:** `backend/` · `admin-client/` · `shared/`  
**Goal:** Eliminate production pool exhaustion (`P2024`) and OOM crashes under concurrent organizer sessions, unify `admin-client` typography, motion, and theme smoothness with the Student Portal (`web/`), and introduce a `TEACHER` sub-admin reviewer role managed directly under `SUPER_ADMIN` in the Admin Portal.

---

## 0. Unified Design, Typography & Smooth Performance Architecture (Student Portal → Admin & Super Admin)

Both `web/` (Student Portal) and `admin-client/` (Organizer & Teacher Portal) consume the single source of truth in `shared/tokens.mjs` and `shared/tokens.css`. Every page built or updated in Phases 1–3—including the `TEACHER` moderation workspace and the `SUPER_ADMIN` account-creation flow under `/admin/roles`—adopts the exact typographic hierarchy, surface rules, motion budget, and query-coalescing patterns established on the student pages.

### 0.1 Typography Hierarchy (`shared/tokens.mjs` → `shared/tokens.css`)

| Role | Font Family | Tailwind / Token Classes | Metrics & Usage |
|---|---|---|---|
| **Hero & Page Titles** | `Bricolage Grotesque` | `font-display`, `text-3xl`–`text-5xl`, `text-headline-xl` | `36px / 45px`, `tracking-[-0.03em]`–`[-0.04em]`, `font-extrabold` / `font-bold`. Reserved for page titles (`KineticHeading as="h1"`) and hero anchors; never used below `text-3xl` (`30px`). |
| **Section & Card Headings** | `Geist` / `Inter` | `font-ui`, `text-headline-lg`, `text-headline-md`, `text-headline-sm` | `28px` / `20px` / `16px`, `font-semibold` (`600`), clean geometric headers inside `BentoCard` and `AsymGrid` panels. |
| **Editorial Kickers & Badges** | `JetBrains Mono` | `font-mono`, `text-label-xs`, `uppercase`, `tracking-[0.14em]` | `11px` uppercase section kickers (`ACCESS CONTROL`, `MODERATION QUEUE`, `TEACHER REVIEWER`) in `text-brand` / `text-ink-brand`. |
| **Body & Form Copy** | `Geist` / `Inter` | `font-body`, `text-body-lg`, `text-body-md`, `text-body-sm` | `16px` / `14px` / `13px`, `leading-relaxed`, readable contrast (`>= 4.5:1` WCAG AA verified by `npm run check:contrast`). |
| **Interactive Labels & Controls** | `Geist` / `Inter` | `font-ui`, `text-label-lg`, `text-label-md` | `14px` / `12px`, `font-medium` (`500`)–`font-semibold` (`600`), minimum `44px` tap target (`min-h-[44px]`). |
| **Telemetry, Counts, IDs & Logs** | `JetBrains Mono` | `font-mono`, `tabular-nums`, `text-data-mono` | Roll numbers, queue counts (`CountUpNumber`), timestamps, and system role badges (`SUPER_ADMIN`, `TEACHER`). |

### 0.2 Surface, Color & Theme Parity

- **Semantic tokens only:** Surfaces read `--canvas`, `--surface`, `--surface-raised`, `--surface-sunken`, `--border`, `--text`, and `--brand` (`#E11D48`). No raw hex values, no `dark:` overrides, and no CSS gradients—flat solid fills only.
- **Unified Dark / Light Theme Switch:** Port the Student Portal's synchronized `document.startViewTransition` + `data-theme-transitioning` single-frame fallback (`web/src/shared/hooks/useTheme.ts` + `web/src/index.css`) into `admin-client/src/context/ThemeContext.tsx` and `admin-client/src/index.css` so toggling light/dark mode in Admin & Teacher views cross-fades all cards, tables, and headers as a single compositor pass rather than card-by-card.

### 0.3 Smooth Motion & Low-Overhead UI Rules

- **GPU-only animations:** Keep route transitions (`admin-client/src/shared/layout/PageTransition.tsx`), tab morph pills (`MorphFilterBar`, `ViewModeMorph`), and progress bars (`scaleX`) strictly on `opacity` and `transform`. Never animate `filter: blur(...)`, `height: 'auto'` with padding, or `transition-all` on blurred containers.
- **Mobile sheet & sidebar performance:** Keep mobile overlays (`AdminMoreSheet`, mobile `Sidebar` drawer) on opaque `bg-surface` without `backdrop-blur-2xl` on the moving panel, using `will-change-transform` and decelerating ease-out (`0.3s`) enter / accelerating ease-in (`0.2s`) exit.
- **Query discipline in UI:**
  - `ProtectedLayout` (`admin-client/src/App.tsx`) and `DashboardPage` share a single TanStack Query key (`getAdminStatsQueryKey(ACTIVE_EVENT_ID)`) via `usePortalStats()` and `useStats()`, with `staleTime >= 30_000` and `refetchOnWindowFocus: false` so opening multiple tabs or navigating across modules does not re-fire `/admin/stats`.
  - Prefetch route chunks on hover/focus (`routePrefetch.ts`), never bulk-fetching data queries for unvisited admin tabs.

### 0.4 Super Admin Control Hierarchy & Sub-Admin Navigation Model

```text
SUPER_ADMIN (Full System & Account Authority)
  ├── Can create, update, assign roles, and delete AdminUser accounts (/admin/roles)
  ├── Full access to Settings, Storage, Exports, Events, Voting, Announcements, Email, Audit Logs, LearningHub
  │
  ├── ADMIN / EVENT_MANAGER / MODERATOR (Existing operational tiers)
  │
  └── TEACHER (Scoped Sub-Admin Reviewer — under SUPER_ADMIN governance)
        ├── Visible & Allowed:
        │     ├── Moderation Queue (/admin/moderation) — videos, resumes, projects, certificates, achievements
        │     ├── Submissions Review — list, rating, review, video stream
        │     └── Read-only Student Detail (/admin/students, /admin/students/:studentId)
        └── Hidden in UI & Blocked (403) in API:
              └── Dashboard analytics writes/exports, Settings, Roles & Accounts, Storage, Email Automation/History,
                  Announcements, Events, Voting, Resources, LearningHub admin edits, Delete actions, Academic Promote
```

---

## Phase 1 — Stop the Database Crashes (Do First)

### Why It Crashes Today (Codebase Diagnosis)

1. **Tight default pool vs. bursty admin mounts:** `backend/src/config/env.ts` sets `DB_CONNECTION_LIMIT` default to `'5'`, and `backend/src/infrastructure/prisma.ts` builds `DATABASE_URL` with `pool_timeout=30`. When 5–10 admin browser tabs open concurrently, each tab triggers `/admin/me`, `/admin/stats`, plus the active page's queries (e.g., `/admin/moderation` or `/admin/portal/github/projects`).
2. **Uncached heavy fan-out queries:**
   - `getUnifiedModerationItems` (`backend/src/modules/moderation/moderation.service.ts`) fires **5 concurrent `findMany` queries** (`findVideos`, `findResumes`, `findAchievements`, `findCertificates`, `findProjects`, up to 200 rows each with student joins) on every queue load or filter toggle—with **no `TtlCache`**, **no single-flight `.wrap()`**, and **no `ETag` / `304 Not Modified`**.
   - `getAdminGithubProjects` and `getAdminGithubOverview` (`backend/src/modules/github/github.service.ts`) run uncached `count` + `findMany` queries on every page switch or search refresh.
   - `stats.controller.ts` sets `Cache-Control: private, max-age=15, must-revalidate` only on cache hits (`cached === true`), while `admin-client` (`usePortalStats.ts` / `useStats.ts`) relies on default `queryClient.ts` settings—if `staleTime` is short or invalidated aggressively, multiple admin sessions hit `/admin/stats` repeatedly.
3. **Memory ceiling on 500 MB instances:** As documented in `backend/src/infrastructure/prisma.ts`, a 0.1-core / 500 MB container has minimal headroom for Prisma's query engine + Node heap + concurrent JSON serialization of 1,000+ moderation items.

### Step 1.1 — Confirm the Root Cause from Server Logs

1. Inspect production logs for:
   - **`P2024`:** `"Timed out fetching a new connection from the connection pool"` (already flagged in `backend/src/infrastructure/prisma.ts` `isTransientConnectionError` and `backend/src/middleware/errorHandler.ts`).
   - **`[Prisma SLOW QUERY]`:** Logged automatically by `prisma.ts` whenever `duration > env.SLOW_QUERY_THRESHOLD_MS`—identify which model/action (`IntroVideo`, `Resume`, `Project`, `GithubRepo`, `Submission`) spikes during concurrent admin loads.
   - **Process OOM kills (`SIGKILL` / Exit 137 / Heap limit):** Check Render/host metrics for memory spikes above 450–512 MB when moderation or GitHub project lists serialize.

### Step 1.2 — Fix Host Sizing & Supabase Connection Pool Configuration

1. **Enforce Supabase Transaction Pooler (Port `6543`):**
   - Verify `DATABASE_URL` in production points to `*.pooler.supabase.com:6543` (and `DIRECT_URL` stays on port `5432` strictly for Prisma migrations).
   - `buildDatabaseUrl` in `backend/src/infrastructure/prisma.ts` automatically detects `port === '6543'` or `pooler.supabase.com` and injects `pgbouncer=true` and `statement_cache_size=0`, preventing prepared-statement collisions (`s0 already exists`) and eliminating per-connection prepared-statement heap bloat.
2. **Right-size `DB_CONNECTION_LIMIT` with host memory:**
   - **On a 500 MB box:** Keep `DB_CONNECTION_LIMIT=5` until memory is upgraded; raising to `10` on 500 MB risks OOM under concurrent load.
   - **After upgrading to >= 1–2 GB RAM / >= 0.5–1 vCPU:** Set `DB_CONNECTION_LIMIT=10` in the server environment so `buildDatabaseUrl` raises the pool cleanly without starved queues.
   - Keep `pool_timeout=30`, `connect_timeout=15`, `socket_timeout=45`.

### Step 1.3 — Cut Heavy Requests with Single-Flight Caching & ETags

Reuse the existing `TtlCache` (`backend/src/utils/ttlCache.ts`) and `onPrismaModelMutation` (`backend/src/infrastructure/prismaMutationHook.ts`) pattern already proven in `stats.service.ts`:

1. **Short Server Cache + Single-Flight `.wrap()` for Moderation Queue (`backend/src/modules/moderation/moderation.service.ts`):**
   - Instantiate `const moderationQueueCache = new TtlCache<unknown>(30_000, 30)` (30s TTL, capped at 30 `(type, status)` filter combinations to protect heap).
   - Wrap `getUnifiedModerationItems(type, status)` and individual queue loaders (`getVideoModerationQueue`, `getResumeModerationQueue`, `getAchievementModerationQueue`, `getCertificateModerationQueue`, `getProjectModerationQueue`) with `.wrap(cacheKey, ...)` so 10 concurrent admins opening Moderation execute **1 DB burst instead of 10×5 = 50 queries**.
   - Register invalidation via `onPrismaModelMutation(['IntroVideo', 'Resume', 'Achievement', 'Certificate', 'Project', 'Student'], () => moderationQueueCache.clear())` so any approve/reject/request-changes/student upload immediately clears stale cache entries.
   - Also tighten Prisma `select` projections in `moderation.repository.ts` so heavy text blobs are excluded from list payloads where only summary fields are rendered.
2. **Short Server Cache + Single-Flight `.wrap()` for GitHub Projects & Overview (`backend/src/modules/github/github.service.ts`):**
   - Instantiate `const adminGithubProjectsCache = new TtlCache<unknown>(60_000, 40)` keyed by `${page}:${limit}:${search || ''}` and `adminGithubOverviewCache = new TtlCache<unknown>(60_000, 40)`.
   - Wrap `getAdminGithubProjects` and `getAdminGithubOverview` with `.wrap(...)`.
   - Invalidate on `onPrismaModelMutation(['GithubAccount', 'GithubRepo', 'GithubSyncLog', 'Student'], ...)` so resyncs or showcase updates reflect immediately.
3. **Unified Header Stats Sharing (`stats.service.ts` + `stats.controller.ts` + `admin-client`):**
   - Backend: Ensure `getStats` in `stats.controller.ts` always attaches `Cache-Control: private, max-age=30, must-revalidate` (not only on `cached === true` hits) and shares the existing `adminStatsCache` (`STATS_TTL_MS = 5 * 60_000`, single-flight `.wrap()`).
   - Frontend: Ensure `usePortalStats()` (`admin-client/src/features/analytics/hooks/usePortalStats.ts`) and `useStats()` (`useStats.ts`) share the exact `getAdminStatsQueryKey(ACTIVE_EVENT_ID)` entry with `staleTime: 60_000` and `refetchOnWindowFocus: false` so `AdminHeader`, `AdminBottomTabBar`, `AdminSparkCompanion`, and `DashboardPage` trigger **at most 1 `/admin/stats` request per session**.
4. **ETag + `304 Not Modified` Support on Moderation List (`backend/src/modules/moderation/moderation.controller.ts`):**
   - Compute a weak/strong hash ETag (e.g., `crypto.createHash('sha1').update(serialized).digest('base64url')`, or cache `{ payload, etag }` inside `moderationQueueCache` so the hash is computed **once per cache fill**, not per request!).
   - Compare `req.headers['if-none-match'] === etag`: if matched, return `res.status(304).end()` immediately with zero JSON body serialization; otherwise set `ETag`, `Cache-Control: private, max-age=15, must-revalidate`, and send JSON.
   - Ensure `admin-client` sends standard conditional headers automatically (browser HTTP cache handles `ETag` / `If-None-Match` natively when `Cache-Control: private, max-age=15, must-revalidate` is present and no cache-busting query params are appended).

### Step 1.4 — Phase 1 Verification

- Open **5 to 10 concurrent admin sessions** (or run an automated concurrent fetch script hitting `/admin/me`, `/admin/stats`, `/admin/moderation`, and `/admin/portal/github/projects` simultaneously).
- Confirm:
  - Zero `P2024` connection pool timeouts in server logs.
  - `[Prisma SLOW QUERY]` bursts collapse from `N × queries` to `1 × queries` inside cache windows.
  - Repeat `/admin/moderation` polls return `304 Not Modified` with minimal CPU/heap usage.
  - Resident memory (RSS) stays flat and well below host RAM limit.

---

## Phase 2 — Add the `TEACHER` Sub-Admin (Connected Under `SUPER_ADMIN`)

### Step 2.1 — Database Schema & Migration (`TEACHER` in `AdminRole`)

1. Edit `backend/prisma/schema.prisma`:
   ```prisma
   enum AdminRole {
     SUPER_ADMIN
     ADMIN
     EVENT_MANAGER
     MODERATOR
     TEACHER
   }
   ```
2. Create **one new additive migration** under `backend/prisma/migrations/<timestamp>_add_teacher_admin_role/migration.sql`:
   ```sql
   ALTER TYPE "AdminRole" ADD VALUE IF NOT EXISTS 'TEACHER';
   ```
3. Run `npx prisma validate` and `npx prisma generate` (never edit historical migrations; applying the migration in production is an explicit deploy/human step).

### Step 2.2 — Login, JWT Token & `/admin/me` Session Payload

1. **`backend/src/modules/auth/auth.service.ts` (`adminLogin`):**
   - Include `role: adminUser.role` in the signed JWT payload (`{ userId: adminUser.id, email, username, role: adminUser.role }`).
   - Include `role: adminUser.role` in the returned `user` object so `/admin/login` immediately returns `{ success: true, user: { id, email, username, role } }`.
2. **`backend/src/middleware/auth.ts` (`AdminJwtPayload` & `requireAdminAuth`):**
   - Add `role?: AdminRole` to `AdminJwtPayload`.
   - Keep `/admin/me` (`auth.controller.ts` `adminMe`) returning `{ authenticated: true, user: { id, userId, email, username, role, roleAssignments } }` (it already queries `authRepo.findAdminUserWithRoles` and falls back to `req.adminUser`—now both paths carry `role`).

### Step 2.3 — Backend Access Guard Middleware (Route-by-Route Enforcement)

Create `backend/src/middleware/adminRoleGuard.ts` (exported alongside `requireAdminAuth` or imported in routers):
- **`requireAdminRole(...allowedRoles: AdminRole[])`**:
  - Ensures `req.adminUser` is authenticated.
  - Resolves the caller's role (from `req.adminUser.role`—or `prisma.adminUser.findUnique` fallback if a legacy pre-migration token has no `role` claim, cached briefly or refreshed).
  - Throws `ForbiddenError` (`403 FORBIDDEN`) if `!allowedRoles.includes(role)`.
- **`requireSuperAdmin`**: convenience guard equivalent to `requireAdminRole('SUPER_ADMIN')` for account management (`/admins`), role creation/assignment, and critical system settings.
- **`blockTeacherRole`** (or positive allowlist **`requireReviewerOrHigher`** vs **`requireFullAdmin`**):
  Explicitly enforce the exact `TEACHER` boundary across every mounted admin router (`backend/src/modules/admin/admin.routes.ts`, `moderation.routes.ts`, `events.routes.ts`, `voting.routes.ts`, `announcements`, `email.routes.ts`, `github.routes.ts`, etc.):

| Route / Capability Group | `TEACHER` Access | Enforcement |
|---|---|---|
| `GET /admin/me`, `POST /admin/login`, `POST /admin/logout` | **Allowed** | Auth endpoints |
| `GET /admin/stats` (header pending badge) | **Allowed (read-only)** | Shared cached payload |
| `GET /admin/moderation`, `/moderation/:queue` | **Allowed** | Review queue read |
| `PATCH /admin/moderation/:type/:id`, `POST .../request-changes`, `POST /admin/portal/moderation/:type/:id/approve\|reject`, `PATCH .../visibility`, `POST /admin/portal/moderation/:type/:id/hide` | **Allowed** | Approve, reject, request changes |
| `DELETE /admin/moderation/:type/:id` | **403 Forbidden** | Guarded with non-`TEACHER` role check |
| `GET /admin/submissions`, `GET /admin/submissions/:id`, `GET /admin/submissions/:id/media/:fileKey` (video stream) | **Allowed** | Submission review & video viewing |
| `PATCH /admin/submissions/:id/rating`, `PATCH /admin/submissions/:id/review`, `PATCH /admin/submissions/:id/status`, `POST /admin/submissions/:id/request-video` | **Allowed** | Submission rating & review |
| `DELETE /admin/submissions/:id`, `DELETE /admin/submissions/:id/video`, `GET /admin/submissions/export`, `GET /admin/export/excel` | **403 Forbidden** | Blocked: delete & export |
| `GET /admin/students`, `GET /admin/students/index`, `GET /admin/portal/students/:id` | **Allowed (read-only)** | Student profile inspection for review |
| `GET /admin/students/export`, `PUT /admin/portal/students/:id/*`, `DELETE /admin/portal/students/:studentId/items/...`, `POST /admin/portal/students/:studentId/items/.../request-change` (or allow request-change if desired—keep destructive deletes `403`) | **403 Forbidden** on exports/deletes/mutations | Read-only student detail |
| `Settings`, `Roles`, `Admins`, `Storage`, `Email`, `Events`, `Voting`, `Announcements`, `Analytics`, `Audit Logs`, `Resume Jobs`, `Resources`, `LearningHub Admin`, `Academic Promote` | **403 Forbidden** | Blocked by role middleware |
| `POST /admin/portal/admins`, `PUT /admin/portal/admins/:id`, `DELETE /admin/portal/admins/:id` | **`SUPER_ADMIN` only (403 for all others)** | Strict Super Admin governance |

### Step 2.4 — Fix Account Creation Endpoint (`SUPER_ADMIN`-Only, Validated & Bcrypt-Hashed)

Currently `backend/src/modules/admin/services/roles.service.ts` (`createAdmin`) passes `req.body` straight into `prisma.adminUser.create({ data })` with **no validation, no duplicate check, no password hashing, and no `SUPER_ADMIN` guard**.

Fix in `admin.schemas.ts`, `roles.controller.ts`, `roles.service.ts`, `roles.repository.ts`, and `admin.routes.ts`:
1. **Route Guard:** Protect `POST /admins`, `PUT /admins/:id`, `DELETE /admins/:id` (and role mutation routes) with `requireAdminRole('SUPER_ADMIN')` in `backend/src/modules/admin/admin.routes.ts`.
2. **Input Schema (`admin.schemas.ts`):**
   - Validate `username` (trimmed, min 3 chars, valid identifier), `email` (trimmed, lowercase, valid email), `password` (min 8 chars), and `role` (`'TEACHER' | 'MODERATOR' | 'EVENT_MANAGER' | 'ADMIN' | 'SUPER_ADMIN'`, rejecting invalid enum values with `400 ValidationError`).
3. **Duplicate Check & Safe Create (`roles.service.ts` & `roles.repository.ts`):**
   - Check `findAdminByUsernameOrEmail(username, email)` first and throw `ConflictError` (`409`) if either already exists (and map Prisma `P2002` cleanly as a safeguard).
   - Hash password with `await bcrypt.hash(password, 12)` and store in `passwordHash` (never store plaintext, never accept raw `passwordHash` from client).
   - Select only safe fields (`id`, `username`, `email`, `role`, `createdAt`) on return—never expose `passwordHash`.
   - Log account creation via `ActivityService` (`ROLES` audit entry naming the acting `SUPER_ADMIN`).

### Step 2.5 — Admin UI for Teachers (`admin-client` — Student Typography & Smooth Shell)

1. **Role Helpers (`admin-client/src/shared/lib/roles.ts` or `types/index.ts`):**
   - Define `isTeacherRole(user)` (`user?.role === 'TEACHER'`) and `isSuperAdmin(user)` (`user?.role === 'SUPER_ADMIN'`).
   - Define `TEACHER_ALLOWED_TABS = new Set<AdminTab>(['moderation', 'submissions', 'students'])` (and `TEACHER_ALLOWED_PATHS` covering `/admin/moderation`, `/admin/students`, `/admin/students/:studentId`).
2. **Navigation Filtering & Redirects:**
   - **`Sidebar.tsx` (`ADMIN_NAV_GROUPS`):** Filter groups/items dynamically by `user?.role` so `TEACHER` sees only **Moderation queue** and **All students** (and `SUPER_ADMIN`-only items like **Roles & Permissions** are clearly scoped).
   - **`AdminBottomTabBar.tsx` & `AdminMoreSheet.tsx`:** Filter `ADMIN_PRIMARY_MOBILE_TABS` (`Queue`, `Students`) and `ADMIN_MORE_ITEMS` (`[]` or hidden "More" items for `TEACHER`) so teachers cannot tap into blocked pages on mobile.
   - **Route Guard in `admin-client/src/App.tsx`:** Add a `TeacherRouteGuard` wrapper inside `ProtectedLayout` (and root redirects `/admin`, `/admin/dashboard`, `*`) so a `TEACHER` landing on login or attempting to visit `/admin/settings`, `/admin/roles`, `/admin/events`, etc. is immediately redirected with `<Navigate to="/admin/moderation" replace />`.
3. **Teacher Reviewer Identity Badge (`AdminHeader.tsx` & `Sidebar.tsx`):**
   - Display a crisp pill badge (`font-mono text-[11px] font-semibold uppercase tracking-[0.12em]`) reading **`Teacher reviewer`** next to the user's name in `AdminHeader.tsx` (matching the Student Portal pill aesthetic) and hide the `Settings` shortcut from the header account dropdown for `TEACHER`.
   - Ensure `AdminSparkCompanion` and `AdminHeader` notification shortcut route `TEACHER` only to `/admin/moderation`.

### Step 2.6 — Admin UI to Add Accounts Under `SUPER_ADMIN` (`/admin/roles`)

Enhance `admin-client/src/features/roles/pages/RolesPermissionsPage.tsx` (which already connects to `RolesCardsGrid`, `PermissionsMatrixTable`, `AdminAccountsTable`, and `CreateRoleModal`) with a **Super-Admin-only "Create account" flow** styled with the Student Portal's editorial typography and motion:

1. **Access Control & Visibility:**
   - Only `SUPER_ADMIN` sees the **"Create Account"** CTA button in `RolesPermissionsPage` header (alongside `Refresh` and `Create Role`), and `AdminAccountsTable` disables/guards role mutations for non-`SUPER_ADMIN`.
2. **New `CreateAdminAccountModal.tsx` (`admin-client/src/features/roles/components/`):**
   - Uses `Dialog` / `Modal` (`rounded-xl border border-edge bg-surface shadow-modal`), `KineticHeading` (`kicker="SUPER ADMIN · ACCOUNT PROVISIONING"` in `JetBrains Mono`), and `MorphActionButton` (`idle` -> `loading` -> `success`).
   - Fields (all `min-h-[44px]` accessible controls with `Geist` `label` + inline validation + `error-text`):
     - **Username** (`text`, required, min 3 chars)
     - **Email** (`email`, required, valid email format)
     - **Password** (`password` with visibility toggle, min 8 chars)
     - **Role** (`select` / segmented options: `TEACHER` — *"Teacher Reviewer (Moderation & Submissions only)"*, `MODERATOR`, `EVENT_MANAGER`, `ADMIN`)
   - Calls `rolesApi.createAdmin(payload)` -> `POST /admin/portal/admins`, refreshes the `AdminAccountsTable` list, and shows a clear confirmation banner/toast.
3. **Update `AdminAccountsTable.tsx`:**
   - Display a distinct semantic badge for `TEACHER` (`Teacher reviewer` in `font-mono text-xs`) alongside `SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`.

### Step 2.7 — Automated Tests (Backend + Admin Client)

1. **Backend Tests (`backend/tests/` or module `__tests__`):**
   - **Teacher RBAC (`403` boundary):** Authenticate as `TEACHER` and assert `403 FORBIDDEN` on `GET /admin/portal/settings`, `PUT /admin/portal/settings`, `GET /admin/portal/roles`, `POST /admin/portal/admins`, `GET /admin/storage`, `GET /admin/email/...`, `DELETE /admin/moderation/videos/:id`, `DELETE /admin/submissions/:id`, `GET /admin/students/export`, `POST /admin/events`, `POST /admin/voting`.
   - **Teacher Allowed Actions:** Assert `200` on `GET /admin/moderation`, `POST /admin/portal/moderation/:type/:id/approve`, `PATCH /admin/moderation/:type/:id`, `GET /admin/submissions`, `PATCH /admin/submissions/:id/rating`, `GET /admin/portal/students/:id`.
   - **Account Creation Security:** Assert `POST /admin/portal/admins` returns `403` for `ADMIN` / `TEACHER`; returns `201` for `SUPER_ADMIN`; hashes password with `bcrypt` (`passwordHash !== rawPassword`, `bcrypt.compare` passes); rejects missing fields (`400`) and duplicate username/email (`409`); omits `passwordHash` from response.
   - **Cache & ETag Tests:** Assert `getUnifiedModerationItems` hits the DB once across concurrent calls via `TtlCache.wrap()`, clears on mutation, and `GET /admin/moderation` returns `304` when `If-None-Match` matches the computed `ETag`.
2. **Admin Client Tests (`admin-client/src/`):**
   - Assert `Sidebar`, `AdminBottomTabBar`, and `AdminMoreSheet` hide blocked tabs (`Settings`, `Roles`, `Events`, `Storage`, `Email`, `Exports`, `Voting`) when `user.role === 'TEACHER'`.
   - Assert `AdminHeader` renders the `Teacher reviewer` label for `TEACHER`.
   - Assert navigating to `/admin/settings` or `/admin/dashboard` as `TEACHER` redirects to `/admin/moderation`.
   - Assert `RolesPermissionsPage` shows the **Create Account** trigger for `SUPER_ADMIN` and submits `username`, `email`, `password`, and `role: 'TEACHER'`.

---

## Phase 3 — End-to-End Verification & Load Check

### Step 3.1 — Functional E2E Walkthrough (`SUPER_ADMIN` + `TEACHER`)

1. Sign in to `admin-client` as **`SUPER_ADMIN`**.
2. Open **Roles & Permissions** (`/admin/roles`), click **Create Account**, and provision one **`TEACHER`** account (username, email, strong password, role = `TEACHER`). Confirm it appears immediately in `AdminAccountsTable`.
3. Sign out and sign in as the new **`TEACHER`** account:
   - Confirm landing redirects cleanly to **Moderation queue** (`/admin/moderation`).
   - Confirm **Teacher reviewer** label appears in the header.
   - Confirm sidebar and mobile bottom dock show only Moderation & Students (no Settings, Roles, Storage, Email, Events, Voting, Exports).
   - Approve / request changes on a moderation item, view a student's read-only detail, and rate/review a submission (including video stream).
   - Manually navigate to `/admin/settings` and `/admin/roles` in the browser address bar and confirm immediate redirect back to `/admin/moderation`, and confirm direct API calls to `/admin/portal/settings` return `403`.
4. Verify smooth UI & typography parity across both Light and Dark themes on desktop and mobile viewports (no card-by-card theme stagger, smooth mobile sheet/drawer open, aligned header/content bars).

### Step 3.2 — Concurrent Load & Pool Stability Test (5–10 Sessions)

1. Open **5 to 10 simultaneous admin/teacher sessions** actively loading `/admin/stats`, `/admin/moderation`, `/admin/portal/github/projects`, and `/admin/students`.
2. Monitor server logs and memory metrics:
   - **0 `P2024` pool timeout errors.**
   - **`TtlCache` + `ETag` hit rate:** Repeat moderation & GitHub project requests return cached / `304` responses without repeating multi-table Prisma scans.
   - **Memory headroom:** Heap & RSS remain steady with no OOM restarts.

---

## Summary of Effort & Execution Order

| Phase | Scope | Key Files / Modules |
|---|---|---|
| **Phase 1** | **Small** — Infra/env + 2 service caches + ETag + frontend query alignment | `backend/src/config/env.ts`, `prisma.ts`, `moderation.service.ts`, `moderation.controller.ts`, `github.service.ts`, `stats.controller.ts`, `admin-client` `usePortalStats.ts` / `useStats.ts` |
| **Phase 2** | **Medium** — 1 migration, JWT + `/me` role, RBAC middleware, safe create-admin API, Teacher UI guard + Super Admin Create Account UI, unit/integration tests | `schema.prisma` + 1 migration, `auth.service.ts`, `middleware/auth.ts`, `middleware/adminRoleGuard.ts`, `admin.routes.ts`, `roles.*`, `admin-client` `App.tsx`, `Sidebar.tsx`, `AdminHeader.tsx`, `AdminBottomTabBar.tsx`, `AdminMoreSheet.tsx`, `RolesPermissionsPage.tsx` |
| **Phase 3** | **Verification** — End-to-end `SUPER_ADMIN` -> `TEACHER` test + 5–10 concurrent session stability soak | Full `backend`, `admin-client`, and token checks |

Say **"start Phase 1"** or **"start Phase 2"** when you are ready to implement!
