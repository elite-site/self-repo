# Admin Portal Audit & Fix Plan (`admin-client/`)

**Scope:** All routes in `admin-client/src/App.tsx` (`adminRoutes`), `admin-client/src/features/`, `shared/layout/`, `shared/motion/`, `shared/mascot/`, `shared/ui/`, `src/router/routePrefetch.ts`, `src/shared/lib/roles.ts`, and `src/index.css`.
**Generated from audit:** 2026-12-21

---

## Automated Check Baseline

| Check | Status | Detail |
|---|---|---|
| `node tools/check-contrast.mjs` | PASS | All 40 semantic token pairs pass WCAG AA |
| `node tools/check-utilities.mjs` | PASS | All 172 referenced colour utilities in `admin-client` compile |
| `impeccable detect --json admin-client/src` | PASS | 0 antipatterns reported in `admin-client/src` |

---

## Complete Per-Page Audit Matrix (All `adminRoutes`)

| Route (`/admin/...`) | File | Animations & Motion | Buttons & Controls | Colors & Theming | Placement & Layout | Connections & Wiring |
|---|---|---|---|---|---|---|
| *(index)* / `*` | `App.tsx:408,443` | N/A | N/A | N/A | N/A | Redirects to `/admin/dashboard` |
| `home` | `features/analytics/pages/SubAdminHomePage.tsx` (602L) | `layoutId` pill (`:375`), `ProgressRing` (`:83-85`), **animates `width`** on queue bars (`:580-581`) | 2 native btns (`type="button"` ok); `.btn` pills + `BentoCard` | Semantic tokens; minor `text-[10px]`/`:11px` (`:384,446,511`) | `space-y-8 text-left`; responsive hero split | **Dead in prod** (see `02-sub-admin-audit-plan.md`); missing `ADMIN_DATA_LOADERS['home']`; `item.id as any` (`:437`) |
| `dashboard` | `features/analytics/pages/DashboardPage.tsx` (43L) + `StatsDashboard.tsx` | **Dead class `animate-spin-once`** (`:26`); 3x `transition-all` in `StatsDashboard.tsx:251,460,528` | Error retry btn has `type="button"`, `min-h-[44px]`, raw Tailwind (no `.btn`) | Semantic tokens (`bg-danger/10 text-danger`) | Error card `p-6 max-w-xl mx-auto my-8` | Prefetch chunk + data ok; allowed for `SUPER_ADMIN`, `ADMIN` |
| `submissions` | `App.tsx:411` | N/A | N/A | N/A | N/A | Legacy redirect → `/admin/moderation` |
| `activity` | `App.tsx:419` | N/A | N/A | N/A | N/A | Legacy redirect → `/admin/audit-logs` |
| `students`, `students/:studentId` | `features/students/pages/StudentsPage.tsx` (63L) + `StudentDetailPage.tsx` (175L) | `layoutId` on tabs/filters (`shouldReduce` on detail tab `:97`, **missing guard on 3 `StudentsTable` `layoutId`s `:305,319,330`**) | **Missing `type="button"`**: `MediaTab.tsx:153,160,247,254`, `PortfolioTab.tsx:278,285,371,378,473,480`, `StudentDetailSkeleton.tsx:30` | Semantic tokens (`MediaTab.tsx:102` `bg-black` on `<video>`) | **P1 toast collision**: `StudentDetailPage.tsx:60` uses `z-overlay` (30) & `bottom-5 right-5` (collides with `AdminSparkCompanion`). Redundant `pb-24 md:pb-16` | Links to `/students/:rollNo` (valid in `web`). **2 `z-50` modals** in `StudentActionModals.tsx:51,138` |
| `github` | `features/github/pages/AdminGithubPage.tsx` (141L) | 9 motion primitives; `layoutId="github-log-filter-pills"` (`GithubSyncLogsTable.tsx:36` — guard reduced motion) | Clean | Semantic tokens | `space-y-8` | Prefetch chunk + data ok |
| `codechef` | `features/codechef/pages/AdminCodeChefPage.tsx` (233L) | 9 motion primitives; `layoutId="codechef-leaderboard-year"` (`CodeChefLeaderboardCard.tsx:99` — guard reduced motion); `animate-pulse` (`AdminStudentCodeChefTab.tsx:30`) | 2 native btns (`type="button"` ok), `.btn` used | Semantic tokens | `space-y-8` | Feature-flagged via `VITE_FEATURE_CODECHEF !== 'false'`; prefetch ok |
| `leetcode` | `features/leetcode/pages/AdminLeetCodePage.tsx` (434L) | **0 shared motion primitives**; custom modal has no transition | 3 native btns (`type="button"` ok), **0 `.btn`**, Resync btn `py-1 px-2.5` (`:327`, ~26px height) | **11 raw Tailwind color/`dark:` violations** (`bg-amber-500/15`, `text-amber-600`, `dark:text-amber-400`, `focus:border-amber-500`, `text-emerald-500`, `text-amber-500`, `text-orange-500`, `bg-black/60`) | **Double padding `p-4 sm:p-6`** (`:180`) inside `<main>` `p-5 sm:p-8`; modal uses **`z-50`**, lacks `role="dialog"`/`aria-modal`/Escape | **Missing `ADMIN_DATA_LOADERS['leetcode']`** in `routePrefetch.ts` |
| `moderation` | `features/moderation/pages/ModerationPage.tsx` (161L) | 5 motion primitives; `ModerationFilterTabs.tsx:57` guards `layoutId`, **`ModerationHeader.tsx:111` does not** | **Missing `type="button"`**: `SubmissionDetailModal.tsx:210`, `SubmissionDetailHeader.tsx:63` | Semantic tokens (`bg-black` on video/image preview frames) | `space-y-8 text-left`; toast offsets cleanly above dock | Prefetch chunk + data ok |
| `learning` | `features/learning/pages/AdminCoursesPage.tsx` (359L) | 20 motion primitives | 8 btns (`type="button"` ok), 16 `.btn` | Semantic tokens | `space-y-8` | **Missing `ADMIN_DATA_LOADERS['learning']`** |
| `learning/courses/:id` & `/edit` | `features/learning/pages/AdminCourseEditPage.tsx` (465L) | 17 motion primitives | 9 btns (`type="button"` ok), 20 `.btn` | Semantic tokens | `space-y-6` | **No dedicated chunk loader** in `routePrefetch.ts` |
| `learning/courses/:id/enrollments` | `features/learning/pages/AdminCourseEnrollmentsPage.tsx` (104L) | 14 motion primitives | 3 btns (`type="button"` ok), 6 `.btn` | Semantic tokens | `space-y-6`; **`grid-cols-3` without mobile fallback** (`:46`) | **No dedicated chunk loader** in `routePrefetch.ts` |
| `learning/courses/:id/reports` & `learning/reports/:id` | `features/learning/pages/AdminCourseReportsPage.tsx` (46L) | 3 motion primitives | 1 btn (`type="button"` ok), 2 `.btn` | Semantic tokens | `space-y-6` | **No dedicated chunk loader** in `routePrefetch.ts` |
| `events` | `features/events/pages/AdminEventsPage.tsx` (361L) | 24 motion primitives; `animate-fade-in` valid | **Missing `type="button"`**: `ArchiveEventDialog.tsx:42,58,61`, `DeleteEventDialog.tsx:83,147,154`, `EventDetailModal.tsx:28`, `EventWizardModal.tsx:76,227,231,235` | Semantic tokens | `space-y-8`; **`EventsTable.tsx:94` uses undefined `z-dropdown`** | Links to `/admin/event-registrations?eventId=...` valid; prefetch ok |
| `event-registrations` | `features/registrations/pages/EventRegistrationsPage.tsx` (170L) | 4 motion primitives | **Missing `type="button"`**: `RegistrationDetailModal.tsx:180,188,196,204,216`, `RegistrationTable.tsx:49,66,231,241` | Semantic tokens | `space-y-8 text-left`; `RegistrationDetailModal.tsx:28-29` uses **`z-50`** & **undefined `slide-in-from-right`** | Prefetch chunk + data ok |
| `teams` | `features/registrations/pages/AdminTeamsPage.tsx` (120L) | 0 shared motion primitives | 1 btn (`type="button"` ok); **missing `type="button"` in `TeamsView.tsx:79,87,95,103,166`** | Semantic tokens | `space-y-6 text-left`; `RemoveTeamMemberModal.tsx:25` uses **`z-50`** | **Missing `ADMIN_DATA_LOADERS['teams']`** |
| `voting` | `features/events/pages/VotingManagementPage.tsx` (175L) | 16 motion primitives | **Missing `type="button"`**: `VotingCampaignWizardModal.tsx:48,160,168,175` | Semantic tokens | `space-y-8`; `VotingCampaignWizardModal.tsx:44` uses **`z-50`** | Prefetch chunk + data ok |
| `voting-results` | `features/events/pages/VotingResultsPage.tsx` (172L) | 5 motion primitives | 1 btn (`type="button"` ok), 2 `.btn` | Semantic tokens | `space-y-8` | **Missing `ADMIN_DATA_LOADERS['voting-results']`** |
| `communications` | `features/announcements/pages/AnnouncementsPage.tsx` (183L) | 13 motion primitives | **Missing `type="button"`**: `AnnouncementsPage.tsx:138,156`, `ComposeAnnouncementDialog.tsx:55,118,124` | Semantic tokens | `space-y-8`; `ComposeAnnouncementDialog.tsx:51` uses **`z-50`** | Prefetch chunk + data ok |
| `email-automation` | `features/email-automation/pages/EmailAutomationPage.tsx` (260L) | **Animates `width` with `transition-all` (`:176`)** | **Missing `type="button"`**: `EmailAutomationPage.tsx:214,226`. Check Quota btn `min-h-[32px]` (`:147`) | Semantic tokens | `space-y-6`; `CreateAutomationModal.tsx:44` uses **`z-50`** | Prefetch chunk + data ok |
| `email-history` | `features/email-automation/pages/EmailHistoryPage.tsx` (198L) | 18 motion primitives (`MorphFilterBar`, `ViewModeStage`) | Clean | Semantic tokens | `space-y-6` | Prefetch chunk + data ok |
| `analytics` | `features/analytics/pages/AnalyticsPage.tsx` (151L) | 10 motion primitives | Clean | Semantic tokens | `space-y-8` (Masonry + AsymGrid) | Prefetch chunk + data ok |
| `exports` | `features/registrations/pages/ExportsPage.tsx` (166L) | 5 motion primitives | Clean | Semantic tokens | `space-y-8` | **Missing `ADMIN_DATA_LOADERS['exports']`** |
| `storage` | `features/storage/pages/StoragePage.tsx` (170L) | 8 motion primitives | 2 btns (`type="button"` ok), `.btn` | Semantic tokens | `space-y-6` | Prefetch chunk + data ok |
| `resources` | `features/resources/pages/AdminResourcesPage.tsx` (679L) | 20 motion primitives | 8 btns (`type="button"` ok), 17 `.btn` | Semantic tokens | `space-y-8 text-left` | Prefetch chunk + data ok |
| `roles` | `features/roles/pages/RolesPermissionsPage.tsx` (250L) | 17 motion primitives | 4 btns (`type="button"` ok), 4 `.btn` | Semantic tokens | `CreateRoleModal.tsx:29` uses **`z-50`** | Prefetch chunk + data ok |
| `audit-logs` | `features/activity-log/pages/AuditLogsPage.tsx` (170L) | 9 motion primitives | Clean | Semantic tokens | `space-y-8 text-left` | **Missing `ADMIN_DATA_LOADERS['audit-logs']`** |
| `resume-jobs` | `features/resumes/pages/AdminResumeJobsPage.tsx` (141L) | 19 motion primitives | Clean | Semantic tokens | `space-y-6 text-left`; table `min-w-[980px]` inside `.table-responsive` | **P1 full reload**: `<a href="/admin/students/...">` (`:125`) should be `<Link>` |
| `settings` | `features/settings/pages/SettingsPage.tsx` (182L) | 18 motion primitives | **Missing `type="button"`**: `:147,159` | Semantic tokens | **`text-2xl font-mono` `"Synchronized"` (`:99-100`) overflows inside `grid-cols-2 sm:grid-cols-4`** | Prefetch chunk + data ok |

---

## Phased Action Checklist

### Phase 1 — P1 Fixes (Z-Index Collisions, Modals, Full-Page Reload)
- [ ] **Fix `StudentDetailPage` toast overlap & layer**
  - File: `admin-client/src/features/students/pages/StudentDetailPage.tsx:60`
  - Action: Replace `z-overlay` (30) and `md:bottom-5 md:right-5` with `z-toast` (50) and `md:bottom-24 md:right-6` (matching `ModerationHeader.tsx:39` and `AdminEventsPage.tsx:87`).
- [ ] **Migrate all 8 hand-rolled `z-50` modals onto `z-modal` / `shared/ui/Dialog`**
  - `admin-client/src/features/events/components/VotingCampaignWizardModal.tsx:44`
  - `admin-client/src/features/students/components/StudentActionModals.tsx:51,138`
  - `admin-client/src/features/roles/components/CreateRoleModal.tsx:29`
  - `admin-client/src/features/email-automation/components/CreateAutomationModal.tsx:44`
  - `admin-client/src/features/registrations/components/RemoveTeamMemberModal.tsx:25`
  - `admin-client/src/features/registrations/components/RegistrationDetailModal.tsx:28`
  - `admin-client/src/features/leetcode/pages/AdminLeetCodePage.tsx:346` (also add `role="dialog"`, `aria-modal="true"`, Escape close, and swap `bg-black/60` → `bg-scrim`)
  - `admin-client/src/features/announcements/components/ComposeAnnouncementDialog.tsx:51`
- [ ] **Replace `<a href>` with React Router `<Link>`**
  - File: `admin-client/src/features/resumes/pages/AdminResumeJobsPage.tsx:125`
  - Action: Change `<a href="/admin/students/...">` to `<Link to={...}>` to preserve SPA state and cache.

### Phase 2 — P2 Fixes (Colors, Undefined Classes, `type="button"`, Layout, Prefetch)
- [ ] **Migrate `AdminLeetCodePage.tsx` off raw Tailwind colors & `dark:` overrides**
  - File: `admin-client/src/features/leetcode/pages/AdminLeetCodePage.tsx:183,202,208,227,233,239,246,296,312,346,413`
  - Action: Replace `amber-*`, `emerald-*`, `orange-*`, `black/60`, and `dark:text-*` with semantic tokens. Also remove double padding `p-4 sm:p-6` (`:180`) and increase Resync button touch target (`:327`, ~26px → `min-h-[40px]`).
- [ ] **Replace undefined CSS/Tailwind utility classes**
  - `admin-client/src/features/analytics/pages/DashboardPage.tsx:26` (`animate-spin-once`)
  - `admin-client/src/features/registrations/components/RegistrationDetailModal.tsx:29` (`slide-in-from-right` → `drawer-in`)
  - `admin-client/src/features/events/components/EventsTable.tsx:94` (`z-dropdown` → `z-raised` or `z-overlay`)
- [ ] **Replace `width` progress bar animations with GPU `scaleX`**
  - `admin-client/src/features/email-automation/pages/EmailAutomationPage.tsx:176`
  - `admin-client/src/features/analytics/pages/SubAdminHomePage.tsx:580-581`
  - Action: Reuse `.progress-bar-fill` (`transform-origin: left center; transform: scaleX(...)`).
- [ ] **Add missing `type="button"` across 50+ legacy buttons**
  - `announcements/pages/AnnouncementsPage.tsx:138,156`
  - `announcements/components/ComposeAnnouncementDialog.tsx:55,118,124`
  - `email-automation/pages/EmailAutomationPage.tsx:214,226`
  - `events/components/{ArchiveEventDialog,DeleteEventDialog,EventDetailModal,EventWizardModal,VotingCampaignWizardModal}.tsx`
  - `moderation/components/SubmissionDetailModal.tsx:210` & `subcomponents/SubmissionDetailHeader.tsx:63`
  - `registrations/components/{RegistrationDetailModal,RegistrationTable,TeamsView}.tsx`
  - `settings/pages/SettingsPage.tsx:147,159`
  - `students/components/{MediaTab,PortfolioTab,StudentDetailSkeleton}.tsx`
- [ ] **Fix layout overflow / cramped mobile grids**
  - `admin-client/src/features/settings/pages/SettingsPage.tsx:99-100`: reduce `text-2xl` `"Synchronized"` inside `grid-cols-2 sm:grid-cols-4`.
  - `admin-client/src/features/learning/pages/AdminCourseEnrollmentsPage.tsx:46`: add responsive `grid-cols-1 sm:grid-cols-3`.
- [ ] **Add missing `ADMIN_DATA_LOADERS` & sub-route chunk loaders**
  - File: `admin-client/src/router/routePrefetch.ts`
  - Missing data loaders: `home`, `leetcode`, `learning`, `teams`, `voting-results`, `exports`, `audit-logs`.
  - Missing chunk loaders: `learning/courses/:id`, `learning/courses/:id/edit`, `learning/courses/:id/enrollments`, `learning/courses/:id/reports`, `learning/reports/:id`.

### Phase 3 — P3 Fixes (Motion Guards, Touch Targets, CSS Consistency)
- [ ] **Add `useReducedMotion` guards on remaining `layoutId` pills**
  - `SubAdminTopBar.tsx:193`
  - `SubAdminCategorySubNav.tsx:70`
  - `CodeChefLeaderboardCard.tsx:99`
  - `ModerationHeader.tsx:111`
  - `GithubSyncLogsTable.tsx:36`
  - `StudentsTable.tsx:305,319,330`
- [ ] **Remove persistent `will-change: transform`**
  - File: `admin-client/src/index.css:157` (`.progress-bar-fill`).
- [ ] **Remove 3 `transition-all` occurrences**
  - File: `admin-client/src/features/analytics/components/StatsDashboard.tsx:251,460,528`.
- [ ] **Bump minor touch targets `<44px` on mobile**
  - `AdminHeader.tsx:284` (`min-h-[32px]`), `:355` (`min-h-[36px]`)
  - `SubAdminTopBar.tsx:305` (`min-h-[32px]`), `:376` (`min-h-[36px]`)
  - `EmailAutomationPage.tsx:147` (`min-h-[32px]`)
  - `AdminSparkCompanion.tsx:288` (`h-7 w-7`, desktop-only), `:348` (`min-h-[32px]`)
- [ ] **Unify root vertical rhythm (`space-y-8` vs `space-y-6`)** across admin pages.
- [ ] **Align `.asym-grid` / `.asym-accent` and `.card-hover` vs `.card-lift`** with `web/src/index.css`.
- [ ] **Fix `StatsDashboard` / `DashboardPage` error retry button** to use `.btn` class instead of raw Tailwind.

---

## Positive Findings to Preserve
- **Zero hardcoded hex/RGB/HSL literals** across all of `admin-client/src/features/`.
- **Zero misuse of `!important`** in `admin-client/src/index.css` — all 7 occurrences are inside `@media (prefers-reduced-motion: reduce)` or `html[data-theme-transitioning]`.
- **Strong mobile shell engineering**: `safe-area-*`, `100dvh`, `AdminBottomTabBar` cleanly separated from `AdminSparkCompanion`, `useKeyboardOpen` hiding, `touch-action: manipulation`, and `16px` mobile inputs.
- **Zero dead/empty `onClick` handlers** and zero `TODO`/`FIXME`/`HACK` comments across `admin-client/src/`.
- **Complete fail-closed RBAC**: `ROLE_ALLOWED_TABS` and `isPathAllowedForRole` fail closed on unknown roles; legacy aliases (`/admin/activity`, `/admin/submissions`) redirect cleanly.
- **All cross-app links to `web/` resolve** (`/login`, `/sub-admin`, `/students/:rollNo`, `/students/:rollNo/resume`, `/events/:id`).

---

## Verification Commands
```bash
npm --prefix admin-client run build
npm run tokens:check
node tools/check-contrast.mjs
node tools/check-utilities.mjs
/home/candy/.gemini/skills/impeccable/scripts/impeccable detect --json admin-client/src
```
