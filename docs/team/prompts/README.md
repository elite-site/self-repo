# AI Vibe-Coding Playbook: How All 5 Members Prompt & Work Together

Using an AI coding agent makes you much faster—**if** you keep the agent inside clear guardrails. Without clear prompts, AI agents often invent wrong API shapes, edit another teammate's folder, break Light/Dark mode, add forbidden CSS gradients, or write code you don't understand.

Pick **your** prompt file below and copy-paste the prompts in order:

| Member | Your Prompt Guide |
|---|---|
| **1. Team Lead / Architect** | [01-team-lead-prompts.md](./01-team-lead-prompts.md) |
| **2. Backend Engineer** | [02-backend-prompts.md](./02-backend-prompts.md) |
| **3. Student Web Engineer** | [03-web-prompts.md](./03-web-prompts.md) |
| **4. Admin & Design Engineer** | [04-admin-design-prompts.md](./04-admin-design-prompts.md) |
| **5. QA & Integration Engineer** | [05-qa-prompts.md](./05-qa-prompts.md) |

---

## The Golden 4-Prompt Rhythm (Use This Every Task)

Never paste *"Build feature X"* and accept everything blindly. Always go through **4 short prompts**:

```text
[1. LEARN] ──► [2. DOUBTS] ──► [3. BUILD (Scope-Locked)] ──► [4. EXPLAIN & HANDOFF]
 (no edits)    (ask Lead)        (only your folder)            (learn + share card)
```

1. **Prompt 1 — LEARN:** Ask the agent to read `AGENTS.md`, your `docs/team/0X-*.md` guide, and the existing feature files, then explain how things work **without editing any files**.
2. **Prompt 2 — DOUBTS:** Paste your Team Lead's task brief and ask the agent to list questions/ambiguities to ask the Team Lead *before* coding.
3. **Prompt 3 — BUILD:** Give the agent the Lead's exact Contract Card, lock it strictly to **your folder**, and make it run `tsc`, `lint`, and `test`.
4. **Prompt 4 — EXPLAIN & HANDOFF:** Make the agent explain every line of its diff in plain English (so you master your own build!) and output a **Handoff Card** to paste into team chat.

---

## Shared Communication Templates (Paste Between Members)

### A. Feature Contract Card (Team Lead Shares on Day 1)
Every member pastes this **same block** into their agent so Backend, Web, Admin, and QA agree on exact names and types:

```text
FEATURE CONTRACT
- Feature & Goal: <2 sentences>
- Feature Flag: <e.g. FEATURE_NEW_THING (default false) or None>
- DB Changes (Lead-owned): <tables/columns in schema.prisma or None>
- Endpoints:
  1. <METHOD /path> | Auth: <Public | Student | Admin | Internal>
     Request body/query: <exact JSON fields & types>
     Response (200/201): <exact JSON fields & types>
     Errors: <400 VALIDATION_ERROR, 401, 403, 404, 409 ...>
- UI States Required: Loading skeleton, Error + Retry, Empty state, Success (Light & Dark mode)
- Out of Scope (DO NOT TOUCH): web/src/features/portfolio/, backend/src/modules/portfolio/, unrelated modules
```

### B. Handoff Card (Any Member Posts When Done)
Paste this into your team chat / PR so the next member can feed it straight into their AI agent:

```text
HANDOFF CARD
- Member & Role: <e.g. Member 2 - Backend>
- Branch: <e.g. feat/codechef-goal>
- Files Changed: <exact paths>
- Live Endpoint / Component / Token: <exact URL, JSON shape, or component props>
- How Teammates Test Locally: <npm run dev steps>
- Real Checks Passed: <exact commands + pass/fail output>
- Open Notes / Assumptions: <anything important>
```

---

## 5 Things You MUST Reject If Your AI Agent Suggests Them
1. **CSS gradients** (`linear-gradient`, `bg-gradient-*`) or **blue brand color** (ELITE brand is red `#E11D48`).
2. **Editing `portfolio/`** (`backend/src/modules/portfolio/` or `web/src/features/portfolio/`).
3. **Weakening rules to silence errors** (`as any`, `@ts-ignore`, empty `catch {}`, `console.log`, deleting failing tests, or turning off auth).
4. **Adding `zod` to `backend/`** or touching `.env*` / `*.xlsx` / already-merged `migrations/`.
5. **Raw Google Drive IDs (`driveFileId` or `drive.google.com`)** in any API response or frontend component (`SEC-4`).
