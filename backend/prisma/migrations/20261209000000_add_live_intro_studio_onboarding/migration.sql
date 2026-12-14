-- CreateEnum
CREATE TYPE "OnboardingStatus" AS ENUM ('PENDING', 'DISMISSED', 'COMPLETED');

-- AlterTable
ALTER TABLE "Student"
ADD COLUMN "onboardingStatus" "OnboardingStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "onboardingStep" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "onboardingCompletedAt" TIMESTAMP(3),
ADD COLUMN "onboardingDismissedAt" TIMESTAMP(3),
ADD COLUMN "focusIntent" VARCHAR(40);

-- AlterTable
ALTER TABLE "GithubOAuthState"
ADD COLUMN "returnTo" VARCHAR(64);

-- Safe additive backfill: existing students who already have a bio, intro video,
-- or resume are marked COMPLETED so they are not unexpectedly routed into
-- first-time onboarding, while still able to revisit /onboarding anytime.
UPDATE "Student"
SET
  "onboardingStatus" = 'COMPLETED',
  "onboardingCompletedAt" = COALESCE("onboardingCompletedAt", CURRENT_TIMESTAMP)
WHERE "onboardingStatus" = 'PENDING'
  AND (
    EXISTS (
      SELECT 1 FROM "StudentProfile" p
      WHERE p."studentId" = "Student"."id"
        AND p."biography" IS NOT NULL
        AND length(trim(p."biography")) > 0
    )
    OR EXISTS (
      SELECT 1 FROM "IntroVideo" v
      WHERE v."studentId" = "Student"."id"
    )
    OR EXISTS (
      SELECT 1 FROM "Resume" r
      WHERE r."studentId" = "Student"."id"
    )
  );
