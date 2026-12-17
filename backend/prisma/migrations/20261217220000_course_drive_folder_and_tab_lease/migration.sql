-- Additive migration: Add Course.driveFolderId and tab-scoped VideoLease.clientTabId.
-- Note: Intentionally does NOT add an SQL foreign key on Lesson.driveFileId -> VideoCache.driveFileId,
-- because VIDEO lessons exist prior to caching and survive VideoCache eviction.

-- 1. Add server-side Google Drive folder ID on Course (admin-only, never exposed to students)
ALTER TABLE "Course" ADD COLUMN "driveFolderId" TEXT;

-- 2. Scope VideoLease uniqueness per browser tab so closing one tab does not drop another tab's lease
ALTER TABLE "VideoLease" ADD COLUMN "clientTabId" TEXT NOT NULL DEFAULT 'default';
DROP INDEX IF EXISTS "VideoLease_studentId_lessonId_key";
CREATE UNIQUE INDEX "VideoLease_studentId_lessonId_clientTabId_key" ON "VideoLease"("studentId", "lessonId", "clientTabId");
