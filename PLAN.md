# ELITE Portal — Full Creative Overhaul Plan (Unleashed + Mobile iPhone Tabs)

> **Scope & Override Note:** Per explicit project direction, this plan overrides the visual/aesthetic limits in `DESIGN.md` and `AGENTS.md` §12/§16 (lifting the no-gradient ban, Zero-Eyebrow ban, restrained-motion cap, and the `web/src/features/portfolio/` freeze) while preserving real backend data, security/auth integrity, TypeScript strictness, and `prefers-reduced-motion` accessibility safety.
>
> **Creative Direction:** `DESIGN_VARIANCE: 8` · `MOTION_INTENSITY: 9` · `VISUAL_DENSITY: 4` (Public & Student) / `6` (Admin Cockpit)
> **Motion Stack:** Framer Motion (`layout`, `layoutId`, `AnimatePresence`, springs, `drag="y"`, `useScroll`/`useTransform`) + GSAP (`MorphSVGPlugin` for true SVG path/blob morphing) + Native View Transitions API (`viewTransitionName`).

---

## 1. Core System Overrides (Common Across Web, Student & Admin)

### A. Live Mascot ("Spark") — Interactive Everywhere
Promote Spark from `web/src/features/onboarding/components/mascot/` into a full-portal, cross-app interactive companion (`web/src/shared/mascot/` + `admin-client/src/shared/mascot/`):
- **GSAP MorphSVG + Framer Physics:** Live blinking, 60fps cursor-tracking pupils, spring body bounce, morphing aura blobs (`AURA_PATHS`), morphing mouths (`MOUTH_PATHS`), and morphing context props (`PROP_PATHS`).
- **Interactive Triggers:** Reacts to hover, tap/click, scroll velocity, search typing (`curious`), API sync (`syncing`), form errors (`error_gentle`), and completions (`celebrating`).
- **Presence Across All 3 Apps (Desktop & iPhone):**
  - **Public Web:** Hero-integrated + floating corner Spark on `/`, `/students`, `/students/:rollNo`, `/events`, `/login`.
  - **Student Portal:** Docked/floating companion across every student page (`/dashboard`, `/portfolio/*`, `/learning/*`, `/github`, `/codechef`, `/voting`, `/events`).
  - **Admin Portal:** Sleek **Ops Co-Pilot Spark** in `ProtectedLayout` morphing between a compact orb and an actionable status popover (moderation queue count, export progress, sync alerts).
  - **iPhone Clearance:** Positioned at `bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))]` on mobile so Spark sits cleanly above the iPhone tab bar and automatically tucks away when a bottom sheet or iOS keyboard opens.

### B. Morphing Desktop Navbars, Sidebars & `⌘K` Command Palettes
1. **Public Web (`web/src/shared/layout/Navbar.tsx`):**
   - Scroll-reactive header that morphs (`borderRadius`, `maxWidth`, `backdrop-blur-xl`, ambient rim glow) into a floating pill bar on scroll.
   - `layoutId="public-nav-pill"` magnetic highlight behind active links, hamburger <-> X SVG morph, animated `⌘K` spotlight trigger, and auth pill <-> avatar chip morph.
2. **Student Portal (`web/src/shared/layout/TopBar.tsx`, `Sidebar.tsx`, `CommandPalette.tsx`):**
   - Synchronized collapsible rail (`240px` <-> `64px`) with `layoutId` sliding pill, animated unread badge digit-roll, and `⌘K` Command Palette.
3. **Admin Portal (`admin-client/src/shared/layout/AdminHeader.tsx`, `Sidebar.tsx`):**
   - Install `framer-motion` + `gsap` in `admin-client/package.json`.
   - Collapsible grouped `Sidebar` with `layoutId="admin-nav-pill"`, accordion group morphs, animated `pendingModeration` pill in `AdminHeader`, and a new **Admin `⌘K` Command Palette**.

### C. Mobile iPhone Tabs & iOS Safe-Area Ergonomics (All 3 Surfaces)
Currently, only the authenticated Student Portal has a flat `BottomTabBar.tsx`; Public Web and Admin Portal lack iPhone bottom tabs entirely, and `admin-client` lacks `.safe-area-pt`/`.safe-area-pb` utilities.

1. **Floating Liquid-Glass iPhone Tab Dock (`md:hidden` across all 3 apps):**
   - **Form & Safe Areas:** Detached floating pill dock (`rounded-[28px]`, `mx-3`, `backdrop-blur-2xl`, subtle top specular rim, shadow depth) anchored above the iPhone Home Indicator via `bottom-[max(0.625rem,env(safe-area-inset-bottom))]` — replacing the flat edge-to-edge strip.
   - **Dynamic Island / Notch & PWA Meta:** Keep `viewport-fit=cover`, add `apple-mobile-web-app-capable` + `apple-mobile-web-app-status-bar-style="black-translucent"` in `web/index.html` and `admin-client/index.html`, and port `.safe-area-pt` / `.safe-area-pb` / `.safe-area-px` into `admin-client/src/index.css`.
   - **Liquid Capsule Morph (`layoutId`):** Active tab smoothly morphs a soft crimson/glass capsule behind the icon + label using spring physics (`stiffness: 420, damping: 32`), paired with icon scale/fill micro-morphs on tap and `44×44px+` thumb targets.
   - **Scroll-Aware Compact Morph & Keyboard Auto-Hide:** Subtly condenses/fades down when scrolling deep content (re-appearing immediately on upward scroll) and automatically hides when `visualViewport` detects an open iPhone keyboard so form inputs and submit buttons are never occluded.
2. **Per-App iPhone Tab Architecture:**
   - **Public Web (`PublicBottomTabBar` — 4–5 tabs):**
     - `Home` (`/`), `Students` (`/students`), `Events` (`/events`), `Search` (launches mobile `⌘K` spotlight sheet), `Portal / Sign In`.
     - Harmonize `web/src/features/public-profile/pages/PublicStudentProfilePage.tsx` sticky footer actions so there are never two stacked bottom bars on iPhone.
   - **Student Portal (`web/src/shared/layout/BottomTabBar.tsx` + `DoorsMenu.tsx`):**
     - Upgrade the 5-tab bar (`Dashboard`, `Events`, `Learning`, `Profile`, `More`) to the floating liquid-glass iPhone pill dock with live unread dot pulse on `More`.
     - Upgrade `DoorsMenu.tsx` into an **iOS draggable bottom sheet** (`drag="y"`, spring snap/dismiss, top grab pill, `rounded-t-[28px]`) housing quick-launch Bento tiles for `Portfolio`, `GitHub`, `CodeChef`, `Intro Video`, `Resume`, `Teams`, `Voting`, `Resources`, `Notifications`, `Settings`, plus Theme toggle and Sign Out.
   - **Admin Portal (New `AdminBottomTabBar` + `AdminMoreSheet`):**
     - Add an iPhone-native 5-tab floating dock (`md:hidden`) in `admin-client`: `Overview` (`/admin/dashboard`), `Students` (`/admin/students`), `Queue` (`/admin/moderation` with live pending badge), `Events` (`/admin/events`), and `More` (opens an iOS draggable Bento sheet with `Analytics`, `Learning`, `GitHub`, `CodeChef`, `Voting`, `Comms`, `Email`, `Exports`, `Storage`, `Resources`, `Roles`, `Audit Logs`, `Settings`, plus `⌘K` search).

### D. Expressive Layouts & Architectural Grids
- **Hero & Spotlight (`AsymGrid` `8/4`, `7/5`, `5/7` alternating cadence):** Editorial anchor paired with telemetry, Spark, or sticky rails.
- **Kinetic Bento Grids (`BentoGrid`):** Mixed `col-span-2` / `row-span-2` tiles with cursor-reactive radial spotlight halos.
- **Editorial Masonry (`MasonryGrid` `2/3/4` cols):** Staggered card galleries for students, events, courses, portfolio items, and resources.
- **Sticky-Header Fluid Cockpits (`.table-responsive`):** Horizontal-safe tables on mobile & desktop with zero viewport overflow (`375px+`).

### E. Full Kinetic Typography System
- **Display (`Bricolage Grotesque`, `clamp(2.25rem, 5vw, 5.5rem)`, `-0.04em` tracking):** Masked line/word reveals, scroll-linked subtle scale/tracking shifts, and editorial kickers/index numbers (`01 —`, `LIVE · 2026`).
- **UI & Body (`Geist`):** Balanced `65ch` prose measures and crisp weight hierarchy.
- **Telemetry (`JetBrains Mono`, `tabular-nums`):** Animated `CountUpNumber` digit rolls across stats, ratings, capacities, and timestamps.

### F. All Lists + Morphing Transitions & Shape Morphing
Shared morph kit (`web/src/shared/motion/` + `admin-client/src/shared/motion/`):
1. **Page & Shared-Element View Transitions (`PageTransition.tsx` + `viewTransitionName`):**
   - Directional depth transitions (`forward`, `back`, `tab` crossfade) + `AnimatePresence` across Public Web, Student Portal, and Admin Portal.
   - Native `viewTransitionName` hero morphs: directory card -> profile, event card -> event detail, course card -> course detail, onboarding card -> dashboard, admin student row -> student detail.
2. **List-to-Grid Shape Morph (`ViewModeMorph`):** Smooth `layout` projection between `MasonryGrid`, `Editorial List`, and `Compact Table`.
3. **Liquid `MorphFilterBar` & `MorphTabs`:** `layoutId` sliding capsule + SVG icon morph (`Filter` -> `Check` -> `X`).
4. **Shape-Morphing Primitives:**
   - **Blob & Aura Morph (`MorphBlob`):** GSAP `MorphSVGPlugin` organic aura behind Spark and hero stages.
   - **Action Button Morph (`MorphActionButton`):** Pill -> circular spinner -> checkmark draw -> pill reset.
   - **Expandable Rows & iOS Sheets (`MorphExpandable`, `MorphModal`):** Row/card expansion via `layout` + `borderRadius` morph; desktop centered modal morphing seamlessly from draggable iPhone bottom sheet.

---

## 2. Common One Page Love MCP Reference Catalog

All references below come from the **One Page Love MCP** (`https://api.onepagelove.com/mcp`):

| Category | One Page Love Reference | URL | Applied Design, Grid & Morph Takeaways |
|---|---|---|---|
| **Red + Minimal Kinetic Brand** | **Tegra** · **Marina Rachello** · **RSquad** | https://www.tegra.nyc · https://www.marinarachello.com · https://rsquad.io | Bold crimson accents, dramatic `Bricolage Grotesque` scale contrast, kinetic hover lifts |
| **Editorial Hero & Storytelling** | **Applied Imagination** · **Britt Taylor** · **Flowjam** | https://applied-imagination.gpc.consulting · https://www.btay.ca · http://flowjam.com | Full-viewport hero typography, masked text reveals, interactive showcase bands |
| **Typographic Grids & Motion** | **premotio** · **Sybiosme** · **Gaspard Courrier** | https://premotio.com · https://www.sybiosme.com/en · https://gaspardcourrier.com | Motion-led typography, numbered list layouts, crisp grid rules, hover morphs |
| **Student Portfolios & Profiles** | **Oluwatobi Salawu** · **Ahmet Bugra Avcilar** · **Justin Schüler** | https://oluwatobisalawu.com · https://ahm.et · https://justinschueler.com/ | Narrative hero bio, proof-of-work project cards, sticky intro & action pills |
| **Dark-Mode Showcases** | **ByMayo** · **Pete Sena** · **Damián Panes** | https://bymayo.co.uk/ · https://petesena.com · https://www.dapan.es | Deep midnight slate depth, luminous hover rim borders, expressive personal framing |
| **Events, Schedules & Hackathons** | **Select26 (Supabase)** · **Builders Table** · **Kelvin** | https://select.supabase.com · https://builderstable.net · https://kelvin.8b.com | High-energy event hero, tabular schedule/seat counters, bold CTA bars |
| **SaaS Dashboards & Search** | **SIMEON SH** · **Shelf** · **Woblo** | https://simeon.sh · https://www.savetoshelf.com · https://woblo.in | Bento telemetry panels, instant command search, crisp status capsules |
| **Knowledge / Course Indexes** | **The Queue** · **bueno.fyi** · **Resurf** | https://sheets.works/data-viz/the-queue/ · https://bueno.fyi · https://resurf.so | Filterable index grids, data-viz progress strips, split reading canvas |
| **Section Patterns (`search_sections`)** | **Goalkeeper** (`header-navigation`, `cta`) · **Manna** (`how-it-works`, `faq-accordion`) · **The State of Software Delivery** (`metrics`) | https://www.heygoalkeeper.in · https://www.mannadesign.net · https://thoughtbot.com/healthcare-software-delivery-report | Floating pill navbars, morphing FAQ/module accordions, animated metric bands |

---

## 3. Complete Page-by-Page Plan

### Phase 1 — Shared Motion, iPhone Tab Docks, Typography, Navbar & Spark Engine
- Update `shared/tokens.mjs` + `shared/tailwind-preset.mjs` (morph springs, glass dock surfaces, halo/gradient tokens) and run `npm run tokens`.
- Install `framer-motion` + `gsap` in `admin-client/`; add `.safe-area-*` utilities in `admin-client/src/index.css` and iOS PWA meta tags in `web/index.html` and `admin-client/index.html`.
- Build shared motion & morph primitives in `web/src/shared/` and `admin-client/src/shared/`: `PageTransition`, `MorphFilterBar`, `ViewModeMorph`, `MorphAccordion`, `MorphActionButton`, `MorphBlob`, `KineticHeading`, `CountUpNumber`, `BentoCard`, `useKeyboardOpen` (for iPhone tab bar auto-hide).
- Upgrade all desktop + iPhone navigation shells:
  - **Public Web:** Floating scroll-morph `web/src/shared/layout/Navbar.tsx` + new `PublicBottomTabBar` (iPhone floating pill dock) + `PublicLayout` (`PageTransition` + live Spark).
  - **Student Portal:** `web/src/shared/layout/TopBar.tsx`, `Sidebar.tsx`, floating liquid-glass `BottomTabBar.tsx`, iOS draggable `DoorsMenu.tsx`, `CommandPalette.tsx`.
  - **Admin Portal:** `admin-client/src/shared/layout/AdminHeader.tsx`, `Sidebar.tsx`, new `AdminBottomTabBar` + draggable `AdminMoreSheet`, new `CommandPalette.tsx`, new `AdminSparkCompanion.tsx`, new `PageTransition.tsx`.

### Phase 2 — All Public Web Pages (`web/src/`, 7 Routes)
1. **`/` (`web/src/pages/public/HomePage.tsx`):** Full-viewport kinetic `Bricolage Grotesque` hero, `MorphBlob` aura, interactive Spark host, Bento spotlight strip (`viewTransitionName`), asymmetric search/events bands, `FooterReveal`, and `PublicBottomTabBar` clearance on iPhone.
2. **`/login` (`web/src/features/auth/pages/LoginPage.tsx`):** Split auth stage, greeting Spark, `MorphActionButton` SSO flow.
3. **`/students` (`web/src/features/directory/pages/StudentDirectoryPage.tsx`):** `MorphFilterBar`, `ViewModeMorph` (`MasonryGrid` <-> `Editorial List`), `curious` Spark search companion, `viewTransitionName` handoff.
4. **`/students/:rollNo` (`web/src/features/public-profile/pages/PublicStudentProfilePage.tsx`):** `AsymGrid` (`8/4`) showcase, Bento proof tiles, `impressed` Spark reaction, iPhone tab/action bar harmonization.
5. **`/students/:rollNo/resume` (`web/src/features/resume/pages/PublicResumeViewerPage.tsx`):** Morphing viewer controls, `tabular-nums` page counter, lazy PDF reveal.
6. **`/events` & `/events/:id` (`web/src/features/events/pages/PublicEventsPage.tsx`, `PublicEventDetailPage.tsx`):** `MasonryGrid` <-> `List` morph, `viewTransitionName` cover handoff, `CountUpNumber` seats/countdown, `MorphAccordion` schedule/FAQ.

### Phase 3 — All Student Portal Pages (`web/src/`, 23 Routes)
1. **`/dashboard` (`web/src/features/dashboard/pages/DashboardPage.tsx`):** Cursor-lit Bento `AsymGrid`, morphing `RadialRing`, staggered task board, contextual Spark companion clearing iPhone `BottomTabBar`.
2. **`/onboarding` (`web/src/features/onboarding/pages/OnboardingStudioPage.tsx`):** Enhanced step morphs, `IntroMascot` 12-mood MorphSVG, `LiveProfileCard` glare + flying skill pills, `viewTransition` handoff, and `LiveCardDrawer` mobile iPhone clearance.
3. **`/portfolio/*` (`web/src/features/portfolio/pages/PortfolioPage.tsx`):** Bento + `MasonryGrid` project/achievement showcase, `MorphFilterBar`, `MorphModal`/bottom-sheet previews, kinetic typography.
4. **`/profile` & `/profile/edit` (`web/src/features/profile/pages/ProfilePage.tsx`, `EditProfilePage.tsx`):** `layout` view <-> edit morph, spring skill pills, `MorphActionButton`, `supportive` Spark validation.
5. **`/github` & `/codechef` (`web/src/features/github/pages/GithubPage.tsx`, `web/src/features/codechef/pages/CodeChefPage.tsx`):** `syncing` -> `celebrating` Spark, Bento KPIs (`CountUpNumber`), `MasonryGrid` repos/badges.
6. **`/intro-video` & `/resume` (`web/src/features/video/pages/VideoPage.tsx`, `web/src/features/resume/pages/ResumePage.tsx`):** `7/5` media stage, shape-morphing dropzone, status pill morphs, poster video player.
7. **`/events`, `/events/:id`, `/registrations`, `/teams` (`web/src/features/events/pages/EventsPage.tsx`, `EventDetailPage.tsx`, `RegistrationsPage.tsx`, `web/src/features/teams/pages/TeamsPage.tsx`):** `MorphTabs`, `Grid` <-> `List` morph, `MorphAccordion` rosters, `MorphActionButton`.
8. **`/voting`, `/voting/:campaignId` (`web/src/features/voting/pages/VotingPage.tsx`):** Staggered `MasonryGrid` nominees, `layoutId` selection ring, iOS bottom-sheet ballot confirmation, `celebrating` Spark.
9. **`/learning`, `/learning/courses`, `/learning/courses/:slugOrId`, `/learning/lessons/:id`, `/learning/my-learning` (`web/src/features/learning/pages/LearningHomePage.tsx`, `CoursesGridPage.tsx`, `CourseDetailPage.tsx`, `LessonPlayerPage.tsx`, `MyLearningPage.tsx`):** Bento continue-learning hero, `viewTransitionName` course morphs, `MorphAccordion` syllabus, `reading`/`celebrating` Spark quiz feedback.
10. **`/resources`, `/notifications`, `/announcements/:id`, `/settings` (`web/src/features/resources/pages/ResourcesPage.tsx`, `web/src/features/notifications/pages/NotificationsPage.tsx`, `AnnouncementDetailPage.tsx`, `web/src/features/profile/pages/SettingsPage.tsx`):** `MorphFilterBar`, batch-clear notification morph, `65ch` editorial reader, theme/motion preview switches.

### Phase 4 — All Admin Portal Pages (`admin-client/src/`, 23 Page Files / 22 Routes)
All admin pages gain `PageTransition`, `AdminBottomTabBar` + `AdminMoreSheet` on iPhone (`< md`), `AdminSparkCompanion`, and `Bricolage Grotesque` + `Geist` + `JetBrains Mono` typography:
1. **Auth & Analytics:** `admin-client/src/shared/ui/LoginPage.tsx`, `admin-client/src/features/analytics/pages/DashboardPage.tsx`, `AnalyticsPage.tsx` — Bento KPI cockpit (`CountUpNumber`), `AsymGrid` ops velocity panels, animated chart bars.
2. **Students & Moderation:** `admin-client/src/features/students/pages/StudentsPage.tsx`, `StudentDetailPage.tsx`, `admin-client/src/features/github/pages/AdminGithubPage.tsx`, `admin-client/src/features/codechef/pages/AdminCodeChefPage.tsx`, `admin-client/src/features/moderation/pages/ModerationPage.tsx` (`Table` <-> `Cards` morph, row-to-detail morph, keyboard-first moderation `AsymGrid` + status pill morphs).
3. **Learning Admin:** `admin-client/src/features/learning/pages/AdminCoursesPage.tsx`, `AdminCourseEditPage.tsx`, `AdminCourseEnrollmentsPage.tsx`, `AdminCourseReportsPage.tsx`.
4. **Events & Voting:** `admin-client/src/features/events/pages/AdminEventsPage.tsx`, `admin-client/src/features/registrations/pages/EventRegistrationsPage.tsx`, `admin-client/src/features/events/pages/VotingManagementPage.tsx`, `VotingResultsPage.tsx`.
5. **Comms, Storage & Governance:** `admin-client/src/features/announcements/pages/AnnouncementsPage.tsx`, `admin-client/src/features/email-automation/pages/EmailAutomationPage.tsx`, `EmailHistoryPage.tsx`, `admin-client/src/features/registrations/pages/ExportsPage.tsx`, `admin-client/src/features/storage/pages/StoragePage.tsx`, `admin-client/src/features/resources/pages/AdminResourcesPage.tsx`, `admin-client/src/features/roles/pages/RolesPermissionsPage.tsx`, `admin-client/src/features/activity-log/pages/AuditLogsPage.tsx`, `admin-client/src/features/settings/pages/SettingsPage.tsx`.

### Phase 5 — Verification & Mobile iPhone QA
1. `npm run tokens:check` & `npm run check:contrast` (Light + Dark WCAG AA legibility).
2. `cd web && npx tsc --noEmit && npm run build:web && npm test`
3. `cd admin-client && npx tsc --noEmit && npm run build:admin && npm test`
4. Viewport & Playwright checks at iPhone (`390×844` / `375×812` with safe-area padding, bottom tab bar + draggable sheet + keyboard open state) and Desktop (`1280×800`) across Light, Dark, and `prefers-reduced-motion: reduce`.
