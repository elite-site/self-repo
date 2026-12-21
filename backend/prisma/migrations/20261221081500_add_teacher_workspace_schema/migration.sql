-- CreateEnum
CREATE TYPE "VotingResultsVisibility" AS ENUM ('LIVE', 'AFTER_END');

-- AlterTable
ALTER TABLE "AdminUser"
  ADD COLUMN IF NOT EXISTS "assignedYear" INTEGER,
  ADD COLUMN IF NOT EXISTS "assignedSection" TEXT;

-- AlterTable
ALTER TABLE "VotingCampaign"
  ADD COLUMN IF NOT EXISTS "resultsVisibility" "VotingResultsVisibility" NOT NULL DEFAULT 'AFTER_END',
  ADD COLUMN IF NOT EXISTS "createdByAdminId" TEXT;

-- AlterTable
ALTER TABLE "Announcement"
  ADD COLUMN IF NOT EXISTS "createdByAdminId" TEXT;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ReviewRemark" (
  "id" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "authorId" TEXT NOT NULL,
  "authorName" TEXT NOT NULL,
  "note" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ReviewRemark_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AdminUser_role_idx" ON "AdminUser"("role");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "VotingCampaign_createdByAdminId_idx" ON "VotingCampaign"("createdByAdminId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Announcement_createdByAdminId_idx" ON "Announcement"("createdByAdminId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ReviewRemark_entityType_entityId_createdAt_idx" ON "ReviewRemark"("entityType", "entityId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ReviewRemark_authorId_idx" ON "ReviewRemark"("authorId");

-- AddForeignKey
ALTER TABLE "VotingCampaign"
  ADD CONSTRAINT "VotingCampaign_createdByAdminId_fkey"
  FOREIGN KEY ("createdByAdminId") REFERENCES "AdminUser"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement"
  ADD CONSTRAINT "Announcement_createdByAdminId_fkey"
  FOREIGN KEY ("createdByAdminId") REFERENCES "AdminUser"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewRemark"
  ADD CONSTRAINT "ReviewRemark_authorId_fkey"
  FOREIGN KEY ("authorId") REFERENCES "AdminUser"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
