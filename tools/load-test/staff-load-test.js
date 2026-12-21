const fs = require('fs');
const path = require('path');
const http = require('http');

const BACKEND_DIR = '/home/candy/Projects/self-intro-portal/backend';
const { PrismaClient } = require(path.join(BACKEND_DIR, 'node_modules/@prisma/client'));
const jwt = require(path.join(BACKEND_DIR, 'node_modules/jsonwebtoken'));
const bcrypt = require(path.join(BACKEND_DIR, 'node_modules/bcryptjs'));

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5010';
const DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:5434/postgres?schema=public&connection_limit=5&pool_timeout=30';
const JWT_SECRET = 'loadtest_admin_jwt_secret_1234567890';

const prisma = new PrismaClient({ datasources: { db: { url: DATABASE_URL } } });
const agent = new http.Agent({ keepAlive: true, maxSockets: 200 });

async function seedStaff() {
  const hash = await bcrypt.hash('StaffPass123!', 8);
  const years = [1, 2, 3, 4];
  const sections = ['A', 'B', 'C', 'D'];
  const specs = [];

  for (let i = 1; i <= 10; i++) specs.push({ username: `LT_SUPER_${i}`, email: `ltsuper${i}@test.local`, role: 'SUPER_ADMIN' });
  for (let i = 1; i <= 5; i++) specs.push({ username: `LT_ADMIN_${i}`, email: `ltadmin${i}@test.local`, role: 'ADMIN' });
  for (let i = 1; i <= 20; i++) specs.push({ username: `LT_EVTMGR_${i}`, email: `ltevtmgr${i}@test.local`, role: 'EVENT_MANAGER' });
  for (let i = 1; i <= 30; i++) {
    const year = years[(i - 1) % 4];
    const section = sections[Math.floor((i - 1) / 4) % 4];
    specs.push({ username: `LT_TEACHER_${i}`, email: `ltteacher${i}@test.local`, role: 'TEACHER', assignedYear: year, assignedSection: section });
  }

  const accounts = [];
  for (const s of specs) {
    const rec = await prisma.adminUser.upsert({
      where: { email: s.email },
      update: { role: s.role, assignedYear: s.assignedYear ?? null, assignedSection: s.assignedSection ?? null },
      create: { ...s, passwordHash: hash },
    });
    accounts.push({
      id: rec.id,
      username: rec.username,
      role: rec.role,
      assignedYear: rec.assignedYear,
      assignedSection: rec.assignedSection,
      token: jwt.sign({ userId: rec.id, email: rec.email, username: rec.username, role: rec.role }, JWT_SECRET, { expiresIn: '2h' }),
    });
  }

  const submissions = await prisma.submission.findMany({ take: 20, select: { id: true, year: true, section: true } });
  const students = await prisma.student.findMany({ take: 40, select: { id: true, year: true, section: true } });
  await prisma.$disconnect();
  return { accounts, submissions, students };
}

function request(method, reqPath, token, body) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const url = new URL(BASE + reqPath);
    const headers = { 'Accept': '*/*', 'Authorization': `Bearer ${token}` };
    let payload = null;
    if (body !== undefined) {
      payload = Buffer.from(JSON.stringify(body));
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = payload.length;
    }

    const req = http.request(
      { hostname: url.hostname, port: url.port, path: url.pathname + url.search, method, headers, agent, timeout: 30000 },
      (res) => {
        let bytes = 0;
        let sample = '';
        res.on('data', (c) => {
          bytes += c.length;
          if (res.statusCode >= 400 && sample.length < 220) sample += c.toString('utf8');
        });
        res.on('end', () => resolve({ status: res.statusCode, ms: Number(process.hrtime.bigint() - start) / 1e6, bytes, error: null, sample }));
      }
    );
    req.on('timeout', () => { req.destroy(); resolve({ status: 0, ms: Number(process.hrtime.bigint() - start) / 1e6, bytes: 0, error: 'TIMEOUT', sample: '' }); });
    req.on('error', (err) => resolve({ status: 0, ms: Number(process.hrtime.bigint() - start) / 1e6, bytes: 0, error: err.code || err.message, sample: '' }));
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
function record(role, label, res) {
  const key = `${role} | ${label}`;
  let e = stats.get(key);
  if (!e) {
    e = { role, label, ok: 0, err4xx: 0, err429: 0, err5xx: 0, errNet: 0, bytes: 0, statuses: {}, sampleErr: '', times: [] };
    stats.set(key, e);
  }
  e.times.push(res.ms);
  e.bytes += res.bytes;
  const st = res.status || res.error || 'ERR';
  e.statuses[st] = (e.statuses[st] || 0) + 1;
  if (res.sample && !e.sampleErr) e.sampleErr = res.sample.replace(/\s+/g, ' ').slice(0, 120);
  if (res.status >= 200 && res.status < 300) e.ok++;
  else if (res.status === 429) e.err429++;
  else if (res.status >= 400 && res.status < 500) e.err4xx++;
  else if (res.status >= 500) e.err5xx++;
  else e.errNet++;
}

async function runOps(users, roleLabel, buildOps) {
  await Promise.all(
    users.map(async (u, idx) => {
      // Stagger arrivals slightly across a 1.2s window
      await new Promise((r) => setTimeout(r, (idx % 15) * 60 + Math.random() * 120));
      const ops = buildOps(u, idx);
      for (const [label, method, p, body] of ops) {
        const res = await request(method, p, u.token, body);
        record(roleLabel, label, res);
      }
    })
  );
}

async function main() {
  const { accounts, submissions, students } = await seedStaff();
  const supers = accounts.filter((a) => a.role === 'SUPER_ADMIN');
  const admins = accounts.filter((a) => a.role === 'ADMIN');
  const evtmgrs = accounts.filter((a) => a.role === 'EVENT_MANAGER');
  const teachers = accounts.filter((a) => a.role === 'TEACHER');

  console.log(`Seeded staff: ${supers.length} SUPER_ADMIN, ${admins.length} ADMIN, ${evtmgrs.length} EVENT_MANAGER, ${teachers.length} TEACHER (65 total)`);

  const health = await request('GET', '/health', supers[0].token);
  console.log(`Health check: status=${health.status} ${health.ms.toFixed(1)}ms`);
  if (health.status !== 200) throw new Error('Server not healthy');

  const coreAdminOps = (_u, idx) => [
    ['stats', 'GET', '/admin/api/stats'],
    ['submissions', 'GET', '/admin/api/submissions'],
    ['submissions:export', 'GET', '/admin/api/submissions/export'],
    ['moderation', 'GET', '/admin/api/moderation'],
    ['mod:videos', 'GET', '/admin/api/moderation/videos'],
    ['mod:resumes', 'GET', '/admin/api/moderation/resumes'],
    ['mod:achievements', 'GET', '/admin/api/moderation/achievements'],
    ['mod:certificates', 'GET', '/admin/api/moderation/certificates'],
    ['mod:projects', 'GET', '/admin/api/moderation/projects'],
    ['storage/drive', 'GET', '/admin/api/storage'],
    ['codechef:students', 'GET', '/admin/api/codechef/students'],
    ['codechef:leaderboard', 'GET', '/admin/api/codechef/leaderboard'],
    ['codechef:stats', 'GET', '/admin/api/codechef/stats'],
    ['codechef:export', 'GET', '/admin/api/codechef/export'],
    ['leetcode:leaderboard', 'GET', '/admin/api/leetcode/leaderboard'],
    ['resources', 'GET', '/admin/api/resources'],
    ['resume:jobs', 'GET', '/admin/api/resume/jobs'],
    ['announcements', 'GET', '/admin/api/announcements'],
    ['analytics', 'GET', '/admin/api/analytics'],
    ['events', 'GET', '/admin/api/events'],
    ['registrations', 'GET', '/admin/api/registrations'],
    ['registrations:export', 'GET', '/admin/api/registrations/export'],
    ['teams', 'GET', '/admin/api/teams'],
    ['email:status', 'GET', '/admin/api/email/status'],
    ['email:quota', 'GET', '/admin/api/email/quota'],
    ['email:automations', 'GET', '/admin/api/email/automations'],
    ['email:history', 'GET', '/admin/api/email/history'],
    ['email:templates', 'GET', '/admin/api/email/templates'],
    ['sub:rate', 'PATCH', `/admin/api/submissions/${submissions[idx % submissions.length].id}/rating`, { rating: ['GOOD', 'AVERAGE', 'POOR'][idx % 3] }],
  ];

  const t0 = Date.now();
  await Promise.all([
    runOps(supers, 'SUPER_ADMIN(10)', (u, idx) => [
      ...coreAdminOps(u, idx),
      ['settings', 'GET', '/admin/api/portal/settings'],
      ['roles', 'GET', '/admin/api/portal/roles'],
      ['admins', 'GET', '/admin/api/portal/admins'],
      ['permissions', 'GET', '/admin/api/portal/permissions'],
      ['activity-logs', 'GET', '/admin/api/activity-logs'],
      ['activity-logs:export', 'GET', '/admin/api/activity-logs/export'],
    ]),
    runOps(admins, 'ADMIN(5)', (u, idx) => coreAdminOps(u, idx)),
    runOps(evtmgrs, 'EVENT_MGR(20)', (_u, _idx) => [
      ['me:home', 'GET', '/admin/api/me/home'],
      ['events', 'GET', '/admin/api/events'],
      ['registrations', 'GET', '/admin/api/registrations'],
      ['registrations:export', 'GET', '/admin/api/registrations/export'],
      ['teams', 'GET', '/admin/api/teams'],
      ['announcements', 'GET', '/admin/api/announcements'],
      ['analytics', 'GET', '/admin/api/analytics'],
    ]),
    runOps(teachers, 'TEACHER(30)', (u, idx) => {
      const myStu = students.find((s) => s.year === u.assignedYear && s.section === u.assignedSection) || students[0];
      return [
        ['me', 'GET', '/admin/api/teacher/me'],
        ['students', 'GET', '/admin/api/teacher/students'],
        ['students:export', 'GET', '/admin/api/teacher/students/export'],
        ['student:detail', 'GET', `/admin/api/teacher/students/${myStu.id}`],
        ['moderation', 'GET', '/admin/api/teacher/moderation'],
        ['voting', 'GET', '/admin/api/teacher/voting'],
        ['announcements', 'GET', '/admin/api/teacher/announcements'],
        ['analytics', 'GET', '/admin/api/teacher/analytics'],
        ['announce:create', 'POST', '/admin/api/teacher/announcements', { title: `LT Note ${idx + 1}`, message: 'Load test class announcement.' }],
      ];
    }),
  ]);

  const totalSec = (Date.now() - t0) / 1000;
  let totalReqs = 0, totalOk = 0, total429 = 0, total4xx = 0, total5xx = 0, totalNet = 0, totalBytes = 0;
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
    totalBytes += e.bytes;
    allTimes.push(...e.times);
    rows.push({
      role: e.role,
      label: e.label,
      n,
      ok: e.ok,
      err4xx: e.err4xx,
      err429: e.err429,
      err5xx: e.err5xx,
      errNet: e.errNet,
      kb: +(e.bytes / 1024).toFixed(1),
      p50: Math.round(pct(e.times, 50)),
      p95: Math.round(pct(e.times, 95)),
      max: Math.round(Math.max(...e.times)),
      statuses: e.statuses,
      sampleErr: e.sampleErr,
    });
  }

  rows.sort((a, b) => b.p95 - a.p95);

  console.log('\n=== SUMMARY ===');
  console.log(`Duration: ${totalSec.toFixed(2)}s | Total Requests: ${totalReqs} | RPS: ${(totalReqs / totalSec).toFixed(1)} | Data: ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
  console.log(`2xx: ${totalOk} (${((totalOk / totalReqs) * 100).toFixed(1)}%) | 4xx: ${total4xx} | 429: ${total429} | 5xx: ${total5xx} | Net/Timeout: ${totalNet}`);
  console.log(`Overall Latency: p50=${Math.round(pct(allTimes, 50))}ms | p95=${Math.round(pct(allTimes, 95))}ms | p99=${Math.round(pct(allTimes, 99))}ms | max=${Math.round(Math.max(...allTimes))}ms`);

  console.log('\n=== TOP 30 SLOWEST OPERATIONS (by p95) ===');
  for (const r of rows.slice(0, 30)) {
    const st = Object.entries(r.statuses).map(([k, v]) => `${k}:${v}`).join(',');
    console.log(
      `${r.role.padEnd(16)} ${r.label.padEnd(22)} n=${String(r.n).padStart(2)} p50=${String(r.p50).padStart(5)}ms p95=${String(r.p95).padStart(5)}ms max=${String(r.max).padStart(5)}ms ${String(r.kb).padStart(7)}KB [${st}]`
    );
  }

  const errored = rows.filter((r) => r.err4xx || r.err429 || r.err5xx || r.errNet);
  console.log(`\n=== OPERATIONS WITH ERRORS (${errored.length}) ===`);
  for (const r of errored) {
    const st = Object.entries(r.statuses).map(([k, v]) => `${k}:${v}`).join(',');
    console.log(`${r.role} | ${r.label} [${st}] ${r.sampleErr}`);
  }

  fs.writeFileSync(path.join(__dirname, 'results-staff.json'), JSON.stringify({ totalSec, totalReqs, totalOk, total429, total4xx, total5xx, totalNet, totalBytes, rows }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
