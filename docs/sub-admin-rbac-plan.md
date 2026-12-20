# Sub-Admin RBAC Enforcement Plan

> **Goal:** Make every admin page, navigation item, shortcut, and backend API endpoint respect the signed-in sub-admin's actual role permissions — eliminating both **over-exposed UI** (pages shown to roles that lack access) and **under-guarded APIs** (routes accessible to broader roles than intended).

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

## 4. Phased Implementation Plan

### Phase 1 — Single Source of Truth in `admin-client`
**File:** `admin-client/src/shared/lib/roles.ts`

1. Define `ROLE_ALLOWED_TABS: Record<AdminRole, ReadonlySet<AdminTab>>` implementing the matrix in Section 3.
2. Define `ROLE_DEFAULT_PATH: Record<AdminRole, string>` for safe fallback redirects.
3. Replace `isTeacherAllowedPath` with `isPathAllowedForRole(pathname: string, role?: AdminRole | string | null): boolean` that maps any `/admin/<tab>(/.*)?` path (including `/admin/activity` → `audit-logs` and `/admin/submissions` → `moderation`) against `ROLE_ALLOWED_TABS`.
4. Update `isTabAllowedForRole(tab, role)`:
   - Return `false` for unknown/null roles (fail closed instead of `return true`).
   - Check `ROLE_ALLOWED_TABS[role].has(tab)`.
5. Add helper `canExportRoster(role)` (e.g., `SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER` if approved).
6. Keep `isTeacherRole` and `isSuperAdmin` helpers for backwards compatibility where role-specific copy/badges are needed.

### Phase 2 — Enforce Role Map Across All Frontend Surfaces
1. **`admin-client/src/App.tsx`**
   - Generalize `TeacherRouteGuard` → `RoleRouteGuard` (keep `TeacherRouteGuard` alias exported temporarily if needed for existing test imports, then migrate tests).
   - Redirect any unauthorized role/path combination to `ROLE_DEFAULT_PATH[role]` (with `replace`).
   - Update idle chunk prefetching (`warmChunks`, lines 112–119) to only prefetch chunks allowed for `user.role`.
2. **`admin-client/src/shared/layout/Sidebar.tsx`**
   - `filterNavGroupsForRole` already calls `isTabAllowedForRole`, so it automatically filters groups and drops empty group headers.
   - Keep `superAdminScoped` visual badge only for `SUPER_ADMIN` visibility if desired.
   - Generalize the subtitle under `ELITE Admin` (lines 273–279) to use `getAdminRoleLabel(effectiveRole)` for non-`SUPER_ADMIN` roles instead of only distinguishing `TEACHER`.
3. **`admin-client/src/shared/layout/AdminBottomTabBar.tsx`**
   - Already uses `isTabAllowedForRole`; verify fallback behavior when a role (e.g. `EVENT_MANAGER`) has `Events` + `Students` + `More` and no `Queue`.
4. **`admin-client/src/shared/layout/AdminMoreSheet.tsx`**
   - Already uses `isTabAllowedForRole`.
   - Update header copy (lines 179–186) so it doesn't show "All Admin Modules" to restricted sub-admins; show role-appropriate copy when `visibleItems.length === 0`.
5. **`admin-client/src/shared/layout/AdminHeader.tsx`**
   - Gate **Moderation Queue** link (lines 413–425) with `isTabAllowedForRole('moderation', effectiveUser?.role)`.
   - Gate **System Settings** link (lines 426–440) with `isTabAllowedForRole('settings', effectiveUser?.role)`.
   - Gate pending-moderation header pill / notification dropdown CTA with `isTabAllowedForRole('moderation', effectiveUser?.role)`.
   - Display `getAdminRoleLabel(effectiveUser?.role)` cleanly for all sub-admin roles.
6. **`admin-client/src/shared/mascot/AdminSparkCompanion.tsx`**
   - Gate each quick-action button (**Moderation Queue**, **Exports**, **Dashboard**) individually via `isTabAllowedForRole(tab, effectiveRole)`.
7. **`admin-client/src/features/students/components/StudentsTable.tsx`**
   - Replace `!isTeacher` on the **Export roster** button (line 178) with `canExportRoster(auth?.user?.role)`.
8. **`admin-client/src/features/analytics/hooks/usePortalStats.ts`**
   - Confirm whether `EVENT_MANAGER` / `MODERATOR` should fetch `/stats` (`enabled` check on line 14).
9. **`admin-client/src/features/roles/pages/RolesPermissionsPage.tsx`**
   - Gate **Create Role** button (lines 95–102) behind `canManageAccounts`.
10. **`admin-client/src/features/roles/components/PermissionsMatrixTable.tsx`**
    - Update the table to list all 5 roles (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`) and match the real enforced policy.
    - Prefer deriving display rows from the same shared domain/capability definitions used by `roles.ts` so the UI cannot drift again.

### Phase 3 — Align Backend Route Guards
**File:** `backend/src/middleware/adminRoleGuard.ts`

1. Add reusable named guards (explicit, readable, zero magic):
   - `requireSuperAdmin`: `['SUPER_ADMIN']`
   - `requireCoreAdmin`: `['SUPER_ADMIN', 'ADMIN']` (email, GitHub, CodeChef, learning, resources, resume-jobs)
   - `requireEventAccess`: `['SUPER_ADMIN', 'ADMIN', 'EVENT_MANAGER']` (events, registrations, teams, voting, announcements, analytics, exports)
   - `requireModeratorAccess`: `['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'TEACHER']` (moderation queue, review actions)
   - Keep `requireFullAdmin` for any endpoints intentionally open to all non-`TEACHER` admins.
2. Update route files to match Section 3:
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

### Phase 4 — Decision on `RolePermission` DB Table (No Schema Change Needed Now)
- **Recommended (minimal, safe, YAGNI):** Enforce the 5 `AdminRole` enum tiers via code constants (`roles.ts` + `adminRoleGuard.ts`). **Zero Prisma migration required.** Mark `RolePermission` / custom role creation clearly as future scope or remove/hide "Create Role" until dynamic per-module permissions are actually enforced.
- **Alternative (only if dynamic custom roles are required later):** Introduce a `requirePermission(module, action)` middleware backed by a cached `RolePermission` lookup and expose a `/admin/me` `permissions[]` payload to drive `admin-client`.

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

## 5. Rollout Checklist

- [ ] Confirm open decisions in Section 3 (`EVENT_MANAGER`, `MODERATOR`, `ADMIN` cells).
- [ ] Phase 1: Update `admin-client/src/shared/lib/roles.ts`.
- [ ] Phase 2: Update `App.tsx`, `Sidebar.tsx`, `AdminBottomTabBar.tsx`, `AdminMoreSheet.tsx`, `AdminHeader.tsx`, `AdminSparkCompanion.tsx`, `StudentsTable.tsx`, `usePortalStats.ts`, `RolesPermissionsPage.tsx`, `PermissionsMatrixTable.tsx`.
- [ ] Phase 3: Add named guards to `backend/src/middleware/adminRoleGuard.ts` and apply across module routers.
- [ ] Phase 5: Run `admin-client` tests (`npm test`) and `backend` tests (`npm test`), plus typecheck/build.
- [ ] Verify no Prisma schema changes or data migrations are needed.
