# Local Load Tests (Render Free + Supabase Free Profile)

Reusable scripts to stress-test the compiled backend against an **isolated local PostgreSQL** instance without touching production Supabase or Google Drive.

> **Never point `DATABASE_URL` at production.** Always use a local Postgres DB (e.g. `127.0.0.1:5434`).

## Scripts

| File | Purpose |
|---|---|
| `seed-400.js` | Seeds 400 students (years 1–4, sections A–D), 5 admins, submissions, videos, resumes, drafts, jobs, portfolio items, GitHub/CodeChef/LeetCode accounts, LearningHub courses, resources, announcements, voting, notifications, and activity logs. Outputs `tokens.json`. |
| `load-test.js` | 400 concurrent students (dashboard, videos, learn, resume, profile, CodeChef, GitHub, browse) + sub-admins + all 26 admin read endpoints. |
| `load-test-full.js` | Expanded 400-student test including **fake PDF multipart uploads** (resume, achievements, certificates), project/team creation, LeetCode, GitHub, CodeChef, LearningHub, Email admin (all 5 endpoints), sub-admins, and all 30 admin pages. |
| `staff-load-test.js` | 65 concurrent staff accounts (**10 `SUPER_ADMIN`, 5 `ADMIN`, 20 `EVENT_MANAGER`, 30 `TEACHER`**) performing reads, CSV/Excel exports, Drive/storage checks, moderation queues, ratings, and announcements against the 400 students. |

## Typical Usage

1. **Start a local Postgres 16 DB on port `5434`** tuned like Supabase Free:
   - `max_connections = 60`
   - `shared_buffers = 128MB`
   - `work_mem = 4MB`
   - `maintenance_work_mem = 32MB`
   - `effective_cache_size = 256MB`
   - `log_min_duration_statement = 200`

2. **Push schema & seed 400 students:**
   ```bash
   cd backend
   DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5434/postgres?schema=public&connection_limit=5&pool_timeout=30" \
   DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:5434/postgres?schema=public" \
   npx prisma db push --skip-generate --accept-data-loss
   npx tsc
   node ../tools/load-test/seed-400.js
   ```

3. **Start the compiled backend with Render Free limits** (`1` CPU core, `400 MB` heap cap, `connection_limit=5`):
   ```bash
   cd backend
   env \
     SKIP_DOTENV=true \
     NODE_ENV=development \
     PORT=5010 \
     DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5434/postgres?schema=public&connection_limit=5&pool_timeout=30&connect_timeout=15&socket_timeout=45" \
     DIRECT_URL="postgresql://postgres:postgres@127.0.0.1:5434/postgres?schema=public" \
     DB_CONNECTION_LIMIT=5 \
     SLOW_QUERY_THRESHOLD_MS=200 \
     JWT_SECRET="loadtest_admin_jwt_secret_1234567890" \
     STUDENT_JWT_SECRET="loadtest_student_jwt_secret_1234567890" \
     FEATURE_CODECHEF=true \
     FEATURE_LEARNINGHUB=true \
     FEATURE_GITHUB_PORTFOLIO=true \
     ACTIVE_EVENT_ID="self-introduction-2026" \
     taskset -c 0 node --max-old-space-size=400 dist/server.js
   ```

4. **Run any load test in another terminal:**
   ```bash
   BASE_URL="http://127.0.0.1:5010" node tools/load-test/load-test.js
   BASE_URL="http://127.0.0.1:5010" node tools/load-test/load-test-full.js
   BASE_URL="http://127.0.0.1:5010" node tools/load-test/staff-load-test.js
   ```
   *(Each script writes its raw JSON summary alongside itself: `results.json`, `results-full.json`, `results-staff.json`.)*
