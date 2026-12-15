-- Resume Builder: drafts + generation queue (+ resume email linkage)
-- All changes are additive; no existing tables or columns are altered destructively.

-- 1. ResumeJob status enum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ResumeJobStatus') THEN
    CREATE TYPE "ResumeJobStatus" AS ENUM ('QUEUED', 'RENDERING', 'DONE', 'FAILED');
  END IF;
END $$;

-- 2. Add RESUME to EmailTemplateType (additive; existing values unchanged)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'EmailTemplateType' AND e.enumlabel = 'RESUME'
  ) THEN
    ALTER TYPE "EmailTemplateType" ADD VALUE 'RESUME';
  END IF;
END $$;

-- 3. EmailLog.resumeJobId (nullable) + index
ALTER TABLE "EmailLog" ADD COLUMN IF NOT EXISTS "resumeJobId" text;
CREATE INDEX IF NOT EXISTS "EmailLog_resumeJobId_idx" ON "EmailLog"("resumeJobId");

-- 4. ResumeDraft table (one row per student per resume section/step)
CREATE TABLE IF NOT EXISTS "ResumeDraft" (
  id text PRIMARY KEY,
  "studentId" text NOT NULL,
  step integer NOT NULL,
  data json NOT NULL DEFAULT '{}',
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ResumeDraft_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ResumeDraft_studentId_step_key" ON "ResumeDraft"("studentId", "step");
CREATE INDEX IF NOT EXISTS "ResumeDraft_studentId_idx" ON "ResumeDraft"("studentId");
CREATE INDEX IF NOT EXISTS "ResumeDraft_updatedAt_idx" ON "ResumeDraft"("updatedAt");

-- 5. ResumeJob table (PDF generation queue)
CREATE TABLE IF NOT EXISTS "ResumeJob" (
  id text PRIMARY KEY,
  "studentId" text NOT NULL,
  status "ResumeJobStatus" NOT NULL DEFAULT 'QUEUED',
  template text NOT NULL DEFAULT 'ats-1',
  data json NOT NULL DEFAULT '{}',
  "filePath" text,
  "errorSummary" text,
  attempt integer NOT NULL DEFAULT 0,
  "maxAttempts" integer NOT NULL DEFAULT 3,
  "retryAt" timestamp(3),
  "emailedAt" timestamp(3),
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ResumeJob_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS "ResumeJob_studentId_idx" ON "ResumeJob"("studentId");
CREATE INDEX IF NOT EXISTS "ResumeJob_status_retryAt_idx" ON "ResumeJob"("status", "retryAt");
CREATE INDEX IF NOT EXISTS "ResumeJob_createdAt_idx" ON "ResumeJob"("createdAt");
