# Member 4 Prompts: Admin Portal & Design System Vibe-Coding Guide (`admin-client/` + `shared/`)

Copy-paste these prompts in order whenever you build in `admin-client/` or update design tokens in `shared/`.

---

## Prompt 1: Learn the Admin Feature & Token System (NO File Edits)
Run this before touching any admin or token file:

```text
Read AGENTS.md (sections 4, 8, 12, 16) and docs/team/04-admin-and-design-engineer.md.
Now read all files inside admin-client/src/features/[FEATURE_NAME]/, admin-client/src/shared/ui/index.ts, and the top 100 lines of shared/tokens.mjs.
Do NOT edit any files. Explain to me in simple English:
1. How admin-client calls `/admin/api/...` using httpOnly cookies and React Query hooks.
2. Which shared admin components (Dialog, ConfirmDialog, BrandedLoading) are used here.
3. How editing shared/tokens.mjs flows into shared/tokens.css and Tailwind in BOTH web/ and admin-client/.
```

---

## Prompt 2: Find Doubts to Ask the Team Lead
Paste the Contract Card or Backend Handoff Card:

```text
Read docs/team/04-admin-and-design-engineer.md.
Here is my task / Backend Handoff Card:
[PASTE CONTRACT CARD OR BACKEND HANDOFF CARD]

Check admin-client/src/features/[FEATURE_NAME]/, admin-client/src/App.tsx, and shared/tokens.mjs.
List every question I need to ask my Team Lead (or Member 2/3) before coding—such as exact `/admin/api/...` query parameters (`page`, `limit`, `search`), RBAC role permissions, whether a new token is needed in shared/tokens.mjs, or which destructive actions need ConfirmDialog.
Do NOT edit any files yet.
```

*(Ask your Team Lead, get answers, then move to Prompt 3.)*

---

## Prompt 3: Build Admin UI Code (Strictly Scope-Locked)
Paste the Contract / Backend Handoff + Lead's answers:

```text
Follow AGENTS.md and docs/team/04-admin-and-design-engineer.md strictly.
Contract & Lead answers:
[PASTE CONTRACT / BACKEND HANDOFF + LEAD ANSWERS]

Hard rules for your edits:
- ONLY edit files inside admin-client/src/features/[FEATURE_NAME]/. Ask me before touching admin-client/src/App.tsx, admin-client/src/shared/, or shared/tokens.mjs.
- NEVER edit backend/, web/, or admin-client/.env*.
- Strict flow: Page -> Component -> React Query Hook -> api/index.ts -> @/shared/api/client. Import `api/index` directly (no 1-line api.ts barrels).
- Reuse @/shared/ui primitives (Dialog, ConfirmDialog, BrandedLoading). Every destructive action (delete, reject, unlink, purge) MUST require ConfirmDialog and disable the button while pending.
- Paginate lists (`page`, `limit`, `search`); wrap wide tables in `overflow-x-auto` so the page never scrolls horizontally.
- Implement Loading, Error + Retry, Empty, and Success states. Gate any dev mock data strictly behind `import.meta.env.DEV`.
- Styling rules: Semantic token classes ONLY (`bg-surface`, `text-ink`, `border-edge`, `bg-brand`, `text-status-*`). NO hardcoded hex colors, NO raw palette classes (`bg-slate-*`, `text-rose-*`), NO CSS gradients (`bg-gradient-*`, `linear-gradient`), and brand color is ELITE red (#E11D48), NOT blue.
- Verify both Light and Dark mode (`AdminThemeProvider` / `data-theme="dark"`).
- Write synthetic-data Vitest tests in admin-client/src/features/[FEATURE_NAME]/.

When finished, run:
cd admin-client && npx tsc --noEmit && npm run lint && npm test && npm run build
Report the exact real command outputs.
```

---

## Prompt 4: Add or Update a Design Token in `shared/` (After Lead Approval)
Only run this when Team Lead + Member 3 approve a new/updated token:

```text
Read shared/tokens.mjs, shared/tailwind-preset.mjs, and docs/team/04-admin-and-design-engineer.md.
I have Team Lead approval to add/update this semantic token for BOTH Light and Dark mode:
[DESCRIBE TOKEN NAME AND PURPOSE]

Rules:
- Never add CSS gradients.
- Brand hue is ELITE red (#E11D48); blue is ONLY for info/review status indicators.
- Ensure WCAG contrast >= 4.5:1 for text tokens and >= 3:1 for borders/focus in BOTH themes.
- Edit shared/tokens.mjs (and shared/tailwind-preset.mjs only if exposing a new utility class), then run:
  npm run tokens
  npm run tokens:check
  npm run check:contrast
  node tools/check-utilities.mjs

Show me the exact output of every command and explain how Member 3 and I should use the new utility class.
```

---

## Prompt 5: Learn Every Line You Changed + Create Teammate Handoff Card
Run this before opening your PR:

```text
Inspect `git diff` for my changes in admin-client/ and shared/.
1. Explain every changed file, React Query hook, token, and UI state in simple English so I understand my build completely.
2. Confirm there are zero CSS gradients, zero hardcoded hex/palette classes, zero console.log statements, and all wide tables scroll inside their container.
3. Write a concise Handoff Card (docs/team/prompts/README.md format) listing: Branch, Files Changed, `/admin/...` routes or new token classes added, How to test in Light & Dark mode via `npm run dev` (`http://localhost:5175/admin/`), and the exact command outputs observed.
```
