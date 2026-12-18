# Admin Client Architecture (`admin-client/src`)

React 18 + Vite 6 + TypeScript + Tailwind 3 organizer and faculty-reviewer portal served under `/admin`.

## Directory layout
- `context/`: `AuthContext.tsx` (cookie-authenticated `/admin/me` session and `admin-session-expired` handling) and `ThemeContext.tsx` (`AdminThemeProvider` with light/dark/system token parity, per-admin theme storage keys, and `startViewTransition` synchronized theme swaps).
- `router/`: `routePrefetch.ts` for idle/hover route chunk prefetching.
- `features/<feature>/`: Domain-scoped `pages/`, `components/`, `hooks/`, `api/`, and `types/`. Current features: `activity-log`, `analytics`, `announcements`, `codechef`, `email-automation`, `events`, `github`, `learning`, `moderation`, `registrations`, `resources`, `resumes`, `roles`, `settings`, `storage`, and `students`.
- `shared/`:
  - `api/`: `client.ts` (`withCredentials: true` for httpOnly cookies, `normalizeApiError`, `admin-session-expired` dispatch on 401).
  - `lib/`: `queryClient.ts` (`staleTime: 5 min`, `gcTime: 30 min`, `elite_admin_query_cache_v1` persistence), `motion.ts` (shared Framer Motion duration/easing/spring/variant definitions matching `web/`), `roles.ts` (`TEACHER` RBAC path/tab scoping), `activeEvent.ts`.
  - `layout/`: `Sidebar.tsx`, `AdminHeader.tsx`, `AdminBottomTabBar.tsx`, `AdminMoreSheet.tsx`, `PageTransition.tsx`, `AsymGrid.tsx`, `MasonryGrid.tsx`.
  - `ui/`: `Dialog`, `ConfirmDialog`, `BrandedLoading`, `BrandLogo`, `ErrorBoundary`, `LoginPage`, `PlatformIcons`.
  - `mascot/`, `hooks/`, `utils/` (`safeUrl.ts`, `formatDate.ts`).

## Key conventions
- **Role-scoped `TEACHER` navigation**: `TeacherRouteGuard` in `App.tsx`, `Sidebar.tsx`, and `AdminBottomTabBar.tsx` restrict `TEACHER` accounts to moderation and student review (`/admin/moderation`, `/admin/submissions`, `/admin/students`).
- **Safe previews**: `ModerationPreview.tsx` and `ModerationItemPreview.tsx` sanitize URLs with `shared/utils/safeUrl.ts` and render PDFs inside sandboxed iframes (`sandbox="allow-same-origin"` for `/api/...` streams, `sandbox="allow-scripts allow-same-origin"` for external Drive previews, `referrerPolicy="no-referrer"`).
