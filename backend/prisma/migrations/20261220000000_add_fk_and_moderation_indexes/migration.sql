-- Additive expand-only indexes for missing foreign-key indexes and hot admin
-- moderation / registration list queries identified in the 400-student Postgres 17.6
-- benchmark. No CONCURRENTLY (Prisma wraps migrations in a transaction).

-- Missing foreign-key indexes (prevent sequential scans on parent deletes/joins)
CREATE INDEX IF NOT EXISTS "CourseTarget_studentId_idx" ON "CourseTarget"("studentId");
CREATE INDEX IF NOT EXISTS "EmailAutomation_templateId_idx" ON "EmailAutomation"("templateId");
CREATE INDEX IF NOT EXISTS "Lesson_driveFileId_idx" ON "Lesson"("driveFileId");
CREATE INDEX IF NOT EXISTS "LessonProgress_lessonId_idx" ON "LessonProgress"("lessonId");
CREATE INDEX IF NOT EXISTS "QuizAttempt_studentId_idx" ON "QuizAttempt"("studentId");
CREATE INDEX IF NOT EXISTS "RegistrationAnswer_fieldId_idx" ON "RegistrationAnswer"("fieldId");

-- Admin moderation queue filtering (WHERE status = ... ORDER BY submittedAt/createdAt DESC)
CREATE INDEX IF NOT EXISTS "IntroVideo_status_submittedAt_idx" ON "IntroVideo"("status", "submittedAt");
CREATE INDEX IF NOT EXISTS "Resume_status_submittedAt_idx" ON "Resume"("status", "submittedAt");
CREATE INDEX IF NOT EXISTS "Project_status_createdAt_idx" ON "Project"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Achievement_status_createdAt_idx" ON "Achievement"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Certificate_status_createdAt_idx" ON "Certificate"("status", "createdAt");

-- Admin event registrations filtering and default ordering
CREATE INDEX IF NOT EXISTS "EventRegistration_status_idx" ON "EventRegistration"("status");
CREATE INDEX IF NOT EXISTS "EventRegistration_registeredAt_idx" ON "EventRegistration"("registeredAt");
