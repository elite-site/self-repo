-- Add missing indexes for hot query paths observed in production slow-query logs.
-- All indexes are additive (CREATE INDEX IF NOT EXISTS) and non-destructive.

-- Skill: findActiveSkillsList / findAllActiveSkillsForOnboarding filter isActive and order by name
CREATE INDEX IF NOT EXISTS "Skill_isActive_name_idx" ON "Skill"("isActive", "name");

-- Enrollment: countEnrollmentsByCourse / findEnrollmentsByCourse filter courseId + status
CREATE INDEX IF NOT EXISTS "Enrollment_courseId_status_idx" ON "Enrollment"("courseId", "status");

-- GithubRepo: findStudentGithubStats filters studentId + removedFromGithub, orders by pushedAt
CREATE INDEX IF NOT EXISTS "GithubRepo_studentId_removedFromGithub_idx"
  ON "GithubRepo"("studentId", "removedFromGithub");

-- Announcement: findAllAnnouncements orders all rows by createdAt desc
CREATE INDEX IF NOT EXISTS "Announcement_createdAt_idx" ON "Announcement"("createdAt");

-- Submission: findLatestSubmissionByRollNo / findSubmissionReview filter rollNo, order submittedAt desc
CREATE INDEX IF NOT EXISTS "Submission_rollNo_submittedAt_idx"
  ON "Submission"("rollNo", "submittedAt");

-- IntroVideo: findLatestIntroVideo / findIntroVideoForMe filter studentId, order submittedAt desc
CREATE INDEX IF NOT EXISTS "IntroVideo_studentId_submittedAt_idx"
  ON "IntroVideo"("studentId", "submittedAt");

-- Notification: findDashboardNotifications / findNotificationsPaginated filter studentId + status, order createdAt desc
CREATE INDEX IF NOT EXISTS "Notification_studentId_status_createdAt_idx"
  ON "Notification"("studentId", "status", "createdAt");
