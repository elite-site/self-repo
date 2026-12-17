# Plan 4 — Dashboard, Learn & Resources, Portfolio Integrations, and Resume Correctness & Resilience

**Status:** Proposed Blueprint  
**Scope:** `web/src/features/dashboard/` · `web/src/features/learning/` · `web/src/features/resources/` · `web/src/features/portfolio/` · `web/src/features/github/` · `web/src/features/codechef/` · `web/src/features/video/` · `web/src/features/resume/`  
**Execution Model:** Multi-Subagent Parallel Execution (aligned with [Team Handbook](file:///home/candy/Projects/self-intro-portal/docs/team/README.md))  
**Companion To:** [plan-2.md](file:///home/candy/Projects/self-intro-portal/docs/plan-2.md) & [plan-3.md](file:///home/candy/Projects/self-intro-portal/docs/plan-3.md)  
**Goal:** Eliminate every algorithmic mismatch, cross-lesson progress corruption bug, polling/timer leak, broken file upload/dropzone, and UI state inconsistency across the four core student workspace sections (`/dashboard`, `/learning` + `/resources`, `/portfolio` + `/github` + `/codechef` + `/intro-video`, and `/resume`).

---

## 0. Deep Codebase Audit — Verified Section Matrix

### 0.1 Dashboard (`/dashboard`)

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **100% Readiness Paradox** | `web/src/features/dashboard/hooks/useDashboard.ts:335-338,405-406` vs `DashboardPage.tsx:68` & `DashboardTaskBoard.tsx:130` | `useDashboard` computes `completedCount = tasks.filter((i) => i.state !== 'todo').length`, counting a `PENDING` video (`state: 'progress'`) as complete in `completionPercentage` and firing `celebrate('complete')` confetti. Meanwhile, `DashboardPage` and `DashboardTaskBoard` count `state === 'done'`, displaying `100%` alongside `5/6 ready` and `5 of 6 done`. |
| **Clear-All Cache Lie** | `web/src/features/dashboard/hooks/useDashboard.ts:189-214` | `handleClearAllNotifications` catches errors (`:202-210`) and still sets `notifications: []` and `unreadNotificationsCount: 0` in React Query cache with no error toast, hiding unread alerts until refresh. |
| **Stale Unread Overwrite** | `web/src/features/dashboard/hooks/useDashboard.ts:136-153` | `['dashboard']` has `staleTime: 5 * 60_000`; returning to `/dashboard` writes stale `unreadNotificationsCount` back into `UNREAD_COUNT_QUERY_KEY`, overwriting fresher notification polling counts. Also filters out `type === 'EVENT'` from `notifications` while keeping unfiltered server unread counts. |
| **Events Sort & `ResizeObserver` Churn** | `web/src/features/dashboard/hooks/useDashboard.ts:413-480`; `DashboardQuickActions.tsx:33-51` | `upcomingEvents` does not filter past events and produces `NaN` on invalid dates. `quickActions` is unmemoized, causing `DashboardQuickActions` (`[checkScroll, actions]`) to tear down and recreate its `ResizeObserver` and `resize` listener on every render. |
| **Skeleton & Card Gaps** | `DashboardSkeleton.tsx:11-30,45`; `DashboardLearningCard.tsx:47-49,95-103,139,163,185,235,250`; `DashboardTaskBoard.tsx:52-57`; `DashboardGithubBanner.tsx:16`; `DashboardSidebar.tsx:150-152` | Skeleton mirrors the wrong column order and renders `DashboardTaskBoardSkeleton` for the default `overview` tab. `DashboardLearningCard` returns `null` on error (no retry), defaults missing `progressPercent` to `35`, breaks link on empty slug/id (`/learning/courses/`), omits `safeUrl()` on `thumbnailUrl`, and misses `min-w-0` / `truncate`. `DashboardTaskBoard` uses `<div role="link">` instead of `<Link>`. |
| **Dead Exports & Timer** | `DashboardBanner.tsx` (`components/index.ts:3`); `useDashboard.ts:502-513`; `celebrate.ts:39-41` | Unused component export and 8 unused hook return properties. `celebrate.ts` leaves a 250ms `setTimeout` uncleaned on unmount. |

### 0.2 Learn & Resources (`/learning/*`, `/resources`)

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **Cross-Lesson Progress Corruption** | `VideoLessonPlayer.tsx:93-97,173-185`; `YouTubePlayer.tsx:187-189,719-723`; `LessonPlayerPage.tsx:287-328` | `onProgressRef.current` and `lessonIdRef.current` mutate for lesson B during render before cleanup / `prevVideoIdRef` effects flush lesson A's `reportProgress()`, writing lesson A's `secondsWatched`/`completed` to lesson B! Also fires duplicate `sendBeaconProgress` + `reportProgress` on unmount, and `LessonPlayerPage` omits `key={lesson.id}` while `useLessonQuery` uses `keepPreviousData`. |
| **`usePlayback` Unmount Leak** | `web/src/features/learning/hooks/usePlayback.ts:68-103,148-180` | Cleanup at `:170-180` never sets `isMountedRef.current = false`, letting in-flight `getPlayback`/`heartbeatPlayback` responses schedule new `expiryTimerRef` timeouts and call `setState` post-unmount. `doHeartbeat` (`:68-83`) and `scheduleExpiryRefresh` (`:85-103`) form a stale closure cycle; cleanup fires both `sendBeaconRelease` and `releasePlayback`. |
| **Quiz State & Timer Bugs** | `LessonPlayerPage.tsx:321-328`; `QuizView.tsx:29-74,137-156` | `LessonPlayerPage` hardcodes `attemptId: 'attempt-quiz'`, omits `startedAt` (timer never starts), and omits `key={quiz.id}` (retaining previous quiz answers across lessons). `QuizView` puts `timeLeft` in `useEffect` deps (recreating `setInterval` every second), never auto-submits at `0`, omits `catch` in `handleSubmit`, and lacks `role="radio"`/`aria-checked` on options. |
| **Query Param & Pagination Bugs** | `LearningHomePage.tsx:204-210`; `CoursesGridPage.tsx:37-56,102-108`; `learning/api/index.ts:72-92` | `LearningHomePage` links to `/learning/courses?filter=assigned|top|new`, which `CoursesGridPage` ignores. Invalid `?page=` produces `Page NaN / 1`. `getCourses` applies a second client-side filter after server pagination without updating `pagination.total`/`totalPages`. Search input lacks `<label>`/`aria-label`. |
| **Player Tab / `VIDEO` Parity & `YouTubePlayer`** | `LessonPlayerPage.tsx:53,125-136,230`; `YouTubePlayer.tsx:704-708,905`; `NotesView.tsx:26-39`; `TranscriptViewer.tsx:209,435` | `LessonPlayerPage` shows "Mark as Completed" on `VIDEO` lessons, hides Transcripts on `VIDEO`, and never resets `activeTab` back to `'transcript'` when moving from a non-YouTube lesson to a YouTube lesson. `YouTubePlayer` never restores `window.onYouTubeIframeAPIReady` on unmount and uses static `id="yt-player-iframe"`. `NotesView` uses markdown tables without `remark-gfm`. `TranscriptViewer` leaks `2000ms` copy `setTimeout` and keys rows by non-unique `seg.offset`. |
| **Nested Interactive Elements** | `LearningHomePage.tsx:126-131`; `CourseDetailPage.tsx:66-68,226-239`; `MyLearningPage.tsx:152,179,197-199`; `LessonPlayerPage.tsx:334-338`; `YouTubePlayer.tsx:850-861` | Wraps `<Button>` inside `<Link>`/`<a>` (invalid HTML5 + double tab stops). |
| **Resources Rule Conflict** | `resourceAccess.ts:13-15` vs `useResources.ts:55-61` & `SemesterTabs.tsx:26-50` | `resourceAccess.ts` forbids future semesters, yet `useResources` & `SemesterTabs` unconditionally append semesters `7` and `8`. `SemesterTabs` also splits `role="tablist"` across a nested div without ArrowLeft/ArrowRight support. |

### 0.3 Portfolio, GitHub, CodeChef & Intro Video (`/portfolio/*`, `/github`, `/codechef`, `/intro-video`)

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **Broken Video Drag-and-Drop** | `web/src/features/video/components/VideoUploadCard.tsx:138-142` | `onDrop` calls `onSelectClick()` (opens the file picker) and completely ignores `e.dataTransfer.files`. |
| **Post-Unmount Video Upload** | `web/src/features/video/hooks/useVideoUpload.ts:337-465`; `video/api/index.ts:105-108` | If unmounted while `inspectVideoFile` (up to 2s timeout) resolves, `handleFileSelect` creates `localUrl` and starts upload post-unmount. Dead `getVideoBlobUrl` helper allocates unrevoked blob URLs. |
| **Achievement Edit Drops File** | `web/src/features/portfolio/components/AchievementsTab.tsx:86-101,145-153`; `CertificatesTab.tsx:82-97` | Editing an achievement sends JSON to `updateAchievement()` and silently ignores `selectedFile`. Both tabs lack `AbortController`/unmount guards on initial fetch. |
| **CodeChef Polling, Confirm & Charts** | `useCodeChef.ts:49-52,137-144,163`; `useGithub.ts:46-51`; `CodeChefHeatmap.tsx:18-39`; `CodeChefRatingChart.tsx:18-35,160-169`; `CodeChefContestTable.tsx:25`; `CodeChefConnectCard.tsx:52` | CodeChef & GitHub poll every `2500ms` forever with no backoff or cap. `cooldownText` computes `Date.now()` in a static `useMemo` (never ticks). CodeChef disconnect has no `useConfirm()`. Heatmap uses UTC `toISOString()` and arbitrary 7-day slices instead of Sun–Sat weekdays. Chart points aren't keyboard-focusable. Table `page` isn't reset on `sortOrder` change. Disconnected view renders `<h2>` with no `<h1>`. |
| **Projects / GitHub UX** | `ProjectsTab.tsx:264-270,331-338,536`; `GithubPage.tsx:305-323`; `GithubRepoRow.tsx:53`; `GithubInstructions.tsx:346` | `ProjectsTab` shows a bare spinner instead of skeletons and lacks truncation/`min-w-0` on repo links/titles. `GithubPage` shows `"No repositories match your filter."` even when `repos.length === 0`. `CopyButton` leaks `setTimeout`. |

### 0.4 Resume (`/resume` & `/students/:rollNo/resume`)

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **Broken Drag-and-Drop & Validation** | `ResumeUploadCard.tsx:55-60,81-84`; `useResume.ts:43-116` | `onDrop={() => setIsDragOver(false)}` omits `e.preventDefault()` and never reads `e.dataTransfer.files`, causing the browser to navigate away on file drop. `useResume` ignores `onProgress`, has no `AbortController`, doesn't disable upload/delete mutually, and rejects `.pdf` files when OS/drag reports empty `file.type`. |
| **Infinite Unmount Polling Leak** | `web/src/features/resume/hooks/useResumeBuilder.ts:306-326,373-379` | `pollJob` catches any error (including 401/403/404) and schedules `setTimeout(..., 2500)` forever. If an in-flight `getJobStatus` resolves/rejects after unmount, it restarts polling post-unmount. |
| **Invisible `ResumeMascot` Eyes** | `web/src/features/resume/components/mascot/ResumeMascot.tsx:37-43,93-107` | Line `96` emits invalid `animate-animate-pulse`; lines `99-106` apply `text-*` (`faceClass`) to empty `w-2.5 h-2.5 rounded-full` eye divs with no `bg-*` class — mascot eyes are invisible. |
| **Builder & Viewer UX Gaps** | `ResumePage.tsx:188-198,364-387`; `ExperienceStep.tsx:75`; `EducationStep.tsx:119`; `PublicResumeViewerPage.tsx:73-246` | Discard generated PDF (`ResumePage:379-387`) lacks confirmation. `ExperienceStep:75` sets `disabled={items.length === 1}`, trapping users who added an optional item. `PublicResumeViewerPage` lacks `AbortSignal`, leaks `setTimeout` (`174-176`), doesn't reset `pageNumber`/`zoom` on `rollNo` change, omits `disabled={pageNumber >= 10}`, and mutates iframe URL hash (`#page=...`) which Drive `/preview` ignores. |

---

## 1. Phase 1 — Dashboard (`/dashboard`) Fixes

### Step 1.1 — Fix Readiness Calculation & Celebration Trigger (`useDashboard.ts`)

1. **Align `completedCount` with `state === 'done'` (`useDashboard.ts:335-338`):**
   - Distinguish `doneCount = tasks.filter((i) => i.state === 'done').length` (used for `completionPercentage` and `isComplete`) from `inProgressCount = tasks.filter((i) => i.state === 'progress').length`.
   - Only trigger `celebrate('complete')` (`:405-406`) when `doneCount === tasks.length` (actual 100% completion), never when a video is still `'progress'` (`PENDING`).
   - Update `readinessSubLabel` (`:342-356`) to reflect pending review cleanly (e.g., `"5 of 6 ready · Video under review"`).

### Step 1.2 — Fix Notification Clear Error Handling & Unread Cache Overwrites (`useDashboard.ts`)

1. **Rollback/Preserve on Clear Failure (`useDashboard.ts:189-214`):**
   - Remove the cache wipe (`notifications: []`, `unreadNotificationsCount: 0`) from the `catch` block (`:202-210`). Instead, restore the previous snapshot if optimistic, and call `showToast('Failed to clear notifications. Please try again.', 'error')`.
2. **Stop Stale `unreadNotificationsCount` Overwrite (`useDashboard.ts:139-145`):**
   - Do **not** blindly call `queryClient.setQueryData(UNREAD_COUNT_QUERY_KEY, ...)` on cached `dashboardData` reads when `UNREAD_COUNT_QUERY_KEY` already has fresher data (`dataUpdatedAt`). Use `dataUpdatedAt` comparison or let `useUnreadCount` own `UNREAD_COUNT_QUERY_KEY` and invalidate on explicit mutations only.
   - Align the `EVENT` filter vs unread badge count (`:140,153`): derive tab unread badge from unread non-`EVENT` items or show a clear scoped label (`"Updates"`).

### Step 1.3 — Memoization, Skeleton Parity & Card Polish

1. **Memoize `quickActions` (`useDashboard.ts:435-480`)** with `useMemo` (or hoist static route actions) so `DashboardQuickActions.tsx:33-51` stops tearing down and re-attaching its `ResizeObserver` on every render.
2. **Filter & Sort `upcomingEvents` (`useDashboard.ts:413-421`):** Parse dates safely (`Number.isFinite(ts)`), filter out past events (`endAt || startAt` `< now`), and sort ascending with invalid dates last.
3. **Fix `DashboardSkeleton.tsx:11-45`:** Match `DashboardPage`'s 3-zone hero (`RadialRing` left, greeting center, telemetry `lg:w-72` right) and render the overview skeleton by default.
4. **Fix `DashboardLearningCard.tsx`:** Render `<ErrorState compact ... />` with `refetch` instead of `null` on `isError`; remove the fake `progressPercent = 35` fallback (`:98`); guard empty `slug`/`id` (`:95,103,185`) before building `/learning/courses/...`; wrap `thumbnailUrl` in `safeUrl()`; add `min-w-0` + `truncate` on `:163,250`.
5. **Fix `DashboardTaskBoard.tsx:52-57` & Accessibility:** Replace clickable `<div role="link">` with native `<Link to={task.to}>`; add `role="tabpanel"`, `aria-controls`, and Left/Right arrow-key switching to `DashboardPage.tsx:279-326` and `DashboardTaskBoard.tsx:165-210`; add `role="img"` to `DashboardPage.tsx:431`; add `min-w-0 flex-1` to `DashboardGithubBanner.tsx:16` and `truncate` to `DashboardSidebar.tsx:150-152`.
6. **Clean Dead Code & Timer:** Remove unused `DashboardBanner.tsx` (or wire it if intended) and unused return fields in `useDashboard.ts:502-513`; clear the 250ms `setTimeout` in `celebrate.ts:39-41` or track active timers.

---

## 2. Phase 2 — Learn & Resources (`/learning/*`, `/resources`) Fixes

### Step 2.1 — Eliminate Cross-Lesson Progress Corruption (`VideoLessonPlayer`, `YouTubePlayer`, `LessonPlayerPage`)

1. **Key Players & Quiz by Lesson ID (`LessonPlayerPage.tsx:287-328`):**
   - Pass `key={lesson.id}` to `<VideoLessonPlayer>`, `<YouTubePlayer>`, and `<QuizView key={quiz.id} ... />` (and avoid leaking stale `keepPreviousData` `lesson` payloads into the wrong player by verifying `lesson.id === id`).
2. **Capture Lesson Identity Inside Effect Closures:**
   - In `VideoLessonPlayer.tsx:93-185`: Capture `const capturedLessonId = lessonId; const capturedOnProgress = onProgress;` inside the `[lessonId]` effect (instead of reading mutable `onProgressRef.current` during cleanup after `lessonId` has already swapped). Keep a `latestMetricsRef` keyed by `capturedLessonId` and ensure unmount cleanup flushes **only** to `capturedLessonId` / `capturedOnProgress`.
   - Avoid firing both `navigator.sendBeacon` and `reportProgress` (axios mutation) simultaneously on normal SPA route transitions; use `sendBeacon` only on `pagehide`/`beforeunload` and `reportProgress` on SPA unmount (when `document.visibilityState` isn't unloading).
   - In `YouTubePlayer.tsx:187-189,719-723`: Pass `prevLessonIdRef.current` (not updated `lessonIdRef.current`) when flushing `prevVideoIdRef` progress on video change.

### Step 2.2 — Fix `usePlayback` Unmount Leak & Stale Closures (`usePlayback.ts`)

1. **Proper Unmount Cleanup (`usePlayback.ts:148-180`):**
   - Set `isMountedRef.current = false;` and `activeLessonIdRef.current = undefined;` at the top of the `useEffect` cleanup (`:170`).
   - Pass an `AbortController` signal to `learningApi.getPlayback` and `learningApi.heartbeatPlayback` and abort on lesson change/unmount.
   - Break the circular dependency between `doHeartbeat` (`:68-83`) and `scheduleExpiryRefresh` (`:85-103`) using a ref (`doHeartbeatRef`) so timer callbacks never capture stale closures.
   - De-duplicate teardown release: send `sendBeaconRelease` on `pagehide`/`beforeunload`, and `learningApi.releasePlayback` on React unmount (with `clientTabId` per [plan-2.md](file:///home/candy/Projects/self-intro-portal/docs/plan-2.md)).

### Step 2.3 — Fix `QuizView`, `CoursesGridPage`, `TranscriptViewer` & `Resources`

1. **`QuizView.tsx` & `LessonPlayerPage.tsx:321-328`:**
   - Pass `key={quiz.id}`, real server `attempt.id`, and `attempt.startedAt` (or omit timer cleanly when untimed).
   - Replace `[timeLeft]` in `QuizView.tsx:38-44` with a single `setInterval(..., 1000)` initialized when `isTimed && !result`, using functional `setTimeLeft((t) => Math.max(0, t - 1))`, and auto-submitting/locking when reaching `0`.
   - Add `try/catch` error state in `handleSubmit` (`:61-74`) and `role="radiogroup"` / `role="radio"` / `aria-checked` on options (`:137-156`).
2. **`CoursesGridPage.tsx:37-56,102-108` & `learning/api/index.ts:72-92`:**
   - Read `searchParams.get('filter')` (`assigned | top | new`) and pass it to `useCoursesQuery`.
   - Sanitize `page`: `const parsedPage = Number.parseInt(searchParams.get('page') || '1', 10); const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;`.
   - Move filtering into the server query params (or update `total`/`totalPages` consistently when client-filtering).
   - Add `aria-label="Search courses"` on the search `<input>`.
3. **`LessonPlayerPage.tsx`, `NotesView.tsx`, `YouTubePlayer.tsx`, `TranscriptViewer.tsx`:**
   - Support Transcripts on `VIDEO` lessons if transcript data exists, stop showing manual "Mark as Completed" on auto-tracked `VIDEO` lessons (or make status clear), and reset `activeTab` cleanly when `lesson.id` changes.
   - Add `remark-gfm` to `NotesView.tsx` (`react-markdown`) so Markdown tables render properly.
   - Restore `window.onYouTubeIframeAPIReady` on `YouTubePlayer` unmount (`:704-708`) and scope iframe `id={`yt-player-${useId()}`}`.
   - Clear `TranscriptViewer.tsx:209` `setTimeout` on unmount and use key `${seg.offset}-${idx}` (`:435`).
4. **Fix Nested Interactive Elements & `Resources` Semesters:**
   - Replace `<Link><Button>` / `<a><Button>` in `LearningHomePage`, `CourseDetailPage`, `MyLearningPage`, `LessonPlayerPage`, and `YouTubePlayer` with styled `<Link className={buttonVariants(...)}>` (extract `buttonVariants` from `Button.tsx` so `<Link>` renders a single valid `<a>` element with identical styling).
   - Reconcile `resourceAccess.ts:13-15` vs `useResources.ts:55-61` & `SemesterTabs.tsx:26-31` so semester tabs match the actual department access policy, and implement proper `role="tablist"` + ArrowLeft/ArrowRight navigation on `SemesterTabs`.

---

## 3. Phase 3 — Portfolio, GitHub, CodeChef & Intro Video Fixes

### Step 3.1 — Fix Intro Video Dropzone & Async Unmount Guard (`features/video/`)

1. **`VideoUploadCard.tsx:138-142`:**
   - Update `onDrop`: call `e.preventDefault(); e.stopPropagation(); setIsDragOver(false);`, read `const file = e.dataTransfer?.files?.[0];`, and invoke `onFileDrop(file)` (wiring to `handleFileSelect` in `VideoPage.tsx`) instead of calling `onSelectClick()`.
2. **`useVideoUpload.ts:337-465` & `video/api/index.ts:105-108`:**
   - Add `isMountedRef` + `uploadGenerationRef` guard across `inspectVideoFile` so unmounting or selecting a newer file aborts stale preview URL allocation and upload initiation (and revokes any `localUrl` created late).
   - Delete dead unrevoked `getVideoBlobUrl` (`video/api/index.ts:105-108`).

### Step 3.2 — Fix Portfolio Achievements, Certificates & Projects (`features/portfolio/`)

1. **`AchievementsTab.tsx:145-153`:** When editing an existing achievement and `selectedFile` is present, upload/attach `selectedFile` via `FormData` (matching create mode) or show an explicit upload helper instead of silently discarding `selectedFile`.
2. **`AchievementsTab.tsx:86-101` & `CertificatesTab.tsx:82-97`:** Add `AbortController` cleanup to initial `useEffect` data loads (or migrate to TanStack Query matching `ProjectsTab` / `GithubPage`).
3. **`ProjectsTab.tsx:264-270,331-338,536`:** Replace bare spinner with `BentoCard` skeleton cards; add `min-w-0 max-w-full truncate` on `p.title` and GitHub repo links.

### Step 3.3 — Fix CodeChef & GitHub Polling, Confirmation, Heatmap & Charts

1. **Bounded Backoff Polling (`useGithub.ts:46-51`, `useCodeChef.ts:49-52`):**
   - Replace unbounded `2500ms` `refetchInterval` with exponential backoff (`2500ms -> 5000ms -> 10000ms`) capped at e.g. `24` polls (~2 minutes), surfacing a timeout/retry banner if sync stalls.
2. **Live CodeChef Cooldown & Disconnect Confirmation (`useCodeChef.ts:137-163`):**
   - Drive `cooldownText` / `canSync` from a 1s/15s interval while cooldown is active (clearing on unmount or expiry) so the button re-enables automatically without manual refetch.
   - Require `useConfirm({ tone: 'danger', ... })` before disconnecting CodeChef (`useCodeChef.ts:163`), matching GitHub disconnect (`useGithub.ts:208`).
3. **Fix CodeChef Heatmap, Chart, Table & Heading (`features/codechef/`):**
   - `CodeChefHeatmap.tsx:18-39`: Format keys using local `YYYY-MM-DD` (via `getFullYear()`/`getMonth()`/`getDate()`) instead of UTC `toISOString()`, and pad the start of the grid to Sunday (`getDay()`) so columns align strictly to weeks (Sun–Sat).
   - `CodeChefRatingChart.tsx:160-169`: Add `tabIndex={0}`, `role="button"`, `aria-label`, and `onFocus`/`onBlur` handlers on chart data points so keyboard users can inspect contest ratings.
   - `CodeChefContestTable.tsx:25`: Reset `page` to `1` whenever `sortOrder` or `contests.length` changes.
   - `CodeChefConnectCard.tsx:52`: Promote heading to `h1` (or ensure `CodeChefPage` always renders the `<h1>` page header even when disconnected).
4. **Fix `GithubPage.tsx:305-323` & `GithubInstructions.tsx:346`:**
   - Distinguish `repos.length === 0` (`"No repositories synced yet"` + Sync CTA) from filtered empty state (`"No repositories match your filter."`).
   - Clear `CopyButton` `setTimeout` on unmount (`GithubInstructions.tsx:346`) and add `truncate` to `GithubRepoRow.tsx:53`.

---

## 4. Phase 4 — Resume Upload, Builder & Public Viewer Fixes

### Step 4.1 — Fix `ResumeUploadCard` Drag-and-Drop, Validation & Progress (`features/resume/`)

1. **Adopt `FileUploadZone` (or fix `ResumeUploadCard.tsx:55-60`):**
   - Fix `onDrop` (`e.preventDefault(); e.stopPropagation(); setIsDragOver(false);`) to read `e.dataTransfer.files[0]` and pass it to `handleFileSelect` — or reuse `web/src/shared/ui/FileUploadZone.tsx` (already battle-tested in Onboarding).
2. **Hardened PDF Validation & Upload Cancellation (`useResume.ts:43-116`):**
   - Accept `.pdf` when `file.type === 'application/pdf'` **or** (`file.type === ''` && `file.name.toLowerCase().endsWith('.pdf')`), and verify `%PDF-` magic bytes (`file.slice(0, 5)`).
   - Wire `resumeApi.uploadResume(file, onProgress, abortSignal)` into `uploadProgress` state so `ResumeUploadCard` renders an actual percentage progress bar (`scaleX`) and a Cancel button (`AbortController.abort()`).
   - Mutually disable Upload/Replace and Delete controls while `uploading || deleting` is true.

### Step 4.2 — Fix `useResumeBuilder` Polling Leak, `ResumeMascot` & Builder UX

1. **`useResumeBuilder.ts:306-326,373-379`:**
   - Track `isMountedRef` and `activeJobIdRef` + `AbortController`. In `pollJob`:
     - Stop polling immediately on `401`/`403`/`404` or after `MAX_POLL_ERRORS = 5` consecutive network failures (transitioning to a retryable error message instead of infinite 2.5s retries).
     - Use exponential backoff on transient errors (`2500ms -> 5000ms -> 10000ms`).
     - Guard `setJob` and `setTimeout` with `isMountedRef.current && activeJobIdRef.current === id` so unmounted builders never leak timers.
2. **`ResumePage.tsx:364-387` & `ExperienceStep.tsx:75`:**
   - Require `useConfirm()` before discarding a generated PDF (`"No, email copy and remove"`).
   - Remove `disabled={items.length === 1}` on `ExperienceStep.tsx:75` (and allow clearing the optional experience list back to 0 items).
   - Fix `ResumePage.tsx:319` sticky offset from `sticky top-6` to `sticky top-20` (clearing the `h-14` `TopBar`).
3. **`ResumeMascot.tsx:93-107`:**
   - Fix line `96` (`faceClass` already contains `'animate-pulse'` / `'animate-bounce'`, so don't prepend `'animate-'` twice) and add explicit background color classes (`bg-brand` / `bg-status-approved` / `bg-warning`) onto the eye `div`s instead of `text-*` so the mascot's eyes are visible.

### Step 4.3 — Fix `PublicResumeViewerPage.tsx` (`lines 73-246`)

1. Attach an `AbortController` to `getPublicStudent(rollNo)` and clean up `handleDownload`'s `window.setTimeout` (`:174-176`) on unmount.
2. Reset `pageNumber` and `zoom` when `rollNo` changes.
3. Add `disabled={pageNumber >= 10}` (or actual PDF page count if known) on the Next Page button (`:246`).
4. Replace ineffective iframe `#page=`/`#zoom=` hash updates on Google Drive `/preview` frames with clean container width/zoom scaling (`ZOOM_MAX_WIDTH`) and explicit "Open in new tab" / "Download PDF" controls, reserving page stepping for direct PDF renderers that support it.

---

## 5. Verification Checklist (Plan 4)

- [ ] **Dashboard:** `useDashboard` reports `< 100%` and does not fire `celebrate('complete')` while video status is `PENDING` (`'progress'`); clearing notifications preserves state & shows an error toast when the API fails; `DashboardQuickActions` does not re-attach `ResizeObserver` on unrelated re-renders.
- [ ] **Learn:** Rapidly switching `Lesson A -> Lesson B` never credits A's progress to B; `usePlayback` aborts/stops all timers on unmount; `QuizView` isolates state per `quiz.id` and counts down without recreating intervals every second; `/learning/courses?filter=top` filters correctly.
- [ ] **Portfolio & Video:** Dropping a video file onto `VideoUploadCard` starts upload immediately; editing an achievement with a new proof file uploads the file; CodeChef disconnect prompts confirmation; CodeChef heatmap renders Sunday-aligned local dates.
- [ ] **Resume:** Dropping a `.pdf` onto `ResumeUploadCard` uploads with live progress and cancel support; `useResumeBuilder` stops polling on unmount and terminal HTTP errors; `ResumeMascot` eyes are visible in all moods.
- [ ] Automated tests pass: `npm --prefix web run typecheck && npm --prefix web run test`.
