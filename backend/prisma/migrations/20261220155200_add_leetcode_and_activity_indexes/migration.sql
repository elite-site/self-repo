-- Additive expand-only migration for LeetCode hot/cold tables and moderation/activity indexes.
-- No CONCURRENTLY (Prisma wraps migrations in a transaction).

-- ── LeetCodeAccount (hot table) ─────────────────────────────
CREATE TABLE IF NOT EXISTS "LeetCodeAccount" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "displayName" TEXT,
    "avatarUrl" TEXT,
    "easySolved" INTEGER NOT NULL DEFAULT 0,
    "mediumSolved" INTEGER NOT NULL DEFAULT 0,
    "hardSolved" INTEGER NOT NULL DEFAULT 0,
    "totalSolved" INTEGER NOT NULL DEFAULT 0,
    "totalEasy" INTEGER NOT NULL DEFAULT 0,
    "totalMedium" INTEGER NOT NULL DEFAULT 0,
    "totalHard" INTEGER NOT NULL DEFAULT 0,
    "totalQuestions" INTEGER NOT NULL DEFAULT 0,
    "contestRating" INTEGER,
    "globalRanking" INTEGER,
    "topPercentage" DOUBLE PRECISION,
    "contestBadge" TEXT,
    "contestsAttended" INTEGER NOT NULL DEFAULT 0,
    "totalSubmissions" INTEGER NOT NULL DEFAULT 0,
    "totalActiveDays" INTEGER NOT NULL DEFAULT 0,
    "currentStreak" INTEGER NOT NULL DEFAULT 0,
    "longestStreak" INTEGER NOT NULL DEFAULT 0,
    "badgesCount" INTEGER NOT NULL DEFAULT 0,
    "payloadHash" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeetCodeAccount_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LeetCodeAccount_studentId_key" ON "LeetCodeAccount"("studentId");
CREATE UNIQUE INDEX IF NOT EXISTS "LeetCodeAccount_handle_key" ON "LeetCodeAccount"("handle");
CREATE INDEX IF NOT EXISTS "LeetCodeAccount_totalSolved_idx" ON "LeetCodeAccount"("totalSolved" DESC);
CREATE INDEX IF NOT EXISTS "LeetCodeAccount_contestRating_idx" ON "LeetCodeAccount"("contestRating" DESC);
CREATE INDEX IF NOT EXISTS "LeetCodeAccount_lastSyncedAt_idx" ON "LeetCodeAccount"("lastSyncedAt");

DO $$ BEGIN
    ALTER TABLE "LeetCodeAccount"
        ADD CONSTRAINT "LeetCodeAccount_studentId_fkey"
        FOREIGN KEY ("studentId") REFERENCES "Student"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- ── LeetCodeProfileData (cold table) ────────────────────────
CREATE TABLE IF NOT EXISTS "LeetCodeProfileData" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "heatmap" JSONB NOT NULL DEFAULT '[]',
    "contestHistory" JSONB NOT NULL DEFAULT '[]',
    "badges" JSONB NOT NULL DEFAULT '[]',
    "recentAccepted" JSONB NOT NULL DEFAULT '[]',
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeetCodeProfileData_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LeetCodeProfileData_accountId_key" ON "LeetCodeProfileData"("accountId");

DO $$ BEGIN
    ALTER TABLE "LeetCodeProfileData"
        ADD CONSTRAINT "LeetCodeProfileData_accountId_fkey"
        FOREIGN KEY ("accountId") REFERENCES "LeetCodeAccount"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- ── Moderation & activity indexes added in schema.prisma ────
CREATE INDEX IF NOT EXISTS "Submission_eventId_rating_idx" ON "Submission"("eventId", "rating");
CREATE INDEX IF NOT EXISTS "Submission_reviewedBy_reviewedAt_idx" ON "Submission"("reviewedBy", "reviewedAt");
CREATE INDEX IF NOT EXISTS "ActivityLog_userEmail_createdAt_idx" ON "ActivityLog"("userEmail", "createdAt");
CREATE INDEX IF NOT EXISTS "IntroVideo_reviewedBy_reviewedAt_idx" ON "IntroVideo"("reviewedBy", "reviewedAt");
CREATE INDEX IF NOT EXISTS "Resume_reviewedBy_reviewedAt_idx" ON "Resume"("reviewedBy", "reviewedAt");
