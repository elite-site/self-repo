# Student & Public Web Audit & Fix Plan (`web/`)

**Scope:** All public and authenticated student routes in `web/src/App.tsx` (excluding `sub-admin/`), plus `web/src/shared/layout/`, `web/src/shared/motion/`, `web/src/shared/mascot/`, `web/src/shared/ui/`, `web/src/router/routePrefetch.ts`, `web/src/index.css`, and shared `shared/tokens.css`.
**Generated from audit:** 2026-12-21

---

## Automated Check Baseline

| Check | Status | Detail |
|---|---|---|
| `node tools/check-contrast.mjs` | PASS | All 40 semantic token pairs pass WCAG AA |
| `node tools/check-utilities.mjs` | FAIL (1) | `bg-surface-2` used in `web/src/features/learning/components/LiteYouTubeEmbed.tsx` (also `LeetCodeSolvedCard.tsx:55`) generates no CSS |
| `impeccable detect --json web/src admin-client/src` | 1 advisory | `animate-bounce` in `web/src/features/resume/components/mascot/ResumeMascot.tsx:48` |

---

## Complete Per-Page Audit Matrix

| Route | File | Animations & Motion | Buttons & Controls | Colors & Theming | Placement & Layout | Connections & Wiring |
|---|---|---|---|---|---|---|
| `/` | `web/src/pages/public/HomePage.tsx` | `HomeStudentStrip` `will-change-transform` marquee (reduced-motion safe in `index.css:41-45`). `HomeHero.tsx:762,892,899` uses `transition-all`. | Clean `.btn` usage via child components. | `HomeHero.tsx:79-84` hardcodes 6 hex/rgba swatch accents (intentional palette swatches). | `FooterReveal` + `PublicLayout` bottom padding clears tab bar (`pb-[calc(6rem+var(--safe-area-bottom))]`). | Redirects signed-in users to `/dashboard`. Search navigates to `/students?search=...`. Prefetched. |
| `/login` | `web/src/features/auth/pages/LoginPage.tsx` | `MorphBlob` + interactive `SparkMascot`. Reduced-motion safe. | `MorphActionButton` + `.btn-ghost` `min-h-[44px]`. Spark button `min-h-[44px] min-w-[44px]`. | Semantic tokens throughout. | `h-[420px] w-[420px]` ambient blob safely clipped by `overflow-hidden` (`LoginPage.tsx:102,109`). | Validates `returnTo` against `//` and `/\\` (`LoginPage.tsx:46-53`). Prefetched. |
| `/students` | `web/src/features/directory/pages/StudentDirectoryPage.tsx` | `MorphFilterBar`, `ViewModeMorph`, `CountUpNumber`, `BentoCard`. | `.btn`/Button + Reset buttons `min-h-[44px]`. | Semantic tokens throughout. | Responsive `AsymGrid`, `MasonryGrid`, mobile filter modal. | Links to `/students/:rollNo` (missing prefetch entry). |
| `/students/:rollNo` | `web/src/features/public-profile/pages/PublicStudentProfilePage.tsx` | `AnimatePresence` scroll-to-top button respects `useReducedMotion`. | `min-h-[44px] min-w-[44px]` on scroll-to-top & action links. | `print:bg-white print:text-black` + inline `<style>` duplicating `index.css` print rules (`:88,92-102`). | Scroll-to-top uses raw `z-40` (`:347`); positioned `left-4` to clear tab bar & Spark on right. `PublicProfileNavbar.tsx:222` `will-change-transform`. | **Missing prefetch** for `/students/:rollNo` in `routePrefetch.ts`. Links to `/students/:rollNo/resume`. |
| `/students/:rollNo/resume` | `web/src/features/resume/pages/PublicResumeViewerPage.tsx` | `motion.div layout` on zoom change; skeleton exit transition. | All zoom/page/back buttons `min-h-[44px] min-w-[44px]`. | Semantic tokens throughout. | **P1 sticky overlap**: `<header className="sticky top-0 z-30">` (`:285`) collides with `PublicLayout`'s sticky `Navbar` (`top-0 z-sticky`). Raw `z-30`. | **Missing prefetch** for `/students/:rollNo/resume`. Line `:485` omits `encodeURIComponent(rollNo)` (unlike `:289`). |
| `/events` (public) | `web/src/features/events/pages/PublicEventsPage.tsx` | `motion.article layout`, `viewTransitionName` per event, `MorphFilterBar`, `ViewModeMorph`. | `.btn` / `min-h-[44px]` links. | Semantic tokens (`badge-pending` used for "Open" events, `:127`). | `MasonryGrid` / list responsive. | Links to `/events/:id`. Prefetched. |
| `/events/:id` (public) | `web/src/features/events/pages/PublicEventDetailPage.tsx` | `viewTransitionName`, `MorphAccordion`, `MorphActionButton`. | `MorphActionButton` + `.btn-primary min-h-[44px]`. | Semantic tokens throughout. | `sticky top-24` sidebar (`:289`) safely clears `Navbar`. | OAuth sign-in passes `returnTo=/events/:id`. Prefetched. |
| `/dashboard` | `web/src/features/dashboard/pages/DashboardPage.tsx` | `layoutId` focus tabs, `AnimatePresence`, `CountUpNumber`, `RadialRing`. | 4 CTA links use `transition-all` (`:175,183,195,209`). Focus tabs `min-h-[40px]` (`:324`). "Open full feed" button `py-1` (~26px tall, `:394`). `DashboardQuickActions.tsx:80,100,123` uses `transition-all`. | Semantic tokens throughout. | Responsive flex hero + telemetry anchor. | Uses `viewTransition` on `<Link>` (`:192,208`). Prefetched. |
| `/onboarding` | `web/src/features/onboarding/pages/OnboardingStudioPage.tsx` | `AnimatePresence mode="wait"` directional steps; desktop/mobile single-mount guard. | Delegated to step components. | Semantic tokens (`IntroMascot.tsx` SVG fills `#FB7185`, `#FFFFFF`, `var(--slate-900, #0F172A)`). | **Sticky offset gap**: mobile mascot bar uses `sticky top-16 z-20` (`:191`) under `h-14` (`56px`) `TopBar` → 8px gap. `LiveCardDrawer.tsx:47` uses `transition-all`. | Uses `navigate(path, { viewTransition: true })` (`:138`). Prefetched. |
| `/resources` | `web/src/features/resources/pages/ResourcesPage.tsx` | `CountUpNumber`, `KineticHeading`. `SemesterTabs.tsx:62` & `ResourceItem.tsx:48` use `transition-all`. | `.btn-secondary min-h-[44px]`. | Semantic tokens throughout. | Responsive `AsymGrid` + `MasonryGrid`. | Prefetched. |
| `/profile` | `web/src/features/profile/pages/ProfilePage.tsx` | Minimal. | **Missing `type="button"`** on Retry (`:50`). `transition-all` on `:92,99`. | Semantic tokens throughout. | **Nested landmark**: `role="main"` (`:58`) inside `AppLayout`'s `<main>`. | Uses `viewTransition` on `/profile/edit` (`:98`). Prefetched. |
| `/profile/edit` | `web/src/features/profile/pages/EditProfilePage.tsx` | **Orphaned `layoutId="profile-hero-card"`** (`:112`) — no matching element in `ProfilePage.tsx`. | `MorphActionButton` + `min-h-[44px]` back button. | Semantic tokens throughout. | Responsive `AsymGrid` + `MasonryGrid`. | `navigate('/profile', { viewTransition: true })` (`:94`). Prefetched. |
| `/portfolio/*` | `web/src/features/portfolio/pages/PortfolioPage.tsx` | `KineticHeading`. | `min-h-[44px]` links. | `ProjectsTab.tsx:42-56` uses raw Tailwind dot colors (`bg-blue-500`, `bg-emerald-500`, `bg-red-500`, etc.) for languages. | `PortfolioPreviewModal.tsx:95` safely uses `w-[calc(100%-2rem)] max-w-[640px]`. | Nested `<Routes>` redirects `*` to `projects`. Prefetched. |
| `/github` | `web/src/features/github/pages/GithubPage.tsx` | `MorphActionButton`, `CountUpNumber`. `GithubSkillsSection.tsx:178` & `GithubNotConnected.tsx:30` use `transition-all`. | `.btn-secondary min-h-[44px]`. | Semantic tokens throughout. | Responsive `AsymGrid` + `MasonryGrid`. | Prefetched. |
| `/codechef` | `web/src/features/codechef/pages/CodeChefPage.tsx` | `MorphActionButton`, `CountUpNumber`. `CodeChefAccountCard.tsx:134` & `CodeChefRatingChart.tsx:169` use `transition-all`. | Good touch targets. | Semantic tokens throughout. | `CodeChefRatingChart.tsx:110` has `min-w-[500px]` SVG inside scroll wrapper. | Gated by `VITE_FEATURE_CODECHEF`. Prefetched. |
| `/leetcode` | `web/src/features/leetcode/pages/LeetCodePage.tsx` | `LeetCodeSolvedCard.tsx:57` uses `transition-all`. No `CountUpNumber` / `KineticHeading`. | **Raw Tailwind submit button** (`:84`, `py-2` ~36px). External link icon **16×16px with no padding** (`:126-134`, WCAG fail). | **Raw Tailwind + `dark:` overrides**: `bg-amber-500`, `text-amber-600 dark:text-amber-400`, `text-white`, `text-orange-500`, `text-emerald-500`, `bg-rose-500`. `LeetCodeSolvedCard.tsx:55` uses **undefined `bg-surface-2`**. | Missing `<label>`/`aria-label` on input (`:78`). Missing `document.title`. No error UI when `!username && myQuery.error`. | **Missing prefetch** for `/leetcode` in `routePrefetch.ts`. Only linked in `CategorySubNav` / `SIDEBAR_NAV`. |
| `/intro-video` (`/video` redirect) | `web/src/features/video/pages/VideoPage.tsx` | `AnimatePresence` status badge, `MorphActionButton`, `CountUpNumber`. | All `.btn` controls `min-h-[44px]`. | Semantic tokens throughout. | Responsive `AsymGrid`. | Duplicate redirect route `/video` -> `/intro-video` (`App.tsx:252`). Prefetched. |
| `/resume` | `web/src/features/resume/pages/ResumePage.tsx` | `AnimatePresence` step transitions, `MorphActionButton`, `CountUpNumber`. `ResumeMascot.tsx:48` uses `animate-bounce`; `:90,127` use `transition-all`. | Step pills `min-h-[36px] sm:min-h-[30px]` (`:369`), "Keys" button `py-1` (`:334`), Sync button `min-h-[36px]` (`:275`). | Line `:371`: raw **`text-white`** instead of `text-on-primary`. `TemplateStep.tsx:79-92` & `ReviewStep.tsx:197-201` use `bg-white`/`bg-neutral-*` (paper mockup). | **P1 mobile fixed overlap**: pinned action bar `fixed bottom-0 inset-x-0 z-30` (`:462`) collides directly with `BottomTabBar`. | Prefetched. |
| `/events` (auth) | `web/src/features/events/pages/EventsPage.tsx` | `LayoutGroup`, `MorphFilterBar`, `ViewModeMorph`, `CountUpNumber`. | `min-h-[44px]` links/inputs. | Semantic tokens throughout. | Responsive grid/list. | Links to `/registrations`. Prefetched. |
| `/events/:id` (auth) | `web/src/features/events/pages/EventDetailPage.tsx` | `viewTransitionName`, `MorphAccordion`, `MorphActionButton`. | Good `.btn` + `min-h-[44px]`. | Semantic tokens throughout. | **Nested landmark**: `role="main"` (`:136`) inside `AppLayout`'s `<main>`. | Deep links to `/teams?teamId=...`. Prefetched. |
| `/registrations` | `web/src/features/events/pages/RegistrationsPage.tsx` | `LayoutGroup`, `ViewModeMorph`, `CountUpNumber`. | Good `min-h-[44px]`. | Semantic tokens throughout. | **Nested landmark**: `role="main"` (`:28`) inside `AppLayout`'s `<main>`. | Links to `/events`. Prefetched. |
| `/teams` | `web/src/features/teams/pages/TeamsPage.tsx` | `LayoutGroup`, `MorphFilterBar`, `ViewModeMorph`, `CountUpNumber`. | Good `min-h-[44px]`. | Semantic tokens throughout. | Supports `?teamId=` highlight + smooth scroll. | Prefetched. |
| `/voting`, `/voting/:campaignId` | `web/src/features/voting/pages/VotingPage.tsx` | `CountUpNumber`, `KineticHeading`. | Good `min-h-[44px]`. | Semantic tokens throughout. | **Nested landmark**: `role="main"` (`:42`) inside `AppLayout`'s `<main>`. | Deep-link close navigates to `/voting`. Prefetched. |
| `/notifications` | `web/src/features/notifications/pages/NotificationsPage.tsx` | `AnimatePresence`, `motion.div layout`, `MorphActionButton`. | Retry button uses form `.label` class (`:136`). Refresh button `min-h-[44px] min-w-[44px]`. | Semantic tokens throughout. | Responsive 2-col grid. | Prefetched. |
| `/announcements/:id` | `web/src/features/notifications/pages/AnnouncementDetailPage.tsx` | `KineticHeading`. | `min-h-[44px]` back link. | Semantic tokens (`bg-surface-inverse`, `text-ink-inverse/80`). | Clean editorial `max-w-3xl`. | Prefetched. |
| `/settings` | `web/src/features/profile/pages/SettingsPage.tsx` | `layoutId="settings-theme-card"`, spring vs reduced preview card. | Good `min-h-[44px]` + `Button variant="danger"` for Sign out. | Semantic tokens throughout. | Clean `AsymGrid`. | Prefetched. |
| `/learning` | `web/src/features/learning/pages/LearningHomePage.tsx` | `viewTransitionName`, `CountUpNumber`, `KineticHeading`. | `buttonVariants` + `min-h-[44px]`. | Semantic tokens throughout. | **Double padding**: own `p-4 sm:p-6 lg:p-8` (`:21,31,78,96`) inside `AppLayout`'s padded `<main>`. | Gated by `VITE_FEATURE_LEARNINGHUB`. Prefetched. |
| `/learning/courses` | `web/src/features/learning/pages/CoursesGridPage.tsx` | `LayoutGroup`, `MorphFilterBar`, `ViewModeMorph`. | Good `min-h-[44px]`. | Semantic tokens throughout. | **Double padding**: own `p-4 sm:p-6 lg:p-8` (`:77`). | Prefetched. |
| `/learning/courses/:slugOrId` | `web/src/features/learning/pages/CourseDetailPage.tsx` | `viewTransitionName`, `MorphAccordion`, `MorphActionButton`. Line `:152` `transition-[width]`. | Good `min-h-[44px]`. | Semantic tokens throughout. | **Double padding** (`:51,61,166`). Redundant ternary `cols={... ? '8' : '8'}` (`:373`). | Prefetched. |
| `/learning/lessons/:id` | `web/src/features/learning/pages/LessonPlayerPage.tsx` | Non-FLIP fade; line `:476` `transition-[max-width]` on theater toggle. | Good `min-h-[44px]`. | Player chrome (`YouTubePlayer.tsx`, `VideoLessonPlayer.tsx`, `VideoPlayer.tsx`) uses raw `bg-black`, `bg-white/15`, `text-white`, `bg-zinc-950/95`. | **Double padding** (`:277,476`). `LiteYouTubeEmbed.tsx:34` uses **undefined `bg-surface-2`**. | Prefetched. `PageTransition` keeps key `/learning/lessons` stable. |
| `/learning/my-learning` | `web/src/features/learning/pages/MyLearningPage.tsx` | `LayoutGroup`, `MorphFilterBar`, `ViewModeMorph`. | Good `min-h-[44px]`. | Semantic tokens (`text-danger` valid in `Button.tsx:87`). | **Double padding** (`:35`). | Prefetched. |

---

## Phased Action Checklist

### Phase 1 — P1 Fixes (Blocking UX, Layout Collisions & WCAG)
- [ ] **Fix `/resume` mobile fixed bar collision**
  - File: `web/src/features/resume/pages/ResumePage.tsx:462` vs `web/src/shared/layout/BottomTabBar.tsx:37`
  - Action: Offset bar above dock (`bottom-[calc(4.75rem+var(--safe-area-bottom))] md:bottom-0 lg:static`) or hide dock on `/resume`. Replace raw `z-30` with semantic layer token.
- [ ] **Fix `/students/:rollNo/resume` sticky header overlap**
  - File: `web/src/features/resume/pages/PublicResumeViewerPage.tsx:285` vs `web/src/shared/layout/Navbar.tsx:107`
  - Action: Use `showNavbar={false}` on that route in `web/src/App.tsx:179` or offset viewer header by `Navbar` height (`top-16`). Replace raw `z-30`.
- [ ] **Replace undefined `bg-surface-2` token**
  - Files:
    - `web/src/features/learning/components/LiteYouTubeEmbed.tsx:34`
    - `web/src/features/leetcode/components/LeetCodeSolvedCard.tsx:55`
  - Action: Replace `bg-surface-2` with `bg-surface-sunken` (or `bg-surface-inset`). Verify `node tools/check-utilities.mjs` exits `0`.
- [ ] **Fix `<24px` external link touch target on `/leetcode`**
  - File: `web/src/features/leetcode/pages/LeetCodePage.tsx:126-134`
  - Action: Wrap `<ExternalLink className="h-4 w-4" />` in `inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-md`.
- [ ] **Fix Retry button semantic color in session error screen**
  - File: `web/src/App.tsx:115`
  - Action: Replace `bg-status-solid-rejected text-on-primary` with `btn btn-primary`.
- [ ] **Replace global `0.01ms` reduced-motion kill in shared tokens**
  - File: `shared/tokens.css:651-660` (edit source `shared/tokens.mjs` and run `npm run tokens`)
  - Action: Preserve subtle opacity/state transitions instead of a blanket `0.01ms !important` kill. Also reconcile comment on line 553 ("Static, not a looping shimmer") vs line 558 (`animation: skeleton-pulse`).

### Phase 2 — P2 Fixes (Theming Contract, Landmarks, Padding, Prefetch, A11y)
- [ ] **Migrate `web/src/features/leetcode/` onto the design system**
  - Files: `LeetCodePage.tsx:38-40,59,73-93,130,146,153,160,195`, `LeetCodeSolvedCard.tsx:13-29,55,57`, `LeetCodeRatingChart.tsx:86`
  - Action:
    - Replace raw Tailwind `amber-*`, `emerald-*`, `rose-*`, `orange-*`, `text-white`, and `dark:` overrides with semantic tokens.
    - Replace raw submit `<button>` (`:84`) with `.btn .btn-primary`.
    - Add `<label>` / `aria-label` on username input (`:78`).
    - Add `document.title` and error state when `!username && myQuery.error`.
- [ ] **Add missing route prefetch entries**
  - File: `web/src/router/routePrefetch.ts:15-61`
  - Action: Add loaders for `/students/:rollNo`, `/students/:rollNo/resume`, and `/leetcode`.
- [ ] **Remove nested `role="main"` landmarks**
  - Files:
    - `web/src/features/profile/pages/ProfilePage.tsx:58`
    - `web/src/features/events/pages/EventDetailPage.tsx:136`
    - `web/src/features/events/pages/RegistrationsPage.tsx:28`
    - `web/src/features/voting/pages/VotingPage.tsx:42`
  - Action: Replace `role="main"` with `<div>` or `<section>` (already nested inside `AppLayout`'s `<main id="portal-main">`).
- [ ] **Remove double padding on all 5 LearningHub pages**
  - Files: `LearningHomePage.tsx:21,31,78,96`, `CoursesGridPage.tsx:77`, `CourseDetailPage.tsx:51,61,166`, `LessonPlayerPage.tsx:277,476`, `MyLearningPage.tsx:35`
  - Action: Remove redundant `p-4 sm:p-6 lg:p-8` inside `AppLayout`'s already-padded `<main>`.
- [ ] **Fix mobile sticky mascot gap on `/onboarding`**
  - File: `web/src/features/onboarding/pages/OnboardingStudioPage.tsx:191`
  - Action: Change `sticky top-16 z-20` to `sticky top-14 z-raised` to sit flush below `h-14` `TopBar`.
- [ ] **Standardize Sign Out color across navigation & settings**
  - Files: `TopBar.tsx:304` (`text-status-rejected`), `Navbar.tsx:272,457` (`text-status-rejected`), `SettingsPage.tsx:241` (`variant="danger"`), `DoorsMenu.tsx:225` (`bg-brand-soft text-brand-soft-text`).
- [ ] **Separate shared `z-sticky` layer between nav bars and mascots**
  - Files: `TopBar.tsx:105`, `Navbar.tsx:109`, `BottomTabBar.tsx:37`, `PublicBottomTabBar.tsx:43` (`z-sticky`); `PublicSparkCompanion.tsx:118`, `MascotCompanion.tsx:179` (use `z-raised` or dedicated layer token).
- [ ] **Add missing `type="button"`**
  - File: `web/src/features/profile/pages/ProfilePage.tsx:50` (Retry button).

### Phase 3 — P3 Fixes (Motion, Polish & Hygiene)
- [ ] **Replace `animate-bounce` in `ResumeMascot.tsx:48`** with smooth ease-out transition (flagged by `impeccable detect`).
- [ ] **Replace layout-property animations** in:
  - `Navbar.tsx:108,115,123` (`transition-[padding]`, `transition-[max-width,...]`, `transition-[height,padding,max-width]`)
  - `BottomTabBar.tsx:37` & `PublicBottomTabBar.tsx:43` (`transition-[transform,opacity,padding]`)
  - `CourseDetailPage.tsx:152` (`transition-[width]` → `scaleX`)
  - `LessonPlayerPage.tsx:476` (`transition-[max-width]`)
- [ ] **Replace 27 `transition-all` occurrences across 17 files** with explicit properties (`transition-colors`, `transition-transform`, `transition-opacity`), prioritizing `HomeHero.tsx:762,892,899`, `DashboardPage.tsx:175,183,195,209`, `DashboardQuickActions.tsx:80,100,123`, `ProfilePage.tsx:92,99`, `MascotCompanion.tsx:179`, `LiveCardDrawer.tsx:47`, `ResumeMascot.tsx:90,127`, `LeetCodeSolvedCard.tsx:57`, `ReadmeExcerptView.tsx:90`.
- [ ] **Replace raw z-index utilities** (`Navbar.tsx:245` `z-50`, `PublicStudentProfilePage.tsx:347` `z-40`, `PublicResumeViewerPage.tsx:285` `z-30`, `ResumePage.tsx:462` `z-30`) with semantic layer tokens.
- [ ] **Fix raw `text-white`** in `ResumePage.tsx:371` → `text-on-primary`.
- [ ] **Fix raw Tailwind language dots** in `ProjectsTab.tsx:42-56`.
- [ ] **Remove orphaned `layoutId="profile-hero-card"`** in `EditProfilePage.tsx:112` (no counterpart in `ProfilePage.tsx`).
- [ ] **Encode `rollNo`** in `PublicResumeViewerPage.tsx:485` (`encodeURIComponent(rollNo)`, matching `:289`).
- [ ] **Remove redundant ternary** `cols={course.outcomes || course.prerequisites ? '8' : '8'}` in `CourseDetailPage.tsx:373`.
- [ ] **Fix form `.label` class on Retry button** in `NotificationsPage.tsx:136`.
- [ ] **Bump mobile touch targets to 44px** on `DashboardPage.tsx:324` (`min-h-[40px]`), `DashboardPage.tsx:394` (`py-1`), `ResumePage.tsx:275,334,369` (`min-h-[36px]`/`py-1`), `PublicSparkCompanion.tsx:137` (`sm:size-8`).
- [ ] **Align `web/src/index.css` cursor rule** (`:169-171` resets `* { cursor: default }`, excluding input types like `datetime-local`, `month`, `week`, `contenteditable`).
- [ ] **Align `.asym-grid` / `.asym-accent` and `.card-lift` vs `.card-hover`** between `web/src/index.css` and `admin-client/src/index.css`.
- [ ] **Remove duplicate print styles** in `PublicStudentProfilePage.tsx:88,92-102` (already in `web/src/index.css`).
- [ ] **Clean up stale font comments** in `shared/tokens.css` (mentions DM Sans / Playfair Display while tokens use `Geist` / `Bricolage Grotesque`).
- [ ] **Review `/video` redirect route** (`web/src/App.tsx:252`) — keep only if external bookmarks require it.

---

## Positive Findings to Preserve
- Strong reduced-motion discipline across `useSmoothScroll`, `PageTransition`, `FooterReveal`, `TopBar`, `Navbar`, `BottomTabBar`, `PublicBottomTabBar`, `DoorsMenu`, `ThemeToggle`, `PublicSparkCompanion`, `MascotCompanion`, and marquee/card-lift.
- Clean isolation between `PublicLayout` and `AppLayout` bundles, with skip links, `ErrorBoundary` reset keys, and `useKeyboardOpen` auto-hiding.
- Only 1 missing `type="button"` across the entire audited `web/` scope (`ProfilePage.tsx:50`).
- Zero broken internal routes or dead links across all 24 inventoried `to=`/`navigate()` paths.
- Single-source navigation (`MORE_SHEET_NAV` derived from `SIDEBAR_NAV`).
- Safe URL handling (`safeUrl()`, `returnTo` open-redirect validation, sandboxed PDF iframe).

---

## Verification Commands
```bash
npm run tokens:check
node tools/check-contrast.mjs
node tools/check-utilities.mjs
/home/candy/.gemini/skills/impeccable/scripts/impeccable detect --json web/src
npm --prefix web run build
```
