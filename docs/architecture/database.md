# Database architecture

Authoritative source: `backend/prisma/schema.prisma`. Migrations live in `backend/prisma/migrations/` and are immutable once merged.

## Connections

| Setting | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | Runtime application | Pooled connection string; consumed by the single Prisma client in `backend/src/infrastructure/prisma.ts`. |
| `DIRECT_URL` | Prisma migrations and CLI scripts | Falls back to `DATABASE_URL` when unset. |
| `DB_CONNECTION_LIMIT` | Prisma client | Default `5`. |
| `SLOW_QUERY_THRESHOLD_MS` | Prisma timing logs | Default `500`; legacy alias `PRISMA_SLOW_QUERY_THRESHOLD_MS`. |

Prisma uses `previewFeatures = ["relationJoins"]`. `server.ts` serializes `BigInt` as a decimal string in JSON responses so byte counts (`VideoCache.sizeBytes`, `GithubStudentSkill.totalBytes`, etc.) remain usable by clients. `infrastructure/prisma.ts` emits model write events through `infrastructure/prismaMutationHook.ts` (`notifyModelMutation`) to invalidate in-memory `TtlCache` instances.

## Schema domains

The schema defines **61 models** (and **41 enums**, **35 migrations**). Groups by responsibility:

| Domain | Models | Key schema notes |
|---|---|---|
| Core portal & onboarding | `Event`, `Submission`, `AdminUser`, `Student`, `StudentProfile`, `Skill`, `StudentSkill`, `SkillRequest`, `EmailLog`, `ActivityLog`, `DriveFolderCache` | `Student` tracks `semester`, `status` (`StudentStatus`), and Guided Intro Studio state (`onboardingStatus`, `onboardingStep`, `focusIntent`). `EmailLog` includes optional `resumeJobId` and `EmailTemplateType.RESUME`. |
| Student portfolio & resume builder | `Project`, `Achievement`, `AchievementCategory`, `Certificate`, `IntroVideo`, `Resume`, `ResumeDraft`, `ResumeJob`, `ChangeRequest` | `Project` supports optional `githubRepoId` and `teamId` links (`onDelete: SetNull`). `ResumeDraft` stores autosaved steps (`@@unique([studentId, step])`). `ResumeJob` queues LaTeX PDF renders (`ResumeJobStatus`: `QUEUED`, `RENDERING`, `DONE`, `FAILED`, `DISCARDED`, `@@index([status, retryAt])`). |
| Events, teams, and voting | `RegistrationFormField`, `EventRegistration`, `RegistrationAnswer`, `Team`, `TeamMember`, `TeamInvitation`, `VotingCampaign`, `VotingCandidate`, `Vote` | `Team.eventId` is nullable (`onDelete: SetNull`) with `minMembers`/`maxMembers` (`2`–`6` defaults) and a `projects` relation, supporting both standalone and event-linked teams. |
| Communication and RBAC | `Notification`, `Announcement`, `EmailTemplate`, `EmailAutomation`, `EmailAutomationRun`, `Role`, `RolePermission`, `RoleAssignment`, `PortalSettings` | `AdminRole` includes `SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, and `TEACHER`. `PortalModule` includes `LEARNING` and `RESOURCES`. |
| Integrations | `GithubAccount`, `GithubRepo`, `SkillSourceMap`, `GithubStudentSkill`, `GithubSyncLog`, `GithubOAuthState`, `CodeChefAccount`, `CodeChefProfileData`, `CodeChefSyncLog`, `LeetCodeAccount`, `LeetCodeProfileData` | `GithubRepo` enforces `@@unique([studentId, githubRepoId])` and `@@unique([studentId, showcaseRank])`; `GithubOAuthState` stores PKCE `codeVerifier` and `returnTo`. `CodeChefAccount` indexes `currentRating`, `[verified, currentRating]`, and `[status, lastSyncedAt]`. `LeetCodeAccount` / `LeetCodeProfileData` cache LeetCode GraphQL profiles for students and leaderboards. |
| LearningHub | `Course`, `Lesson`, `CourseTarget`, `Enrollment`, `LessonProgress`, `Quiz`, `QuizQuestion`, `QuizOption`, `QuizAttempt`, `Resource` | `Course` holds server-only `driveFolderId`; `Lesson` supports `YOUTUBE`, `LINK`, `NOTES`, `QUIZ`, `VIDEO` (referencing `VideoCache` via `driveFileId`); `Resource` maps to `"resources"`. |
| Video cache | `VideoCache`, `VideoLease` | `VideoCache` enforces unique `driveFileId` and `r2Key` (`VideoCacheStatus`: `COPYING`, `READY`, `FAILED`). `VideoLease` enforces the tab-scoped composite key `@@unique([studentId, lessonId, clientTabId])` and indexes `cacheId` and `expiresAt`. |

Public visibility is represented by explicit fields such as `isPublic` and `status` (`ContentStatus`), and is enforced in repository queries.

## Query conventions

- All Prisma access is inside repository files (and the resume worker queue helpers in `modules/resume/repository.ts`). Controllers and services do not call `prisma.*`.
- Repository queries use explicit `select` projections, especially for wide tables and media rows. Binary thumbnail columns (`Bytes?`) and raw storage identifiers (`driveFileId`, `driveFolderId`, `r2Key`) are excluded from client list responses.
- Uniqueness and integrity live in the schema: e.g., `@@unique([eventId, rollNo, year, branch, section])` on `Submission`, `@@unique([profileId, skillId])` on `StudentSkill`, `@@unique([studentId, lessonId, clientTabId])` on `VideoLease`, and `@@unique([studentId, step])` on `ResumeDraft`.
- Multi-step writes and lock-safe claims belong in `prisma.$transaction` (e.g. `VideoCache` claim/eviction and `ResumeJob` `SELECT ... FOR UPDATE SKIP LOCKED` claiming).

## Retention

`backend/src/modules/admin/services/retention.service.ts` defines the cleanup policy used by the daily job:

| Data | Default retention |
|---|---|
| Read notifications | 60 days (`retention.notifications.readDays`) |
| All notifications | 180 days (`retention.notifications.allDays`) |
| Activity logs | 90 days (`retention.activityLog.days`) |
| GitHub sync logs | 60 days (`retention.githubSyncLog.days`) |
| Email logs | 60 days (`retention.emailLog.days`) |

Defaults may be overridden by `PortalSettings`. Cleanup runs in batches of 1000 with a 50 ms pause, enforces a 14-day minimum, and runs daily at `30 3 * * *` in `Asia/Kolkata` via `backend/src/jobs/retentionJob.ts`.

## Migration rules

Migrations run during the backend build (`prebuild` calls `backend/scripts/migrate-if-configured.js`), so for a short time old code runs against the new schema. Use the expand/switch/contract sequence:

1. **Expand (release N):** additive only — nullable/defaulted columns, new tables, new indexes. Code must still work when the new column is empty.
2. **Switch (release N+1):** code reads and writes the new field and backfills if needed.
3. **Contract (release N+2):** only now drop or rename the old field. Take a manual backup and record the time in the PR.

CI enforces migration safety through `tools/check-migrations.mjs`: merged migrations may not be edited or deleted; `CONCURRENTLY` is forbidden inside Prisma's transaction; destructive or locking statements require `-- migration-safety: reviewed (<reason>)` in the same file. Fix a failed migration forward with a new migration; never hand-edit the applied ledger. See [operations](../operations.md).

## Review items left in place

- `AchievementCategory`, `requiresProof`, and `requiresReview` remain in `schema.prisma` with minimal/no active enforcement; removing them requires a human-owned migration.
- No Prisma command, migration application, seed, or roster import was run while updating this document.
