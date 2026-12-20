# Frontend architecture

Two React clients share a token system and folder conventions but ship as separate builds.

| | `web/` | `admin-client/` |
|---|---|---|
| Purpose | student portal + public pages | organizer/admin portal |
| Stack | React 18, Vite 6, React Router 7, TanStack Query 5, strict TypeScript, Tailwind 3 | same |
| Entry | `src/main.tsx` → `src/App.tsx` | `src/main.tsx` → `src/App.tsx` |
| Alias | `@/*` → `src/*` | `@/*` → `src/*` |
| Session | student token (Bearer + `pc_student_session` cookie) | httpOnly cookie (`withCredentials`) |
| Base URL | `VITE_API_BASE_URL`, normalized to end in `/api` in `shared/api/client.ts` | relative `/admin/api/...` paths via `shared/api/client.ts` |
| Tests | Vitest + jsdom, plus local Playwright smoke | Vitest + jsdom |

## Folder conventions

```text
web/src/
  features/<name>/    pages, components, hooks, api/, utils/, tests/ for one domain
  shared/             api client, ui primitives, layout, motion, mascot, hooks, lib, utils, types
  context/            ThemeContext, SessionContext
  pages/public/       public home page (outside features)
  router/             routePrefetch.ts
  test/setup.ts
admin-client/src/
  features/<name>/    pages, components, hooks, api/ for one domain
  shared/             api client, ui, layout, lib, mascot, utils, types
  context/            ThemeContext, AuthContext
  router/             routePrefetch.ts
  test/setup.ts
```

- **Web features (19):** `auth`, `codechef`, `dashboard`, `directory`, `events`, `github`, `learning`, `leetcode`, `notifications`, `onboarding`, `portfolio`, `profile`, `public-profile`, `resources`, `resume`, `sub-admin`, `teams`, `video`, `voting`.
- **Admin features (17):** `activity-log`, `analytics`, `announcements`, `codechef`, `email-automation`, `events`, `github`, `learning`, `leetcode`, `moderation`, `registrations`, `resources`, `resumes`, `roles`, `settings`, `storage`, `students`.

Pages compose feature components and hooks; hooks own server state and logic; components render markup. A component does not call the HTTP client or fetch in `useEffect`. Anything used by two features belongs in `shared/`; `shared/` never imports from a feature. Feature APIs import the shared client directly from `api/index`.

## Routing and guards

### `web/src/App.tsx`

All pages are `React.lazy` with a `SkeletonPage` fallback inside `ErrorBoundary`. `BrowserRouter` wraps `ToastProvider` → `ConfirmProvider` → `SessionProvider` → `AuthWrapper`.

- Public (`PublicLayout`): `/`, `/login`, `/students`, `/students/:rollNo`, `/students/:rollNo/resume`.
- Hybrid (public when signed out, `PortalShell` with `StudentThemeProvider` + `AppLayout` + `MascotCompanion` when signed in): `/events`, `/events/:id`. Public pages render immediately when no token exists.
- Protected (`protectedShell()` → `PortalShell`): `/dashboard`, `/onboarding`, `/resources`, `/profile`, `/profile/edit`, `/portfolio/*`, `/github`, `/codechef`, `/leetcode`, `/intro-video` (with `/video` redirect), `/resume`, `/registrations`, `/teams`, `/voting`, `/voting/:campaignId`, `/notifications`, `/announcements/:id`, `/settings`, and `/learning`, `/learning/courses`, `/learning/courses/:slugOrId`, `/learning/lessons/:id`, `/learning/my-learning`.
- Sub-admin portal (`/sub-admin`): isolated `StudentThemeProvider` route rendering `SubAdminPortalPage`.
- Gate behavior: while `authChecking`, protected routes show the loading fallback; a session error without a session shows a retry screen; no session redirects to `/`. Unknown paths inside the protected group redirect to `/dashboard`.
- Feature gates (default on): `VITE_FEATURE_CODECHEF !== 'false'` registers `/codechef`; `VITE_FEATURE_LEARNINGHUB !== 'false'` registers `/learning/*`. Nav items apply the same flags (`shared/layout/NavItem.tsx`).
- `shared/utils/prefetch.ts` and `router/routePrefetch.ts` prefetch the app shell and active route chunk in parallel with `/student/me` when a stored token exists.

### `admin-client/src/App.tsx`

`createBrowserRouter` with all pages `React.lazy`, a `RootRouterError` `errorElement`, and a top-level `ErrorBoundary`.

- `/` and any unknown top-level path redirect to `/admin`; `/submissions` and `/moderation` redirect to `/admin/moderation`.
- `/admin` is the single guarded shell: `AuthProvider` (`context/AuthContext.tsx`) + `ProtectedLayout`, with `TeacherRouteGuard` and a nested `ErrorBoundary` around `<Outlet />`.
- `AuthProvider` calls `authApi.getMe()` (`/admin/me`) on mount. `authChecking` shows `BrandedLoading`; 401/403 means signed out (`LoginPage`), other failures show a retry screen; `retryAuthCheck` re-runs the check.
- Routes inside the shell: `home`, `dashboard`, `submissions` (redirect to `moderation`), `students`, `students/:studentId`, `github`, `codechef`, `leetcode`, `activity` (legacy redirect to `audit-logs`), `moderation`, `learning`, `learning/courses/:id`, `learning/courses/:id/edit`, `learning/courses/:id/enrollments`, `learning/courses/:id/reports`, `learning/reports/:id`, `events`, `event-registrations`, `teams`, `voting`, `voting-results`, `communications`, `email-automation`, `email-history`, `analytics`, `exports`, `storage`, `resources`, `roles`, `audit-logs`, `resume-jobs`, `settings`, and a catch-all redirect to `/admin/dashboard`. `adminRoutes` is exported so route contracts can be tested without mounting the whole app.
- **Role-scoped shells (`shared/lib/roles.ts`):** `RoleRouteGuard` (aliased as `TeacherRouteGuard`) enforces `ROLE_ALLOWED_TABS` across all 5 roles (`SUPER_ADMIN`, `ADMIN`, `EVENT_MANAGER`, `MODERATOR`, `TEACHER`). Unknown roles fail closed. Scoped roles (`EVENT_MANAGER`, `MODERATOR`, `TEACHER`) land on `/admin/home` (`SubAdminHomePage`) with filtered sidebar and mobile bottom dock.
- `VITE_FEATURE_CODECHEF !== 'false'` hides the CodeChef sidebar item; the route itself is registered unconditionally.

## Data flow and QueryClient defaults

`page → feature hook → feature API → shared HTTP client → backend`.

Both shared clients normalize failures into `ApiError` with `code`, `status`, `details?`, `requestId?`. Cross-cutting keys (`SESSION_QUERY_KEY`, `PUBLIC_VIDEOS_QUERY_KEY`, `UNREAD_COUNT_QUERY_KEY`, `ONBOARDING_QUERY_KEY`) live in `web/src/shared/lib/queryClient.ts`; `ADMIN_SESSION_QUERY_KEY` lives in `admin-client/src/shared/lib/queryClient.ts`. Feature keys are exported next to their hooks.

| Setting | `web` (`web/src/shared/lib/queryClient.ts`) | `admin-client` (`admin-client/src/shared/lib/queryClient.ts`) |
|---|---|---|
| `staleTime` | 60 s | 5 min |
| `gcTime` | 15 min | 30 min |
| `refetchOnWindowFocus` | off | off |
| Query/mutation retries | no retry on 4xx, at most 1 otherwise; mutations never retry | same |
| 401 handling | clears `student_token` and persisted cache, dispatches `elite-session-expired` | clears persisted cache, dispatches `admin-session-expired` |
| Persistence | `localStorage` key `elite_query_cache_v1` (24 h max age); **anonymous public-only isolation**: when no `student_token` is stored, dehydration persists only `['public', ...]` queries and hydration drops non-public entries | `localStorage` key `elite_admin_query_cache_v1` (24 h max age, `persist: true`) |

Both clients mount once in `main.tsx` under `QueryClientProvider`.

## Session handling and playback beacons

- **Web (`context/SessionContext.tsx` & `shared/utils/sessionBootstrap.ts`):**
  - Owns the single `/student/me` query under `SESSION_QUERY_KEY` (`retry: false`, `staleTime: 60_000`, `refetchOnWindowFocus: false`).
  - `captureTokenFromUrl()` reads `#token=` from the URL hash fragment first (keeping tokens out of server logs and `Referer` headers) with `?token=` fallback, persists `student_token` in `localStorage`, and cleans the URL via `history.replaceState`. Fresh OAuth callback tokens purge non-public queries, `elite:completion:*` keys, and persisted cache before verifying.
  - With no token, public pages render immediately without a `/student/me` request; only 401/403 means signed out (other failures show a retry screen).
  - **Cross-tab synchronization:** a `window` `storage` listener on `student_token` logs out and purges private queries when another tab signs out, or purges private caches and refetches `/student/me` when another tab signs in as a different user.
  - **Keepalive playback beacons (`usePlayback.ts`, `YouTubePlayer.tsx`, `VideoLessonPlayer.tsx`):** on browser `pagehide`/`beforeunload`, active lessons send `fetch(..., { method: 'POST', keepalive: true, credentials: 'include', headers: { Authorization: Bearer ... } })` to release playback leases or flush progress without putting tokens in query strings, deduplicated against React route unmount cleanup.
- **Admin (`context/AuthContext.tsx`):** holds `user`, `authChecking`, `authError`, `completeLogin`, `logout`, and `retryAuthCheck`; credentials live in an httpOnly cookie (`withCredentials: true`).

## Styling, theme parity, security, and accessibility

- **Tokens & pre-paint theme:** `shared/tokens.mjs` is the source of colors, typography, radii, elevation, motion, and layers; `shared/tokens.css` exposes them as CSS custom properties; `shared/tailwind-preset.mjs` exports `eliteTheme`.
  - `web/index.html` loads the externalized `web/public/init-theme.js` before first paint (`<script src="/init-theme.js" data-api-base="%VITE_API_BASE_URL%">`) to resolve `elite-theme` (`data-theme` + `.dark` class) without a flash of wrong theme and fire a non-blocking `no-cors` `/health` wake-up ping.
  - `admin-client` shares the same token system and motion primitives (`admin-client/src/shared/lib/motion.ts` mirroring `web/src/shared/lib/motion.ts`) and implements compositor-synchronized theme switching in `admin-client/src/context/ThemeContext.tsx` (`startViewTransition` + `data-theme-transitioning` with reduced-motion fallback and per-admin storage keys).
- **URL sanitization & iframe sandboxing:**
  - Both `web/src/shared/utils/safeUrl.ts` and `admin-client/src/shared/utils/safeUrl.ts` reject `javascript:`, `data:`, `vbscript:`, control characters, protocol-relative `//`, and `/\` paths, permitting only `http:`, `https:`, optional `mailto:`, and safe root-relative paths.
  - PDF iframes in `PublicResumeViewerPage.tsx`, `ModerationPreview.tsx`, and `ModerationItemPreview.tsx` set `referrerPolicy="no-referrer"` and `sandbox="allow-same-origin"` for same-origin `/api/...` streams (or `sandbox="allow-scripts allow-same-origin"` for external Google Drive previews).
  - `NotesView.tsx` renders lesson markdown through `react-markdown` with `remark-gfm` and `rehype-sanitize`.
- **Accessibility & UI primitives:**
  - `web/src/shared/ui/Button.tsx` enforces `min-h-[44px]` touch targets on mobile (`size="sm"` uses `min-h-[44px] sm:min-h-[36px] sm:h-9`, `md` is `h-11`, `lg` is `h-12`; `iconOnly` `sm` is `size-11 sm:size-9`), requires `aria-label` on icon-only buttons at the type level, uses `ring-offset-surface` for dark-mode focus rings, and disables active scale animations when `useReducedMotion()` is active.
  - `web/src/shared/ui/Modal.tsx` (Radix `Dialog` + Framer Motion `AnimatePresence`) supports `initialFocusRef`, restores focus to the trigger element (`restoreFocusRef`) on close, honors `disableClose` during in-flight mutations, renders as a bottom sheet on `<sm` viewports, and provides a 44×44 px (`size-11`) close button. `ConfirmDialog.tsx` (`ConfirmProvider`) wraps `Modal` with `initialFocusRef={cancelRef}` so Cancel is focused first.
  - `web/src/main.tsx` wraps the app in `<MotionConfig reducedMotion="user">`.

## Performance & frozen portfolio

- Routes are code-split in both apps, keeping public pages out of authenticated chunks. Images use explicit dimensions, lazy loading below the fold, and async decoding; lists use thumbnails; video/PDF loads on demand with `preload="none"` and posters. CI enforces a web bundle budget via `node tools/check-bundle-size.mjs web/dist`.
- `web/src/features/portfolio/` and `backend/src/modules/portfolio/` are generally frozen against unrelated refactoring by `AGENTS.md`.

## Known exceptions left for human review

- **Student token in `localStorage`:** `sessionBootstrap.ts` and `web/src/shared/api/client.ts` still persist `student_token` in `localStorage` alongside the `pc_student_session` httpOnly cookie and attach it as a `Bearer` header for cross-domain / iOS Safari support (see `docs/security.md`). OAuth callbacks now deliver the token via `#token=` hash fragments rather than query parameters.
- CodeChef mocks are gated by `import.meta.env.DEV` in both apps; production always reads the API.
- The Playwright SSO smoke (`web/tests/sso-smoke.spec.ts`) is local-only and requires human review before fixture changes (see `docs/testing.md`).
