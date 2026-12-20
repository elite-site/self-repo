-- migration-safety: reviewed (drops 3 redundant left-prefix indexes covered by wider B-tree indexes, deduplicates SkillSourceMap rows, and recreates the unique index with NULLS NOT DISTINCT)

-- 1. Drop 3 redundant left-prefix indexes (safe: covered by wider composite indexes)
DROP INDEX IF EXISTS "Submission_rollNo_idx";
DROP INDEX IF EXISTS "Notification_studentId_status_idx";
DROP INDEX IF EXISTS "Enrollment_courseId_idx";

-- 2. Deduplicate existing SkillSourceMap rows where ecosystem IS NULL before adding NULLS NOT DISTINCT
DELETE FROM "SkillSourceMap" a
USING "SkillSourceMap" b
WHERE a.id > b.id
  AND a."sourceType" = b."sourceType"
  AND a."ecosystem" IS NOT DISTINCT FROM b."ecosystem"
  AND a."sourceKey" = b."sourceKey";

-- 3. Replace SkillSourceMap unique index with NULLS NOT DISTINCT (PostgreSQL 15+)
DROP INDEX IF EXISTS "SkillSourceMap_sourceType_ecosystem_sourceKey_key";
CREATE UNIQUE INDEX "SkillSourceMap_sourceType_ecosystem_sourceKey_key"
  ON "SkillSourceMap" ("sourceType", "ecosystem", "sourceKey") NULLS NOT DISTINCT;
