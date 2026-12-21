const fs = require('fs');
const path = require('path');
const http = require('http');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5010';
const TOKENS = JSON.parse(fs.readFileSync(path.join(__dirname, 'tokens.json'), 'utf8'));

const superAdmin = TOKENS.admins.find((a) => a.role === 'SUPER_ADMIN');
const modAdmin = TOKENS.admins.find((a) => a.role === 'MODERATOR');
const evtAdmin = TOKENS.admins.find((a) => a.role === 'EVENT_MANAGER');
const teacherAdmin = TOKENS.admins.find((a) => a.role === 'TEACHER');

const agent = new http.Agent({ keepAlive: true, maxSockets: 500 });

// Minimal valid PDF binary (~260 bytes) for fake PDF upload testing
const FAKE_PDF = Buffer.from(
  '%PDF-1.4\n' +
  '1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n' +
  '2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n' +
  '3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>endobj\n' +
  'xref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n' +
  'trailer<< /Size 4 /Root 1 0 R >>\nstartxref\n182\n%%EOF\n',
  'utf8'
);

function buildMultipart(fields, fileField, filename, contentType, buffer) {
  const boundary = '----LoadTestBoundary' + Math.random().toString(16).slice(2);
  const parts = [];
  for (const [k, v] of Object.entries(fields || {})) {
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`
    ));
  }
  if (fileField) {
    parts.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fileField}"; filename="${filename}"\r\nContent-Type: ${contentType}\r\n\r\n`
    ));
    parts.push(buffer);
    parts.push(Buffer.from('\r\n'));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    body: Buffer.concat(parts),
  };
}

function request(method, reqPath, token, opts = {}) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const url = new URL(BASE + reqPath);
    const headers = { 'Accept': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    let payload = null;
    if (opts.rawBody) {
      payload = opts.rawBody;
      headers['Content-Type'] = opts.contentType;
      headers['Content-Length'] = payload.length;
    } else if (opts.json !== undefined) {
      payload = Buffer.from(JSON.stringify(opts.json));
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = payload.length;
    }

    const req = http.request(
      {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method,
        headers,
        agent,
        timeout: 30000,
      },
      (res) => {
        let data = '';
        let bytes = 0;
        res.on('data', (chunk) => {
          bytes += chunk.length;
          if (res.statusCode >= 400 && data.length < 300) data += chunk.toString('utf8');
        });
        res.on('end', () => {
          const ms = Number(process.hrtime.bigint() - start) / 1e6;
          resolve({ status: res.statusCode, ms, bytes, error: null, sampleErr: res.statusCode >= 400 ? data : null });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      resolve({ status: 0, ms: Number(process.hrtime.bigint() - start) / 1e6, bytes: 0, error: 'TIMEOUT' });
    });
    req.on('error', (err) => {
      resolve({ status: 0, ms: Number(process.hrtime.bigint() - start) / 1e6, bytes: 0, error: err.code || err.message });
    });
    if (payload) req.write(payload);
    req.end();
  });
}

function pct(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}

const stats = new Map();
function record(group, label, res) {
  const key = `${group} | ${label}`;
  let entry = stats.get(key);
  if (!entry) {
    entry = { group, label, ok: 0, err4xx: 0, err5xx: 0, err429: 0, errNet: 0, statuses: {}, sampleErr: null, times: [] };
    stats.set(key, entry);
  }
  entry.times.push(res.ms);
  const s = res.status || res.error || 'ERR';
  entry.statuses[s] = (entry.statuses[s] || 0) + 1;
  if (res.sampleErr && !entry.sampleErr) entry.sampleErr = res.sampleErr.replace(/\s+/g, ' ').slice(0, 140);
  if (res.status >= 200 && res.status < 300) entry.ok++;
  else if (res.status === 429) entry.err429++;
  else if (res.status >= 400 && res.status < 500) entry.err4xx++;
  else if (res.status >= 500) entry.err5xx++;
  else entry.errNet++;
}

async function runGroup(students, groupName, makeActions) {
  await Promise.all(
    students.map(async (stu, idx) => {
      await new Promise((r) => setTimeout(r, (idx % 40) * 40 + Math.random() * 150));
      const actions = makeActions(stu, idx);
      for (const [label, method, p, opts] of actions) {
        const res = await request(method, p, stu.token, opts);
        record(groupName, label, res);
      }
    })
  );
}

async function runAdminLoop(stopFlag) {
  const adminRoutes = [
    ['stats', 'GET', '/admin/api/stats'],
    ['submissions', 'GET', '/admin/api/submissions'],
    ['moderation', 'GET', '/admin/api/moderation'],
    ['mod:videos', 'GET', '/admin/api/moderation/videos'],
    ['mod:resumes', 'GET', '/admin/api/moderation/resumes'],
    ['mod:achievements', 'GET', '/admin/api/moderation/achievements'],
    ['mod:certificates', 'GET', '/admin/api/moderation/certificates'],
    ['mod:projects', 'GET', '/admin/api/moderation/projects'],
    ['settings', 'GET', '/admin/api/portal/settings'],
    ['roles', 'GET', '/admin/api/portal/roles'],
    ['admins', 'GET', '/admin/api/portal/admins'],
    ['permissions', 'GET', '/admin/api/portal/permissions'],
    ['activity-logs', 'GET', '/admin/api/activity-logs'],
    ['storage', 'GET', '/admin/api/storage'],
    ['codechef:students', 'GET', '/admin/api/codechef/students'],
    ['codechef:leaderboard', 'GET', '/admin/api/codechef/leaderboard'],
    ['codechef:stats', 'GET', '/admin/api/codechef/stats'],
    ['leetcode:leaderboard', 'GET', '/admin/api/leetcode/leaderboard'],
    ['resources', 'GET', '/admin/api/resources'],
    ['resume:jobs', 'GET', '/admin/api/resume/jobs'],
    ['announcements', 'GET', '/admin/api/announcements'],
    ['analytics', 'GET', '/admin/api/analytics'],
    ['events', 'GET', '/admin/api/events'],
    ['registrations', 'GET', '/admin/api/registrations'],
    ['teams', 'GET', '/admin/api/teams'],
    ['email:status', 'GET', '/admin/api/email/status'],
    ['email:quota', 'GET', '/admin/api/email/quota'],
    ['email:automations', 'GET', '/admin/api/email/automations'],
    ['email:history', 'GET', '/admin/api/email/history'],
    ['email:templates', 'GET', '/admin/api/email/templates'],
  ];

  const subAdminTasks = [
    ['teacher:me', 'GET', '/admin/api/teacher/me', teacherAdmin.token],
    ['teacher:students', 'GET', '/admin/api/teacher/students', teacherAdmin.token],
    ['teacher:moderation', 'GET', '/admin/api/teacher/moderation', teacherAdmin.token],
    ['teacher:voting', 'GET', '/admin/api/teacher/voting', teacherAdmin.token],
    ['teacher:announcements', 'GET', '/admin/api/teacher/announcements', teacherAdmin.token],
    ['teacher:analytics', 'GET', '/admin/api/teacher/analytics', teacherAdmin.token],
    ['mod:home', 'GET', '/admin/api/me/home', modAdmin.token],
    ['mod:queue', 'GET', '/admin/api/moderation', modAdmin.token],
    ['evtmgr:home', 'GET', '/admin/api/me/home', evtAdmin.token],
    ['evtmgr:events', 'GET', '/admin/api/events', evtAdmin.token],
    ['evtmgr:registrations', 'GET', '/admin/api/registrations', evtAdmin.token],
  ];

  let round = 0;
  while (!stopFlag.done || round < 2) {
    round++;
    await Promise.all([
      ...adminRoutes.map(async ([label, method, p]) => {
        const res = await request(method, p, superAdmin.token);
        record('admin', label, res);
      }),
      ...subAdminTasks.map(async ([label, method, p, tok]) => {
        const res = await request(method, p, tok);
        record('sub-admin', label, res);
      }),
    ]);
    await new Promise((r) => setTimeout(r, 400));
  }
}

async function main() {
  const health = await request('GET', '/health');
  console.log(`Health check: status=${health.status} ${health.ms.toFixed(1)}ms`);
  if (health.status !== 200) throw new Error('Server not healthy');

  const s = TOKENS.students;
  const slices = {
    githubCc: s.slice(0, 40),        // linked GH + CC + LC
    dashboard: s.slice(40, 80),
    videos: s.slice(80, 120),
    learn: s.slice(120, 160),
    resume: s.slice(160, 200),       // fake PDF upload
    achievements: s.slice(200, 240), // fake PDF upload
    certificates: s.slice(240, 280), // fake PDF upload
    projects: s.slice(280, 320),     // create project
    teams: s.slice(320, 360),        // list + create team
    leetcode: s.slice(360, 400),     // leetcode + events + voting + search
  };

  console.log('Starting FULL 400-student load test (with fake PDF uploads, LeetCode, GitHub, LearningHub, Achievements, Certificates, Projects, Teams, Email, Sub-Admin & All Admin Pages)...');
  console.log('Distribution:', Object.fromEntries(Object.entries(slices).map(([k, v]) => [k, v.length])));

  const t0 = Date.now();
  const stopFlag = { done: false };
  const adminPromise = runAdminLoop(stopFlag);

  await Promise.all([
    runGroup(slices.githubCc, 'student:gh+cc', () => [
      ['gh:status', 'GET', '/api/student/github'],
      ['gh:summary', 'GET', '/api/student/github/summary'],
      ['gh:contributions', 'GET', '/api/student/github/contributions'],
      ['cc:status', 'GET', '/api/student/codechef/status'],
      ['cc:details', 'GET', '/api/student/codechef/details'],
    ]),
    runGroup(slices.dashboard, 'student:dash', () => [
      ['me', 'GET', '/api/student/me'],
      ['dashboard', 'GET', '/api/student/dashboard'],
      ['notifications', 'GET', '/api/student/notifications'],
    ]),
    runGroup(slices.videos, 'student:videos', () => [
      ['public-videos', 'GET', '/api/public/videos'],
      ['featured-videos', 'GET', '/api/public/videos/featured'],
      ['video-ticket', 'POST', '/api/student/submission/media/video-ticket', { json: {} }],
    ]),
    runGroup(slices.learn, 'student:learn', () => [
      ['learning-home', 'GET', '/api/student/learning/home'],
      ['resources', 'GET', '/api/student/resources'],
      ['semesters', 'GET', '/api/student/resources/semesters'],
    ]),
    runGroup(slices.resume, 'student:resume', (stu) => {
      const mp = buildMultipart({}, 'resume', `${stu.rollNo}_fake.pdf`, 'application/pdf', FAKE_PDF);
      return [
        ['list-resumes', 'GET', '/api/student/resume'],
        ['prefill', 'GET', '/api/student/resume/prefill'],
        ['drafts', 'GET', '/api/student/resume/draft'],
        ['upload-fake-pdf', 'POST', '/api/student/resume', { rawBody: mp.body, contentType: mp.contentType }],
      ];
    }),
    runGroup(slices.achievements, 'student:ach', (stu, idx) => {
      const mp = buildMultipart(
        { title: `LoadTest Achievement ${idx + 1}`, organization: 'SASI IT Club', description: 'Fake PDF proof upload test.' },
        'proof',
        `${stu.rollNo}_ach.pdf`,
        'application/pdf',
        FAKE_PDF
      );
      return [
        ['list-ach', 'GET', '/api/student/portfolio/achievements'],
        ['upload-ach-pdf', 'POST', '/api/student/portfolio/achievements', { rawBody: mp.body, contentType: mp.contentType }],
      ];
    }),
    runGroup(slices.certificates, 'student:cert', (stu, idx) => {
      const mp = buildMultipart(
        { title: `LoadTest Cert ${idx + 1}`, issuer: 'AWS Academy' },
        'file',
        `${stu.rollNo}_cert.pdf`,
        'application/pdf',
        FAKE_PDF
      );
      return [
        ['list-cert', 'GET', '/api/student/portfolio/certificates'],
        ['upload-cert-pdf', 'POST', '/api/student/portfolio/certificates', { rawBody: mp.body, contentType: mp.contentType }],
      ];
    }),
    runGroup(slices.projects, 'student:proj', (_stu, idx) => [
      ['list-proj', 'GET', '/api/student/portfolio/projects'],
      ['create-proj', 'POST', '/api/student/portfolio/projects', {
        json: {
          title: `LoadTest Project ${idx + 1}`,
          description: 'Full-stack portal load test project entry.',
          technologies: ['TypeScript', 'React', 'PostgreSQL'],
          githubUrl: `https://github.com/loadtest/proj-${idx + 1}`,
        },
      }],
    ]),
    runGroup(slices.teams, 'student:teams', (_stu, idx) => [
      ['list-teams', 'GET', '/api/student/teams'],
      ['list-invites', 'GET', '/api/student/team-invitations'],
      ['create-team', 'POST', '/api/student/teams', {
        json: {
          name: `LT Team ${idx + 1} ${Date.now()}`,
          eventId: 'hackathon-2026',
        },
      }],
    ]),
    runGroup(slices.leetcode, 'student:lc+etc', () => [
      ['lc:me', 'GET', '/api/student/leetcode/me'],
      ['lc:leaderboard', 'GET', '/api/student/leetcode/leaderboard'],
      ['events', 'GET', '/api/student/events'],
      ['voting', 'GET', '/api/student/voting'],
      ['search', 'GET', '/api/student/search?q=portal'],
    ]),
  ]);

  stopFlag.done = true;
  await adminPromise;

  const totalSec = (Date.now() - t0) / 1000;
  let totalReqs = 0, totalOk = 0, total429 = 0, total4xx = 0, total5xx = 0, totalNet = 0;
  const allTimes = [];
  const rows = [];

  for (const e of stats.values()) {
    const n = e.times.length;
    totalReqs += n;
    totalOk += e.ok;
    total429 += e.err429;
    total4xx += e.err4xx;
    total5xx += e.err5xx;
    totalNet += e.errNet;
    allTimes.push(...e.times);
    rows.push({
      group: e.group,
      label: e.label,
      n,
      ok: e.ok,
      err4xx: e.err4xx,
      err429: e.err429,
      err5xx: e.err5xx,
      errNet: e.errNet,
      p50: Math.round(pct(e.times, 50)),
      p95: Math.round(pct(e.times, 95)),
      max: Math.round(Math.max(...e.times)),
      statuses: e.statuses,
      sampleErr: e.sampleErr,
    });
  }

  rows.sort((a, b) => b.p95 - a.p95);

  console.log('\n=== SUMMARY ===');
  console.log(`Duration: ${totalSec.toFixed(2)}s | Total Requests: ${totalReqs} | RPS: ${(totalReqs / totalSec).toFixed(1)}`);
  console.log(`2xx: ${totalOk} (${((totalOk / totalReqs) * 100).toFixed(1)}%) | 4xx: ${total4xx} | 429: ${total429} | 5xx: ${total5xx} | Net/Timeout: ${totalNet}`);
  console.log(`Overall Latency: p50=${Math.round(pct(allTimes, 50))}ms | p95=${Math.round(pct(allTimes, 95))}ms | p99=${Math.round(pct(allTimes, 99))}ms | max=${Math.round(Math.max(...allTimes))}ms`);

  console.log('\n=== TOP 35 SLOWEST / ERRORED ENDPOINTS ===');
  for (const r of rows.slice(0, 35)) {
    const st = Object.entries(r.statuses).map(([k, v]) => `${k}:${v}`).join(',');
    const errNote = r.sampleErr ? ` | ${r.sampleErr}` : '';
    console.log(
      `${r.group.padEnd(16)} ${r.label.padEnd(22)} n=${String(r.n).padStart(3)} p50=${String(r.p50).padStart(5)}ms p95=${String(r.p95).padStart(5)}ms max=${String(r.max).padStart(5)}ms [${st}]${errNote}`
    );
  }

  const errored = rows.filter((r) => r.err4xx || r.err429 || r.err5xx || r.errNet);
  if (errored.length) {
    console.log('\n=== ALL ENDPOINTS WITH ERRORS ===');
    for (const r of errored) {
      const st = Object.entries(r.statuses).map(([k, v]) => `${k}:${v}`).join(',');
      console.log(`${r.group} | ${r.label} [${st}] ${r.sampleErr || ''}`);
    }
  }

  fs.writeFileSync(path.join(__dirname, 'results-full.json'), JSON.stringify({ totalSec, totalReqs, totalOk, total429, total4xx, total5xx, totalNet, rows }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
