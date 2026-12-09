# Member 2 Prompts: Backend Engineer Vibe-Coding Guide (`backend/`)

Copy-paste these prompts in order whenever you work on a task in `backend/`. Never jump straight to coding before running **Prompt 1** and **Prompt 2**!

---

## Prompt 1: Learn the Feature First (NO File Edits)
Run this before touching anything so you understand how your backend module works:

```text
Read AGENTS.md (sections 4, 8, 9, 10, 11) and docs/team/02-backend-engineer.md.
Now read all files inside backend/src/modules/[MODULE_NAME]/ (and its related model in backend/prisma/schema.prisma).
Do NOT edit any files. Explain to me in simple English:
1. What each file in this module does (routes, schemas, controller, service, repository, types, index.ts).
2. Every endpoint URL, who can call it (public/student/admin/internal), and what JSON it returns.
3. How errors and database queries work here.
```

---

## Prompt 2: Find Doubts to Ask the Team Lead
Paste the task or Contract Card from your Team Lead:

```text
Read docs/team/02-backend-engineer.md.
Here is the task / Contract Card from my Team Lead:
[PASTE CONTRACT CARD OR TASK]

Before writing any code, check backend/prisma/schema.prisma and backend/src/modules/[MODULE_NAME]/.
List every missing detail, edge case, or doubt I must ask my Team Lead first (for example: missing DB columns, exact response DTO keys, auth role, feature flag, or whether another module needs to be called via index.ts).
Do NOT edit any files yet.
```

*(Send those questions to your Team Lead, get the answers, then move to Prompt 3.)*

---

## Prompt 3: Build Backend Code (Strictly Scope-Locked)
Paste the Contract Card + Lead's answers here:

```text
Follow AGENTS.md and docs/team/02-backend-engineer.md strictly.
Contract & Lead answers:
[PASTE CONTRACT CARD + LEAD ANSWERS]

Hard rules for your edits:
- ONLY edit files inside backend/src/modules/[MODULE_NAME]/, backend/src/jobs/ (if needed), and backend/tests/.
- Do NOT edit backend/src/modules/portfolio/, backend/prisma/migrations/, backend/.env*, or any frontend files.
- Keep layers strict: routes -> controller -> service -> repository -> Prisma.
- Put Prisma calls ONLY in *.repository.ts with explicit `select` projections.
- Validate inputs in *.schemas.ts using plain TypeScript parser functions matching existing modules (do NOT install or import zod).
- Never trust studentId from req.body; take it from the authenticated session and check ownership in the service.
- Throw typed AppError subclasses (ValidationError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError, RateLimitError, UpstreamError). Wrap route handlers with asyncHandler.
- Never return raw Google Drive IDs or drive.google.com URLs (SEC-4). Never use console.log or empty catch {}.
- Write synthetic-data Vitest + Supertest tests in backend/tests/ covering auth (401/403), invalid input (400), missing/wrong owner (404), and the happy path.

When finished, run:
cd backend && npx tsc --noEmit && npm run lint && npx vitest run [YOUR_TEST_FILE] && npx prisma validate
Report the exact real command outputs.
```

---

## Prompt 4: Fix a Bug Using Red-Green Testing (`TEST-2`)
When QA or a teammate reports a backend bug:

```text
Read AGENTS.md (TEST-2) and docs/team/02-backend-engineer.md.
Bug report:
[PASTE BUG DESCRIPTION / REQUEST ID / FAILING INPUT]

Step 1: Read the relevant module files and find the root cause. Explain why it happens in simple English.
Step 2: Write a regression test in backend/tests/ using synthetic data that reproduces the bug and FAILS before the fix. Run it and confirm it fails.
Step 3: Fix the root cause cleanly inside backend/src/modules/[MODULE_NAME]/ without duplicating logic.
Step 4: Re-run `cd backend && npx tsc --noEmit && npm run lint && npx vitest run` and show me the real passing output.
```

---

## Prompt 5: Learn Every Line You Changed + Create Teammate Handoff Card
Run this before committing or opening your PR so you learn from the code and help Members 3, 4, and 5:

```text
Look at `git diff` for my changes.
1. Walk me through every file and function changed in simple English and explain WHY each change was written that way (so I can answer questions in code review).
2. Check if there are any console.log, `any`, raw Drive IDs, or missing error checks left behind.
3. Write a concise Handoff Card following docs/team/prompts/README.md with: Branch, Files Changed, Exact API URLs + JSON Request/Response shapes + Error codes, How to test with `npm run dev`, and the exact command outputs I observed.
```
