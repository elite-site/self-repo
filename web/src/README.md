# Web Architecture (`web/src`)

React 18 + Vite 6 + TypeScript + Tailwind 3 student portal and public showcase.

## Directory layout
- `context/`: `SessionContext.tsx` (single `/student/me` React Query session, `#token=` OAuth hash capture via `shared/utils/sessionBootstrap.ts`, cross-tab `storage` sync) and `ThemeContext.tsx` (mirrors `web/public/init-theme.js` pre-paint theme initialization).
- `pages/public/`: Unauthenticated public `HomePage`.
- `router/`: `routePrefetch.ts` for lazy chunk preloading.
- `features/<feature>/`: Domain-scoped `pages/`, `components/`, `hooks/`, `api/`, `utils/`, and `__tests__/` or `tests/`. Current features: `auth`, `codechef`, `dashboard`, `directory`, `events`, `github`, `learning`, `notifications`, `onboarding`, `portfolio`, `profile`, `public-profile`, `resources`, `resume`, `teams`, `video`, and `voting`.
- `shared/`:
  - `api/`: Axios `client.ts` (Bearer token attachment, `ApiError` normalization, 401 `elite-session-expired` dispatch), `upload.ts`, `oauth.ts`, `github.ts`, `publicVideos.ts`, `notificationPolling.ts`.
  - `lib/`: `queryClient.ts` (`elite_query_cache_v1` with anonymous public-only cache isolation), `motion.ts`, `theme.ts`, `celebrate.ts`, `flyToTarget.ts`, `cn.ts`.
  - `ui/`: Accessible shared primitives (`Button` with 44px mobile touch targets, `Modal` with focus restoration & bottom-sheet mobile layout, `ConfirmDialog`, `FileField`, `VideoPlayer`, `ReadmeExcerptView`, `Toast`, `Skeleton`, `EmptyState`, `ErrorState`, `ErrorBoundary`, etc.).
  - `layout/`: `PublicLayout`, `AppLayout`, `Navbar`, `Sidebar`, `TopBar`, `BottomTabBar`, `PublicBottomTabBar`, `PageTransition`.
  - `mascot/`, `motion/`, `hooks/`, `utils/` (`safeUrl.ts`, `sessionBootstrap.ts`, `prefetch.ts`, `notificationRouting.ts`, `socialLinks.ts`), `types/`.

## Key conventions
- Data flow: `page -> feature hook -> feature API -> shared/api/client.ts -> backend`.
- Markdown notes (`NotesView.tsx`) use `remark-gfm` + `rehype-sanitize`; untrusted URLs pass through `safeUrl()` and PDF previews use sandboxed iframes (`sandbox` + `referrerPolicy="no-referrer"`).
- Playback lease releases and progress flushes on browser `pagehide`/`beforeunload` use `fetch(..., { keepalive: true })` with `Authorization: Bearer` headers (never `?token=` query params).
