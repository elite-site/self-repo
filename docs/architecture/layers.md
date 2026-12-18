# Layers and dependency rules

The codebase is judged by how easy it is to read, change and delete. The rules
below are the project-specific form of the principles in
[style-and-principles.md](../style-and-principles.md). They are enforced by
review and by the ESLint and `.dependency-cruiser.cjs` rules.

## Backend

```text
route → controller → service → repository → database
```

| Layer | May do | Must not |
|---|---|---|
| `*.routes.ts` | Map paths to controllers, attach middleware (`requireStudentAuth`, `requireAdminAuth`, `requireFullAdmin`, `requireSuperAdmin`) | Contain logic |
| `*.controller.ts` | Parse request, call one service method, shape response | Touch Prisma or own business rules |
| `*.service.ts` | Rules, orchestration, transactions, cross-module calls | Import `express`, read `req`/`res` |
| `*.repository.ts` | All Prisma queries for the module | Contain business rules |
| `*.schemas.ts` | Validate input at the boundary (e.g. `assertSafeLink`, `isAllowedRedirectUrl`) | Import services |
| `index.ts` | Define the module's public surface | Re-export everything by default |

Other modules import only from `modules/<name>/index.ts`; deep imports such as
`modules/x/x.repository` are defects. Cross-module calls go service to service.
A circular import is a defect: extract the shared piece into a third module or
`utils/` instead of forcing a barrel.

`server.ts` composes the app. It holds middleware order, route mounting and
startup only. Prisma appears only in repositories and the single client in
`infrastructure/prisma.ts` (which hooks `infrastructure/prismaMutationHook.ts`
for automatic `TtlCache` invalidation). External integrations live behind
adapters (`modules/email/email.adapter.ts` for Brevo/Resend,
`modules/media/drive/` for Google Drive, `infrastructure/r2.ts` for Cloudflare
R2, `infrastructure/codechef.client.ts` for CodeChef). Shared magic-byte upload
validation lives in `services/validation.service.ts`, and safe media streaming
lives in `modules/public/mediaStream.helper.ts`. Configuration comes only from
`config/env.ts`, validated at startup; no other file reads `process.env` for
application config.

Known exception: `server.ts`, `worker.ts`, and `infrastructure/health.ts` import
`media/drive` by path. Routing them through `media/index.ts` would create a
cycle, so the direct import is kept deliberately (`ARCH-5`). Portfolio files
remain generally frozen against unrelated refactoring.

## Frontend

```text
page → component → hook → API client → shared primitives / tokens
```

- A feature folder owns its pages, components, hooks, API wrappers and types.
  Route-level pages stay thin.
- All data access goes through React Query hooks. Components receive data via
  props and do not call the HTTP client or fetch in `useEffect`.
- Anything used by two or more features moves to `shared/`. A feature never
  imports another feature's internals; import its public surface or lift the
  piece to `shared/`.
- `shared/` never imports a feature. This is checked by `.dependency-cruiser.cjs`
  and the ESLint layering rules. A shared consumer of a feature API is inverted
  by moving the helper to `shared/api` and having the feature delegate to it.
- Colours, spacing, radii and typography come from `shared/tokens.*`. No raw
  palette classes or hex values in components.
- Untrusted URLs are sanitized through `shared/utils/safeUrl.ts` in both
  frontends, and PDF previews use sandboxed `<iframe>` attributes.

## Cohesion over line count

There is no line limit. Split a file when it mixes layers, contains independent
concepts that change for different reasons, is reused or should be, forces a
reader through unrelated code, or needs half the test mocks for one behaviour.
Do not split because a file feels long, and never split mechanically into
`part1.ts` / `helpers2.ts`. Cohesive parsers, state machines, schema catalogs and
large single-purpose UI components stay intact.

Prefer many small pure functions, early returns and short functions whose names
say what they do. `utils.ts`, `helpers.ts` and `common.ts` are not dumping
grounds; group helpers by subject.

## What the architecture cleanups established

- Frontend: components/pages use React Query hooks rather than direct API
  calls; `shared → feature` imports were inverted; route-prefetch loaders live
  in `router/routePrefetch.ts`; one-line admin `api.ts` barrels were replaced
  with direct imports of `api/index`.
- Backend: public controllers delegate to `public.service`; GitHub Prisma access
  lives in `github.repository.ts`; `process.env` reads are centralised in
  `config/env.ts`; auth and RBAC middlewares (`requireFullAdmin`,
  `requireSuperAdmin`) throw typed errors handled centrally; internal sync/eviction
  ticks require `INTERNAL_SYNC_SECRET`.
- Dead code is removed only after repo-wide proof, including dynamic, string,
  route, query-key and barrel usage.

When a rule cannot be followed without changing behaviour or creating a cycle,
stop and document the exception rather than forcing the change.
