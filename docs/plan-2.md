# Plan 2 — Direct Google Drive Folder & Video Upload Workflow, Admin R2 Operations, and Student Playback & Next-Video Pre-Warming

**Status:** Proposed Blueprint  
**Scope:** `admin-client/` · `web/` · `backend/` · `shared/`  
**Execution Model:** Multi-Subagent Parallel Execution (aligned with [Team Handbook](file:///home/candy/Projects/self-intro-portal/docs/team/README.md))  
**Companion To:** [plan-1.md](file:///home/candy/Projects/self-intro-portal/docs/plan-1.md) (shares the unified `Bricolage Grotesque` / `Geist` / `JetBrains Mono` typography, semantic `--canvas`/`--surface`/`--brand` tokens, `min-h-[44px]` touch targets, GPU-only `transform`/`opacity` animations, and `TtlCache` / single-flight pool discipline)  
**Goal:** Give admins a frictionless, zero-OOM workflow to create Google Drive course folders, upload lecture videos directly from browser to Drive (or browse/link existing Drive shares), monitor and manage the Cloudflare R2 cache cleanly inside the 10 GB free tier, and give students smooth direct R2 playback with safe next-video pre-warming and rock-solid lease/seek/mobile behavior — **executed end-to-end by specialized subagents working in parallel with strict file ownership and independent verification**.

---

## 0. Deep Codebase Audit — Current State & Gaps Across Frontends and Backend

### 0.1 `admin-client/` (Admin & Course Authoring Frontend)

| Area | Current Behavior (Verified) | Gaps & UX Friction |
|---|---|---|
| **Course Drive Folder** | `AdminCourseItem` / `AdminCourseDetail` (`admin-client/src/features/learning/types.ts`) have **no** `driveFolderId` or `driveFolderUrl`. `CourseFormModal.tsx` and `AdminCourseEditPage.tsx` only handle YouTube playlists (`PlaylistImportModal.tsx`) and metadata. | Cannot create a dedicated Google Drive folder for a course, bind an existing Drive folder, or keep lecture files organized under one folder. |
| **Video Lesson Input** | `LessonListEditor.tsx` (`type === 'VIDEO'`) renders a plain `<input id="l-url">` (`placeholder="https://drive.google.com/file/d/... or File ID"`), saves without Drive validation, does not `await` `onAddLesson`/`onEditLesson` before closing, and hides `lesson.url` / Drive status in lesson rows. | No file upload, no Drive folder browser/picker, no bulk Drive folder import, no duration/metadata auto-fill, and no per-lesson R2 cache status badge. |
| **File Upload Infrastructure** | Zero `<input type="file">`, `FormData`, `onUploadProgress`, chunked resumable upload client, or `AbortController` helpers exist anywhere in `admin-client/src/`. `apiClient` (`admin-client/src/shared/api/client.ts`) sets no request `timeout`. | Admins must manually open Google Drive in another tab, upload, change permissions, copy the link, and paste it back into Admin. |
| **R2 Video Cache UI** | `VideoCacheCard.tsx` (`admin-client/src/features/storage/components/VideoCacheCard.tsx`) shows total `usedBytes / maxBytes`, counts, `Purge Idle`, and a table with `id`, `status`, `sizeMb`, `activeLeaseCount`, `lastAccessedAt`, and `Retry` (on `FAILED`). `useVideoCacheQuery` omits `search` and has no `refetchInterval`. | Entries are opaque (`Cache ID` only—no course/lesson title), `failReason` is hidden in a `title` tooltip, there is no per-entry evict/delete or pre-warm action, `StoragePage` doesn't show Drive storage quota (`drive/quota.ts` is unused), and `VideoCacheCard` uses `transition-all` + `width: %` instead of GPU `scaleX`. |
| **Resources Page** | `AdminResourcesPage.tsx` validates pasted `drive.google.com` / `docs.google.com` URLs only (`isDriveUrl`), with no direct upload or Drive folder creation. | Same manual upload friction for course PDFs/notes. |
| **Token & Plan-1 Parity** | `ThemeContext.tsx` toggles `data-theme` without `startViewTransition`; `font-display` is used below `text-3xl` in `AdminCoursesPage.tsx`, `ReportsView.tsx`, `DriveConnectorCard.tsx`, `MediaInventoryGrid.tsx`, and `AdminResourcesPage.tsx`; several controls are below `min-h-[44px]`; `CourseFormModal.tsx` uses raw `after:bg-white` and emojis (`ℹ️`, `✨`). | Needs alignment with `plan-1.md` §0.1–0.3. |

### 0.2 `web/` (Student LearningHub Frontend)

| Area | Current Behavior (Verified) | Bugs, Gaps & Optimization Opportunities |
|---|---|---|
| **Next-Video Pre-Warming** | `LessonPlayerPage.tsx` (`lines 101-122`) prefetches `nextLessonId` lesson JSON and transcript JSON via `queryClient.prefetchQuery`. `<VideoLessonPlayer>` uses `preload="metadata"`. | **Does not pre-warm the next `VIDEO` lesson into R2.** Cold Drive → R2 copy only starts when the student clicks Next or the 5s auto-next countdown ends. Calling `getPlayback()` early would falsely create a `VideoLease`, touch `lastUrlIssuedAt`, and burn rate-limit slots. |
| **Spurious Mid-Playback Reset** | `VideoLessonPlayer.tsx` (`lines 108-128`) runs a reset `useEffect` depending on `[lessonId, initialSeconds, maxPositionSec, durationSec]`. | Every 10s when `progressMutation.onSuccess` updates `lesson.progress` in React Query cache (`useLesson.ts:38-52`), those props change and reset `hasInitializedTimeRef`, `currentTime`, `videoError`, and `isEnded` mid-playback. |
| **Resume & Completion Logic** | `VideoLessonPlayer.tsx` (`lines 87, 119, 140`) initializes `currentTimeRef` and `secondsWatchedRef` to `Math.max(initialSeconds, maxPositionSec)`. | Re-opening a completed/rewatched lesson jumps to `maxPositionSec` instead of `initialSeconds`, and scrubbing to 90%+ immediately marks `completed = true`. |
| **`sendBeacon` Auth on Safari / Cross-Origin** | `usePlayback.ts:60-61`, `VideoLessonPlayer.tsx:165-166`, and `YouTubePlayer.tsx:262-263` call `navigator.sendBeacon(...)` without `?token=`. | `sendBeacon` cannot send `Authorization: Bearer`. On iOS Safari / cross-domain deployments where third-party cookies (`pc_student_session`) are blocked, `release` and final `progress` beacons fail with `401`, leaving leases dangling for `180s`. |
| **Background Tab Lease Loss & `429`** | `usePlayback.ts:68-83` catches heartbeat failures with `console.warn` and never re-acquires an expired lease (`404`); there is no `visibilitychange` handler; `getPlayback` polling (`3s`) has no max cap or `429 Retry-After` backoff. | Sleeping mobile/background tabs silently lose their lease after 3 minutes and break on seek/refresh; rate-limit spikes fail abruptly instead of backing off. |
| **URL Swap Preservation** | `VideoLessonPlayer.tsx:202-236` captures `swapStateRef` inside a `useEffect` *after* `<video src={url}>` updates, resets `playbackRate` back to `1x`, and clears `swapStateRef` in `loadedMetadata` before iOS Safari `canPlay`. | Presigned URL refresh every ~9.5 min can drop playback speed or jump back to `0s` on iOS Safari. |
| **Multi-Tab Lease Collision** | `VideoLease` is unique on `(studentId, lessonId)`. Closing Tab 1 calls `releasePlayback` and deletes the lease used by Tab 2. | Tab 2 loses lease protection against R2 eviction. |
| **Aggressive R2 Scrubbing** | `VideoLessonPlayer.tsx:743-756` seeks `<video>` live on every range `onChange` tick (unlike `YouTubePlayer.tsx:369-465` which uses drag-on-release + hover preview). | Dragging across a 1-hour lecture triggers dozens of aborted HTTP `Range` requests against R2. |
| **Unnecessary Transcript Queries & Route Prefetch** | `LessonPlayerPage.tsx:58-59, 109-113` fetches YouTube transcripts even for `VIDEO`/`NOTES`/`QUIZ`/`LINK` lessons; `web/src/router/routePrefetch.ts` omits `/learning/courses/:slugOrId` and `/learning/lessons/:id`; `VideoLessonPlayer.tsx:102-105` checks `prefers-reduced-motion` once via `useMemo` instead of `useReducedMotion()`. | Wasted backend calls on every Drive video load and slower direct deep-link loads. |

### 0.3 `backend/` (Drive Folders, Upload, LearningCourses, VideoCache & R2)

| Area | Current Behavior (Verified) | Gaps, Bugs & Constraints (512 MB Render Tier) |
|---|---|---|
| **Drive Folder Engine Already Exists** | `backend/src/modules/media/drive/folders.ts` already provides `getOrCreateDriveFolder` and `resolveFolderPath` backed by `DriveFolderCache` (`prisma.driveFolderCache`), supporting Shared Drives (`supportsAllDrives: true`). | Not connected to `Course` or `learning-courses`. `DriveService` (`drive/index.ts`) does not expose a general folder-listing method (`listFolderFiles`) or folder-lookup-by-ID helper. |
| **Zero-Buffer Resumable Upload Engine Already Exists** | `backend/src/modules/media/drive/resumable.ts` already provides `createResumableUploadSession(..., clientOrigin)` (direct browser-to-Drive CORS resumable PUT) and `streamUploadToDrive` (piped pass-through with 180s timeout, zero full-file RAM buffer in prod), plus `upload.ts:verifyUploadedVideoFile`. | Currently wired only for student intro videos (`/api/student/submission/video-session|complete|stream`). Not wired for Admin course lecture videos or course resource uploads. |
| **Drive Quota & Resiliency** | `drive/quota.ts:getStorageQuota` exists but has zero callers. Drive API calls in `fileStream.ts`, `resumable.ts`, `folders.ts`, and `upload.ts` have **no retry/backoff** on transient `429` / `5xx` errors. | Admins cannot see Drive space remaining before uploading multi-hundred-MB lectures; transient Drive `429` errors immediately fail cache copies. |
| **R2 Bucket CORS & Helmet CSP** | `backend/src/server.ts:70` sets Helmet CSP `mediaSrc: ["'self'", 'blob:']`. `backend/src/infrastructure/r2.ts` signs `GetObjectCommand` URLs directly against R2 (`*.r2.cloudflarestorage.com` or custom `R2_ENDPOINT`). | **Critical:** When `web/` is served from the same backend origin (`server.ts:286-303`), `media-src 'self' blob:` **blocks** `<video src="https://<r2-presigned-url>">` unless R2 origin / `https:` is allowed in `mediaSrc`. Additionally, R2 bucket CORS (`GET`, `HEAD`, `Range`, exposed `Content-Range`, `Content-Length`, `Accept-Ranges`, `ETag`) must be configured on the R2 bucket. |
| **VideoCache Copy Pipeline Bugs** | `cache.service.ts`: (1) `ensureCached(..., { force: true })` (`lines 41-49`) does not check `activeCopyingFileIds`, risking duplicate concurrent `runCopy` calls on retry; (2) `stream.pipe(hashingStream)` (`line 131`) does not destroy the upstream Drive stream if `Upload` to R2 aborts; (3) `r2Adapter.putObjectStream` uses default AWS SDK `Upload` (`queueSize: 4`, `partSize: 5MB` = ~20MB/stream). | Risk of leaked Drive HTTP sockets or duplicate copy attempts on retry. |
| **10 GB Eviction Edge Case** | `VIDEO_CACHE_MAX_BYTES` defaults to `9 GiB` (`env.ts:164`), leaving 1 GiB headroom under R2's 10 GB free tier. Under pressure, `evictToFit` requires `idleMs >= VIDEO_CACHE_IDLE_HOURS` (`6h`). | If active classes fill all 9 GiB within 6 hours, new videos fail with `CACHE_FULL` even if older lessons already finished and have `0` active leases. No soft-pressure fallback exists, and `VideoCacheCard` cannot inspect or evict individual entries. |
| **Course / Lesson Schema** | `Course` has no `driveFolderId`. `Lesson.driveFileId` (`schema.prisma:1259-1260`) declares a Prisma `@relation` to `VideoCache.driveFileId`, even though migration `20261101010000_add_video_cache` intentionally did **not** create an SQL FK (`Lesson` rows exist before `VideoCache` rows and survive cache eviction). | Any future Prisma migration must **not** accidentally add an SQL FK on `Lesson.driveFileId -> VideoCache.driveFileId`, or lesson creation/cache eviction will break. |

---

## 1. End-to-End Optimized Architecture (Direct Drive + R2 Cache + Pre-Warm)

```text
ADMIN WORKFLOW (2 seamless paths, zero 512 MB server OOM)
  1. Course Drive Folder:
     Course create/edit -> backend resolves/creates Drive folder:
       Courses/<course-slug-or-id>  (cached in DriveFolderCache, stored on Course.driveFolderId)
  2a. Direct Video Upload (Preferred):
     Admin picks video file -> POST /admin/api/learning/courses/:id/videos/session
       -> Backend returns Google Drive Resumable Session URI (with Origin header)
       -> Browser uploads 8 MB chunks directly to Google Drive (progress bar, pause/retry/cancel)
          (Auto-fallback: piped POST .../videos/stream pass-through if browser CORS blocked)
       -> POST /admin/api/learning/courses/:id/videos/complete (verifies file in Drive, sets viewer perm)
       -> Creates Lesson (type=VIDEO, driveFileId, auto-filled durationSec)
       -> Optional 1-click "Pre-warm in R2"
  2b. Direct Drive Share / Folder Browser:
     Admin shares/uploads in Google Drive directly -> pastes Drive link/ID (live probe + duration)
       OR opens "Browse Course Drive Folder" -> multi-selects videos -> bulkCreateLessons

STUDENT PLAYBACK & NEXT-VIDEO PRE-WARMING
  Student opens Lesson N (VIDEO):
    -> POST /api/student/learning/lessons/:id/playback (acquires lease + R2 presigned URL)
       - If cached (READY): immediate R2 URL (shared object, 0 Drive reads, 0 duplicate copies)
       - If uncached: backend streams Drive -> MD5 Transform -> R2 (1 winner via claimOrFind)
    -> Student reaches >= 75% (or enters 5s end countdown) and nextLesson.type === 'VIDEO':
       -> Frontend fires 1 idempotent call: POST /api/student/learning/lessons/:nextId/prewarm
       -> Backend calls cacheService.ensureCached(nextLesson.driveFileId) ONLY
          (NO VideoLease created, NO lastUrlIssuedAt touched, NO polling loop)
    -> Student advances to Lesson N+1:
       -> Video is already READY in R2 -> instant playback!

EVICTION & 10 GB STORAGE GUARD (9 GiB Default Cap)
  - Active viewers keep VideoLease alive (60s heartbeat, 180s TTL, tab-aware release).
  - Under capacity pressure:
      Tier 1: Evict LRU READY entries with 0 active leases, URL age > 600s, idle >= 6h.
      Tier 2 (Emergency soft fallback if Tier 1 insufficient): Evict LRU READY entries with
              0 active leases and URL age > 600s (idle >= 15 min) so new classes aren't blocked by CACHE_FULL.
  - Scheduled every 15 min via .github/workflows/video-cache-evict.yml -> /api/internal/video-cache/evict (24h max idle).
```

---

## 1.5 Subagent Execution Model (Complete All Work via Subagents)

All implementation and verification work in Phases 1–4 is executed by specialized **subagents** coordinated by the Lead/Coordinator agent, using disjoint file-ownership boundaries so parallel agents never collide on edits:

```text
[Coordinator / Lead Agent]
  ├── Wave 1 (Contract & Schema Freeze — Sequential Gate)
  │     └── Subagent A (Schema & API Contract): Prisma migration + DTO/route contracts frozen
  │
  ├── Wave 2 (Parallel Backend Build — Phase 1)
  │     ├── Subagent B1 (Drive Media Specialist): drive/{folders,resumable,upload,index,quota}.ts + retry helper
  │     ├── Subagent B2 (Learning Courses & Upload API): learning-courses/* + storage quota wiring
  │     └── Subagent B3 (R2 Cache & Pre-Warm Specialist): video-cache/*, learning-progress/*, r2.ts, server.ts CSP
  │
  ├── Wave 3 (Parallel Frontend Build — Phases 2 & 3 Run Simultaneously!)
  │     ├── Subagent F1 (Admin Drive Upload & LearningHub): admin-client/src/shared/api/driveUpload.ts + features/learning/*
  │     ├── Subagent F2 (Admin R2 Storage & Theme Parity): admin-client/src/features/storage/* + ThemeContext.tsx
  │     ├── Subagent F3 (Student Playback & Pre-Warm): web/src/features/learning/{hooks,api,types}/* + routePrefetch.ts
  │     └── Subagent F4 (Student Video Player & Scrub UX): web/src/features/learning/components/* + LessonPlayerPage.tsx
  │
  └── Wave 4 (Parallel Verification & Code Review — Phase 4)
        ├── Subagent Q1 (Backend Test & Security Auditor): backend tests + SEC-4 / 512MB OOM / CORS checks
        ├── Subagent Q2 (Admin & Web Test Runner): admin-client + web unit/component tests + token/contrast checks
        └── Subagent Q3 (Code Reviewer): diff review against code quality, plan-1 parity & runbook docs
```

### Subagent Operating Rules
1. **Isolated Ownership:** Each subagent receives an explicit allowlist of files to edit. Shared files (`backend/src/server.ts`, `admin-client/src/features/learning/types.ts`, `web/src/features/learning/types.ts`) are owned by a single named subagent per wave.
2. **Contract-First Handoff:** Wave 1 freezes exact request/response DTOs before Wave 2 & Wave 3 spawn, allowing **`admin-client/` (Phase 2) and `web/` (Phase 3) subagents to run in parallel** as soon as backend contracts are locked.
3. **Self-Verify Before Reporting:** Every implementation subagent must run `tsc --noEmit` and targeted unit tests for its owned scope before returning completion to the Coordinator.
4. **Independent QA Subagents:** Verification in Phase 4 is performed by fresh QA/review subagents (`Q1`, `Q2`, `Q3`) that did not author the feature code.

---

## 2. Phase 1 — Backend: Drive Course Folders, Direct Resumable Upload, R2 Pre-Warming & Hardening

> **Subagent Execution (Phase 1):** Run `Subagent A` first to lock the Prisma schema/migration and DTOs, then dispatch `Subagent B1`, `Subagent B2`, and `Subagent B3` **in parallel** across isolated backend modules.

### Step 1.1 — Schema & Additive Migration (`Course.driveFolderId` + Safe Multi-Tab Leases)

1. **`backend/prisma/schema.prisma`:**
   - Add `driveFolderId String?` on `Course` (server-side folder reference; optionally return a boolean `hasDriveFolder` + safe `driveFolderUrl` to admins only, **never** to students).
   - Keep `Lesson.driveFileId` as a plain nullable `String?` without adding an SQL FK to `VideoCache` (or document/use `ignore` if needed so `prisma migrate` never emits an SQL FK that blocks creating `VIDEO` lessons before caching or evicting `VideoCache` rows).
   - Add optional `clientTabId String?` (default `'default'`) or composite uniqueness `(studentId, lessonId, clientTabId)` on `VideoLease` so closing one browser tab does not kill playback in a second open tab for the same student.
2. **Additive migration** under `backend/prisma/migrations/<timestamp>_course_drive_folder_and_tab_lease/migration.sql`:
   - `ALTER TABLE "Course" ADD COLUMN "driveFolderId" TEXT;`
   - Replace `VideoLease_studentId_lessonId_key` with `VideoLease_studentId_lessonId_tab_key` on `("studentId", "lessonId", "clientTabId")` (default `'default'` for backward compatibility).

### Step 1.2 — Expand `DriveService` (`backend/src/modules/media/drive/**`)

1. **Course Folder Resolution (`folders.ts` + `index.ts`):**
   - Add `resolveCourseFolder(ctx, courseKey, setViewerPermission?)` calling `resolveFolderPath(ctx, \`Courses/\${safeCourseKey}\`, env.GOOGLE_DRIVE_ROOT_FOLDER_ID, setViewerPermission)` so every course gets a deterministic folder under `<ROOT>/Courses/<slugOrId>`, cached in `DriveFolderCache`.
   - Add `validateDriveFolder(ctx, folderId)` (`drive.files.get` verifying `mimeType === 'application/vnd.google-apps.folder'` and `!trashed`) for admins linking an existing shared Drive folder.
2. **Folder Listing & Video Probe (`cleanup.ts` or new `browse.ts` + `index.ts`):**
   - Add `listFolderVideos(ctx, folderId, pageToken?)`: queries `drive.files.list` with `'${folderId}' in parents and mimeType contains 'video/' and trashed = false`, `supportsAllDrives: true`, `includeItemsFromAllDrives: true`, `fields: 'nextPageToken, files(id, name, mimeType, size, videoMediaMetadata(durationMillis), thumbnailLink, modifiedTime)'`, `pageSize: 50`.
   - Enhance `getFileMetadata(ctx, fileId)` (`drive/index.ts`) to also select `videoMediaMetadata(durationMillis)` so pasting a Drive link or uploading a video can auto-populate `Lesson.durationSec` (`Math.round(durationMillis / 1000)`).
3. **Resumable Upload Parameterization (`resumable.ts` + `upload.ts`):**
   - Generalize `verifyUploadedVideoFile` (`upload.ts:173`) to support `expectedFolderId?: string` (optional when admin uploads directly or links an external shared Drive file) and enforce `maxBytes` (`env.VIDEO_MAX_FILE_MB * 1024 * 1024`, default 1024 MB).
   - Add a lightweight exponential-backoff retry helper (`withDriveRetry`, max 3 attempts on HTTP `429` / `500` / `502` / `503` / `ECONNRESET`) around Drive metadata, list, folder-create, and `fileStream.ts` stream-open calls.

### Step 1.3 — Admin Learning Drive Endpoints (`backend/src/modules/learning-courses/**`)

Mount under `adminCoursesRouter` (`/admin/api/learning`, gated by `requireAdminAuth` and non-`TEACHER` role guard from Plan 1):
1. **`POST /courses/:id/drive-folder`** (and auto-provision option `createDriveFolder?: boolean` on `POST /courses`):
   - Creates/resolves `Courses/<slug>` in Drive (or validates & binds an admin-supplied `driveFolderUrl`/`driveFolderId`), stores `Course.driveFolderId`, and returns `{ driveFolderId, driveFolderUrl }`.
2. **`GET /courses/:id/drive-folder/videos`** & **`GET /drive/probe?url=...`**:
   - Lists video files inside the course's bound Drive folder (including duration, size, name, and whether already linked to a lesson in the course + R2 cache status) for 1-click bulk import.
   - `GET /drive/probe` validates a pasted Drive URL/ID via `extractDriveFileId` + `getFileMetadata` and returns `{ valid, name, mimeType, sizeBytes, durationSec }` before the admin clicks Save.
3. **`POST /courses/:id/videos/session`**, **`POST /courses/:id/videos/complete`**, and **`POST /courses/:id/videos/stream`**:
   - Reuse the exact `students/controllers/video.controller.ts` origin-validated direct-to-Drive resumable session + piped pass-through stream pattern, targeting the course's `driveFolderId` (auto-creating `Courses/<slug>` if missing).
   - `POST .../videos/complete` validates the uploaded file via `verifyUploadedVideoFile`, optionally creates or updates the `Lesson`, and returns sanitized lesson metadata (never exposing `driveFileId` to student routes).
4. **Drive Quota Exposure (`storage` admin API):**
   - Wire existing `driveService.getStorageQuota()` (`drive/quota.ts`) into `GET /admin/api/storage` (`storage.drive.quota`) so admins see Google Drive remaining space alongside the 9 GiB R2 cache bar.

### Step 1.4 — VideoCache, R2 Streaming, Pre-Warming & Eviction Fixes

1. **Idempotent Pre-Warm Endpoint (`learning-progress` + `video-cache`):**
   - Add `POST /api/student/learning/lessons/:id/prewarm` (student auth + dedicated light rate limiter, e.g., 30 req/min).
   - Verifies `assertLessonAccess(lessonId, studentId)` and `lesson.type === 'VIDEO' && lesson.driveFileId`.
   - Calls `cacheService.ensureCached(lesson.driveFileId, { prewarm: true })` **only** — does **not** create a `VideoLease`, does **not** touch `lastUrlIssuedAt`, and returns `{ status: 'READY' | 'PREPARING' | 'SKIPPED' }` (`SKIPPED` if `FEATURE_VIDEO_CACHE === false` or cache is under high pressure / `activeCopies >= VIDEO_COPY_CONCURRENCY` so live viewers always take priority over background pre-warms!).
   - Add admin endpoint `POST /admin/api/learning/courses/:id/prewarm` (and `POST /admin/api/video-cache/prewarm` for a `lessonId`) to warm a course's first N lessons or specific `VIDEO` lessons ahead of a live class.
2. **Fix `CacheService` & `CacheEvictionService` (`backend/src/modules/video-cache/`):**
   - **`cache.service.ts`:**
     - Guard `{ force: true }` in `ensureCached` (`lines 41-49`) with `if (this.activeCopyingFileIds.has(driveFileId)) return { status: 'PREPARING' };` so retrying cannot launch two concurrent `runCopy` jobs.
     - Replace `stream.pipe(hashingStream)` (`line 131`) with `stream.promises.pipeline` (or explicit bidirectional error/close destruction) so an aborted R2 `Upload` immediately closes the upstream Google Drive stream instead of leaking sockets/memory.
     - Add explicit `partSize: 5 * 1024 * 1024, queueSize: 2` to `new Upload(...)` in `r2.ts` (`~10 MB` RAM ceiling per stream instead of `~20 MB`+) to keep the 512 MB Render tier safe.
   - **`cache-eviction.service.ts`:**
     - Keep Tier 1 LRU eviction (`idleMs >= VIDEO_CACHE_IDLE_HOURS`, default 6h) first; add Tier 2 pressure fallback when `evictToFit` still lacks space (`totalBytes + neededBytes > env.VIDEO_CACHE_MAX_BYTES`), evicting LRU `READY` entries with `0` active leases and `lastUrlIssuedAt < now - VIDEO_URL_TTL_SEC * 1000` (minimum 15 min idle) so active classes never hit `CACHE_FULL` prematurely.
     - Add admin `DELETE /admin/api/video-cache/:id` (`evictById`) guarded by the same anti-race `atomicDeleteIfEvictable` transaction (refusing deletion with `409 Conflict` if active leases exist).
     - Enrich `GET /admin/api/video-cache` (`getVideoCacheStatus`) to join `lessons` (`select: { id, title, courseId, course: { select: { id, title, slug } } }`) — keeping `driveFileId` and `r2Key` omitted (`SEC-4`).
3. **Helmet CSP & R2 CORS (`backend/src/server.ts` + Cloudflare R2):**
   - Update Helmet `mediaSrc` in `backend/src/server.ts:70` from `["'self'", 'blob:']` to allow `https:` (or dynamically include `env.R2_ENDPOINT` / `https://*.r2.cloudflarestorage.com`) so same-origin web deployments do not block `<video src="https://<presigned-r2-url>">`.
   - Document and verify R2 Bucket CORS rule (`AllowedOrigins`: web portal origin(s); `AllowedMethods`: `GET`, `HEAD`; `AllowedHeaders`: `Range`; `ExposeHeaders`: `Content-Range`, `Content-Length`, `Accept-Ranges`, `ETag`) in `docs/runbooks/video-cache.md`.

### Step 1.5 — Phase 1 Subagent Ownership & Exit Gate

| Subagent | Owned Files | Deliverable & Self-Check |
|---|---|---|
| **Subagent A** *(Contract & Schema)* | `backend/prisma/schema.prisma`, `backend/prisma/migrations/*`, `backend/src/modules/learning-courses/courses.types.ts`, `learning-progress/progress.types.ts` | Additive `Course.driveFolderId` + `VideoLease.clientTabId` migration, `npx prisma validate && npx prisma generate`, frozen API DTOs. |
| **Subagent B1** *(Drive Media)* | `backend/src/modules/media/drive/{folders,resumable,upload,fileStream,quota,index}.ts` | `resolveCourseFolder`, `validateDriveFolder`, `listFolderVideos`, `durationMillis` probe, generalized `verifyUploadedVideoFile`, `withDriveRetry`. |
| **Subagent B2** *(Learning Courses & Storage)* | `backend/src/modules/learning-courses/{courses.routes,courses.controller,courses.service,courses.schemas,courses.repository}.ts`, `backend/src/modules/admin/**` (storage stats) | `POST /courses/:id/drive-folder`, `GET .../drive-folder/videos`, `GET /drive/probe`, `POST .../videos/{session,complete,stream}`, `storage.drive.quota`. |
| **Subagent B3** *(R2 Cache & Pre-Warm)* | `backend/src/modules/video-cache/*`, `backend/src/modules/learning-progress/{progress.routes,progress.controller,progress.service}.ts`, `backend/src/infrastructure/r2.ts`, `backend/src/server.ts` | `POST .../prewarm` (student + admin), `DELETE /admin/api/video-cache/:id`, `stream.promises.pipeline` + `activeCopyingFileIds` fix, Tier-2 eviction, CSP `mediaSrc`. |

---

## 3. Phase 2 — `admin-client/`: Drive Folder UI, Direct Resumable Video Upload, Drive Browser & R2 Cache Console

> **Subagent Execution (Phase 2 — runs in parallel with Phase 3):** Dispatch `Subagent F1` and `Subagent F2` **in parallel** once Phase 1 API DTOs are frozen.

### Step 2.1 — Shared Upload & Resumable Drive Client (`admin-client/src/shared/api/`)

1. Create `admin-client/src/shared/api/driveUpload.ts` (mirroring the proven `uploadDirectToDrive` + `queryResumableSessionStatus` implementation in `web/src/shared/api/upload.ts`):
   - **8 MB chunked `XMLHttpRequest` `PUT`** (`256 KB`-aligned) directly to Google Drive's `sessionUrl` with `Content-Range`, real-time `{ loaded, total, percent, speedBps, etaSec }` callback, `120s` per-chunk timeout, `3` retries with `308 Resume Incomplete` offset recovery, and `AbortSignal` cleanup (`DELETE sessionUrl`).
   - **Automatic stream fallback:** If Google Drive rejects direct browser CORS (`status === 0` / network error on chunk 0), fall back automatically to `POST /admin/api/learning/courses/:id/videos/stream` with XHR `upload.onprogress` and explicit long timeout (`timeout: 0` for streaming upload only, while setting a sensible `30_000`ms default `timeout` on standard JSON calls in `admin-client/src/shared/api/client.ts`).
2. Client-side pre-flight validation helper (`validateVideoFile`): checks extension/MIME (`mp4`, `mov`, `webm`, `mkv`), max size (`VIDEO_MAX_FILE_MB` / `1024 MB`), and reads `<video preload="metadata">` locally in the browser to extract **`durationSec`** automatically before upload even begins!

### Step 2.2 — Course Drive Folder & Direct Video Upload / Browser in LearningHub

1. **Types & API (`admin-client/src/features/learning/types.ts`, `api/index.ts`, `hooks/`):**
   - Extend `AdminCourseItem` / `AdminCourseDetail` with `driveFolderId?: string | null` and `driveFolderUrl?: string | null`.
   - Extend `AdminLessonItem` with `hasVideo?: boolean` and `cacheStatus?: 'READY' | 'COPYING' | 'FAILED' | 'UNCACHED' | null` (plus `cacheSizeMb?: number | null`).
   - Add API methods + TanStack mutations in `useAdminCourses.ts` / `useAdminLessons.ts`:
     - `createCourseDriveFolder(courseId, existingFolderUrlOrId?)`
     - `listCourseDriveVideos(courseId)`
     - `probeDriveVideo(urlOrId)`
     - `createVideoUploadSession(courseId, meta)` / `completeVideoUpload(courseId, payload)` / `streamVideoUpload(courseId, file, title, onProgress)`
     - `prewarmCourseVideos(courseId, lessonIds?)`
2. **Course Folder Card in `AdminCourseEditPage.tsx` & `CourseFormModal.tsx`:**
   - In `CourseFormModal.tsx` (Create Course): add an optional toggle **"Create dedicated Google Drive folder (`Courses/<slug>`)"** (default ON when Drive is active) or paste an existing shared Drive folder URL.
   - In `AdminCourseEditPage.tsx`: add a compact `Course Drive Folder` bar/card (`BentoCard` with `JetBrains Mono` kicker `DRIVE LECTURE VAULT`) showing folder status, **"Open in Drive"** link, **"Create / Link Folder"** action, **"Browse Drive Folder"** button, and **"Pre-warm All Videos to R2"** action.
3. **New `DriveVideoUploader.tsx` & `DriveFolderImportModal.tsx` (`admin-client/src/features/learning/components/`):**
   - **`LessonListEditor.tsx` (`type === 'VIDEO'`):** Upgrade the single text input into a 2-tab / segmented control (`MorphFilterBar`):
     - **Tab A — Upload Video to Drive:** Drag-and-drop / `<input type="file" accept="video/mp4,video/quicktime,video/webm,video/x-matroska">` zone, auto-detected duration (`durationSec`) & file size preview, GPU `scaleX` progress bar (`%`, MB/s, ETA), Pause/Cancel (`AbortController`), and auto-fill of lesson title from filename.
     - **Tab B — Paste Drive Link / Pick from Folder:** Debounced `probeDriveVideo` showing verified file name, size, duration auto-fill, and accessibility status (`✓ Accessible by service account` or clear actionable error), plus **"Pick from Course Folder"** button.
   - Fix `LessonListEditor.tsx` `handleSave` to `await` `onAddLesson`/`onEditLesson`, show inline validation/API errors, and close only on success.
   - Show per-row `hasVideo` + **R2 Cache Status pill** (`Cached · 142 MB`, `Copying...`, `Failed`, `Not cached yet`) on `VIDEO` rows in `LessonListEditor.tsx`, with a quick **"Pre-warm"** / **"Retry"** icon button (`min-h-[44px]`).
   - **`DriveFolderImportModal.tsx`:** Sibling to `PlaylistImportModal.tsx` — lists all videos in the course's Google Drive folder, marks which ones are already added to the syllabus, lets the admin multi-select new videos, auto-fills durations, and imports them in one `bulkAddLessons` call.

### Step 2.3 — Upgraded R2 Video Cache Console (`admin-client/src/features/storage/**`)

1. **Hooks & API (`storage/api/index.ts`, `hooks/useVideoCache.ts`, `storage/types.ts`):**
   - Add `search` parameter (debounced 300ms) and `refetchInterval: (query) => (query.state.data?.totals?.counts?.copying ?? 0) > 0 ? 4000 : false` so `COPYING` rows auto-update without manual `Refresh`.
   - Preserve real backend `ApiError.message` instead of swallowing it into a generic string.
   - Add `evictVideoCacheEntry(id)` (`DELETE /admin/api/video-cache/:id`) and `prewarmLesson(lessonId)` mutations, and export `VideoCacheCard` + `useVideoCache` from `features/storage/index.ts`.
2. **UI Upgrades (`VideoCacheCard.tsx` & `DriveConnectorCard.tsx`):**
   - Replace raw card wrapper/buttons with `BentoCard`, `.btn`, `.badge` (`min-h-[44px]`) and replace `style={{ width }}` + `transition-all` with GPU `transform: scaleX(...)` (`origin-left`).
   - Add search input (`Course`, `Lesson`, or `Cache ID`), display **Course Title + Lesson Title** (deep-linking to `/admin/learning/courses/:courseId/edit`), surface `failReason` inline under `FAILED` rows (accessible on mobile/touch), add **Evict** action per `READY` row (disabled with tooltip if `activeLeaseCount > 0`), and show a clear `> 85%` capacity warning banner explaining LRU auto-eviction and Drive quota (`DriveConnectorCard` shows Google Drive `usageBytes / limitBytes`).
3. **Plan-1 Design Parity Cleanup in touched Admin pages:**
   - Port `startViewTransition` + `data-theme-transitioning` to `admin-client/src/context/ThemeContext.tsx` & `index.css`.
   - Replace `font-display` below `text-3xl` with `font-ui` / `text-headline-*` in `AdminCoursesPage.tsx`, `ReportsView.tsx`, `DriveConnectorCard.tsx`, `MediaInventoryGrid.tsx`, and `AdminResourcesPage.tsx`.
   - Remove raw `after:bg-white` and emoji icons in `CourseFormModal.tsx`; update YouTube-only copy in `AdminCoursesPage.tsx:149` and `LessonListEditor.tsx:126`.

### Step 2.4 — Phase 2 Subagent Ownership & Exit Gate

| Subagent | Owned Files | Deliverable & Self-Check |
|---|---|---|
| **Subagent F1** *(Admin Drive Upload & LearningHub)* | `admin-client/src/shared/api/{client.ts,driveUpload.ts}`, `admin-client/src/features/learning/**` | 8 MB chunked direct-to-Drive uploader + stream fallback + local duration probe, `CourseFormModal` & `AdminCourseEditPage` Drive folder controls, `DriveVideoUploader.tsx`, `DriveFolderImportModal.tsx`, `LessonListEditor.tsx` R2 badges & async save fixes, Plan-1 typography cleanup. |
| **Subagent F2** *(Admin R2 Storage & Theme)* | `admin-client/src/features/storage/**`, `admin-client/src/features/learning/components/ReportsView.tsx`, `admin-client/src/features/resources/pages/AdminResourcesPage.tsx`, `admin-client/src/context/ThemeContext.tsx`, `admin-client/src/index.css` | `VideoCacheCard.tsx` course/lesson mapping, search, auto-poll on `COPYING`, inline `failReason`, per-entry Evict, GPU `scaleX` capacity bar, Drive quota in `DriveConnectorCard.tsx`, `startViewTransition` theme parity & `min-h-[44px]` touch-target pass. |

---

## 4. Phase 3 — `web/`: Next-Video R2 Pre-Warming, Player Bug Fixes & Playback Optimization

> **Subagent Execution (Phase 3 — runs in parallel with Phase 2):** Dispatch `Subagent F3` and `Subagent F4` **in parallel** (after a quick shared type update on `web/src/features/learning/types.ts` & `api/index.ts`).

### Step 3.1 — Fix Critical Playback, Lease & State Bugs (`usePlayback.ts` & `VideoLessonPlayer.tsx`)

1. **Fix Mid-Playback Reset Bug (`VideoLessonPlayer.tsx:108-128`):**
   - Split lesson-change initialization (keyed **strictly** on `[lessonId]`) from metadata fallback (`durationSec`), so 10s `progressMutation` updates to `initialSeconds` / `maxPositionSec` never reset `hasInitializedTimeRef`, `currentTime`, `isEnded`, or `videoError` mid-playback.
   - Fix resume position & completion calculation (`lines 87, 119, 140`): resume at `initialSeconds` (reset to `0` when already completed or near end >= 95%), and track actual watched progression rather than letting a single forward scrub to 90% prematurely mark `secondsWatched` complete.
2. **Tab-Safe Leases, Background Recovery & `429` Backoff (`usePlayback.ts`):**
   - Generate a per-tab `clientTabId` (`sessionStorage` / `crypto.randomUUID()`), send it on `playback`, `heartbeat`, and `release` so closing one tab never drops another tab's lease.
   - Add a `document.visibilitychange` listener: when returning to the foreground, if `Date.now() >= new Date(expiresAt).getTime() - 35_000`, immediately trigger `doHeartbeat(lessonId)`.
   - If `doHeartbeat` receives `404` (`Active playback lease not found` after mobile sleep), automatically call `requestPlayback(lessonId)` to transparently re-acquire a lease + fresh R2 URL instead of failing silently.
   - Handle `429` (`RATE_LIMITED` / `TOO_MANY_REQUESTS`) by reading `Retry-After` (or exponential backoff `3s -> 6s -> 12s`) with jitter and a bounded poll retry limit (`maxPreparingWaitMs`, e.g., 3 minutes, showing a clear timeout/retry card instead of spinning forever).
   - **Fix `sendBeacon` Auth & Duplicate Unload Calls:** Append `?token=${encodeURIComponent(token)}` (when `localStorage.getItem('student_token')` exists) to both `usePlayback.ts` release beacon and `VideoLessonPlayer.tsx` / `YouTubePlayer.tsx` progress beacons. Deduplicate `pagehide` / `beforeunload` / unmount with a `releasedRef` per active playback session so unload fires **at most once**, and avoid firing an unawaited `DELETE` alongside `sendBeacon` during normal route changes (use normal `DELETE` on React unmount and `sendBeacon` only on `pagehide`).
3. **Seamless URL Swap (`VideoLessonPlayer.tsx:201-255`):**
   - Capture `{ time: video.currentTime, wasPlaying: !video.paused && !video.ended, rate: video.playbackRate }` **before** applying the new `url` (via a `displayUrl` state updated imperatively or checked in render/ref before DOM `src` mutates).
   - Restore `video.playbackRate = rate` and `video.currentTime = time` inside `canPlay` (with `loadedMetadata` fallback), only clearing `swapStateRef` after seeking succeeds so iOS Safari does not lose position or playback speed.

### Step 3.2 — Safe Next-Video R2 Pre-Warming (`LessonPlayerPage.tsx` & `learningApi`)

1. **API & Hook (`web/src/features/learning/api/index.ts`, `types.ts`, `hooks/useNextLessonPrewarm.ts`):**
   - Add `learningApi.prewarmLesson(lessonId)` → `POST /student/learning/lessons/${lessonId}/prewarm`.
   - New hook `useNextLessonPrewarm({ currentLesson, nextLessonType, currentTime, durationSec, isEnded })`:
     - Triggers **at most once** per `(currentLesson.id, nextLessonId)` (tracked in a `Set` ref) when:
       - `nextLessonType === 'VIDEO'` (resolved from `courseData?.course?.lessons` or prefetched `['learning', 'lesson', nextLessonId]` where `hasVideo` is true), **AND**
       - Either `durationSec > 0 && currentTime / durationSec >= 0.75` (or `durationSec - currentTime <= 90`), OR `isEnded` is true.
     - Fire-and-forget (`void prewarmLesson(...)`), silently ignoring errors so pre-warming never disrupts current playback.
   - **No hidden `<video>` byte pre-downloading:** Only warms Drive → R2 on the backend; the browser does **not** fetch presigned R2 video bytes until the student navigates to the next lesson (preserving student mobile data and avoiding premature `VideoLease` / `lastUrlIssuedAt` creation).
2. **Stop Unnecessary Transcript Requests & Add Player Route Prefetch:**
   - In `LessonPlayerPage.tsx`: gate `useLessonTranscriptQuery` and `nextLessonId` transcript prefetch strictly on `lesson.type === 'YOUTUBE'` (and `nextLessonSummary?.type === 'YOUTUBE'`).
   - Register dynamic chunk loaders in `web/src/router/routePrefetch.ts` for `/learning/courses/:slugOrId` and `/learning/lessons/:id` (`CourseDetailPage` / `LessonPlayerPage`), plus hover prefetch on `CourseCard` / `LessonSidebar` items.

### Step 3.3 — Player UX, Scrubbing & Design Parity (`VideoLessonPlayer.tsx`)

1. **Drag-on-Release Seek Bar + Hover Preview:** Port the pointer-capture drag-on-release scrub model from `YouTubePlayer.tsx:369-465` into `VideoLessonPlayer.tsx` so scrubbing updates the visual thumb smoothly and sets `video.currentTime` **once on pointer release**, preventing R2 `Range` request storms and decoder stalls.
2. **Normalize Controls & `PREPARING` UX:**
   - Align skip step (`±10s` or matching `useLessonShortcuts.ts` `±5s` consistently across both players), use `useReducedMotion()` (`web/src/shared/hooks/useReducedMotion.ts`) instead of one-shot `useMemo`, and replace `<motion.div layout>` around the video player in `LessonPlayerPage.tsx` with non-FLIP spacing/opacity transitions so toggling theater mode doesn't distort the video frame.
   - Upgrade `VideoLessonPlayer`'s `PREPARING` state to show an elapsed timer + reassuring status message (`"Preparing lecture stream from vault…"` -> `"Still syncing large video to edge cache…"` after 15s, with a manual `Retry` / `Next lesson` escape hatch after timeout).
   - Hide the redundant `"Mark as Completed"` button in `LessonNavigator.tsx` for `VIDEO` lessons if auto-complete at 90% is active (or keep it clearly labeled `"Complete early"`), and normalize container max-widths (`max-w-7xl` / `max-w-canvas`) and typography tokens (`font-ui`, `font-mono`, `text-headline-*`) across `CourseDetailPage.tsx` and `LearningHomePage.tsx`.

### Step 3.4 — Phase 3 Subagent Ownership & Exit Gate

| Subagent | Owned Files | Deliverable & Self-Check |
|---|---|---|
| **Subagent F3** *(Playback Lifecycle & Pre-Warm)* | `web/src/features/learning/{types.ts,api/index.ts}`, `web/src/features/learning/hooks/{usePlayback.ts,useNextLessonPrewarm.ts,useLesson.ts}`, `web/src/router/routePrefetch.ts` | Per-tab `clientTabId` lease handling, `visibilitychange` + `404` re-acquire, `429 Retry-After` backoff, `?token=` on `sendBeacon`, `useNextLessonPrewarm` (single-shot at >= 75% for `VIDEO` next lessons), dynamic player route chunk prefetch. |
| **Subagent F4** *(Video Player & Scrub UX)* | `web/src/features/learning/components/{VideoLessonPlayer.tsx,YouTubePlayer.tsx,LessonNavigator.tsx}`, `web/src/features/learning/pages/{LessonPlayerPage.tsx,CourseDetailPage.tsx,LearningHomePage.tsx}` | Fix `[lessonId]` mid-playback reset bug, `displayUrl` pre-DOM URL swap preserving `currentTime` + `playbackRate`, drag-on-release scrub bar, `useReducedMotion()`, stop non-YouTube transcript calls, `PREPARING` timer/fallback UX, `YouTubePlayer` `sendBeacon` `?token=` fix. |

---

## 5. Phase 4 — Verification, Infrastructure & Load Checklist

> **Subagent Execution (Phase 4):** Run `Subagent Q1`, `Subagent Q2`, and `Subagent Q3` **in parallel** after Phases 1–3 merge into the working branch. No feature author may self-certify final QA.

### Step 4.1 — Infrastructure & Environment Checklist

| Item | Target Setting | Verification |
|---|---|---|
| `FEATURE_VIDEO_CACHE` | `true` in production backend env | Boot succeeds with zero missing `R2_*` errors |
| `VIDEO_CACHE_MAX_BYTES` | `9663676416` (9 GiB default) or up to `10200547328` (9.5 GiB) | Leaves safe buffer below 10 GB R2 free limit |
| R2 Bucket CORS | `GET`, `HEAD`, `AllowHeaders: Range`, `ExposeHeaders: Content-Range, Content-Length, Accept-Ranges, ETag` | Seeking (`206 Partial Content`) works in Chrome, Firefox, and iOS Safari |
| Helmet CSP (`server.ts`) | `mediaSrc` allows R2 presigned URL origin | Same-origin web deploy plays `<video src="https://...">` without CSP violations |
| Cron Eviction | `.github/workflows/video-cache-evict.yml` (`INTERNAL_SYNC_SECRET`, `BACKEND_URL`) | Runs every 15 min, returns `{ success: true, evictedCount, freedBytes }` |
| Google Drive Folder | Service account / OAuth root `GOOGLE_DRIVE_ROOT_FOLDER_ID` | `Courses/<slug>` auto-created; resumable browser `PUT` works (or `stream` fallback succeeds) |

### Step 4.2 — Automated & End-to-End Tests

1. **Backend Tests (`backend/tests/`):**
   - Course Drive folder creation (`POST /courses/:id/drive-folder`), Drive folder video listing, and `drive/probe`.
   - Admin resumable upload session + `complete` verification + piped `stream` fallback (asserting < 20 MB heap growth).
   - `POST /lessons/:id/prewarm`: creates `VideoCache` entry once without creating `VideoLease` or updating `lastUrlIssuedAt`; skips when `activeCopies >= VIDEO_COPY_CONCURRENCY`.
   - Concurrent `retryFailedCopy` (`force: true`) does not double-run `runCopy`; Tier 2 eviction frees space under pressure without touching active leases; `DELETE /admin/api/video-cache/:id` blocks with `409` when `leases > 0`.
2. **Admin Client Tests (`admin-client/src/features/`):**
   - `LessonListEditor`: Drive link probe feedback, upload progress/cancel, async save error handling, R2 status badges.
   - `DriveFolderImportModal`: multi-select bulk import skipping already-linked videos.
   - `VideoCacheCard`: search query, auto-poll when `copying > 0`, inline `failReason`, per-entry Evict disabled when `activeLeaseCount > 0`.
3. **Web Client Tests (`web/src/features/learning/`):**
   - `VideoLessonPlayer` + `usePlayback`: progress save does **not** reset playback time/state; `404` heartbeat triggers lease re-acquisition; `429` backs off via `Retry-After`; `sendBeacon` appends `?token=`; URL swap preserves `currentTime` and `playbackRate`; `useNextLessonPrewarm` fires once at >= 75% only for `VIDEO` next lessons.

### Step 4.3 — Phase 4 Subagent Verification Matrix

| Subagent | Verification Scope | Required Commands / Checks |
|---|---|---|
| **Subagent Q1** *(Backend QA & Security)* | `backend/` unit + integration suites, `SEC-4` audit, memory check | `npm --prefix backend test`, verify zero `driveFileId`/`r2Key` leaks in student/admin responses, verify stream fallback memory < 20 MB delta, verify R2 CSP & CORS docs. |
| **Subagent Q2** *(Frontend QA & Design Tokens)* | `admin-client/` + `web/` Vitest suites, TypeScript, build, contrast & tokens | `npm --prefix admin-client test`, `npm --prefix web test`, `tsc --noEmit`, `npm run tokens:check`, `npm run check:contrast` (Light + Dark modes, mobile `375px` & desktop). |
| **Subagent Q3** *(Independent Code Reviewer)* | Full diff across `backend/`, `admin-client/`, `web/`, `docs/` | Verify clean helper reuse (no duplicate upload/retry code), Plan-1 parity, `min-h-[44px]` targets, no regressions in `YouTubePlayer` or student intro upload. |

---

## 6. Execution Summary (Subagent Waves)

| Phase | Wave & Subagents | Scope | Primary Files |
|---|---|---|---|
| **Phase 1** | Wave 1 (`A`) → Wave 2 (`B1`, `B2`, `B3` parallel) | Backend Drive folders, admin resumable upload, `prewarm` endpoint, `CacheService` / Tier-2 eviction & CSP fixes | `backend/prisma/schema.prisma`, `drive/{folders,resumable,upload,index,quota}.ts`, `learning-courses/*`, `learning-progress/*`, `video-cache/*`, `r2.ts`, `server.ts` |
| **Phase 2** | Wave 3 (`F1`, `F2` parallel with Phase 3) | Admin chunked Drive uploader, course folder & Drive picker UI, R2 cache console & Plan-1 token parity | `admin-client/src/shared/api/driveUpload.ts`, `features/learning/{api,types,hooks,components,pages}/*`, `features/storage/*`, `context/ThemeContext.tsx` |
| **Phase 3** | Wave 3 (`F3`, `F4` parallel with Phase 2) | Student `usePlayback` & `VideoLessonPlayer` bug fixes, next-video R2 pre-warming, drag-on-release scrub & UX polish | `web/src/features/learning/{api,types,hooks,components,pages}/*`, `web/src/router/routePrefetch.ts`, `YouTubePlayer.tsx` |
| **Phase 4** | Wave 4 (`Q1`, `Q2`, `Q3` parallel) | R2 CORS/CSP verification, backend + frontend Vitest/Jest suites, token/contrast checks & independent code review | `.github/workflows/video-cache-evict.yml`, `docs/runbooks/video-cache.md`, `backend/tests/*`, `admin-client/**`, `web/**` |

Say **"start Plan 2 with subagents"** (or **"start Phase 1"**) to launch Wave 1 & Wave 2 subagents!
