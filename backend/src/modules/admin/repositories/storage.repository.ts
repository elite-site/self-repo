import { prisma } from '../../../infrastructure/prisma';

interface StorageCountRow {
  submissionVideos: number;
  introVideos: number;
  resumes: number;
  certificates: number;
  achievementProofs: number;
  profilePhotos: number;
  cacheCount: number;
}

export async function getStorageInventory() {
  const [countsRows, cacheEntries] = await Promise.all([
    prisma.$queryRaw<StorageCountRow[]>`
      SELECT
        (SELECT COUNT(*)::int FROM "Submission" WHERE "videoDriveId" IS NOT NULL) AS "submissionVideos",
        (SELECT COUNT(*)::int FROM "IntroVideo" WHERE "driveFileId" IS NOT NULL) AS "introVideos",
        (SELECT COUNT(*)::int FROM "Resume" WHERE "driveFileId" IS NOT NULL) AS "resumes",
        (SELECT COUNT(*)::int FROM "Certificate" WHERE "fileDriveId" IS NOT NULL) AS "certificates",
        (SELECT COUNT(*)::int FROM "Achievement" WHERE "proofDriveId" IS NOT NULL) AS "achievementProofs",
        (SELECT COUNT(*)::int FROM "StudentProfile" WHERE "photoDriveId" IS NOT NULL) AS "profilePhotos",
        (SELECT COUNT(*)::int FROM "DriveFolderCache") AS "cacheCount"
    `,
    prisma.driveFolderCache.findMany({ take: 20 }),
  ]);

  const counts = countsRows[0] ?? {
    submissionVideos: 0,
    introVideos: 0,
    resumes: 0,
    certificates: 0,
    achievementProofs: 0,
    profilePhotos: 0,
    cacheCount: 0,
  };

  return {
    submissionVideos: counts.submissionVideos,
    introVideos: counts.introVideos,
    resumes: counts.resumes,
    certificates: counts.certificates,
    achievementProofs: counts.achievementProofs,
    profilePhotos: counts.profilePhotos,
    cacheCount: counts.cacheCount,
    cacheEntries,
  };
}

export async function clearDriveFolderCache() {
  return prisma.driveFolderCache.deleteMany();
}
