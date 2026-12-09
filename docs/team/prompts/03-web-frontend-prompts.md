# Member 3 Prompts: Student Web Frontend Vibe-Coding Guide (`web/`)

Copy-paste these prompts in order whenever you build or fix anything in `web/`. Always learn the existing feature and ask doubts **before** editing files!

---

## Prompt 1: Learn the Web Feature, Theme & UI Primitives (NO File Edits)
Run this before starting a task in `web/`:

```text
Read AGENTS.md (sections 4, 8, 12, 13, 16) and docs/team/03-web-frontend-engineer.md.
Now read all files inside web/src/features/[FEATURE_NAME]/ and web/src/shared/ui/index.ts.
Do NOT edit any files. Explain to me in simple English:
1. How data flows from api/index.ts -> hooks -> components -> pages in this feature.
2. Which shared UI components (Button, Input, Modal, Skeleton, ErrorState, EmptyState, Toast) are already used here.
3. How Dark Mode and Light Mode colors work here via semantic tokens (shared/tokens.css).
```

---

## Prompt 2: Find Doubts to Ask the Team Lead
Paste the task or Backend Handoff Card:

```text
Read docs/team/03-web-frontend-engineer.md.
Here is my task / Backend Handoff Card:
[PASTE CONTRACT CARD OR BACKEND HANDOFF CARD]

Inspect web/src/features/[FEATURE_NAME]/, web/src/App.tsx, and web/src/shared/ui/index.ts.
List all questions I should ask my Team Lead (or Backend Engineer) before coding—such as missing API response fields, inline validation `details` field names, whether this route is public/hybrid/protected, whether a new shared UI primitive or token is needed, or feature flag gating.
Do NOT edit any files yet.
```

*(Ask your Team Lead, get answers, then move to Prompt 3.)*

---

## Prompt 3: Build Web UI Code (Strictly Scope-Locked)
Paste the Contract / Backend Handoff + Lead's answers:

```text
Follow AGENTS.md and docs/team/03-web-frontend-engineer.md strictly.
Contract & Lead answers:
[PASTE CONTRACT / BACKEND HANDOFF + LEAD ANSWERS]

Hard rules for your edits:
- ONLY edit files inside web/src/features/[FEATURE_NAME]/ (and web/src/pages/public/ if tasked). Ask me before touching web/src/App.tsx or web/src/shared/.
- NEVER edit web/src/features/portfolio/, backend/, admin-client/, or .env* files.
- Strict layer flow: Page -> Component -> React Query Hook -> api/index.ts -> @/shared/api/client. Components MUST NOT call axios/client or fetch inside useEffect.
- Reuse primitives from @/shared/ui (Button with `loading={isPending}` + `loadingLabel`, Input, Modal, ConfirmDialog, Skeleton, ErrorState, EmptyState, Toast). Never invent a second button/modal.
- Always implement ALL 4 UI states: Loading (Skeleton), Error (ErrorState with retry), Empty (EmptyState), and Success.
- Render field validation errors (`ApiError.details`) inline next to fields; use shared Toast for general errors/success (never alert() or console.log).
- Styling rules: Semantic token classes ONLY (`bg-surface`, `bg-surface-canvas`, `text-ink`, `text-ink-muted`, `border-edge`, `bg-brand`). NO hardcoded hex colors, NO raw Tailwind palette classes (`bg-slate-*`, `text-rose-*`), NO CSS gradients (`bg-gradient-*`, `linear-gradient`), and brand color is ELITE red (#E11D48), NOT blue.
- Support both Light and Dark themes, mobile-first responsive layout (no horizontal page scroll), `>= 44px` touch targets, `aria-label` on icon-only buttons, and `useReducedMotion()` for Framer Motion.
- Write synthetic-data Vitest tests alongside the hook/component covering loading, error, empty, and success states.

When finished, run:
cd web && npx tsc --noEmit && npm run lint && npm test && npm run build
cd .. && node tools/check-bundle-size.mjs web/dist
Report the exact real command outputs.
```

---

## Prompt 4: Debug Light/Dark Mode, Broken Layout, or API Errors
When something looks broken in the browser or fails in React Query:

```text
Read web/src/shared/lib/theme.ts, web/src/context/ThemeContext.tsx, web/src/shared/api/client.ts, and the component at [FILE_PATH].
Here is what is going wrong (or screenshot/error details):
[DESCRIBE ISSUE: e.g. text invisible in dark mode / horizontal scroll on 375px / button double-submits / 400 error not showing inline]

Explain the exact root cause first without guessing, then fix only the minimum files needed inside web/src/features/[FEATURE_NAME]/ using semantic tokens and shared primitives. Verify Light mode, Dark mode, mobile width, and run `cd web && npx tsc --noEmit && npm run lint && npm test && npm run build`.
```

---

## Prompt 5: Learn Every Line You Changed + Create Teammate Handoff Card
Run this before opening your PR:

```text
Inspect `git diff` for my changes in web/.
1. Explain every changed file, hook, prop, and Tailwind token class in simple English so I completely understand how my UI works.
2. Confirm there are zero CSS gradients, zero raw hex/slate/rose classes, zero console.log statements, and all 4 UI states (loading, error, empty, success) are present.
3. Write a concise Handoff Card (docs/team/prompts/README.md format) for Member 4 (Admin), Member 5 (QA), and Member 1 (Lead) listing: Branch, Files Changed, Routes/Screens affected, How to test in Light & Dark mode via `npm run dev`, and the exact command outputs observed.
```
