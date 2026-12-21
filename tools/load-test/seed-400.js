const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const BACKEND_DIR = '/home/candy/Projects/self-intro-portal/backend';
const { PrismaClient } = require(path.join(BACKEND_DIR, 'node_modules/@prisma/client'));
const jwt = require(path.join(BACKEND_DIR, 'node_modules/jsonwebtoken'));
const bcrypt = require(path.join(BACKEND_DIR, 'node_modules/bcryptjs'));

const DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:5434/postgres?schema=public&connection_limit=5&pool_timeout=30';
const JWT_SECRET = 'loadtest_admin_jwt_secret_1234567890';
const STUDENT_JWT_SECRET = 'loadtest_student_jwt_secret_1234567890';
const OUT_DIR = __dirname;

const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });

function pick(arr, i) { return arr[i % arr.length]; }
const sections = ['A', 'B', 'C', 'D'];
const years = [1, 2, 3, 4];
const statuses = ['APPROVED', 'PENDING', 'REJECTED'];
const subStatuses = ['SUBMITTED', 'REVIEWED', 'UNDER_REVIEW', 'REJECTED'];

async function main() {
  const t0 = Date.now();
  console.log('Seeding local Postgres for 400-student load test...');

  // Events
  const events = [
    { id: 'self-introduction-2026', name: 'Self Introduction 2026', slug: 'self-introduction-2026', year: 2026, status: 'OPEN', type: 'GENERAL' },
    { id: 'hackathon-2026', name: 'Hackathon 2026', slug: 'hackathon-2026', year: 2026, status: 'OPEN', type: 'COMPETITION' },
  ];
  for (const e of events) {
    await prisma.event.upsert({ where: { id: e.id }, update: {}, create: e });
  }

  // Admins & Sub-admins
  const passwordHash = await bcrypt.hash('TestPass123!', 8);
  const adminSpecs = [
    { username: 'SUPERADMIN', email: 'superadmin@test.local', role: 'SUPER_ADMIN' },
    { username: 'ADMIN1', email: 'admin1@test.local', role: 'ADMIN' },
    { username: 'EVT_MGR', email: 'evtmgr@test.local', role: 'EVENT_MANAGER' },
    { username: 'MOD1', email: 'mod1@test.local', role: 'MODERATOR' },
    { username: 'TEACHER_3A', email: 'teacher3a@test.local', role: 'TEACHER', assignedYear: 3, assignedSection: 'A' },
  ];
  const admins = [];
  for (const a of adminSpecs) {
    const rec = await prisma.adminUser.upsert({
      where: { email: a.email },
      update: { role: a.role, assignedYear: a.assignedYear ?? null, assignedSection: a.assignedSection ?? null },
      create: { ...a, passwordHash },
    });
    admins.push(rec);
  }

  // Portal settings
  const settingsData = [
    { key: 'portal.title', value: 'ELITE Portal', group: 'general' },
    { key: 'portal.academicYear', value: '2026', group: 'general' },
    { key: 'submissions.maxVideoMb', value: '25', group: 'submissions' },
    { key: 'features.learningHub', value: 'true', group: 'features' },
    { key: 'features.codechef', value: 'true', group: 'features' },
  ];
  for (const s of settingsData) {
    await prisma.portalSettings.upsert({ where: { key: s.key }, update: {}, create: s });
  }

  // 400 Students
  const studentRows = [];
  for (let i = 0; i < 400; i++) {
    const year = years[Math.floor(i / 100)];
    const section = sections[Math.floor((i % 100) / 25)];
    const num = String((i % 100) + 1).padStart(3, '0');
    const rollNo = `2${year}K61A1${num}`;
    studentRows.push({
      id: `stu_${String(i + 1).padStart(3, '0')}`,
      rollNo,
      email: `${rollNo.toLowerCase()}@sasi.ac.in`,
      name: `Student ${i + 1} ${year}${section}`,
      year,
      semester: year * 2 - 1,
      section,
      branch: 'IT',
      status: 'ACTIVE',
    });
  }
  await prisma.student.createMany({ data: studentRows, skipDuplicates: true });
  const students = await prisma.student.findMany({ orderBy: { id: 'asc' } });

  // Profiles
  await prisma.studentProfile.createMany({
    data: students.map((s, i) => ({
      studentId: s.id,
      biography: `IT student ${s.rollNo} exploring software engineering and AI.`,
      specialQualities: 'Team player, problem solver, fast learner',
      githubUrl: `https://github.com/student-${i + 1}`,
      linkedinUrl: `https://linkedin.com/in/student-${i + 1}`,
      leetcodeUrl: `https://leetcode.com/student_${i + 1}`,
      codechefUrl: `https://codechef.com/users/cc_stu_${i + 1}`,
    })),
    skipDuplicates: true,
  });

  // Submissions (400)
  await prisma.submission.createMany({
    data: students.map((s, i) => ({
      id: `sub_${i + 1}`,
      eventId: 'self-introduction-2026',
      name: s.name,
      rollNo: s.rollNo,
      section: s.section,
      branch: s.branch,
      year: s.year,
      email: s.email || `${s.rollNo}@sasi.ac.in`,
      driveFolderPath: `/2026/${s.year}${s.section}/${s.rollNo}`,
      status: pick(subStatuses, i),
      videoDriveId: `fake_vid_${i + 1}`,
      mediaType: 'video/mp4',
    })),
    skipDuplicates: true,
  });

  // IntroVideos (400)
  await prisma.introVideo.createMany({
    data: students.map((s, i) => ({
      id: `vid_${i + 1}`,
      studentId: s.id,
      driveFileId: `fake_vid_drive_${i + 1}`,
      mimeType: 'video/mp4',
      sizeMb: 8 + (i % 15),
      filename: `${s.rollNo}_intro.mp4`,
      status: pick(statuses, i),
      isActive: true,
    })),
    skipDuplicates: true,
  });

  // Resumes (300)
  await prisma.resume.createMany({
    data: students.slice(0, 300).map((s, i) => ({
      id: `res_${i + 1}`,
      studentId: s.id,
      driveFileId: `fake_res_drive_${i + 1}`,
      filename: `${s.rollNo}_resume.pdf`,
      sizeMb: 0.4 + (i % 5) * 0.2,
      status: pick(statuses, i),
      isActive: true,
      isPublic: i % 2 === 0,
    })),
    skipDuplicates: true,
  });

  // ResumeDrafts (200) & ResumeJobs (80)
  await prisma.resumeDraft.createMany({
    data: students.slice(0, 200).map((s, i) => ({
      studentId: s.id,
      step: 1,
      data: { fullName: s.name, email: s.email, rollNo: s.rollNo },
    })),
    skipDuplicates: true,
  });
  await prisma.resumeJob.createMany({
    data: students.slice(0, 80).map((s, i) => ({
      id: `rjob_${i + 1}`,
      studentId: s.id,
      status: i % 3 === 0 ? 'DONE' : 'QUEUED',
      template: 'ats-1',
      data: { fullName: s.name },
    })),
    skipDuplicates: true,
  });

  // Projects (400), Achievements (250), Certificates (250)
  await prisma.project.createMany({
    data: students.map((s, i) => ({
      id: `proj_${i + 1}`,
      studentId: s.id,
      title: `Project ${i + 1}: Campus Portal`,
      description: 'Full-stack TypeScript web application with Postgres and React.',
      technologies: ['TypeScript', 'React', 'Node.js', 'PostgreSQL'],
      githubUrl: `https://github.com/student-${i + 1}/portal`,
      displayOrder: 0,
      status: pick(statuses, i),
    })),
    skipDuplicates: true,
  });
  await prisma.achievement.createMany({
    data: students.slice(0, 250).map((s, i) => ({
      id: `ach_${i + 1}`,
      studentId: s.id,
      title: `Hackathon Finalist ${i + 1}`,
      description: 'Built an accessible web app in 24 hours.',
      organization: 'SASI IT Club',
      status: pick(statuses, i),
    })),
    skipDuplicates: true,
  });
  await prisma.certificate.createMany({
    data: students.slice(0, 250).map((s, i) => ({
      id: `cert_${i + 1}`,
      studentId: s.id,
      title: `Cloud Foundations ${i + 1}`,
      issuer: 'AWS Academy',
      status: pick(statuses, i),
      isPublic: i % 2 === 0,
    })),
    skipDuplicates: true,
  });

  // GithubAccount (200) + GithubRepo (400)
  const ghAccounts = [];
  for (let i = 0; i < 200; i++) {
    ghAccounts.push({
      id: `gh_${i + 1}`,
      studentId: students[i].id,
      githubUserId: BigInt(100000 + i),
      login: `student_gh_${i + 1}`,
      avatarUrl: `https://avatars.githubusercontent.com/u/${100000 + i}`,
      lastSyncedAt: new Date(Date.now() - (i % 12) * 3600_000),
      syncStatus: 'IDLE',
    });
  }
  await prisma.githubAccount.createMany({ data: ghAccounts, skipDuplicates: true });
  const ghRepos = [];
  for (let i = 0; i < 200; i++) {
    for (let r = 0; r < 2; r++) {
      ghRepos.push({
        id: `ghrepo_${i + 1}_${r + 1}`,
        studentId: students[i].id,
        githubRepoId: BigInt(500000 + i * 10 + r),
        name: `repo-${i + 1}-${r + 1}`,
        fullName: `student_gh_${i + 1}/repo-${i + 1}-${r + 1}`,
        htmlUrl: `https://github.com/student_gh_${i + 1}/repo-${i + 1}-${r + 1}`,
        isFork: false,
        primaryLanguage: r === 0 ? 'TypeScript' : 'Python',
        stars: (i + r) % 25,
      });
    }
  }
  await prisma.githubRepo.createMany({ data: ghRepos, skipDuplicates: true });

  // CodeChefAccount (200) + ProfileData (200)
  await prisma.codeChefAccount.createMany({
    data: students.slice(0, 200).map((s, i) => ({
      id: `cc_${i + 1}`,
      studentId: s.id,
      handle: `cc_stu_${i + 1}`,
      displayName: s.name,
      currentRating: 1200 + (i % 800),
      maxRating: 1300 + (i % 900),
      stars: 1 + (i % 5),
      globalRank: 5000 + i * 13,
      totalSolved: 50 + (i % 200),
      totalContests: 3 + (i % 20),
    })),
    skipDuplicates: true,
  });
  await prisma.codeChefProfileData.createMany({
    data: students.slice(0, 200).map((s, i) => ({
      accountId: `cc_${i + 1}`,
      profile: { handle: `cc_stu_${i + 1}`, rating: 1200 + (i % 800) },
      contests: [],
      heatmap: {},
      topics: ['DP', 'Graphs', 'Greedy'],
      difficulty: { easy: 30, medium: 20, hard: 5 },
      badges: [],
    })),
    skipDuplicates: true,
  });

  // LeetCodeAccount (200) + ProfileData (200)
  await prisma.leetCodeAccount.createMany({
    data: students.slice(0, 200).map((s, i) => ({
      id: `lc_${i + 1}`,
      studentId: s.id,
      handle: `lc_stu_${i + 1}`,
      displayName: s.name,
      easySolved: 40 + (i % 60),
      mediumSolved: 20 + (i % 50),
      hardSolved: 2 + (i % 15),
      totalSolved: 62 + (i % 125),
      contestRating: 1400 + (i % 600),
      globalRanking: 40000 + i * 50,
    })),
    skipDuplicates: true,
  });
  await prisma.leetCodeProfileData.createMany({
    data: students.slice(0, 200).map((s, i) => ({
      accountId: `lc_${i + 1}`,
      heatmap: [],
      contestHistory: [],
      badges: [],
      recentAccepted: [],
    })),
    skipDuplicates: true,
  });

  // Courses (3), Lessons (9), Enrollments (300)
  for (let c = 1; c <= 3; c++) {
    await prisma.course.upsert({
      where: { id: `course_${c}` },
      update: {},
      create: {
        id: `course_${c}`,
        title: `Full-Stack Track ${c}`,
        slug: `fullstack-track-${c}`,
        description: `Hands-on engineering curriculum module ${c}.`,
        status: 'PUBLISHED',
        enrolment: 'OPEN',
        featured: c === 1,
        instructor: 'Dr. Faculty',
      },
    });
    for (let l = 1; l <= 3; l++) {
      await prisma.lesson.upsert({
        where: { id: `lesson_${c}_${l}` },
        update: {},
        create: {
          id: `lesson_${c}_${l}`,
          courseId: `course_${c}`,
          title: `Lesson ${c}.${l}: Core Concepts`,
          order: l,
          type: 'YOUTUBE',
          youtubeVideoId: 'dQw4w9WgXcQ',
          durationSec: 600,
        },
      });
    }
  }
  await prisma.enrollment.createMany({
    data: students.slice(0, 300).map((s, i) => ({
      studentId: s.id,
      courseId: `course_${(i % 3) + 1}`,
      status: 'ACTIVE',
    })),
    skipDuplicates: true,
  });

  // Resources (20)
  const resRows = [];
  for (let i = 0; i < 20; i++) {
    resRows.push({
      id: `libres_${i + 1}`,
      title: `Study Notes Module ${i + 1}`,
      year: years[i % 4],
      semester: (i % 8) + 1,
      subject: pick(['DBMS', 'OS', 'CN', 'DSA', 'AI'], i),
      type: 'NOTES',
      driveLink: `https://drive.google.com/file/d/fake_res_${i + 1}/view`,
      uploadedBy: 'SUPERADMIN',
    });
  }
  await prisma.resource.createMany({ data: resRows, skipDuplicates: true });

  // Announcements (10)
  const annRows = [];
  for (let i = 0; i < 10; i++) {
    annRows.push({
      id: `ann_${i + 1}`,
      title: `Portal Update ${i + 1}`,
      message: `Please complete your profile and video submission before deadline ${i + 1}.`,
      status: 'PUBLISHED',
      targetAll: true,
      publishedAt: new Date(Date.now() - i * 3600_000),
      createdBy: 'SUPERADMIN',
      createdByAdminId: admins[0].id,
    });
  }
  await prisma.announcement.createMany({ data: annRows, skipDuplicates: true });

  // Voting Campaigns (2)
  const teacherAdmin = admins.find((a) => a.role === 'TEACHER');
  const vc1 = await prisma.votingCampaign.upsert({
    where: { id: 'vc_1' },
    update: {},
    create: {
      id: 'vc_1',
      title: 'Best Intro Video 2026',
      description: 'Vote for the best student introduction video.',
      status: 'ACTIVE',
      startsAt: new Date(Date.now() - 86400_000),
      endsAt: new Date(Date.now() + 7 * 86400_000),
      createdByAdminId: teacherAdmin.id,
      eligibleYear: 3,
      eligibleSection: 'A',
    },
  });
  await prisma.votingCandidate.createMany({
    data: students.slice(200, 204).map((s, i) => ({
      campaignId: vc1.id,
      studentId: s.id,
      displayOrder: i,
    })),
    skipDuplicates: true,
  });

  // Notifications (800)
  const notifRows = [];
  for (let i = 0; i < 400; i++) {
    for (let n = 0; n < 2; n++) {
      notifRows.push({
        id: `notif_${i + 1}_${n + 1}`,
        studentId: students[i].id,
        type: 'SYSTEM',
        title: n === 0 ? 'Welcome to ELITE Portal' : 'Submission Reminder',
        message: 'Check your dashboard for upcoming deadlines.',
        status: n === 0 ? 'READ' : 'UNREAD',
      });
    }
  }
  await prisma.notification.createMany({ data: notifRows, skipDuplicates: true });

  // ActivityLogs (500)
  const logRows = [];
  for (let i = 0; i < 500; i++) {
    logRows.push({
      id: `alog_${i + 1}`,
      eventId: 'self-introduction-2026',
      category: pick(['AUTH', 'SUBMISSION', 'MODERATION', 'ADMIN', 'SYNC'], i),
      action: pick(['LOGIN', 'UPLOAD_VIDEO', 'APPROVE', 'UPDATE_SETTINGS', 'SYNC_CODECHEF'], i),
      details: `Load test seed log entry #${i + 1}`,
      userEmail: students[i % 400].email,
      applicantName: students[i % 400].name,
      status: i % 10 === 0 ? 'ERROR' : 'SUCCESS',
      createdAt: new Date(Date.now() - i * 60_000),
    });
  }
  await prisma.activityLog.createMany({ data: logRows, skipDuplicates: true });

  // Sign JWTs for load test
  const studentTokens = students.map((s) => ({
    id: s.id,
    rollNo: s.rollNo,
    year: s.year,
    section: s.section,
    token: jwt.sign(
      { studentId: s.id, rollNo: s.rollNo, name: s.name, email: s.email },
      STUDENT_JWT_SECRET,
      { expiresIn: '2h' }
    ),
  }));
  const adminTokens = admins.map((a) => ({
    id: a.id,
    username: a.username,
    role: a.role,
    token: jwt.sign(
      { userId: a.id, email: a.email, username: a.username, role: a.role },
      JWT_SECRET,
      { expiresIn: '2h' }
    ),
  }));

  fs.writeFileSync(
    path.join(OUT_DIR, 'tokens.json'),
    JSON.stringify({ students: studentTokens, admins: adminTokens }, null, 2)
  );

  console.log(`Seeded 400 students + full dataset in ${((Date.now() - t0) / 1000).toFixed(2)}s`);
  console.log(`Saved tokens to ${path.join(OUT_DIR, 'tokens.json')}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
