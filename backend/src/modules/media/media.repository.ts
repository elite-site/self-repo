import { prisma } from '../../infrastructure/prisma';

export async function findFolderCache(pathKey: string) {
  return prisma.driveFolderCache.findUnique({
    where: { pathKey },
  });
}

export async function upsertFolderCache(pathKey: string, driveFolderId: string) {
  return prisma.driveFolderCache.upsert({
    where: { pathKey },
    create: { pathKey, driveFolderId },
    update: { driveFolderId },
  });
}

export async function findAllMediaFileDriveIds(): Promise<{
  cachedFolders: string[];
  resumes: string[];
  certificates: string[];
  achievements: string[];
  introVideos: string[];
  submissionFiles: string[];
  profilePhotos: string[];
}> {
  // Batch at most 2 concurrent queries at a time to stay well within connection_limit=5.
  const [cachedFolders, resumes] = await Promise.all([
    prisma.driveFolderCache.findMany({ select: { driveFolderId: true } }).then((rows) => rows.map((r) => r.driveFolderId).filter(Boolean)),
    prisma.resume.findMany({ where: { driveFileId: { not: null } }, select: { driveFileId: true } }).then((rows) => rows.map((r) => r.driveFileId!).filter(Boolean)),
  ]);
  const [certs, achs] = await Promise.all([
    prisma.certificate.findMany({ where: { fileDriveId: { not: null } }, select: { fileDriveId: true } }).then((rows) => rows.map((r) => r.fileDriveId!).filter(Boolean)),
    prisma.achievement.findMany({ where: { proofDriveId: { not: null } }, select: { proofDriveId: true } }).then((rows) => rows.map((r) => r.proofDriveId!).filter(Boolean)),
  ]);
  const [introVideos, profiles] = await Promise.all([
    prisma.introVideo.findMany({ where: { driveFileId: { not: null } }, select: { driveFileId: true } }).then((rows) => rows.map((r) => r.driveFileId!).filter(Boolean)),
    prisma.studentProfile.findMany({ where: { photoDriveId: { not: null } }, select: { photoDriveId: true } }).then((rows) => rows.map((r) => r.photoDriveId!).filter(Boolean)),
  ]);
  const submissions = await prisma.submission.findMany({
    where: {
      OR: [
        { videoDriveId: { not: null } },
        { photo1DriveId: { not: null } },
        { photo2DriveId: { not: null } },
        { photo3DriveId: { not: null } },
      ],
    },
    select: { videoDriveId: true, photo1DriveId: true, photo2DriveId: true, photo3DriveId: true },
  }).then((rows) => {
    const ids: string[] = [];
    for (const s of rows) {
      if (s.videoDriveId) ids.push(s.videoDriveId);
      if (s.photo1DriveId) ids.push(s.photo1DriveId);
      if (s.photo2DriveId) ids.push(s.photo2DriveId);
      if (s.photo3DriveId) ids.push(s.photo3DriveId);
    }
    return ids;
  });

  return {
    cachedFolders,
    resumes,
    certificates: certs,
    achievements: achs,
    introVideos,
    submissionFiles: submissions,
    profilePhotos: profiles,
  };
}

export async function findProfilePhotoDriveId(idOrStudentId: string) {
  const profile = await prisma.studentProfile.findFirst({
    where: {
      OR: [
        { id: idOrStudentId },
        { studentId: idOrStudentId },
        { student: { rollNo: idOrStudentId } },
      ],
    },
    select: { photoDriveId: true, photoUrl: true },
  });
  return profile;
}

export async function findIntroVideoDriveId(id: string) {
  return prisma.introVideo.findFirst({
    where: {
      OR: [
        { id },
        { studentId: id },
        { driveFileId: id },
        { student: { rollNo: id } },
      ],
    },
    select: { id: true, driveFileId: true, isPublic: true, status: true },
  });
}

export async function findResumeDriveId(id: string) {
  return prisma.resume.findFirst({
    where: {
      OR: [{ id }, { driveFileId: id }],
    },
    select: { id: true, driveFileId: true, status: true },
  });
}

export async function findCertificateDriveId(id: string) {
  return prisma.certificate.findFirst({
    where: {
      OR: [{ id }, { fileDriveId: id }],
    },
    select: { id: true, fileDriveId: true, status: true },
  });
}

export async function findAchievementDriveId(id: string) {
  return prisma.achievement.findFirst({
    where: {
      OR: [{ id }, { proofDriveId: id }],
    },
    select: { id: true, proofDriveId: true, proofUrl: true, status: true },
  });
}
