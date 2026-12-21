-- Audit query performance indexes (safe / idempotent)
-- Matches @@index declarations in backend/prisma/schema.prisma

CREATE INDEX IF NOT EXISTS "Achievement_proofDriveId_idx" ON "Achievement"("proofDriveId");
CREATE INDEX IF NOT EXISTS "Certificate_fileDriveId_idx" ON "Certificate"("fileDriveId");
CREATE INDEX IF NOT EXISTS "IntroVideo_driveFileId_idx" ON "IntroVideo"("driveFileId");
CREATE INDEX IF NOT EXISTS "Resume_driveFileId_idx" ON "Resume"("driveFileId");

CREATE INDEX IF NOT EXISTS "Notification_type_actionUrl_idx" ON "Notification"("type", "actionUrl");
CREATE INDEX IF NOT EXISTS "Notification_studentId_type_actionUrl_idx" ON "Notification"("studentId", "type", "actionUrl");

CREATE INDEX IF NOT EXISTS "EmailAutomation_trigger_status_idx" ON "EmailAutomation"("trigger", "status");

CREATE INDEX IF NOT EXISTS "Course_status_featured_updatedAt_idx" ON "Course"("status", "featured", "updatedAt");
CREATE INDEX IF NOT EXISTS "Course_status_category_createdAt_idx" ON "Course"("status", "category", "createdAt");

CREATE INDEX IF NOT EXISTS "Enrollment_lastAccessedAt_idx" ON "Enrollment"("lastAccessedAt");

CREATE INDEX IF NOT EXISTS "Quiz_dueAt_idx" ON "Quiz"("dueAt");

CREATE INDEX IF NOT EXISTS "LeetCodeAccount_totalSolved_contestRating_idx" ON "LeetCodeAccount"("totalSolved" DESC, "contestRating" DESC);
