-- Allow standalone teams without events, store min/max bounds (2..6),
-- and link projects to teams with safe ON DELETE SET NULL semantics.

-- 1. Team standalone support & capacity bounds
ALTER TABLE "Team" ALTER COLUMN "eventId" DROP NOT NULL;
ALTER TABLE "Team" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "Team" ADD COLUMN IF NOT EXISTS "minMembers" INTEGER NOT NULL DEFAULT 2;
ALTER TABLE "Team" ADD COLUMN IF NOT EXISTS "maxMembers" INTEGER NOT NULL DEFAULT 6;
CREATE INDEX IF NOT EXISTS "Team_status_idx" ON "Team"("status");

ALTER TABLE "Team" DROP CONSTRAINT IF EXISTS "Team_eventId_fkey";
ALTER TABLE "Team" ADD CONSTRAINT "Team_eventId_fkey"
  FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 2. Project -> Team link & GithubRepo ON DELETE SET NULL
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "teamId" TEXT;
CREATE INDEX IF NOT EXISTS "Project_teamId_idx" ON "Project"("teamId");

ALTER TABLE "Project" DROP CONSTRAINT IF EXISTS "Project_teamId_fkey";
ALTER TABLE "Project" ADD CONSTRAINT "Project_teamId_fkey"
  FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Project" DROP CONSTRAINT IF EXISTS "Project_githubRepoId_fkey";
ALTER TABLE "Project" ADD CONSTRAINT "Project_githubRepoId_fkey"
  FOREIGN KEY ("githubRepoId") REFERENCES "GithubRepo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 3. EventRegistration -> Team ON DELETE SET NULL
ALTER TABLE "EventRegistration" DROP CONSTRAINT IF EXISTS "EventRegistration_teamId_fkey";
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_teamId_fkey"
  FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;
