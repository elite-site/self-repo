# Member 4: Admin Portal & Design System Engineer Mastery Guide (`admin-client/` + `shared/`)

## 1. Your Role in Plain Words
You own two critical halves of the product:
1. **The Admin Portal (`admin-client/`):** Every dashboard, moderation queue, table, chart, CSV export, role editor, and management dialog used by college staff and admins at `/admin`.
2. **The Shared Design System (`shared/`):** The single source of truth for **all colors, Light/Dark themes, typography, spacing, radii, shadows, and motion tokens** across **both** `web/` and `admin-client/`.

---

## 2. Exact Access & Ownership

### Folders You Edit Directly
- **`admin-client/src/features/<feature>/`** — All 16 admin features:
  - `moderation/`, `students/`, `events/`, `registrations/` (incl. `AdminTeamsPage`, `ExportsPage`)
  - `learning/`, `resources/`, `resumes/` (`AdminResumeJobsPage`), `storage/`
  - `codechef/`, `github/`, `analytics/`
  - `announcements/`, `email-automation/`
  - `roles/` (incl. `TEACHER` RBAC under `SUPER_ADMIN`), `settings/`, `activity-log/`
- **`shared/`** — `tokens.mjs`, `tokens.css` (generated — never hand-edit without `npm run tokens`!), `tailwind-preset.mjs`

### Read Often, Ask Lead Before Editing
- `admin-client/src/App.tsx` (`createBrowserRouter`, `ProtectedLayout`, `TeacherRouteGuard`, `AuthProvider` re-export)
- `admin-client/src/context/AuthContext.tsx` & `admin-client/src/context/ThemeContext.tsx`
- `admin-client/src/shared/ui/` (`Dialog.tsx`, `ConfirmDialog.tsx`, `BrandedLoading.tsx`, `BrandLogo.tsx`, `LoginPage.tsx`, `ErrorBoundary.tsx`, `PlatformIcons.tsx`)
- `admin-client/src/shared/layout/` (`Sidebar.tsx`, `AdminHeader.tsx`, `AdminBottomTabBar.tsx`, `AdminMoreSheet.tsx`, `AsymGrid.tsx`, `MasonryGrid.tsx`, `PageTransition.tsx`)
- `admin-client/src/shared/api/` (`client.ts`, `driveUpload.ts`) & `admin-client/src/shared/lib/` (`queryClient.ts`, `roles.ts`, `motion.ts`, `activeEvent.ts`)
- `admin-client/src/shared/utils/safeUrl.ts` & `formatDate.ts`
- `tools/build-tokens.mjs`, `tools/check-contrast.mjs`, `tools/check-utilities.mjs`

### Protected & Off-Limits
- **`backend/`** and **`web/src/features/`** (avoid touching `portfolio/`).
- **`admin-client/.env*`** — Never open, print, or commit.

---

## 3. Master the Shared Design System (`shared/`)

This is the most important technical skill for your role. Understand every layer of `shared/`:

### A. How Tokens Flow From JS → CSS → Tailwind → Both Apps
```text
shared/tokens.mjs  ──(npm run tokens)──►  shared/tokens.css  ──►  index.css (:root & [data-theme="dark"])
        │
        └──────────(imported by)────────►  shared/tailwind-preset.mjs  ──►  web/ & admin-client/ tailwind.config.js
```

1. **`shared/tokens.mjs`** defines the raw palettes and semantic mappings:
   - **`red` ramp (`#E11D48` = `red-600`):** The **ONLY** brand hue (`--brand`, `--brand-hover`, `--brand-active`, `--brand-soft`, `--text-brand`, `--focus`, `--border-brand`, `--brand-ring`).
   - **`slate` ramp:** Cool neutral ramp for light-mode surfaces (`50`–`300`), text (`400`–`900`), and dark-mode surfaces (`800`–`950`).
   - **`blue` ramp:** Exists **ONLY** for semantic `info` and `review` status indicators — **never** use blue as a brand color! (See [docs/style-and-principles.md](../style-and-principles.md).)
   - **`semantic` & `status` & `statusSolid`:** `success` (approved), `warning` (pending/changes), `danger` (rejected/destructive), `info` (in review), `draft`. Notice `statusSolid` is theme-invariant so white text on solid status buttons always meets WCAG contrast.
2. **`npm run tokens` (`tools/build-tokens.mjs`):**
   - Reads `shared/tokens.mjs` and regenerates `shared/tokens.css` (CSS variables for light mode and `[data-theme="dark"]` / `.dark`).
   - **Rule:** Whenever you edit `shared/tokens.mjs`, **immediately run `npm run tokens`** and commit `shared/tokens.css` in the same change.
3. **`shared/tailwind-preset.mjs`:**
   - Exposes `bg-surface`, `bg-surface-canvas`, `bg-surface-raised`, `bg-surface-sunken`, `bg-brand`, `text-ink`, `text-ink-secondary`, `text-ink-muted`, `border-edge`, `text-status-*`, `bg-status-bg-*`, `shadow-*`, `rounded-*`, and `duration-*`.
   - Uses a `color-mix(in srgb, var(--x) <alpha>%, transparent)` helper so Tailwind opacity modifiers like `bg-brand/10` or `border-edge/50` work cleanly with CSS variables!
4. **Automated Design Checks (Run in CI on every PR):**
   - `npm run tokens:check` — Fails if `shared/tokens.css` is out of sync with `shared/tokens.mjs`.
   - `npm run check:contrast` — Verifies WCAG AA/AAA text/background contrast ratios in **both** Light and Dark themes.
   - `node tools/check-utilities.mjs` — Ensures Tailwind utilities used in code actually match generated tokens.

### B. Non-Negotiable Visual Rules
- **ZERO CSS gradients** (`linear-gradient`, `radial-gradient`, `conic-gradient`, `bg-gradient-*`, `gradient-to-*`) anywhere in `tokens.mjs`, `web/`, or `admin-client/`. Flat, solid fills only.
- **ZERO hardcoded colors** (`#fff`, `bg-slate-900`, `text-rose-500`) in components.
- **Dark & Light Mode Parity:** A component that only looks right in light mode (or only dark mode) is a defect (`UI-10`).

---

## 4. Master `admin-client/` Architecture & Every Admin Feature

### A. How `admin-client/` Differs From `web/`
1. **Dev Port & Build Target (`admin-client/vite.config.ts`):**
   - Runs at `http://localhost:5175/admin/` in dev (`npm run dev`), proxying `/admin/api`, `/admin/login`, `/admin/logout`, `/admin/me`, and `/api` to `http://localhost:5001`.
   - `npm run build` outputs directly to `backend/public/admin/` so Express serves it at `/admin` in production.
2. **Authentication & `TEACHER` RBAC (`context/AuthContext.tsx`, `shared/lib/roles.ts`, `App.tsx`):**
   - Uses **httpOnly cookies** (`withCredentials: true`) verified via `GET /admin/me`.
   - `401`/`403` -> signed out (`LoginPage`); `500`/network failure -> retry screen (`retryAuthCheck`).
   - `401` on any other `/admin/api/*` call fires `admin-session-expired` in `shared/api/client.ts`.
   - `TeacherRouteGuard` and `isTeacherAllowedPath()` scope `TEACHER` accounts to `/admin/moderation` (matching server-side `adminRoleGuard.ts` enforcement).
3. **Admin Dark/Light Theme (`admin-client/src/context/ThemeContext.tsx`):**
   - `AdminThemeProvider` supports `'light' | 'dark' | 'system'`, stores per-admin preference (`elite_admin_theme_<userId|username>` + `elite_admin_theme_default`), toggles `data-theme="dark"` on `<html>`, and uses `document.startViewTransition` parity with `web/`.
4. **Query Client (`admin-client/src/shared/lib/queryClient.ts`):**
   - `staleTime: 30s`, `gcTime: 5 min`, no retry on `4xx`, max 1 retry on 5xx/network, mutations never retry.

### B. What Every Admin Feature Does (All 16 Folders)
| Feature | What It Controls | Key Patterns & Gotchas |
|---|---|---|
| `moderation/` | `/admin/moderation` — Video & submission review queue | Accessible to full admins and `TEACHER` reviewers; video playback, ratings, approve/reject/request-changes, `safeUrl()` + sandboxed previews |
| `students/` | `/admin/students`, `/admin/students/:studentId` | Paginated search (`page`, `limit`, `search`, filters), detail tabs, enable/disable, feature student toggle, academic change requests |
| `events/` | `/admin/events`, `/admin/voting`, `/admin/voting-results` | Event CRUD wizard, publish/close/archive dialogs, voting campaign management & results |
| `registrations/` | `/admin/event-registrations`, `/admin/teams`, `/admin/exports` | Registered students & `AdminTeamsPage` rosters, CSV/Excel exports (`ExportsPage`) |
| `resumes/` | `/admin/resumes` (`AdminResumeJobsPage`) | Monitor LaTeX resume builder job statuses and failures |
| `analytics/` | `/admin/dashboard`, `/admin/analytics` | KPI cards, engagement & quality breakdown, year distribution |
| `announcements/` | `/admin/announcements` | Create, schedule (`announcementScheduler`), and target campus notices |
| `email-automation/` | `/admin/email-automation`, `/admin/email-history` | Automated reminder rules, run history (`EmailRunsTable`), delivery logs (`EmailLogsTable`) via Brevo + Resend |
| `learning/` | `/admin/learning/*` (courses, edit, enrollments, reports) | Create/edit courses, bind Google Drive course folders, direct video upload (`driveUpload.ts`), quiz builder, enrollments & reports (`FEATURE_LEARNINGHUB`) |
| `resources/` | `/admin/resources` | Manage semester/subject Google Drive links (`safeUrl()` validated) |
| `storage/` | `/admin/storage` | Google Drive quota (`DriveConnectorCard`), media inventory, **Video Cache** status/pre-warm/retry/purge/evict controls (`VideoCacheCard`) |
| `codechef/` | `/admin/codechef` | Leaderboard, student stats, CSV export, manual resync, verify, unlink (`ConfirmDialog` required) |
| `github/` | `/admin/github` | Connected GitHub accounts table, sync logs table, manual resync |
| `roles/` | `/admin/roles` | `SUPER_ADMIN` management of admin users (including `TEACHER` sub-admins), roles, and permissions |
| `activity-log/` | `/admin/audit-logs` (`/admin/activity` redirects here) | Filterable audit trail + export (note `consolidation.test.tsx`) |
| `settings/` | `/admin/settings` | Portal settings (upload limits, retention days, academic year promotion) |

---

## 5. Step-by-Step: How to Build an Admin Feature (and Add a Token)

### Adding a Feature Screen in `admin-client/`
1. Create `admin-client/src/features/<name>/types.ts` matching the `/admin/api/...` DTO.
2. Create `api/index.ts` calling `@/shared/api/client` (never import a 1-line `api.ts` barrel — import `api/index` directly).
3. Create `hooks/use<Name>.ts` with `useQuery` (paginated `page`, `limit`, `search`) and `useMutation` (invalidating the exported query key + showing feedback).
4. Create `components/` using `Dialog`, `ConfirmDialog`, semantic token classes, and `overflow-x-auto` around wide tables so mobile layouts never break.
5. Create `pages/<Name>Page.tsx` handling **loading, error + retry, empty, and success** states.
6. Register the lazy route in `admin-client/src/App.tsx` (with Lead review) and add sidebar entry in `shared/layout/Sidebar.tsx`.

### Adding or Updating a Design Token in `shared/`
1. Discuss with Team Lead + Member 3 so both apps agree on the token name.
2. Edit `shared/tokens.mjs` (both light and dark values, ensuring >= 4.5:1 contrast for text or >= 3:1 for UI borders/focus).
3. Run `npm run tokens` to regenerate `shared/tokens.css`.
4. Verify with `npm run tokens:check && npm run check:contrast && node tools/check-utilities.mjs`.

---

## 6. Checks You MUST Run Before Opening a PR

```sh
cd admin-client
npx tsc --noEmit
npm run lint
npm test
npm run build

cd ..
npm run tokens:check
npm run check:contrast
node tools/check-utilities.mjs
```

---

## 7. Before You Write Any Code — Ask the Team Lead First!

1. **"What are the exact `/admin/api/...` paths, query params (`page`, `limit`, `search`), and RBAC permissions for this screen?"**
2. **"Does `admin-client/src/shared/ui/` have the dialog/loading primitive I need, or should I extend `shared/ui/` instead of hand-rolling one?"**
3. **"Do we need any new semantic token in `shared/tokens.mjs`, or which existing `--surface-*` / `--status-*` token should I use?"**
4. **"Which destructive actions here need a `ConfirmDialog` and disabled-while-pending state?"**
5. **"Should this sidebar link or route be gated by `VITE_FEATURE_*` or an admin permission?"**
