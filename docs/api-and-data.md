# API and data contracts

This describes the HTTP surface mounted by `backend/src/server.ts`. Route files under `backend/src/modules/**/*.routes.ts` (and `routes.ts`) are authoritative; several routers register aliases (arrays of paths) and admin portal routers are mounted at two bases for existing clients.

## Bases and health

| Base | Audience | Notes |
|---|---|---|
| `/api` | Public site | Metadata, legacy submission, published events and media. |
| `/api/public/students`, `/api/public/videos` | Public site | Published directory, index, random spotlight, skills, profiles, and approved video playback. |
| `/api/student`, `/api/student/learning` | Signed-in students | Profile, portfolio, integrations, search, resume builder, learning, interactions. Learning routes require `FEATURE_LEARNINGHUB`. |
| `/admin`, `/admin/api`, `/admin/api/portal` | Admins & teachers | Session endpoints, management/review APIs, and the built admin SPA. |
| `/api/internal` | Trusted schedulers | `INTERNAL_SYNC_SECRET`-protected sync and eviction ticks. |
| `/health`, `/ready` | Platforms | Liveness and cached DB+Drive readiness. |

## Endpoint map

### Public

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/branches`, `/api/sections`, `/api/years` | Directory filter metadata. |
| POST | `/api/submissions` | Legacy application submission with upload validation and rate limit. |
| GET | `/api/public/events`, `/api/public/events/:id` | Open/closed public events (excludes internal event) and event detail. |
| GET | `/api/media/thumbnail/:type/:id`, `/api/public/media/thumbnail/:type/:id` | Thumbnail variants (`ETag` via SHA-256 `buildMediaVersionToken`). |
| GET | `/api/public/media/:type/:fileId` | Stream approved/public media (`certificate`, `achievement`, `resume`, `photo`, `video`) with `SAFE_INLINE_MIMES` + `nosniff`. |
| GET | `/api/public/students/`, `/api/public/students/index`, `/api/public/students/random`, `/api/public/students/skills`, `/api/public/students/events`, `/api/public/students/:rollNo`, `/api/public/students/:rollNo/resume` | Published directory, compact ETag-cached index, homepage random spotlight/strip (years 2–3), skills, events, profile, resume redirect. |
| GET | `/api/public/videos/`, `/api/public/videos/featured`, `/api/public/videos/stream/:id` | Approved/public intro-video list, featured list, and playback stream. |

### Student

| Base | Representative endpoints |
|---|---|
| `/api/student` | `GET /google/authorize`, `GET /google/callback`, `POST /logout`, `GET /me`, `GET /dashboard` |
| `/api/student` | `GET /onboarding`, `PATCH /onboarding/progress`, `POST /onboarding/apply-draft`, `POST /onboarding/complete`, `POST /onboarding/dismiss`, `POST /onboarding/resume-extract` |
| `/api/student` | `POST|DELETE /submission`, `PATCH /submission/video-visibility`, `POST /submission/media/video-ticket`, `GET /submission/media/video` (`requireStudentVideoAccess`), `POST /submission/video-session`, `POST /submission/video-complete`, `POST /submission/video-stream` |
| `/api/student` | `GET|POST|DELETE /resume`, `GET /resume/media` (owner-preview) |
| `/api/student/profile` | `GET|PUT /`, `GET /photo/media` (owner-preview), `POST|DELETE /photo`, `GET|PUT /skills`, `POST /change-request`, `GET /change-requests` |
| `/api/student/portfolio` | `GET /`, `/projects`, `/achievements`, `/certificates`; `GET /achievements/:id/media`, `GET /certificates/:id/media` (owner-preview); project (`teamId` linking), achievement, certificate POST/PUT/PATCH/DELETE in `portfolio.routes.ts`. |
| `/api/student/resume` | Resume Builder: `GET /prefill`, `GET /draft`, `GET /draft/:step`, `POST /draft`, `POST /jobs`, `GET /jobs/:id`, `GET /jobs/:id/download`, `POST /jobs/:id/adopt`, `POST /jobs/:id/discard`. |
| `/api/student/search` | `GET /` (portal-wide search; `searchRateLimiter` 60 req/min). |
| `/api/student/github` | `GET /callback`, `GET /`, `/summary`, `/repos/:id/readme`; `POST /connect`, `/sync`, `/reminder/snooze`; `PUT /showcase`, `/skills/showcase`, `/skills`; `DELETE /`. |
| `/api/student/codechef` | `GET /status`, `/details`; `POST /connect`, `/sync`; `PUT /visibility`; `DELETE /`. Requires `FEATURE_CODECHEF`. |
| `/api/student/leetcode` | `GET /me`, `GET /leaderboard?limit=50`, `GET /profile/:username`. Cached GraphQL lookup. |
| `/api/student/events` | `GET /`, `GET /:id`, `POST /:id/register`. |
| `/api/student/resources` | `GET /`, `GET /semesters`. |
| `/api/student/learning` | `GET /home`, `/my-learning`, `/lessons/:id`, `/courses`, `/courses/:slugOrId`, `/quizzes/:quizId`, `/quizzes/:quizId/attempts`, `/lessons/:id/transcript`; `POST /lessons/:id/progress`, `/lessons/:id/prewarm`, `/lessons/:id/playback`, `/lessons/:id/playback/heartbeat`, `/lessons/:id/playback/release` (`keepalive`), `/courses/:id/enroll`, `/quizzes/:quizId/start`, `/quizzes/:quizId/submit`; `DELETE /lessons/:id/playback`. Route arrays add shorter aliases. |
| `/api/student` (interactions) | Voting: `GET /voting`, `/voting/:id`, `POST /voting/:id/vote`, `/voting/vote`. Notifications: `GET /notifications`, `POST|PATCH /notifications/read-all`, `PATCH /notifications/:id/read`, `DELETE /notifications/query`, `/notifications/:id`. Announcements: `GET /announcements/:id`. Registrations/teams: `GET /registrations`, `/registrations/all`, `/registrations/:id`, `PATCH /registrations/:id/team`, `POST /registrations/:id/cancel`; standalone & event teams: `GET|POST /teams`, `PATCH|DELETE /teams/:id`, `POST /teams/:id/leave`, `DELETE /teams/:id/members/:studentId`, `POST /teams/:id/invite`, `GET /team-invitations`, `POST /team-invitations/:id/{accept,decline}`. |

### Internal

| Method | Path | Guard |
|---|---|---|
| POST | `/api/internal/github-sync-tick` | `INTERNAL_SYNC_SECRET` via `x-internal-secret` or Bearer. |
| POST | `/api/internal/codechef-sync-tick` | Same internal secret. |
| POST | `/api/internal/video-cache/evict` | Same internal secret; called by the GitHub Actions eviction workflow. |

### Admin & Teacher

All `/admin/api*` routes require `requireAdminAuth`. Scoped `TEACHER` accounts can access reviewer reads and moderation actions (`/stats`, `/submissions` list/detail/media/rating/review/status/request-video, `/students` roster/index/detail, `/moderation` queues/review/visibility/request-changes/approve/reject/hide); all other admin routes enforce `requireFullAdmin` or `requireSuperAdmin`.

| Base | Representative endpoints & RBAC |
|---|---|
| `/admin` | `POST /login`, `POST /logout`, `GET /me` (returns `role` + `roleAssignments`). |
| `/admin/api` | `GET /stats` (reviewer+); `GET /activity-logs`, `/activity-logs/export`, `/storage`, `POST /storage/clear-cache`, `/storage/ensure-viewer-permissions` (`requireFullAdmin`). |
| `/admin/api` | Submissions: `GET /submissions`, `/:id`, `/:id/media/:fileKey`, `PATCH /:id/{rating,review,status}`, `POST /:id/request-video` (reviewer+); `GET /submissions/export`, `GET /export/excel`, `DELETE /:id/video`, `DELETE /:id` (`requireFullAdmin`). |
| `/admin/api` | Roster & Moderation: `GET /students`, `/students/index`, `/moderation*`, `PATCH /moderation/:type/:id`, `PATCH /moderation/:type/:id/visibility`, `POST /moderation/:type/:id/request-changes` (reviewer+); `GET /students/export`, `DELETE /moderation/:type/:id` (`requireFullAdmin`). |
| `/admin/api` | Events, Voting, Announcements, Email (`requireFullAdmin`): `GET|POST|PATCH|DELETE` under `/events`, `/registrations`, `/teams`, `/voting`, `/announcements`, `/email/*`. |
| `/admin/api`, `/admin/api/portal` | Portal (`requireFullAdmin`, except `GET /students/:id` and `/moderation/:type/:id/{approve,reject,hide}` which allow `TEACHER`): student item actions, status/feature toggles, announcements, analytics, portal events, GitHub overview/logs/projects/resync, settings/roles/admins reads. `POST|PUT|DELETE` on `/roles*` and `/admins*` require `requireSuperAdmin`. |
| `/admin/api/learning` | `requireFullAdmin` (gated by `FEATURE_LEARNINGHUB`): course CRUD, Drive folder binding & video upload (`/courses/:id/drive-folder*`, `/courses/:id/videos/{session,complete,stream}`), `/courses/:id/prewarm`, lesson/quiz CRUD, and reports. |
| `/admin/api/resources` | `requireFullAdmin`: resource list/create/update/delete. |
| `/admin/api/resume` | `requireFullAdmin`: `GET /jobs` (read-only resume generation jobs). |
| `/admin/api/codechef` | `requireFullAdmin` (gated by `FEATURE_CODECHEF`): student lists, leaderboard, stats, export, detail, resync, verify, unlink. |
| `/admin/api/leetcode` | `requireAdminAuth`: `GET /leaderboard?limit=100`, `GET /students/:studentId`, `POST /students/:studentId/resync`. |
| `/admin/api` and `/api/admin` | `requireFullAdmin`: `GET /video-cache`, `POST /video-cache/prewarm`, `POST /video-cache/purge-idle`, `POST /video-cache/:id/retry`, `DELETE /video-cache/:id`. |
| `/admin/api/academic-year` | `requireFullAdmin`: `POST /promote`. |

## Response conventions

- **Errors:** `errorHandler` is the only HTTP error translator. Error JSON contains `error`, `message`, optional `details`, optional `source`/extra fields, and always `requestId`. Prisma `P2002`/`P2003` map to 409, `P2025` to 404, connection/pool errors to 503 with `Retry-After`, JWT failures to 401, Multer/`UploadValidationError` failures to 400, unknown failures to a production-safe 500.
- **Correlation:** `requestIdMiddleware` accepts `x-request-id` or generates `req_<hex>`, echoes `X-Request-Id`, and attaches the same ID to logs and error payloads.
- **Pagination:** paginated reads accept `page` and `limit`. Shapes vary across modules (`total`/`totalPages` vs `pagination.total`). Clients read each endpoint's own DTO.
- **Caching:** public read endpoints use deliberate `Cache-Control` values alongside in-memory `TtlCache.wrap` single-flight deduplication and `ETag` / `If-None-Match` (`studentIndexCache`, media streams); admin/personal data and owner-preview media (`private, no-store`) are non-cacheable by design. Built assets under `/assets` are hashed and immutable; HTML shells are `no-cache`.
- **DTOs and storage:** repositories use explicit `select` projections. All public and student DTOs strip raw Drive IDs (`driveFileId`, `photoDriveId`, `proofDriveId`, `fileDriveId`) and R2 keys, serving app-owned `/api/public/media/*` (with SHA-256 `?v=` version tokens), `/api/public/videos/stream/:id`, and `/api/student/.../media` URLs.
- **Validation:** module schemas validate inputs and external URLs (`assertSafeLink`), and file uploads pass through `ValidationService` magic-byte and Sharp decoder checks.
- **Compatibility:** API changes are additive within a release. Backend deploys before web; removals follow the expand/switch/contract sequence in [operations](operations.md).
