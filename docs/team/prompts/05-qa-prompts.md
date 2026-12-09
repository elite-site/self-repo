# Member 5 Prompts: QA, Testing & Integration Vibe-Coding Guide

Copy-paste these prompts in order to **review feature specs for missing edge cases**, **write Vitest/Supertest/RTL tests**, **audit security (`SEC-4`, `SEC-5`) and Light/Dark UI**, and **sign off before release**.

---

## Prompt 1: Learn Existing Tests & Coverage Gaps (NO File Edits)
Run this before testing a feature:

```text
Read AGENTS.md (sections 8, 11, 12, 15, 16), docs/testing.md, docs/team/prompts/README.md, and docs/team/05-qa-and-integration-engineer.md.
Now read the existing test files for [FEATURE_NAME] (or similar tests like backend/tests/codechef.test.ts, web/src/features/codechef/api/index.test.ts, admin-client/src/shared/api/client.test.ts).
Do NOT edit any files. Explain to me in simple English:
1. How tests are structured and how external services are mocked (`vi.mock`).
2. What edge cases are already tested vs. what is missing.
```

---

## Prompt 2: Audit the Feature Contract for Edge Cases (Day 1 Shift-Left QA)
Run this as soon as the Team Lead shares a Feature Contract Card:

```text
Read docs/team/05-qa-and-integration-engineer.md and docs/security.md.
Here is our Team Lead's Feature Contract Card:
[PASTE FEATURE CONTRACT CARD]

List every test scenario and edge case we must verify before this feature ships:
1. Auth & Permissions (401 unauthenticated, 403 wrong role/semester, ownership checks).
2. Validation & Errors (400 field `details`, 404 missing ID, 409 duplicate/concurrent updates, `requestId` present, no SQL/stack leaks).
3. Security & Privacy (SEC-4 zero raw Google Drive IDs/links, SEC-5 synthetic test data only, SEC-9 visibility enforced in DB query).
4. Frontend 4 States & UI (Loading skeleton, Error + retry, Empty state, Success, disabled-while-pending Button, inline errors, Light/Dark mode contrast, mobile 375px layout, zero CSS gradients).

Also list any questions I should ask the Team Lead before writing tests. Do NOT edit any files yet.
```

---

## Prompt 3: Write Backend & Frontend Automated Tests (Scope-Locked)
Once Backend, Web, or Admin code is ready (or while mocking the contract):

```text
Follow AGENTS.md (TEST-1 through TEST-6, SEC-5) and docs/team/05-qa-and-integration-engineer.md.
Here is the Feature Contract / Handoff Card:
[PASTE CONTRACT OR HANDOFF CARD]

Hard rules for your edits:
- ONLY edit test files in backend/tests/, web/src/**/*.test.{ts,tsx}, or admin-client/src/**/*.test.{ts,tsx}. Do NOT edit production source files unless I explicitly ask.
- NEVER edit portfolio/ or copy web/tests/sso-smoke.spec.ts fixture patterns.
- Use 100% synthetic test data ONLY (e.g. `22TEST001`, `synthetic@example.edu`). Never use real student names, roll numbers, emails, or `.env*` values.
- Mock external adapters (Drive, GitHub, CodeChef, Resend, R2) with `vi.mock`—never mock the behavior under test.
- Backend tests must check: 401, 403/404 wrong owner, 400 validation `details` + `requestId`, 409 conflict/concurrency (where applicable), and happy path.
- Frontend tests must check: Loading, Error + retry, Empty state, Success state, `ApiError` normalization, and `import.meta.env.DEV` mock gating (where applicable).

Run the exact test commands after writing:
- cd backend && npx vitest run [TEST_FILE]
- cd web && npx vitest run [TEST_FILE]
- cd admin-client && npx vitest run [TEST_FILE]
Show me the real passing output.
```

---

## Prompt 4: Reproduce a Bug Red-First (`TEST-2`)
When you spot a bug during `npm run dev` manual testing:

```text
Read AGENTS.md (TEST-2) and docs/team/05-qa-and-integration-engineer.md.
I found this bug while testing locally:
[DESCRIBE STEPS TO REPRODUCE, EXPECTED BEHAVIOR, ACTUAL BEHAVIOR, AND ANY requestId / CONSOLE ERROR]

1. Write a clean, synthetic-data regression test in the appropriate test file that reproduces this exact bug and FAILS right now.
2. Run `npx vitest run [TEST_FILE]` and confirm it fails for the right reason.
3. Do NOT weaken any existing tests. Summarize the failing test + root cause so the owning member (M2/M3/M4) can fix it cleanly.
```

---

## Prompt 5: Pre-Release Full Verification & Security Audit
Run this before the Team Lead merges the feature to `main`:

```text
Read docs/README.md, docs/testing.md, and docs/team/05-qa-and-integration-engineer.md.
1. Inspect `git diff main...HEAD` for security and UI compliance:
   - Any raw Drive IDs or drive.google.com URLs in responses or UI? (SEC-4)
   - Any CSS gradients (`gradient-`, `linear-gradient`) or raw palette classes (`bg-slate-`, `text-rose-`) or blue brand colors?
   - Any real student data, `.env*`, `console.log`, `as any`, or `portfolio/` edits?
2. Run the full verification commands for every touched package:
   - cd backend && npx tsc --noEmit && npm run lint && npm test && npx prisma validate
   - cd web && npx tsc --noEmit && npm run lint && npm test && npm run build
   - node tools/check-bundle-size.mjs web/dist
   - cd admin-client && npx tsc --noEmit && npm run lint && npm test && npm run build
   - npm run tokens:check && npm run check:contrast && node tools/check-utilities.mjs
   - node tools/check-migrations.mjs origin/main
3. Explain what passed, what failed, and anything "Not run" with the exact reason (never fabricate a pass).
4. Write a short QA Sign-Off Handoff Card for the Team Lead.
```
