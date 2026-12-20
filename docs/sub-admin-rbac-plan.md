# Sub-Admin RBAC Enforcement Plan

> **Goal:** Make every admin page, navigation item, shortcut, and backend API endpoint respect the signed-in sub-admin's actual role permissions — eliminating both **over-exposed UI** (pages shown to roles that lack access) and **under-guarded APIs** (routes accessible to broader roles than intended).
>
> **UX & Backend Principle:** Scoped sub-admins (`TEACHER`, `MODERATOR`, `EVENT_MANAGER`) get a **student-portal-style experience** — clean, flat navigation and an open editorial cockpit showing **only the options they are allowed to use** (never the dense `SUPER_ADMIN` cockpit with disabled/extra links). On the backend, sub-admin views **reuse the same indexed queries and caches** as the student pages to keep DB roundtrips minimal on `connection_limit=5`.

---

## 1. Executive Summary & Root Cause

Currently, RBAC across `admin-client` and `backend` effectively operates as a **binary switch (`TEACHER` vs everyone else)** rather than enforcing all five `AdminRole` tiers (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`):

1. **Frontend navigation helper only filters `TEACHER`:**
   - `admin-client/src/shared/lib/roles.ts` (`isTabAllowedForRole`, lines 32–37) returns `true` for every role except `TEACHER`.
2. **Frontend route guard only blocks `TEACHER`:**
   - `admin-client/src/App.tsx` (`TeacherRouteGuard`, lines 76–85) redirects only `TEACHER`; `ADMIN`, `EVENT_MANAGER`, and `MODERATOR` can directly navigate to `/admin/roles`, `/admin/storage`, `/admin/audit-logs`, `/admin/settings`, `/admin/email-automation`, etc.
3. **Shell entry points hardcode `!isTeacher`:**
   - `AdminHeader.tsx` (lines 426–440) exposes **System Settings** in the account menu to every non-`TEACHER`.
   - `AdminSparkCompanion.tsx` (lines 310–333) exposes **Exports** and **Dashboard** shortcuts to every non-`TEACHER`.
   - `StudentsTable.tsx` (lines 178–188) shows **Export roster** to every non-`TEACHER`.
   - `Sidebar.tsx` (line 150) marks `roles` as `superAdminScoped: true` — this only renders an `SA` badge and never hides the link.
4. **Roles & Permissions UI has privilege/display drift:**
   - `RolesPermissionsPage.tsx` (lines 95–102) does **not** gate the **Create Role** button with `canManageAccounts`.
   - `PermissionsMatrixTable.tsx` (lines 4–13) is a hardcoded static table that omits `EVENT_MANAGER` and `TEACHER` and does not reflect actual route middleware.
5. **Backend guards are mostly coarse (`requireFullAdmin`) and mismatched with UI/matrix:**
   - `backend/src/middleware/adminRoleGuard.ts` only defines `requireSuperAdmin` (`SUPER_ADMIN`), `requireFullAdmin` (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`), and `requireAdminAuth` (all 5 roles including `TEACHER`).
   - Only `email.routes.ts` (`SUPER_ADMIN`, `ADMIN`) uses a custom `requireAdminRole(...)`.
   - `GET /settings` in `admin.routes.ts` (line 23) allows `requireFullAdmin` while `PUT /settings` (line 24) requires `requireSuperAdmin`.
6. **Database `RolePermission` table is unused at runtime:**
   - `prisma.rolePermission` (`backend/prisma/schema.prisma`, lines 1016–1023) is queried by `GET /permissions`, but no middleware reads it.

---

## 2. Full Current-State Audit Matrix

| Admin Item / Route | Sidebar | Mobile Dock / More Sheet | Route Guard (`App.tsx`) | Current Backend Guard | Audit Finding |
|---|---|---|---|---|---|
| `dashboard` (`/admin/dashboard`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `GET /stats`: `requireAdminAuth` (all) | Acceptable; consider limiting dashboard metrics/UI for `TEACHER` (already blocked) |
| `students` (`/admin/students`, `/:studentId`) | All | All | All | Read: all; mutations/export: `requireFullAdmin` | OK (export button hidden only for `TEACHER`) |
| `github` (`/admin/github`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | Exposed to `EVENT_MANAGER` / `MODERATOR` |
| `codechef` (`/admin/codechef`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | Exposed to `EVENT_MANAGER` / `MODERATOR` |
| `moderation` (`/admin/moderation`, `/submissions`) | All | All | All | Review: all; delete: `requireFullAdmin` | OK |
| `learning` (`/admin/learning/*`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | Exposed to `EVENT_MANAGER` / `MODERATOR` |
| `resources` (`/admin/resources`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | Exposed to `EVENT_MANAGER` / `MODERATOR` |
| `events` (`/admin/events`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | `MODERATOR` sees it (matrix says No) |
| `event-registrations` (`/admin/event-registrations`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | `MODERATOR` sees it (matrix says No) |
| `teams` (`/admin/teams`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | `MODERATOR` sees it (matrix says No) |
| `voting` (`/admin/voting`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | `MODERATOR` sees it (matrix says No) |
| `voting-results` (`/admin/voting-results`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | `MODERATOR` sees it (matrix says No) |
| `communications` (`/admin/communications`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | Exposed to `EVENT_MANAGER` / `MODERATOR` |
| `email-automation` (`/admin/email-automation`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `SUPER_ADMIN`, `ADMIN` (`email.routes.ts:8`) | **403 mismatch** for `EVENT_MANAGER` / `MODERATOR` |
| `email-history` (`/admin/email-history`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `SUPER_ADMIN`, `ADMIN` (`email.routes.ts:8`) | **403 mismatch** for `EVENT_MANAGER` / `MODERATOR` |
| `analytics` (`/admin/analytics`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | Exposed to `EVENT_MANAGER` / `MODERATOR` |
| `exports` (`/admin/exports`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` | Exposed to `EVENT_MANAGER` / `MODERATOR` |
| `storage` (`/admin/storage`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireSuperAdmin` (`admin.routes.ts:45`) | **403 mismatch** for `ADMIN` / `EVENT_MANAGER` / `MODERATOR` |
| `roles` (`/admin/roles`) | All except `TEACHER` (badge only) | All except `TEACHER` | `TEACHER` only | `requireSuperAdmin` (`admin.routes.ts:25-34`) | **403 mismatch** for non-`SUPER_ADMIN`; **Create Role** button ungated |
| `audit-logs` (`/admin/audit-logs`, `/activity`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireSuperAdmin` (`admin.routes.ts:40-41`) | **403 mismatch** for `ADMIN` / `EVENT_MANAGER` / `MODERATOR` |
| `resume-jobs` (`/admin/resume-jobs`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `requireFullAdmin` (`resume/routes.ts:33`) | Exposed to `EVENT_MANAGER` / `MODERATOR` |
| `settings` (`/admin/settings`) | All except `TEACHER` | All except `TEACHER` | `TEACHER` only | `GET`: `requireFullAdmin`, `PUT`: `requireSuperAdmin` (`admin.routes.ts:23-24`) | **Policy mismatch:** non-`SUPER_ADMIN` can read settings |

---

## 3. Target Role-to-Access Matrix (Recommended Default)

Legend: `✅` Allowed · `❌` Hidden in UI & blocked by route guard / API (`403`)

| Tab / Route | `SUPER_ADMIN` | `ADMIN` | `EVENT_MANAGER` | `MODERATOR` | `TEACHER` |
|---|:---:|:---:|:---:|:---:|:---:|
| `dashboard` | ✅ | ✅ | ✅ | ✅ | ❌ |
| `moderation` / `submissions` | ✅ | ✅ | ❌ | ✅ | ✅ |
| `students` / `students/:studentId` | ✅ | ✅ | ✅ *(read-only or confirm)* | ✅ | ✅ *(review-only, no export)* |
| `github` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `codechef` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `learning` (Courses & Quizzes) | ✅ | ✅ | ❌ | ❌ | ❌ |
| `resources` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `events` | ✅ | ✅ | ✅ | ❌ | ❌ |
| `event-registrations` | ✅ | ✅ | ✅ | ❌ | ❌ |
| `teams` | ✅ | ✅ | ✅ | ❌ | ❌ |
| `voting` | ✅ | ✅ | ✅ | ❌ | ❌ |
| `voting-results` | ✅ | ✅ | ✅ | ❌ | ❌ |
| `communications` (Announcements) | ✅ | ✅ | ✅ | ❌ | ❌ |
| `email-automation` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `email-history` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `analytics` | ✅ | ✅ | ✅ | ❌ | ❌ |
| `exports` | ✅ | ✅ | ✅ | ❌ | ❌ |
| `resume-jobs` | ✅ | ✅ | ❌ | ❌ | ❌ |
| `storage` | ✅ | ❌ | ❌ | ❌ | ❌ |
| `roles` | ✅ | ❌ | ❌ | ❌ | ❌ |
| `audit-logs` | ✅ | ❌ | ❌ | ❌ | ❌ |
| `settings` | ✅ | ❌ | ❌ | ❌ | ❌ |

> **Default landing route per role** (used when redirecting from an unauthorized URL):
> - `SUPER_ADMIN`: `/admin/dashboard`
> - `ADMIN`: `/admin/dashboard`
> - `EVENT_MANAGER`: `/admin/events`
> - `MODERATOR`: `/admin/moderation`
> - `TEACHER`: `/admin/moderation`

### Open Product Decisions (confirm before coding)
1. Should `EVENT_MANAGER` have access to `dashboard`, `students` (with or without `export`), `communications`, `analytics`, and `exports`?
2. Should `MODERATOR` have access to `dashboard` (or land directly on `moderation`), and can `MODERATOR` delete moderation items (`DELETE /moderation/:type/:id`)?
3. Should `ADMIN` have read-only access to `roles` / `settings` or be fully excluded from `roles`, `settings`, `storage`, and `audit-logs`? *(Recommended: fully excluded so UI and backend match cleanly.)*

---

## 4. Sub-Admin UX Design — Student-Portal Style (Not Superadmin)

Scoped sub-admins (`TEACHER`, `MODERATOR`, `EVENT_MANAGER`) must **not** see the dense `SUPER_ADMIN` shell (`ADMIN_NAV_GROUPS` with 8 collapsible sections, 23 tabs, `SA` badges, system diagnostics, and unpermitted options). Instead, mirror the **student portal** (`web/`):

| Surface | `SUPER_ADMIN` / Full `ADMIN` | Scoped Sub-Admin (`TEACHER`, `MODERATOR`, `EVENT_MANAGER`) | Student Reference |
|---|---|---|---|
| **Sidebar** | 8 collapsible `ADMIN_NAV_GROUPS` + `SA` badges | **Flat single-list rail** containing **only** permitted tabs (no group headers, no collapsed empty sections, no greyed-out/locked links) | `web/src/shared/layout/Sidebar.tsx` (`SIDEBAR_NAV`) |
| **Landing Page** | Dense KPI grid + analytics charts + system widgets | **Open editorial hero cockpit**: greeting + single `RadialRing` / count for the role's primary action (e.g., pending reviews for `TEACHER` / `MODERATOR`, active events for `EVENT_MANAGER`), concise focus tabs (only for permitted modules), and compact quick actions | `web/src/features/dashboard/pages/DashboardPage.tsx` |
| **Student Detail** | Full admin inspector (`findStudentWithFullProfile`, mutations, feature toggles, export) | Clean **read/review card layout** mirroring the student profile view (video, resume, bio, skills, review action — hide export, delete, feature toggle, raw GitHub repo dump unless permitted) | `web/src/features/dashboard/hooks/useDashboard.ts` |
| **Header & Account Menu** | Settings, Moderation Queue, Role diagnostics | Show **only** role label (`getAdminRoleLabel`), permitted quick links, and Sign out | `web/src/shared/layout/TopBar.tsx` |
| **Mobile Dock & More Sheet** | Full module sheet ("All Admin Modules") | Show **only** permitted items; hide "More" sheet completely if all permitted tabs already fit in the bottom bar | `web/src/shared/layout/BottomTabBar.tsx` |
| **Spark Companion** | Moderation Queue, Exports, Dashboard | Render **only** buttons where `isTabAllowedForRole(tab, role)` is `true` | — |

> **Strict visibility rule:** If a teacher only has `moderation` and `students` (review-only), **only those 2 options exist anywhere in the DOM** — not disabled, not badged, not hidden behind a collapsed accordion.

---

## 5. DB Backend Query Budget & Shared Queries Audit

Measured directly from the current repositories (`backend/src/modules/students/`, `backend/src/modules/admin/`, `backend/src/modules/moderation/`). All endpoints share a tight Postgres pool (`connection_limit=5`), so sub-admin pages should **reuse student queries, caches, and collapsed SQL counts** rather than issuing extra per-widget queries.

### Query Count per Page / Endpoint

| Endpoint / Flow | Source | Current Query Count | Caching / Invalidation | Recommendation for Sub-Admin |
|---|---|---:|---|---|
| **Student Dashboard** (`GET /api/student/dashboard`) | `students/services/dashboard.service.ts` | **6–9 cold** (6 parallel wave-1 + 0–3 conditional wave-2); **4–7** when shared event/campaign caches warm; **0** on hit | `dashboardCache` (15s TTL), `dashboardEventsCache` (5m), `votingCampaignsCache` (5m); cleared via `onPrismaModelMutation` | **Reuse** `findStudentDashboardDetails`, `findOpenEventsForDashboard`, `findActiveVotingCampaigns` for student-style sub-admin views |
| **Admin Stats** (`GET /api/admin/stats`) | `admin/repositories/stats.repository.ts` | **4** (1 collapsed 16-subquery `COUNT(*)`, 2 `groupBy`, 1 `date_trunc` query) | Should be cached briefly | **Do not call** the 16-table `SUPER_ADMIN` count query for `TEACHER` / scoped sub-admins; return only permitted module counts in **1 scalar SQL query** |
| **Admin Analytics** (`GET /api/admin/portal/analytics`) | `admin/repositories/stats.repository.ts` | **2** (1 collapsed 19-subquery `COUNT(*)`, 1 `groupBy`) | — | Gate behind `requireEventAccess` (or `requireCoreAdmin`); never run on `TEACHER` load |
| **Moderation Queue** (`GET /api/admin/moderation`) | `moderation/moderation.repository.ts` | **4** (`findVideosQueue`, `findResumesQueue`, `findAchievementsQueue`, `findCertificatesQueue` — 1 per table) | — | Add optional module filter so a sub-admin only queries the content types they are allowed to moderate |
| **Admin Student Detail** (`GET /api/admin/portal/students/:id`) | `admin/repositories/students.repository.ts` (`findStudentWithFullProfile`) | **1 Prisma query with 10+ nested `include`s** (loads full `githubRepos`, `teamMemberships -> team -> members -> student`, all `registrations`, etc.) | None | Heavy payload & join cost. For `TEACHER` / review-only sub-admins, **reuse the lightweight student projection** (`findStudentDashboardDetails` shape) instead of `findStudentWithFullProfile` |
| **Student Roster** (`GET /api/admin/students`) | `admin/repositories/students.repository.ts` | **3** (`countStudents`, `findStudentsForRoster`, plus `findSubmissionsByRollNos` / `findIntroVideosByStudentIds`) | None | Keep `select` narrow; add composite sort index (see Section 6) |
| **RBAC Role / Permission Check** (`resolveAdminRole`) | `middleware/adminRoleGuard.ts` | **0 warm / 1 cold** (`prisma.adminUser.findUnique` PK lookup) | `adminRoleCache` (60s TTL, cleared on `AdminUser` mutation) | Keep **0 extra queries** on warm cache when moving to `RolePermission`: cache `{ role, allowedTabs, permissions }` per `userId` and clear on `AdminUser`, `Role`, `RolePermission`, or `RoleAssignment` mutation |
| **Sub-Admin Cockpit** *(proposed `GET /api/admin/me/home`)* | New lightweight endpoint | **1–2** (1 conditional scalar `SELECT` for only the role's permitted counts + optional cached shared events/campaigns) | 15–60s `TtlCache` keyed by `role` / `userId` | Single request replaces calling `/stats` + `/analytics` + `/moderation` on initial load |

---

## 6. Index Audit & Draft Schema from Student Pages

Verified against `backend/prisma/schema.prisma`. Most hot student-page and moderation-queue queries are **already indexed**.

### A. Existing Index Coverage (Verified)

| Table | Query Pattern (Student & Sub-Admin) | Existing Index in `schema.prisma` | Status |
|---|---|---|---|
| `AdminUser` | PK lookup (`resolveAdminRole`), `countSuperAdmins()` (`WHERE role = 'SUPER_ADMIN'`) | `id` (PK), `email` (unique), `username` (unique) | **Gap:** no index on `role` |
| `Role` | Lookup by name | `@@unique([name])` | Covered |
| `RolePermission` | `WHERE roleId = ?` | `@@unique([roleId, module, action])` | Covered (`roleId` is leftmost prefix) |
| `RoleAssignment` | `WHERE adminId = ?`, `WHERE roleId = ?` | `@@unique([adminId, roleId])`, `@@index([roleId])` | Covered |
| `Student` | Roster sort `ORDER BY year, section, rollNo`; filter by `status, year, section` | `@@index([name])`, `@@index([section, year])`, `@@index([status, year, section])` | **Gap:** missing `rollNo` for sorted roster pagination |
| `StudentProfile` | Student dashboard join on `studentId` | `studentId` (unique), `@@index([isPublic])` | Covered |
| `IntroVideo` | Queue `status IN (...) ORDER BY submittedAt DESC`; latest per student | `@@index([studentId, submittedAt])`, `@@index([status, submittedAt])`, `@@index([isPublic, status])` | Covered |
| `Resume` | Queue `status IN (...) ORDER BY submittedAt DESC`; latest per student | `@@index([studentId, submittedAt])`, `@@index([status, submittedAt])`, `@@index([isPublic, status])` | Covered |
| `Achievement` | Queue `status IN (...) ORDER BY createdAt DESC` | `@@index([status, createdAt])`, `@@index([studentId, achievedAt])`, `@@index([categoryId])` | Covered |
| `Certificate` | Queue `status IN (...) ORDER BY createdAt DESC` | `@@index([status, createdAt])`, `@@index([studentId, issuedAt])`, `@@index([isPublic, status])` | Covered |
| `Project` | Queue `status IN (...) ORDER BY createdAt DESC` | `@@index([status, createdAt])`, `@@index([studentId, displayOrder])` | Covered |
| `Submission` | Stats `WHERE eventId = ? AND rating IS NOT NULL`; `WHERE eventId = ? AND status = ?`; `ORDER BY submittedAt` | `@@index([eventId, status])`, `@@index([eventId, submittedAt])`, `@@index([rollNo, submittedAt])`, `@@index([eventId, branch, section, year])` | **Gap:** no index on `(eventId, rating)` |
| `Notification` | Unread student dashboard notifications (`studentId, status = 'UNREAD' ORDER BY createdAt DESC`) | `@@index([studentId, status, createdAt])`, `@@index([studentId, createdAt])` | Covered |
| `Enrollment` | Learning stats `groupBy(status)` `WHERE studentId = ? AND status IN (...)` | `@@unique([studentId, courseId])`, `@@index([studentId, status])`, `@@index([courseId, status])` | Covered |
| `Event` | Open events `WHERE status = 'OPEN' ORDER BY eventDate ASC, createdAt DESC` | `@@index([status, registrationEnd])` | **Gap:** sort column is `eventDate`, not `registrationEnd` |
| `EventRegistration` | Student active registrations | `@@unique([eventId, studentId])`, `@@index([eventId, status])`, `@@index([studentId])` | Covered |
| `VotingCampaign` | Active campaigns `WHERE status = 'ACTIVE' ORDER BY createdAt DESC` | `@@index([status])`, `@@index([eventId])` | **Minor gap:** `createdAt` not in index |
| `GithubRepo` | Top 10 pushed repos per student (`studentId, removedFromGithub = false ORDER BY pushedAt DESC`) | `@@index([studentId, isShowcased])`, `@@index([studentId, removedFromGithub])` | **Minor gap:** `pushedAt` not in index |

### B. Draft Prisma Schema Additions (Indexes + Optional Scoped Sub-Admin Fields)

> **Important:** The `Role`, `RolePermission`, and `RoleAssignment` models **already exist** in `backend/prisma/schema.prisma` (lines 1010–1044). No new tables are strictly required for the 5-tier RBAC matrix — only targeted indexes matching the exact student/sub-admin query patterns above.

```prisma
// ── Draft index additions in backend/prisma/schema.prisma ──

model AdminUser {
  // ...existing fields...
  @@index([role]) // covers countSuperAdmins() & role filtering
}

model Student {
  // ...existing fields...
  @@index([status, year, section, rollNo]) // covers findStudentsForRoster() filter + ORDER BY
  @@index([year, section, rollNo])         // covers unfiltered roster ORDER BY
}

model Submission {
  // ...existing fields...
  @@index([eventId, rating]) // covers rating breakdown & totalRated counts in stats.repository.ts
}

model Event {
  // ...existing fields...
  @@index([status, eventDate, createdAt]) // covers findOpenEventsForDashboard()
}

model VotingCampaign {
  // ...existing fields...
  @@index([status, createdAt]) // covers findActiveVotingCampaigns()
}

model GithubRepo {
  // ...existing fields...
  @@index([studentId, removedFromGithub, pushedAt]) // covers findStudentGithubStats() top-10 query
}
```

### C. Draft SQL Migration (Postgres Best Practices — Equality → Sort Order)

```sql
-- Run via Prisma migration when approved (use CONCURRENTLY outside transactions in prod)
CREATE INDEX IF NOT EXISTS "AdminUser_role_idx"
  ON "AdminUser" ("role");

CREATE INDEX IF NOT EXISTS "Student_status_year_section_rollNo_idx"
  ON "Student" ("status", "year", "section", "rollNo");

CREATE INDEX IF NOT EXISTS "Student_year_section_rollNo_idx"
  ON "Student" ("year", "section", "rollNo");

CREATE INDEX IF NOT EXISTS "Submission_eventId_rating_idx"
  ON "Submission" ("eventId", "rating")
  WHERE "rating" IS NOT NULL; -- partial index: skips unrated rows

CREATE INDEX IF NOT EXISTS "Event_status_eventDate_createdAt_idx"
  ON "Event" ("status", "eventDate", "createdAt")
  WHERE "status" = 'OPEN'; -- partial index: hot student dashboard path

CREATE INDEX IF NOT EXISTS "VotingCampaign_status_createdAt_idx"
  ON "VotingCampaign" ("status", "createdAt")
  WHERE "status" = 'ACTIVE'; -- partial index: hot student dashboard path

CREATE INDEX IF NOT EXISTS "GithubRepo_studentId_removed_pushedAt_idx"
  ON "GithubRepo" ("studentId", "removedFromGithub", "pushedAt" DESC)
  WHERE "removedFromGithub" = false;
```

### D. Draft `/api/admin/me` Response Shape (Drives Student-Style UI Visibility)

Returning the signed-in sub-admin's effective tabs and permissions from a single cached payload lets `admin-client` render **only** what they actually have — no duplicate hardcoded lists drifting out of sync with the backend:

```ts
export interface AdminMeCapabilities {
  id: string;
  username: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'EVENT_MANAGER' | 'MODERATOR' | 'TEACHER';
  shellMode: 'full' | 'student_like'; // 'student_like' for TEACHER, MODERATOR, EVENT_MANAGER
  defaultPath: string;                // e.g. '/admin/moderation' or '/admin/events'
  allowedTabs: AdminTab[];            // ONLY tabs this user can open (no hidden/disabled items)
  permissions: Array<{
    module: PortalModule;             // from RolePermission (or derived from role preset)
    actions: PermissionAction[];      // e.g. ['VIEW', 'APPROVE']
  }>;
}
```

---

## 7. Phased Implementation Plan

### Phase 1 — Single Source of Truth in `admin-client`
**File:** `admin-client/src/shared/lib/roles.ts`

1. Define `ROLE_ALLOWED_TABS: Record<AdminRole, ReadonlySet<AdminTab>>` implementing the matrix in Section 3.
2. Define `ROLE_DEFAULT_PATH: Record<AdminRole, string>` for safe fallback redirects.
3. Add `isStudentLikeShellRole(role): boolean` returning `true` for `TEACHER`, `MODERATOR`, `EVENT_MANAGER` (and `false` for `SUPER_ADMIN`, `ADMIN`).
4. Replace `isTeacherAllowedPath` with `isPathAllowedForRole(pathname: string, role?: AdminRole | string | null): boolean` that maps any `/admin/<tab>(/.*)?` path (including `/admin/activity` → `audit-logs` and `/admin/submissions` → `moderation`) against `ROLE_ALLOWED_TABS`.
5. Update `isTabAllowedForRole(tab, role)`:
   - Return `false` for unknown/null roles (fail closed instead of `return true`).
   - Check `ROLE_ALLOWED_TABS[role].has(tab)`.
6. Add helper `canExportRoster(role)` (e.g., `SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER` if approved).
7. Keep `isTeacherRole` and `isSuperAdmin` helpers for backwards compatibility where role-specific copy/badges are needed.

### Phase 2 — Enforce Role Map & Student-Style Shell Across Frontend Surfaces
1. **`admin-client/src/App.tsx`**
   - Generalize `TeacherRouteGuard` → `RoleRouteGuard` (keep `TeacherRouteGuard` alias exported temporarily if needed for existing test imports, then migrate tests).
   - Redirect any unauthorized role/path combination to `ROLE_DEFAULT_PATH[role]` (with `replace`).
   - Update idle chunk prefetching (`warmChunks`, lines 112–119) to only prefetch chunks allowed for `user.role`.
2. **`admin-client/src/shared/layout/Sidebar.tsx`**
   - When `isStudentLikeShellRole(effectiveRole)` is `true`, render a **flat single-list rail** (mirroring `web/src/shared/layout/Sidebar.tsx`) with **only** allowed items — no collapsible group headers, no `SA` badges.
   - Keep `ADMIN_NAV_GROUPS` for `SUPER_ADMIN` / `ADMIN` (still filtered via `isTabAllowedForRole`).
   - Generalize the subtitle under `ELITE Admin` (lines 273–279) to use `getAdminRoleLabel(effectiveRole)`.
3. **Sub-Admin Student-Style Home Cockpit**
   - Render the clean open-canvas layout (modeled on `web/src/features/dashboard/pages/DashboardPage.tsx`) for `TEACHER`, `MODERATOR`, and `EVENT_MANAGER` showing only the ring/count, focus tab, and quick actions for their permitted modules.
4. **`admin-client/src/shared/layout/AdminBottomTabBar.tsx`**
   - Already uses `isTabAllowedForRole`; verify fallback behavior when a role (e.g. `EVENT_MANAGER`) has `Events` + `Students` + `More` and no `Queue`, and hide `More` if no overflow items remain.
5. **`admin-client/src/shared/layout/AdminMoreSheet.tsx`**
   - Already uses `isTabAllowedForRole`.
   - Update header copy (lines 179–186) so it doesn't show "All Admin Modules" to restricted sub-admins; show role-appropriate copy when `visibleItems.length === 0`.
6. **`admin-client/src/shared/layout/AdminHeader.tsx`**
   - Gate **Moderation Queue** link (lines 413–425) with `isTabAllowedForRole('moderation', effectiveUser?.role)`.
   - Gate **System Settings** link (lines 426–440) with `isTabAllowedForRole('settings', effectiveUser?.role)`.
   - Gate pending-moderation header pill / notification dropdown CTA with `isTabAllowedForRole('moderation', effectiveUser?.role)`.
   - Display `getAdminRoleLabel(effectiveUser?.role)` cleanly for all sub-admin roles.
7. **`admin-client/src/shared/mascot/AdminSparkCompanion.tsx`**
   - Gate each quick-action button (**Moderation Queue**, **Exports**, **Dashboard**) individually via `isTabAllowedForRole(tab, effectiveRole)`.
8. **`admin-client/src/features/students/components/StudentsTable.tsx`**
   - Replace `!isTeacher` on the **Export roster** button (line 178) with `canExportRoster(auth?.user?.role)`.
9. **`admin-client/src/features/analytics/hooks/usePortalStats.ts`**
   - Confirm whether `EVENT_MANAGER` / `MODERATOR` should fetch `/stats` (`enabled` check on line 14).
10. **`admin-client/src/features/roles/pages/RolesPermissionsPage.tsx`**
    - Gate **Create Role** button (lines 95–102) behind `canManageAccounts`.
11. **`admin-client/src/features/roles/components/PermissionsMatrixTable.tsx`**
    - Update the table to list all 5 roles (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`) and match the real enforced policy.
    - Prefer deriving display rows from the same shared domain/capability definitions used by `roles.ts` so the UI cannot drift again.

### Phase 3 — Align Backend Route Guards & Reuse Student Queries
**File:** `backend/src/middleware/adminRoleGuard.ts`

1. Add reusable named guards (explicit, readable, zero magic):
   - `requireSuperAdmin`: `['SUPER_ADMIN']`
   - `requireCoreAdmin`: `['SUPER_ADMIN', 'ADMIN']` (email, GitHub, CodeChef, learning, resources, resume-jobs)
   - `requireEventAccess`: `['SUPER_ADMIN', 'ADMIN', 'EVENT_MANAGER']` (events, registrations, teams, voting, announcements, analytics, exports)
   - `requireModeratorAccess`: `['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'TEACHER']` (moderation queue, review actions)
   - Keep `requireFullAdmin` for any endpoints intentionally open to all non-`TEACHER` admins.
2. Add lightweight `/api/admin/me/home` (and optional student-projection reuse on `GET /api/admin/portal/students/:id` for review-only roles) so sub-admins stay within **1–2 indexed DB queries**.
3. Update route files to match Section 3:
   - `backend/src/modules/admin/admin.routes.ts`:
     - `GET /settings` → `requireSuperAdmin` (currently `requireFullAdmin`).
     - Confirm `/roles`, `/permissions`, `/admins`, `/activity-logs`, `/storage` stay `requireSuperAdmin`.
     - Confirm `/analytics`, `/announcements`, `/exports` match chosen `EVENT_MANAGER` policy.
     - Confirm `DELETE /submissions/:id`, `DELETE /submissions/:id/video`, `DELETE /students/:studentId/items/...`, `PUT /students/:id/status`, `PUT /students/:id/feature` match chosen `MODERATOR` / `EVENT_MANAGER` policy.
   - `backend/src/modules/events/events.routes.ts`: `requireEventAccess`.
   - `backend/src/modules/voting/voting.routes.ts`: `requireEventAccess`.
   - `backend/src/modules/announcements/announcements.routes.ts`: `requireEventAccess` (or `requireCoreAdmin` if announcements are admin-only).
   - `backend/src/modules/email/email.routes.ts`: already `requireAdminRole('SUPER_ADMIN', 'ADMIN')` — reuse `requireCoreAdmin`.
   - `backend/src/modules/github/github.routes.ts`: `requireCoreAdmin`.
   - `backend/src/modules/codechef/codechef.routes.ts`: `requireCoreAdmin`.
   - `backend/src/modules/learning-courses/courses.routes.ts`: `requireCoreAdmin`.
   - `backend/src/modules/learning-quizzes/quizzes.routes.ts`: `requireCoreAdmin`.
   - `backend/src/modules/learning-reports/reports.routes.ts`: `requireCoreAdmin`.
   - `backend/src/modules/resources/resources.routes.ts`: `requireCoreAdmin`.
   - `backend/src/modules/resume/routes.ts`: `requireCoreAdmin`.
   - `backend/src/modules/video-cache/video-cache.routes.ts`: `requireSuperAdmin` (align with `/storage`).
   - `backend/src/modules/moderation/moderation.routes.ts`: review actions allowed for `requireModeratorAccess`; `DELETE` restricted to `requireCoreAdmin` (or `requireFullAdmin` without `EVENT_MANAGER`).

### Phase 4 — Decision on `RolePermission` DB Table & Draft Indexes
- **Minimal / Default Path (recommended first):** Enforce the 5 `AdminRole` enum tiers via code constants (`roles.ts` + `adminRoleGuard.ts`) and apply **only the draft index migration** from Section 6B/6C (zero breaking table changes). Hide **Create Role** until dynamic per-module permissions are wired up.
- **Dynamic Sub-Admin Path (if custom per-teacher checkboxes are needed):** Wire `requirePermission(module, action)` to the existing `RolePermission` / `RoleAssignment` tables cached in `TtlCache` (still **0 extra queries** on warm cache, **1 joined query** on cold cache, invalidated on any RBAC model mutation), and return `AdminMeCapabilities` (Section 6D) to drive the student-style UI.

### Phase 5 — Verification & Testing
1. **Frontend unit tests (`admin-client`):**
   - Extend `admin-client/src/shared/layout/__tests__/TeacherRbacShell.test.tsx` (or add `RoleRbacShell.test.tsx`) to cover all 5 roles:
     - `Sidebar` shows only allowed nav items and hides empty groups.
     - `AdminBottomTabBar` & `AdminMoreSheet` hide disallowed items.
     - `AdminHeader` hides `Settings` and `Moderation Queue` when disallowed.
     - `AdminSparkCompanion` hides disallowed shortcuts.
     - `RoleRouteGuard` redirects disallowed direct URLs to the role's default path.
     - `RolesPermissionsPage` hides **Create Account** and **Create Role** for non-`SUPER_ADMIN`.
     - Fail-closed behavior when `user.role` is `null` / `undefined` / unknown string.
2. **Backend integration/unit tests (`backend`):**
   - Add an RBAC matrix test verifying HTTP status (`200` vs `403`) across all 5 roles for:
     - `GET/PUT /settings`
     - `GET /roles`, `GET /admins`, `GET /permissions`
     - `GET /activity-logs`
     - `GET /storage`
     - `/email/*`
     - `/events`, `/registrations`, `/teams`, `/voting`
     - `/github`, `/codechef`, `/learning/*`, `/resources`, `/resume/jobs`
     - `/moderation/*` (read/review vs delete)
3. **Manual QA smoke check:**
   - Sign in as each role (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`), confirm zero `403` errors during normal navigation, and confirm direct URL access to blocked pages redirects cleanly.

---

## 8. Rollout Checklist

- [ ] Confirm open decisions in Section 3 (`EVENT_MANAGER`, `MODERATOR`, `ADMIN` cells).
- [ ] Confirm dynamic per-teacher `RolePermission` checkboxes vs fixed 5-role presets (Phase 4).
- [ ] Phase 1: Update `admin-client/src/shared/lib/roles.ts` (including `isStudentLikeShellRole`).
- [ ] Phase 2: Update `App.tsx`, `Sidebar.tsx` (flat student-style rail for scoped sub-admins), student-style home cockpit, `AdminBottomTabBar.tsx`, `AdminMoreSheet.tsx`, `AdminHeader.tsx`, `AdminSparkCompanion.tsx`, `StudentsTable.tsx`, `usePortalStats.ts`, `RolesPermissionsPage.tsx`, `PermissionsMatrixTable.tsx`.
- [ ] Phase 3: Add named guards to `backend/src/middleware/adminRoleGuard.ts`, add lightweight `/api/admin/me/home` reusing student queries, and apply guards across module routers.
- [ ] Phase 4: Review and apply draft indexes from Section 6B/6C (optional Prisma migration).
- [ ] Phase 5: Run `admin-client` tests (`npm test`) and `backend` tests (`npm test`), plus typecheck/build.
