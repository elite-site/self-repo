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

function request(method, reqPath, token, body) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const url = new URL(BASE + reqPath);
    const headers = { 'Accept': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    let payload = null;
    if (body !== undefined) {
      payload = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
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
        let bytes = 0;
        res.on('data', (chunk) => { bytes += chunk.length; });
        res.on('end', () => {
          const ms = Number(process.hrtime.bigint() - start) / 1e6;
          resolve({ status: res.statusCode, ms, bytes, error: null });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      resolve({ status: 0, ms, bytes: 0, error: 'TIMEOUT' });
    });
    req.on('error', (err) => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      resolve({ status: 0, ms, bytes: 0, error: err.code || err.message });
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
    entry = { group, label, ok: 0, err4xx: 0, err5xx: 0, err429: 0, errNet: 0, statuses: {}, times: [] };
    stats.set(key, entry);
  }
  entry.times.push(res.ms);
  const s = res.status || res.error || 'ERR';
  entry.statuses[s] = (entry.statuses[s] || 0) + 1;
  if (res.status >= 200 && res.status < 300) entry.ok++;
  else if (res.status === 429) entry.err429++;
  else if (res.status >= 400 && res.status < 500) entry.err4xx++;
  else if (res.status >= 500) entry.err5xx++;
  else entry.errNet++;
}

async function runGroup(students, groupName, actions, waves = 1) {
  await Promise.all(
    students.map(async (stu, idx) => {
      // Stagger within a 1.5s arrival window to simulate auditorium burst
      await new Promise((r) => setTimeout(r, (idx % 40) * 35 + Math.random() * 150));
      for (let w = 0; w < waves; w++) {
        for (const [label, method, p, body] of actions) {
          const res = await request(method, p, stu.token, body);
          record(groupName, label, res);
        }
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
    ['resources', 'GET', '/admin/api/resources'],
    ['resume:jobs', 'GET', '/admin/api/resume/jobs'],
    ['announcements', 'GET', '/admin/api/announcements'],
    ['analytics', 'GET', '/admin/api/analytics'],
    ['events', 'GET', '/admin/api/events'],
    ['registrations', 'GET', '/admin/api/registrations'],
    ['teams', 'GET', '/admin/api/teams'],
    ['email:status', 'GET', '/admin/api/email/status'],
    ['email:history', 'GET', '/admin/api/email/history'],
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
    dashboard: s.slice(0, 60),
    videos: s.slice(60, 115),
    learn: s.slice(115, 170),
    resume: s.slice(170, 225),
    profile: s.slice(225, 270),
    codechef: s.slice(270, 310),
    github: s.slice(160, 200),
    browse: s.slice(350, 400),
  };

  console.log('Starting 400-student + sub-admin + all-admin-pages load test...');
  console.log('Distribution:', Object.fromEntries(Object.entries(slices).map(([k, v]) => [k, v.length])));

  const t0 = Date.now();
  const stopFlag = { done: false };

  const adminPromise = runAdminLoop(stopFlag);

  await Promise.all([
    runGroup(slices.dashboard, 'student:dashboard', [
      ['me', 'GET', '/api/student/me'],
      ['dashboard', 'GET', '/api/student/dashboard'],
      ['notifications', 'GET', '/api/student/notifications'],
    ], 1),
    runGroup(slices.videos, 'student:videos', [
      ['public-videos', 'GET', '/api/public/videos'],
      ['featured-videos', 'GET', '/api/public/videos/featured'],
      ['video-ticket', 'POST', '/api/student/submission/media/video-ticket', {}],
    ], 1),
    runGroup(slices.learn, 'student:learn', [
      ['learning-home', 'GET', '/api/student/learning/home'],
      ['resources', 'GET', '/api/student/resources'],
      ['semesters', 'GET', '/api/student/resources/semesters'],
    ], 1),
    runGroup(slices.resume, 'student:resume', [
      ['resumes', 'GET', '/api/student/resume'],
      ['prefill', 'GET', '/api/student/resume/prefill'],
      ['drafts', 'GET', '/api/student/resume/draft'],
    ], 1),
    runGroup(slices.profile, 'student:profile', [
      ['profile', 'GET', '/api/student/profile'],
      ['portfolio', 'GET', '/api/student/portfolio'],
      ['skills', 'GET', '/api/student/profile/skills'],
    ], 1),
    runGroup(slices.codechef, 'student:codechef', [
      ['status', 'GET', '/api/student/codechef/status'],
      ['details', 'GET', '/api/student/codechef/details'],
    ], 1),
    runGroup(slices.github, 'student:github', [
      ['status', 'GET', '/api/student/github'],
      ['summary', 'GET', '/api/student/github/summary'],
      ['contributions', 'GET', '/api/student/github/contributions'],
    ], 1),
    runGroup(slices.browse, 'student:browse', [
      ['events', 'GET', '/api/student/events'],
      ['voting', 'GET', '/api/student/voting'],
      ['search', 'GET', '/api/student/search?q=portal'],
      ['directory', 'GET', '/api/public/students?page=1&limit=24'],
    ], 1),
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
    });
  }

  rows.sort((a, b) => b.p95 - a.p95);

  console.log('\n=== SUMMARY ===');
  console.log(`Duration: ${totalSec.toFixed(2)}s | Total Requests: ${totalReqs} | RPS: ${(totalReqs / totalSec).toFixed(1)}`);
  console.log(`2xx: ${totalOk} (${((totalOk / totalReqs) * 100).toFixed(1)}%) | 4xx: ${total4xx} | 429: ${total429} | 5xx: ${total5xx} | Net/Timeout: ${totalNet}`);
  console.log(`Overall Latency: p50=${Math.round(pct(allTimes, 50))}ms | p95=${Math.round(pct(allTimes, 95))}ms | p99=${Math.round(pct(allTimes, 99))}ms | max=${Math.round(Math.max(...allTimes))}ms`);

  console.log('\n=== SLOWEST / ALL ENDPOINTS (sorted by p95 desc) ===');
  for (const r of rows) {
    const st = Object.entries(r.statuses).map(([k, v]) => `${k}:${v}`).join(',');
    console.log(
      `${r.group.padEnd(18)} ${r.label.padEnd(22)} n=${String(r.n).padStart(3)} p50=${String(r.p50).padStart(5)}ms p95=${String(r.p95).padStart(5)}ms max=${String(r.max).padStart(5)}ms [${st}]`
    );
  }

  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify({ totalSec, totalReqs, totalOk, total429, total4xx, total5xx, totalNet, rows }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
