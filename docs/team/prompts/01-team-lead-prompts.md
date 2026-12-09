# Member 1 Prompts: Team Lead / Architect Vibe-Coding Guide

Use these copy-paste prompts to **shape features**, **design safe database & API contracts**, **review your teammates' AI-generated code**, and **unblock bugs** without letting agents break repo rules.

---

## Prompt 1: Turn an Idea Into a 1-Page Feature Contract (Day 1)
Use this before Members 2–5 start coding so everyone gets identical API shapes and scope:

```text
Read AGENTS.md, docs/team/README.md, docs/team/01-team-lead.md, and docs/operations.md.
I am the Team Lead. Our team wants to build:
[DESCRIBE FEATURE OR CHANGE IN 2-3 SENTENCES]

Do NOT edit any code yet. Inspect the relevant existing modules in backend/src/modules/, web/src/features/, admin-client/src/features/, and backend/prisma/schema.prisma, then produce:
1. A 1-page Feature Contract Card (Goal, Feature Flag if needed, exact additive Prisma schema changes, exact HTTP endpoints, Auth middleware, exact JSON Request/Response DTOs, Domain error codes, and Out-of-Scope items).
2. A 5-member task split (what Member 2 Backend, Member 3 Web, Member 4 Admin/Design, and Member 5 QA should each build in parallel).
3. Any risks or open questions (SEC-4 Drive URLs, portfolio freeze, expand/switch/contract migrations, or existing bugs in neighboring code).
```

---

## Prompt 2: Make Safe Core / Schema Edits (Lead-Only Files)
Use this when you need to update `backend/prisma/schema.prisma`, `backend/src/server.ts`, `backend/src/config/env.ts`, or `web/src/App.tsx`:

```text
Read AGENTS.md (especially sections 4, 10, 11, and 16) and docs/architecture/database.md.
I need to make this core platform change:
[PASTE EXACT CONTRACT / SCHEMA CHANGE]

Rules:
- Follow expand/switch/contract: additive schema changes only (no DROP, no column renames/retypes, no CONCURRENTLY, never edit existing files in backend/prisma/migrations/).
- Never touch web/src/features/portfolio/ or backend/src/modules/portfolio/.
- Never read or print .env* or *.xlsx files.
- Keep server.ts free of business logic and env reads inside backend/src/config/env.ts only.

Explain your plan in 3 sentences first, apply the minimal change, then run:
- cd backend && npx tsc --noEmit && npx prisma validate
- node tools/check-migrations.mjs origin/main
Show me the exact output and explain every line of your diff so I understand it.
```

---

## Prompt 3: Review a Teammate's PR / Branch With Your Agent
Before merging a PR from Members 2–5, paste this to catch hidden AI mistakes:

```text
Read AGENTS.md section 18 (Self-review checklist) and docs/team/README.md.
Inspect the current git diff (or files changed in this PR: [LIST FILES OR RUN git diff main...HEAD]).
Do NOT modify files. Act as a strict senior code reviewer and check for:
1. Layer violations (Prisma in controllers/services, fetch inside useEffect, shared/ importing features/, deep imports bypassing modules/<name>/index.ts).
2. Security defects (missing requireStudentAuth/requireAdminAuth, trusting studentId from req.body, raw Google Drive IDs / drive.google.com URLs, real student data in tests, raw process.env reads).
3. Forbidden UI/code patterns (CSS gradients, blue brand color instead of ELITE red #E11D48, hardcoded hex/bg-slate-* classes, missing loading/error/empty/success states, as any, console.log, empty catch {}).
4. Touched frozen portfolio/ files or merged migrations.
5. Missing tests or unverified claims.

Give me a short pass/fail review list with exact file + line numbers so I can give clear feedback to my teammate.
```

---

## Prompt 4: Debug a Tricky Full-Stack or CI Failure
When a teammate is stuck and brings a broken build, `requestId`, or CI error:

```text
Read AGENTS.md and docs/testing.md.
A teammate hit this issue:
- Package(s): [backend / web / admin-client / CI]
- Exact error / requestId / failing command output:
[PASTE ERROR LOG HERE]

First explain the root cause in plain English by reading the exact files involved (do NOT guess). Tell me which member owns the fix and give me the exact minimal steps or fix to verify it.
```

---

## Prompt 5: Explain Any Part of the Repo to Teach Your Team
Use this anytime a member asks *"How does X work?"* and you want a clear explanation grounded in the real code:

```text
Read the actual files for [FEATURE OR SYSTEM, e.g. video-cache / auth / theme toggle] across backend/, web/, and admin-client/.
Explain how it works step-by-step in beginner-friendly English with exact file paths, function names, and a simple text flow diagram. Do not edit any files.
```
