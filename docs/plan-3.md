# Plan 3 — Security Hardening, Dark-Mode Contrast, Core Navigation, Profile/Notifications Reliability, and Global Accessibility

**Status:** Proposed Blueprint  
**Scope:** `web/` · `shared/` · `backend/` (supporting media auth only)  
**Execution Model:** Multi-Subagent Parallel Execution (aligned with [Team Handbook](file:///home/candy/Projects/self-intro-portal/docs/team/README.md))  
**Companion To:** [plan-1.md](file:///home/candy/Projects/self-intro-portal/docs/plan-1.md) & [plan-2.md](file:///home/candy/Projects/self-intro-portal/docs/plan-2.md)  
**Goal:** Eliminate every critical security, dark-mode contrast, URL-sanitization, routing/feature-flag leak, Profile/Notifications state bug, sub-44px touch-target, and cross-cutting accessibility/typography/view-transition defect identified across the Student Portal's shared shell and `/profile`, `/profile/edit`, `/notifications`, `/announcements/:id`, `/settings` surfaces.

---

## 0. Deep Codebase Audit — Cross-Cutting & Account Surfaces (Verified Findings)

### 0.1 Security, Contrast & URL Sanitization Matrix

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **Dark-Mode Inverse Banner** | `web/src/features/notifications/pages/AnnouncementDetailPage.tsx:47,63`; `shared/tokens.css:151,170`; `shared/tailwind-preset.mjs:74,95` | `AnnouncementDetailPage` styles the hero header with `bg-surface-inverse ... text-on-primary` (`:47`) and `<h1>` with `text-on-primary` (`:63`). In dark mode, `--surface-inverse` switches to `#FFFFFF` while `--on-primary` / `on-primary` stays `#FFFFFF`, rendering the announcement heading **white text on a white background**. |
| **Dark-Mode Media Frames** | `web/src/shared/ui/PhotoCropModal.tsx:171`; `web/src/features/video/components/VideoPlayerCard.tsx:62`; `web/src/features/onboarding/components/steps/ActVideoIntro.tsx:354,374` | Uses `bg-surface-inverse` for dark video/crop stage backdrops. Because `--surface-inverse` flips to `#FFFFFF` in dark mode, video/crop framing turns bright white in dark theme instead of staying a dark cinema backdrop. |
| **Bearer Token in `<video src>`** | `web/src/features/video/hooks/useVideoUpload.ts:125-128`; `web/src/features/video/components/VideoPlayerCard.tsx:68` | Appends `localStorage.getItem('student_token')` directly to `&token=${encodeURIComponent(token)}` on the `<video src>` URL, leaking long-lived student auth credentials into browser history, server access logs, and `Referer` headers. |
| **Unsanitized External URLs** | `ResourceItem.tsx:28,33`; `LessonPlayerPage.tsx:334`; `AchievementsTab.tsx:317,348-357,414-424`; `ProfileHeader.tsx:117-180`; `ResumeStatusCard.tsx:24,67-74`; `ResumeUploadSection.tsx:50,135-144`; `ResumePage.tsx:364-368`; `ProjectsTab.tsx:333,768`; `GithubRepoRow.tsx:48` | `safeUrl()` (`web/src/shared/utils/safeUrl.ts`) is bypassed on user-editable or API-supplied URLs rendered in `<a href>` or passed to `window.open(...)`. Combined with `<form noValidate>` on `AchievementsTab.tsx:457` and raw links in `ProfileHeader`, `javascript:`/`data:` URLs become clickable XSS vectors. |
| **Unsafe YouTube ID Fallback** | `web/src/features/learning/components/YouTubePlayer.tsx:173,851,906` | `cleanVideoId` returns the raw `videoId` string if regex extraction fails, interpolating unvalidated characters into `iframe.src` and `https://www.youtube.com/watch?v=...`. |
| **Unresolved Builder Download Link** | `web/src/features/resume/pages/ResumePage.tsx:364-368`; `web/src/features/resume/api/index.ts:67-69` | `ResumePage` renders `<a href={job.downloadUrl}>` without `resolveMediaUrl()`, `safeUrl()`, `target="_blank"`, or `rel="noopener noreferrer"`; `resumeBuilderApi.jobDownloadUrl` returns `/student/resume/jobs/${id}/download` without `/api` prefix or auth handling. |

### 0.2 Shell, Navigation, Feature Flags & Landmarks Matrix

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **`CategorySubNav` Flag Leak** | `web/src/shared/layout/CategorySubNav.tsx:48-61` vs `App.tsx:56,247-255` & `TopBar.tsx:24,34-48` | `CategorySubNav` omits `isLearningHubEnabled = import.meta.env.VITE_FEATURE_LEARNINGHUB !== 'false'`. When LearningHub is disabled and a user visits `/resources`, `CategorySubNav` renders links to `/learning`, `/learning/courses`, and `/learning/my-learning` — all unmounted in `App.tsx`, bouncing users to `/dashboard` (`App.tsx:256`). |
| **`VITE_FEATURE_CODECHEF` Leak** | `web/src/features/dashboard/pages/DashboardPage.tsx:224-226`; `web/src/router/routePrefetch.ts:34` | `DashboardPage` shows a `/codechef` link gated only on API `codechef.connected` without checking `VITE_FEATURE_CODECHEF !== 'false'`. |
| **Incomplete Route Prefetching** | `web/src/router/routePrefetch.ts:12-41`; `web/src/App.tsx:52-53,214,238,243` | Dynamic routes `/learning/courses/:slugOrId`, `/learning/lessons/:id`, `/events/:id`, `/voting/:campaignId`, and redirect `/video` lack prefetch entries in `routePrefetch.ts`. `ActLaunchFinale.tsx:231-259` also links to `/learning/courses/${course.slug}` without checking `isLearningHubEnabled`. |
| **Portfolio Catch-All Missing** | `web/src/features/portfolio/pages/PortfolioPage.tsx:67-72` | Mounts `projects`, `achievements`, and `certificates` with no `*` fallback route; `/portfolio/unknown` renders an empty body under the header. |
| **Duplicate `<main>` Landmarks** | `web/src/shared/layout/AppLayout.tsx:47` vs `ResourcesPage.tsx:38`, `VideoPage.tsx:84`, `ResumePage.tsx:140`, `EditProfilePage.tsx:75` | `AppLayout` already wraps `<Outlet />` in `<main id="portal-main">`; child pages nest `role="main"` inside `<main>`. `ResourcesPage.tsx:38` also sets `select-none`, preventing text selection/copying. |
| **Unencoded Route Params** | `DashboardPage.tsx:190`; `ProfileHeader.tsx:72-79`; `PublicResumeViewerPage.tsx:89` | Interpolates `rollNo` / `driveFileId` into route/URL strings without `encodeURIComponent(...)`. |

### 0.3 Profile, Notifications & Settings Matrix

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **Impossible to Clear Social Links** | `web/src/features/profile/hooks/useEditProfile.ts:152-162` | Passes `githubUrl: normalized.github.value || undefined` (all 7 links). `JSON.stringify` strips `undefined` keys from `PUT /student/profile`, making it impossible to clear a previously saved URL. |
| **Contradictory `type="url"` Inputs** | `web/src/features/profile/components/SocialLinksForm.tsx:56,77,98,119,140,161,182`; `web/src/shared/utils/socialLinks.ts:152-176` | Inputs still specify `type="url"` despite `socialLinks.ts:5-8` supporting `@handle` / plain username inputs. Additionally, platform URLs with query strings (`github.com/jane?tab=repos`) fail `HANDLE_RE` (`socialLinks.ts:172`). |
| **Blank Overwrite Risk on Load Error** | `web/src/features/profile/pages/EditProfilePage.tsx:60-136` | When `getProfile()` fails (`isError && !profile`), `EditProfilePage` renders blank inputs with an alert banner instead of a blocking `ErrorState` + retry, allowing accidental blank saves. |
| **No Unsaved-Changes Guard** | `web/src/features/profile/pages/EditProfilePage.tsx`; `useEditProfile.ts` | No dirty-state tracking, `beforeunload` warning, or in-app navigation guard when leaving with unsaved bio/link edits. |
| **Crop Blob Leak & Double WebP** | `web/src/shared/utils/cropImage.ts:53-60`; `PhotoCropModal.tsx:99-102`; `useEditProfile.ts:208` | `createImage` fetch fallback allocates `URL.createObjectURL(blob)` without ever revoking it. `PhotoCropModal` encodes WebP (`0.85`), then `useEditProfile.handleCropComplete` re-decodes and re-encodes via `compressImageToWebP`. |
| **Notification Polling & Cache Corruption** | `web/src/shared/api/notificationPolling.ts:1-13`; `web/src/features/notifications/hooks/useUnreadCount.ts:13-23`; `web/src/features/notifications/api/index.ts:18-24` | `notificationPolling.ts` is only a module boolean (no `visibilitychange` / `AbortController` / backoff). `useUnreadCount` reads `!isNotificationPollingPaused()` non-reactively; while paused, `getNotifications({ isBackgroundPoll: true })` returns synthetic `{ notifications: [], unreadCount: 0 }`, poisoning the `UNREAD_COUNT_QUERY_KEY` cache with `0` for `staleTime: 60_000`. |
| **Pagination Offset Drift** | `web/src/features/notifications/hooks/useNotifications.ts:41,73-75` | Filters out `item.type === 'EVENT'` client-side, then passes `offset: notifs.length` to load more, causing skipped/duplicated notifications when `EVENT` items exist in server pages. |
| **In-Flight Guards & Timer Leak** | `useProfile.ts:90-96`; `PhotoUploadSection.tsx:78-95`; `NotificationItem.tsx:75-86`; `NotificationsPage.tsx:79-86` | `useProfile` leaks an uncleaned `setTimeout(..., 1500)`; `PhotoUploadSection` allows selecting/removing photos mid-upload; `NotificationItem` delete has no per-item pending guard; `NotificationsPage` Refresh button has no loading state. |

### 0.4 Global Accessibility, Typography & Motion Matrix

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **`.btn` Missing Focus Ring & `< 44px`** | `shared/tokens.css:387-458`; `web/src/shared/ui/Button.tsx:70,79` | `.btn` defines no `:focus-visible` ring and defaults to ~36px height (`py-2`). `Button` `size="sm"` is `h-9` / `size-9` (36px). |
| **Sub-44px Header & Feature Controls** | `TopBar.tsx:169,239`; `ThemeToggle.tsx:38`; `CategorySubNav.tsx:146`; `AcademicChangeRequestModal.tsx:56,126,133`; `ProjectsTab.tsx:504-530`; `CertificatesTab.tsx:371-393`; `TeamCard.tsx:160,202`; `TranscriptViewer.tsx:279,321-422`; `ResourceItem.tsx:67,76` | Many buttons and icon triggers sit between 22px and 40px, failing WCAG 2.5.5 / mobile 44px tap targets. |
| **Custom Portals Without Modal A11y** | `AcademicChangeRequestModal.tsx`; `ProjectFormModal.tsx`; `RegistrationModal.tsx`; `EventTeamModal.tsx`; `CreateTeamModal.tsx`; `InviteMemberModal.tsx` | Custom `createPortal` modals lack `Escape` dismissal, focus trapping, and focus restoration (unlike `shared/ui/Modal.tsx` and `PhotoCropModal.tsx`). |
| **Duplicate `viewTransitionName`** | `CourseCard.tsx:58` & `LearningHomePage.tsx:102`; `EventCard.tsx:41` & `RegistrationCard.tsx:47` | Multiple cards on the same page emit identical `view-transition-name` values simultaneously, breaking native View Transitions. |
| **Typography & `tabular-nums` Drift** | `DashboardPage.tsx:115,129` vs `KineticHeading.tsx:40` & `tokens.css:584`; `ProfileHeader.tsx:63`; `PhotoCropModal.tsx:195`; `tokens.css:584` | `DashboardPage` passes `font-ui` over `KineticHeading` (`font-display`) and `CountUpNumber` (`font-mono`). Several roll numbers, zoom percentages, dates, and lesson counters omit `tabular-nums`. `text-[10px]` / `text-[11px]` arbitrary micro-sizes proliferate across features. |

---

## 1. Phase 1 — Security & Dark-Mode Contrast (Critical Priority)

### Step 1.1 — Fix Dark-Mode Inverse Surface & Media Frame Tokens

1. **Inspect & Distinguish Two Different Concepts in `shared/tokens.mjs` / `shared/tokens.css`:**
   - **High-contrast inverted banners/tooltips** (`bg-surface-inverse` + `text-ink-inverse`): `tokens.css:68,73,151,156` maps `--surface-inverse` (`#0F172A` light / `#FFFFFF` dark) and `--text-inverse` (`ink-inverse`: `#FFFFFF` light / `#0F172A` dark).
   - **Permanent dark media stages** (cropper canvas, `<video>` player frame): should remain dark in both themes (`bg-neutral-950` or a dedicated `--media-stage: #090D16` token in `shared/tokens.mjs`), **never** `bg-surface-inverse`.
2. **Fix `AnnouncementDetailPage.tsx` (`lines 47-67`):**
   - Replace `text-on-primary` on lines `47` and `63` with `text-ink-inverse` (or replace the hero banner with a theme-aware dark slate / brand-tinted surface if intended to stay dark in both modes), and replace `text-brand-soft` on line `49` with `text-brand` (or `text-ink-inverse/80`) so contrast exceeds `4.5:1` in both light and dark themes.
3. **Fix Media Stage Backdrops:**
   - Introduce `surface.media` (`--media-stage: #0B1120` in both themes) in `shared/tokens.mjs`, regenerate `shared/tokens.css` via `npm run tokens`, and replace `bg-surface-inverse` in `PhotoCropModal.tsx:171`, `VideoPlayerCard.tsx:62`, and `ActVideoIntro.tsx:354,374` with `bg-surface-media` (or explicit dark stage token).
4. **Verify:** Run `npm run check:contrast` and manually test `/announcements/:id`, `/profile/edit` photo cropper, and `/intro-video` in both Light and Dark themes.

### Step 1.2 — Remove Bearer Token from `<video src>` (`features/video/`)

1. **Root Problem (`useVideoUpload.ts:125-128`):** `<video src="...?token=...">` cannot send `Authorization` headers, so the hook currently leaks `student_token` in the query string.
2. **Remediation (2-tier safe design):**
   - **Primary (Same-Origin / Cookie Auth):** Rely on the existing `httpOnly` session cookie (`pc_student_session`) with `<video crossOrigin="use-credentials">` when same-site cookies are supported.
   - **Fallback (Short-Lived Single-Purpose Playback Ticket):** Add `POST /api/student/submission/media/video-ticket` (returning a 60-second HMAC-signed, video-scoped single-use/short-TTL ticket `?ticket=...` that grants **only** `GET /submission/media/video` and **cannot** call any other API endpoint), OR fetch via `fetch(..., { headers: { Authorization } })` -> `ReadableStream` / `URL.createObjectURL` for small proxy streams when cookies are blocked.
   - Remove `localStorage.getItem('student_token')` interpolation from `useVideoUpload.ts:125-128` completely.

### Step 1.3 — Enforce `safeUrl()` Across Every External Link & `window.open`

Audit and wrap **every** unguarded external URL sink with `safeUrl()` (`web/src/shared/utils/safeUrl.ts`, allowing only `http:`, `https:`, and relative `/` paths):

1. `web/src/features/resources/components/ResourceItem.tsx:28,33`: Validate `safeUrl(resource.previewUrl || resource.driveLink)` and `safeUrl(resource.downloadUrl)` before `window.open(...)`; disable/hide buttons when `safeUrl` returns `null`.
2. `web/src/features/learning/pages/LessonPlayerPage.tsx:334`: Wrap `lesson.url` in `safeUrl(lesson.url)` and fall back to an unavailable notice if unsafe.
3. `web/src/features/learning/components/YouTubePlayer.tsx:173,851,906`: Change `cleanVideoId` so if the input doesn't match `/^[A-Za-z0-9_-]{11}$/` (after extracting from URL formats), return `null` instead of returning the raw unvalidated string. Guard `iframe.src` and watch link rendering on non-null valid IDs.
4. `web/src/features/portfolio/components/AchievementsTab.tsx:317,348-357,414-424`: Wrap `a.viewUrl || a.proofUrl` in `safeUrl()`, and enforce `safeUrl(form.proofUrl)` validation on form submit (`onSubmit`) rather than relying only on browser `noValidate` bypass.
5. `web/src/features/portfolio/components/ProjectsTab.tsx:333,768` and `web/src/features/github/components/GithubRepoRow.tsx:48`: Wrap `repo.htmlUrl` in `safeUrl()`.
6. `web/src/features/profile/components/ProfileHeader.tsx:117-180`: Wrap `p.githubUrl`, `p.linkedinUrl`, `p.leetcodeUrl`, `p.codechefUrl`, `p.hackerrankUrl`, `p.codeforcesUrl`, and `p.portfolioUrl` in `safeUrl()` before rendering `<a href>`.
7. `web/src/features/resume/components/ResumeStatusCard.tsx:24,67-74` and `web/src/features/resume/pages/ResumeUploadSection.tsx:50,135-144`: Wrap `resolveMediaUrl(resume.fileUrl)` in `safeUrl(..., { allowRelative: true })` (ensuring `safeUrl` handles relative `/api/...` paths and `https://...` media URLs cleanly).
8. `web/src/features/resume/pages/ResumePage.tsx:364-368` & `web/src/features/resume/api/index.ts:67-69`: Prefix `jobDownloadUrl` with `resolveMediaUrl('/api/student/resume/jobs/...')` (or fetch authenticated blob with `client.get(..., { responseType: 'blob' })` + `URL.createObjectURL` + immediate `revokeObjectURL` on download trigger, avoiding unauthenticated `<a href>`).

---

## 2. Phase 2 — Navigation, Feature Flags, Routing & Landmarks

### Step 2.1 — Gate All Feature-Flagged Links Consistently

1. **`web/src/shared/layout/CategorySubNav.tsx:45-61`:**
   - Import/declare `const isLearningHubEnabled = import.meta.env.VITE_FEATURE_LEARNINGHUB !== 'false';`.
   - When `isLearningHubEnabled` is `false`, omit the `learn` sub-nav group (or replace its `items` with only `Resources` `/resources` — or return `null` on `/resources` since it's a single page). Never emit `/learning`, `/learning/courses`, or `/learning/my-learning` links when `isLearningHubEnabled` is `false`.
2. **`web/src/features/dashboard/pages/DashboardPage.tsx:224-226`:**
   - Gate the `/codechef` quick chip on `import.meta.env.VITE_FEATURE_CODECHEF !== 'false' && Boolean(codechef?.connected)`.
3. **`web/src/features/onboarding/components/steps/ActLaunchFinale.tsx:231-259`:**
   - Gate `/learning/courses/${course.slug}` CTA on `isLearningHubEnabled` (falling back to `/resources` or `/dashboard` when disabled).

### Step 2.2 — Complete Route Prefetching & Fix Dead/Unmatched Sub-Routes

1. **`web/src/router/routePrefetch.ts:12-41` & `web/src/shared/utils/prefetch.ts`:**
   - Add support for prefix/pattern matchers in `prefetchRoute(path)` (or normalize parameterized paths) so:
     - `/learning/courses/:slugOrId` prefetches `CourseDetailPage`
     - `/learning/lessons/:id` prefetches `LessonPlayerPage`
     - `/events/:id` prefetches `EventDetailPage` / `PublicEventDetailPage`
     - `/voting/:campaignId` prefetches `VotingPage`
     - `/video` resolves to `VideoPage`
   - Gate `/learning*` and `/codechef` loaders behind `isLearningHubEnabled` / `isCodeChefEnabled`.
2. **`web/src/features/portfolio/pages/PortfolioPage.tsx:67-72`:**
   - Add `<Route path="*" element={<Navigate to="projects" replace />} />` inside `PortfolioPage`'s `<Routes>` so `/portfolio/anything` never renders an empty shell.
3. **Encode Dynamic Route Parameters:**
   - Update `DashboardPage.tsx:190`, `ProfileHeader.tsx:74`, and `PublicResumeViewerPage.tsx:89` to use `encodeURIComponent(rollNo)` / `encodeURIComponent(driveFileId)`.

### Step 2.3 — Eliminate Duplicate `<main>` Landmarks & Fix `ResourcesPage` Selection

1. Remove `role="main"` from `ResourcesPage.tsx:38`, `VideoPage.tsx:84`, `ResumePage.tsx:140`, and `EditProfilePage.tsx:75` (since `AppLayout.tsx:47` already provides `<main id="portal-main">`).
2. Remove `select-none` from `ResourcesPage.tsx:38` so students can select and copy subject names, codes, and resource descriptions.

---

## 3. Phase 3 — Profile, Notifications & Settings Correctness

### Step 3.1 — Fix Social Link Clearing, Input Types & Normalization (`features/profile/`, `shared/utils/socialLinks.ts`)

1. **Allow Clearing Saved Links (`useEditProfile.ts:152-162`):**
   - Instead of `normalized.github.value || undefined` (which drops the key during `JSON.stringify`), send `normalized.github.value || ''` (or `null`, matching backend Zod schema — verify `backend/src/modules/students/schemas/` accepts `''` or `null` to clear) so deleted links actually persist as cleared in Postgres.
2. **Fix Input Type & Query-String Handling:**
   - In `SocialLinksForm.tsx:56,77,98,119,140,161,182`, change `type="url"` to `type="text"` with `inputMode="url"` and `autoCapitalize="none"`, `spellCheck={false}` so `@handle` and plain-username inputs never fail HTML5 URL validation if wrapped in a `<form>`.
   - In `socialLinks.ts:152-176`, strip query strings and hash fragments (`urlObj.pathname` instead of raw suffix) before running `HANDLE_RE` so URLs like `https://github.com/jane?tab=repositories` normalize cleanly to `https://github.com/jane`.

### Step 3.2 — Protect `EditProfilePage` Against Load Failures & Unsaved Edits

1. **Blocking Error State (`EditProfilePage.tsx:60-136`):**
   - Add an `if (loadError && !profile)` branch (matching `ProfilePage.tsx:44-55`) rendering `<ErrorState title="Could not load profile" action={{ label: 'Retry', onClick: refetch }} />` instead of showing empty form inputs that can overwrite a user's bio/links on accidental Save.
2. **Dirty-State Tracking & Leave Guard (`useEditProfile.ts` + `EditProfilePage.tsx`):**
   - Compute `isDirty` by comparing current `bio`, `specialQualities`, and normalized link values against the loaded snapshot.
   - Attach a `beforeunload` listener while `isDirty && !saving` and prompt via `useConfirm()` (or `useBlocker`) before navigating away via `Back to Profile`.

### Step 3.3 — Fix Image Crop Leak & Double WebP Re-Encoding

1. **`web/src/shared/utils/cropImage.ts:53-60`:**
   - Capture `blobUrl` in `createImage` and call `URL.revokeObjectURL(blobUrl)` inside both `fallbackImage.onload` (after drawing or via caller cleanup) and `fallbackImage.onerror`, or inside `getCroppedImg` (`try { ... } finally { ... }`) immediately after `ctx.drawImage(...)` completes.
2. **Eliminate Double WebP Compression (`PhotoCropModal.tsx:99-102` + `useEditProfile.ts:208`):**
   - Either let `PhotoCropModal` output PNG/uncompressed canvas blob (`0.95`) and compress once in `compressImageToWebP`, or skip `compressImageToWebP` in `useEditProfile.handleCropComplete` when `croppedBlob.type === 'image/webp'` and `croppedBlob.size <= MAX_PHOTO_BYTES`.

### Step 3.4 — Rebuild Notification Polling, Unread Cache & Pagination

1. **Decouple Pause State from Cache Data (`notificationPolling.ts`, `useUnreadCount.ts`, `notifications/api/index.ts`):**
   - Remove the synthetic `{ notifications: [], unreadCount: 0 }` return in `notificationsApi.getNotifications` (`api/index.ts:19-21`). A paused poll must **not** resolve with `unreadCount: 0` and overwrite `UNREAD_COUNT_QUERY_KEY` in React Query cache!
   - Replace the plain module boolean in `notificationPolling.ts` with a lightweight reactive subscription (`subscribeNotificationPolling` / `useSyncExternalStore`) plus `document.visibilityState === 'visible'` awareness so `useUnreadCount` uses `enabled: isAuthenticated && !paused && isVisible` without firing or clobbering existing cached counts.
2. **Fix Pagination Offset Drift (`useNotifications.ts:41,73-75`):**
   - Either filter `EVENT` notifications on the backend (`?excludeTypes=EVENT` or pass server `nextOffset` returned by the API) instead of passing client-filtered `notifs.length` as `offset`, which skips records whenever `EVENT` items appear in a page.
3. **Add Missing Action & Timer Guards:**
   - `useProfile.ts:90-96`: Store the `1500ms` timeout in a `useRef` and clear it on unmount.
   - `PhotoUploadSection.tsx:78-95`: Disable both file input/Select and Remove buttons while `uploadingPhoto` or `removingPhoto` is true.
   - `NotificationItem.tsx:75-86`: Accept `deletingId?: string | null` and disable the delete button while `deletingId === notification.id`.
   - `NotificationsPage.tsx:79-86`: Pass `isFetching` loading state to the Refresh button.

---

## 4. Phase 4 — Global Touch Targets (`>= 44px`), Focus Rings, Typography & Motion Hygiene

### Step 4.1 — Standardize Focus Rings & Touch Targets (`shared/tokens.css`, `Button.tsx`, Layout)

1. **`shared/tokens.css:387-458`:** Add `:focus-visible` ring styling (`outline: none; box-shadow: 0 0 0 2px var(--surface), 0 0 0 4px var(--brand-ring);`) to `.btn` so every legacy `<button className="btn ...">` and `<a className="btn ...">` gets keyboard focus visibility matching `Button.tsx:62-63`.
2. **`Button.tsx:70,79` & Layout Surfaces:**
   - Keep `size="md"` (`h-11` = 44px) as the minimum on primary/mobile interactive controls; for `size="sm"` (`h-9`) on touch devices, add `min-h-[44px] sm:min-h-[36px]` (or an expanded invisible hit-area `before:absolute before:-inset-1.5` on compact icon buttons).
   - Upgrade explicit sub-44px shell/modal controls:
     - `TopBar.tsx:169,239`: `size-11` / `min-h-11` on Notification bell and AccountMenu trigger on mobile (`md:size-10`).
     - `ThemeToggle.tsx:38`: `size-11 md:size-10`.
     - `CategorySubNav.tsx:146`: `min-h-11 md:min-h-9`.
     - `ProjectsTab.tsx:504-530`, `CertificatesTab.tsx:371-393`, `TeamCard.tsx:160,202`, `ResourceItem.tsx:67,76`, `CourseRow.tsx:61,68`, `TranscriptViewer.tsx:279,321-422`, and `AcademicChangeRequestModal.tsx:56,126,133`: enforce `min-h-[44px] min-w-[44px]` or `size-11` hit areas.

### Step 4.2 — Unify Custom Portals onto `Modal.tsx`

Migrate custom `createPortal` overlays (`AcademicChangeRequestModal.tsx`, `ProjectFormModal.tsx`, `RegistrationModal.tsx`, `EventTeamModal.tsx`, `CreateTeamModal.tsx`, `InviteMemberModal.tsx`) to `shared/ui/Modal.tsx` (or Radix Dialog), guaranteeing:
- `Escape` key dismissal (blocked while a mutation `submitting`/`saving` is in-flight)
- Focus trapping inside the dialog and focus restoration to the trigger on close
- Consistent mobile bottom-sheet geometry (`rounded-t-[28px] sm:rounded-2xl` + `safe-area-pb`)

### Step 4.3 — Typography, `tabular-nums` & `viewTransitionName` Uniqueness

1. **Align Heading Font Roles:** Remove conflicting `font-ui` class overrides passed to `KineticHeading` (`DashboardPage.tsx:129`) and `font-ui` passed to `CountUpNumber` (`DashboardPage.tsx:115`) so `font-display` (`Bricolage Grotesque`) and `font-mono tabular-nums` behave consistently with `shared/tokens.mjs` and [plan-1.md §0.1](file:///home/candy/Projects/self-intro-portal/docs/plan-1.md#L13-L23).
2. **Add `tabular-nums`:** Apply `font-mono tabular-nums` to `ProfileHeader.tsx:63`, `PhotoCropModal.tsx:195`, `DashboardSidebar.tsx:98`, `LessonNavigator.tsx:65,82`, `LessonSidebar.tsx:69,119,143`, `TranscriptViewer.tsx:93,365`, `CodeChefPublicSection.tsx:49-83`, and `ResumeStatusCard.tsx:38-40`.
3. **Replace Arbitrary Micro-Sizes:** Replace `text-[10px]` / `text-[11px]` with semantic `text-label-xs` / `text-label-sm` tokens across Dashboard, Resume steps, Events, and Teams.
4. **Fix Duplicate `viewTransitionName`:**
   - `CourseCard.tsx:58` & `LearningHomePage.tsx:102`: Scope `viewTransitionName` with section context or assign it only to the single primary/active instance so duplicate `course-cover-${courseKey}` names never coexist in the DOM.
   - `EventCard.tsx:41` & `RegistrationCard.tsx:47`: Rename `RegistrationCard`'s transition name to `registration-card-${r.id}` (distinct from `event-card-${e.id}`).
5. **Replace `MasonryGrid` for Animated Lists:** On `NotificationsPage.tsx:152-181`, `TeamsPage.tsx`, `EventsPage.tsx`, and `ProjectsTab.tsx` where cards use `motion.div layout` or row-first reading order matters, switch from CSS `columns-*` (`MasonryLayout.tsx`) to responsive CSS `grid` (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`) so cards read left-to-right and never clip mid-column.

---

## 5. Verification Checklist (Plan 3)

- [ ] `npm run tokens && npm run check:contrast` passes with zero contrast violations (specifically verifying `AnnouncementDetailPage` in dark mode).
- [ ] Grep audit confirms **zero** unguarded external `<a href>` / `window.open` calls without `safeUrl()` and **zero** `student_token` query parameters on media URLs.
- [ ] `CategorySubNav` with `VITE_FEATURE_LEARNINGHUB=false` renders no `/learning*` links on `/resources`.
- [ ] `EditProfilePage` persists cleared social links (`""`), blocks blank edits on profile load failure, prompts on dirty navigation, and revokes fallback crop blob URLs.
- [ ] `useUnreadCount` retains cached badge count while polling is paused and resumes cleanly on tab focus.
- [ ] Automated tests pass: `npm --prefix web run typecheck && npm --prefix web run test`.
