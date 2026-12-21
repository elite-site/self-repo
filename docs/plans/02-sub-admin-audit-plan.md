# Sub-Admin Audit & Fix Plan (`web/src/features/sub-admin/` + `admin-client/`)

**Scope:** All sub-admin code, views, guards, shells, and cross-app routing across BOTH `web/src/features/sub-admin/` and `admin-client/` (`SubAdminTopBar`, `SubAdminCategorySubNav`, `SubAdminHomePage`, `shared/lib/roles.ts`, `RoleRouteGuard`).
**Generated from audit:** 2026-12-21

---

## Cross-App Sub-Admin Routing Map

| Role | Backend Google SSO Redirect (`backend/src/modules/auth/auth.service.ts:90-93`) | `admin-client` Guard (`admin-client/src/App.tsx:87-105`) | `admin-client` Shell (`admin-client/src/shared/lib/roles.ts:103-108`) | Actual Live Workspace |
|---|---|---|---|---|
| `SUPER_ADMIN` | `/admin/dashboard` | Allowed on `/admin/*` | Sidebar (`Sidebar` + `AdminHeader`) | `admin-client` (`/admin/dashboard`) |
| `ADMIN` | `/admin/dashboard` | Allowed on `/admin/*` (except `roles`, `audit-logs`, `storage`, `settings`, `home`) | Top-nav shell (`SubAdminTopBar` + `SubAdminCategorySubNav`, `App.tsx:214-274`) | `admin-client` (`/admin/dashboard`) |
| `TEACHER` | `/sub-admin` (with `#token=...` when `returnTo` valid, lines 95-102) | **Hard redirect** `window.location.replace('/sub-admin')` (`App.tsx:92-100`, skipped only in `VITEST`) | Never reached in prod | `web` (`/sub-admin`, wrapped in `StudentThemeProvider` at `web/src/App.tsx:183-190`) |
| `MODERATOR` | `/sub-admin` | **Hard redirect** `window.location.replace('/sub-admin')` (`App.tsx:92-100`) | Never reached in prod | `web` (`/sub-admin`) |
| `EVENT_MANAGER` | `/sub-admin` | **Hard redirect** `window.location.replace('/sub-admin')` (`App.tsx:92-100`) | Never reached in prod | `web` (`/sub-admin`) |

### Deployment & Token Evidence
- **Vercel rewrites (`vercel.json:9-41`)**:
  - `/admin/api/:path*`, `/admin/login`, `/admin/logout`, `/admin/me` → Render backend
  - `/admin` and `/admin/:path*` → `/admin/index.html` (`admin-client`)
  - `/(.*)` (including `/sub-admin`) → `/index.html` (`web`)
- **Token isolation (`web/src/context/SessionContext.tsx:93-94`)**: `/sub-admin` leaves `#token=` for `subAdminApi.consumeSubAdminSsoToken()` (`web/src/features/sub-admin/api.ts:59-76`), stored under `localStorage['elite_admin_sso_token']`.
- **Dead page**: `admin-client/src/features/analytics/pages/SubAdminHomePage.tsx` (602 lines) is mounted at `/admin/home` (`App.tsx:409`), but only `TEACHER`, `MODERATOR`, `EVENT_MANAGER` have `'home'` in `ROLE_ALLOWED_TABS` (`roles.ts:25-93`), and those exact 3 roles are hard-redirected away in production.

---

## Complete Per-Tab / Per-View Audit Matrix

| Component / View | Animations & Motion | Buttons & Controls | Colors & Theming | Layout & Responsive (`375px` / desktop) | Connections & Wiring |
|---|---|---|---|---|---|
| `SubAdminLoginCard.tsx` (`web`) | `motion.div` entrance respects `useReducedMotion` (`:59-63`). | Submit button `min-h-[46px]`, `disabled={submitting}`. No password visibility toggle. | Semantic tokens (`bg-surface`, `text-ink`, `bg-brand/10`, `text-danger`). | Clean centered card `max-w-md`. | **No Google SSO button** despite backend SSO flow; **no exit link** to `/login` or `/admin` when blocked/forbidden. |
| `SubAdminPortalPage.tsx` (`web`) | `AnimatePresence mode="wait"` tab transitions + `layoutId` underline; respects `shouldReduce` (`:277-301`). | `type="button"` on all. Refresh & Sign out are `min-h-[38px]` (<44px mobile, `:235,242`). | Semantic tokens, wrapped in `StudentThemeProvider`. **No theme toggle anywhere in header.** | Header fits at 375px, **uses undefined `no-scrollbar` class** (`:253`). | `?tab=` URL sync has **no role-permission guard** (blank screen on unauthorized tab). `useRefreshOnFocus` only runs for `TEACHER` (`:121-125`). |
| `SubAdminHeatmap.tsx` (`web`) | Delegates to shared `@/shared/ui/ActivityHeatmap`. | — | Semantic tokens via shared component. | Handled by shared component. | Clean thin wrapper (32 lines). |
| `SubAdminReviewView.tsx` (`web`) | `layoutId` filter pill, staggered card entrance. Feedback/error `exit` omits `shouldReduce` (`:228-244`). | `disabled={busy}` on all action/rating buttons. Rating `min-h-[38px]`, decision `min-h-[40px]`, refresh `min-h-[38px]` (<44px). | **P1 contrast bug**: `bg-status-approved text-on-primary` (`:329,378`) and `bg-status-rejected text-on-primary` (`:355`). | Responsive `flex-col sm:flex-row`. Note input lacks `<label>`/`aria-label`. | Wired to `subAdminApi` (verified backend routes exist). Defaults `typeFilter` to `'video'` (`:90`). |
| `SubAdminVotingView.tsx` (`web`) | Staggered card entrance; feedback/error `exit` omits `shouldReduce` (`:101-117`). | **No `busyId`/disabled state** on `Open Poll`, `Close Poll`, `Finalize` (`:226-254`). `Close Poll` & `Finalize` `min-h-[34px]`. | **P1 contrast bug**: `bg-status-approved text-on-primary` on `Open Poll` (`:229`). | `grid-cols-1 md:grid-cols-2`. Form inputs lack `<label>`/`aria-label`. | Wired to `/admin/api/voting`. |
| `SubAdminAnalyticsView.tsx` (`web`) | Animated progress bars (`width`), respects `shouldReduce` (`:127-163`). | Refresh button `min-h-[38px] min-w-[38px]`. | Semantic tokens (`bg-status-approved`, `bg-brand`, `bg-status-rejected` on bars). | `grid-cols-2 lg:grid-cols-4` + `lg:grid-cols-2`. | Wired to `/admin/api/portal/analytics`. |
| `SubAdminAnnouncementsView.tsx` (`web`) | Staggered list; feedback/error `exit` omits `shouldReduce` (`:112-128`). | **No `busyId`/disabled state** on `Publish` (`:248-254`); `min-h-[34px]` (<44px). | Semantic tokens. | Responsive grid. Title, message, year, section inputs lack `<label>`/`aria-label`. | Wired to `/admin/api/announcements`. |
| `TeacherStudentsView.tsx` (`web`) | **Zero framer-motion**; plain un-animated modal overlay (`:275`). | Scope pills `min-h-[36px]`; Export/Refresh/Close `min-h-[40px]`. | Semantic tokens. | Good mobile card list (`md:hidden`) + desktop table (`hidden md:block`). Modal **missing backdrop click, Escape close, `role="dialog"`, `aria-modal`**. | Reads `localStorage['elite_admin_sso_token']` directly (`:54`). Desktop `<tr>` has `onClick` with no keyboard handler (`:251`). |
| `TeacherReviewsView.tsx` (`web`) | **Zero framer-motion**, no loading state / skeleton. | `disabled={busyId === item.id}` present. Buttons `min-h-[40px]`. | Semantic tokens. | Stacked cards, responsive. Note/remark inputs lack `<label>`/`aria-label`. | Wired to `/admin/api/teacher/moderation`. No type/status filter UI (unlike `SubAdminReviewView`). |
| `TeacherVotingView.tsx` (`web`) | **Zero framer-motion**, no loading state / skeleton. | **No `busyId`/disabled state** on `Open voting`, `Close voting`, `Delete`, `Save draft`, `Save changes`. Buttons `min-h-[38px]`. | Semantic tokens. | `grid-cols-1 md:grid-cols-2`. `eligibleYear` & `editVisibility` `<select>`s lack label/`aria-label`. | Uses **native `window.confirm`** (`:73`) instead of `ConfirmProvider`. Inline `.catch((e) => setError(e.message))` (`:263,272,282`). |
| `TeacherAnnouncementsView.tsx` (`web`) | **Zero framer-motion**, no loading state / skeleton. | **No `busyId`/disabled state** on `Publish`, `Delete`, `Save draft`. Buttons `min-h-[38px]`. | Semantic tokens. | Stacked cards. All 5 form inputs lack `<label>`/`aria-label`. | Wired to `/admin/api/teacher/announcements`. |
| `TeacherAnalyticsView.tsx` (`web`) | **Zero framer-motion**, no loading state / skeleton, plain static cards (no `BentoCard`, `CountUpNumber`, or bars). | Refresh button `min-h-[40px]`. | Semantic tokens. | `grid-cols-2 lg:grid-cols-4`. | Wired to `/admin/api/teacher/analytics`. |
| `SubAdminTopBar.tsx` (`admin-client`) | `layoutId` underline (`:193` missing reduced-motion guard) + dropdown `AnimatePresence` respecting `useReducedMotion`. | `size-11 md:size-10` / `min-h-11 md:min-h-10` touch targets; `type="button"` everywhere. Minor `min-h-[32px]` (`:305`) & `min-h-[36px]` (`:376`). | Full semantic tokens, working Light/Dark/System dropdown. | Sticky header, responsive overflow-x nav with scrollbar-hiding CSS. | Live for `ADMIN` role (`App.tsx:214-274`). Clean `prefetchAdminRoute` on hover/focus. |
| `SubAdminCategorySubNav.tsx` (`admin-client`) | `layoutId` pill (`:70` missing reduced-motion guard). | `min-h-11 md:min-h-9` touch targets. | Full semantic tokens. | Horizontal scroll pill rail with scrollbar-hiding CSS. | Live for `ADMIN` role. |
| `SubAdminHomePage.tsx` (`admin-client`) | Editorial hero, `ProgressRing`, `BentoCard`, `CountUpNumber`, `layoutId` focus tabs, `AnimatePresence`; **animates `width` on queue bars** (`:580-581`). | `min-h-[44px]` pills & refresh button. | Semantic tokens; minor `text-[10px]`/`text-[11px]` (`:384,446,511`). | Responsive hero split & grid. | **DEAD CODE in production** — unreachable for all roles. Missing `ADMIN_DATA_LOADERS['home']`. `item.id as any` (`:437`). |

---

## Phased Action Checklist

### Phase 1 — P1 Fixes (Contrast, Broken Routes, Theme, Modal A11y)
- [ ] **Fix dark-mode unreadable solid status buttons**
  - Files:
    - `web/src/features/sub-admin/SubAdminReviewView.tsx:329,355,378`
    - `web/src/features/sub-admin/SubAdminVotingView.tsx:229`
  - Action: Replace `bg-status-approved` with `bg-status-solid-approved` (`#047857`) and `bg-status-rejected` with `bg-status-solid-rejected` (`#BE123C`).
- [ ] **Validate `?tab=` query param against `session.role`**
  - File: `web/src/features/sub-admin/SubAdminPortalPage.tsx:65-72,465-527`
  - Action: After `/admin/me` resolves, if `?tab=` is unauthorized for the role, fall back to the role's overview/default tab and replace the URL param.
- [ ] **Add Theme Toggle to `/sub-admin` header**
  - File: `web/src/features/sub-admin/SubAdminPortalPage.tsx:213-248` (and optionally `SubAdminLoginCard.tsx`)
  - Action: Reuse shared `ThemeToggle` so sub-admins can switch Light/Dark/System without leaving `/sub-admin`.
- [ ] **Decide fate of dead `SubAdminHomePage.tsx` (602 lines)**
  - Files: `admin-client/src/features/analytics/pages/SubAdminHomePage.tsx`, `admin-client/src/App.tsx:92-100,409`, `admin-client/src/shared/lib/roles.ts:25-93`
  - Action: Either (a) remove dead `SubAdminHomePage.tsx` + unreachable role table entries for `TEACHER`/`MODERATOR`/`EVENT_MANAGER` if `/sub-admin` in `web/` is the permanent workspace, OR (b) unify into `admin-client` and retire `web/src/features/sub-admin/`.
- [ ] **Make `TeacherStudentsView` student detail modal accessible**
  - File: `web/src/features/sub-admin/TeacherStudentsView.tsx:251-255,274-392`
  - Action: Add `role="dialog"`, `aria-modal="true"`, Escape-key close, backdrop click-to-close, focus trap/return, proper error state on `getStudentDetail` failure, and keyboard activation (`tabIndex={0}`, `onKeyDown` Enter/Space) on desktop `<tr>` rows.

### Phase 2 — P2 Fixes (Double-Submit Guards, Touch Targets, Parity, Connections)
- [ ] **Add `busyId` / `disabled` guards on all mutation buttons**
  - Files:
    - `web/src/features/sub-admin/SubAdminVotingView.tsx:226-254` (`Open Poll`, `Close Poll`, `Finalize`)
    - `web/src/features/sub-admin/SubAdminAnnouncementsView.tsx:248-254` (`Publish`)
    - `web/src/features/sub-admin/TeacherVotingView.tsx:261-287` (`Open voting`, `Close voting`, `Delete`, submits)
    - `web/src/features/sub-admin/TeacherAnnouncementsView.tsx:187-203` (`Publish`, `Delete`, submit)
- [ ] **Raise mobile touch targets to `min-h-[44px]`**
  - `SubAdminVotingView.tsx:239,249` (`34px`)
  - `SubAdminAnnouncementsView.tsx:251` (`34px`)
  - `TeacherStudentsView.tsx:137,146` (`36px`)
  - `SubAdminPortalPage.tsx:235,242` (`38px`)
  - `SubAdminReviewView.tsx:172,327,340,353` (`38px`)
  - `SubAdminVotingView.tsx:90`, `SubAdminAnalyticsView.tsx:72`, `SubAdminAnnouncementsView.tsx:101` (`38px`)
  - `TeacherVotingView.tsx:256,264,273,283`, `TeacherAnnouncementsView.tsx:190,199` (`38px`)
- [ ] **Replace undefined `no-scrollbar` class**
  - File: `web/src/features/sub-admin/SubAdminPortalPage.tsx:253`
  - Action: Use `[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden` (matching `SubAdminTopBar.tsx:159`).
- [ ] **Add Google SSO button & exit link to `SubAdminLoginCard.tsx`**
  - File: `web/src/features/sub-admin/SubAdminLoginCard.tsx`
  - Action: Add "Sign in with Google" matching backend SSO flow (`backend/src/modules/auth/auth.service.ts:60-108`) and navigation links back to `/login`, `/admin`, or `/` when a non-sub-admin role is blocked.
- [ ] **Replace native `window.confirm` with `ConfirmProvider`**
  - File: `web/src/features/sub-admin/TeacherVotingView.tsx:73`
- [ ] **Bring `Teacher*View` to visual & UX parity with `SubAdmin*View`**
  - Files: `TeacherStudentsView.tsx`, `TeacherReviewsView.tsx`, `TeacherVotingView.tsx`, `TeacherAnnouncementsView.tsx`, `TeacherAnalyticsView.tsx`
  - Action: Add skeleton loading states, `useReducedMotion`-guarded framer-motion transitions, `BentoCard`/`CountUpNumber`, type/status filters in `TeacherReviewsView`, and bar/rating breakdown visuals in `TeacherAnalyticsView`.

### Phase 3 — P3 Fixes (A11y Labels, Motion Guards, Hygiene)
- [ ] **Add `<label>` / `aria-label` to all unlabelled Sub-Admin & Teacher inputs/selects**
  - `SubAdminVotingView.tsx:130-160`
  - `SubAdminAnnouncementsView.tsx:141-183`
  - `SubAdminReviewView.tsx:366-372`
  - `TeacherReviewsView.tsx:136-142,194-200`
  - `TeacherVotingView.tsx:128-204` (`eligibleYear`, `editVisibility`)
  - `TeacherAnnouncementsView.tsx:101-143`
- [ ] **Respect `useReducedMotion` on banner `exit` animations & `layoutId` pills**
  - `SubAdminReviewView.tsx:230,242`, `SubAdminVotingView.tsx:103,115`, `SubAdminAnnouncementsView.tsx:114,126`
  - `SubAdminTopBar.tsx:193`, `SubAdminCategorySubNav.tsx:70`
- [ ] **Enable `useRefreshOnFocus` for `MODERATOR` and `EVENT_MANAGER`**
  - File: `web/src/features/sub-admin/SubAdminPortalPage.tsx:121-125`
- [ ] **Remove duplicated `localStorage` token key**
  - File: `web/src/features/sub-admin/TeacherStudentsView.tsx:54` — reuse helper from `api.ts` / `teacherApi.ts`.
- [ ] **Guard inline `.catch((e) => setError(e.message))`**
  - Files: `TeacherVotingView.tsx:263,272,282`, `TeacherAnnouncementsView.tsx:189,198` (`e instanceof Error ? e.message : ...`).
- [ ] **Prevent standalone `admin-client` dev redirect loop**
  - File: `admin-client/src/App.tsx:98` — in local dev without Vercel rewrites, `/sub-admin` hits catch-all `*` → `/admin` loop.
- [ ] **Convert `width` progress bar animation to `scaleX` (if `SubAdminHomePage.tsx` is kept)**
  - File: `admin-client/src/features/analytics/pages/SubAdminHomePage.tsx:580-581`, plus replace `item.id as any` (`:437`).

---

## Positive Findings to Preserve
- **100% of backend API endpoints resolve** (`subAdminApi` and `teacherApi` verified against `backend/src/modules/`).
- **Clean SSO token isolation** (`SessionContext.tsx:93-94` leaves `#token=` on `/sub-admin`, and `loginWithEmail` clears tokens on unauthorized roles).
- **Strong `admin-client` top-nav shell**: `SubAdminTopBar.tsx` and `SubAdminCategorySubNav.tsx` handle Escape, click-outside, `aria-expanded`, `aria-current`, prefetching, safe-area insets, and full semantic theming.
- **Zero hardcoded hex colors** outside the 4 solid-status-button contrast mismatches.

---

## Verification Commands
```bash
npm --prefix web run build
npm --prefix admin-client run build
node tools/check-contrast.mjs
node tools/check-utilities.mjs
```
