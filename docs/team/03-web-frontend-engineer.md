# Member 3: Student Web Frontend Engineer Mastery Guide (`web/`)

## 1. Your Role in Plain Words
You own the entire **student-facing & public web application** (`web/`): every page students and recruiters visit, every interactive form, button, modal, chart, video player, light/dark theme toggle, and React Query data hook.

---

## 2. Exact Access & Ownership

### Folders You Edit Directly
- **`web/src/features/<feature>/`** — All 17 student/public features:
  - `auth/`, `onboarding/` (Live Intro Studio), `dashboard/`, `profile/`, `public-profile/`, `directory/`
  - `video/`, `resume/` (8-step Resume Builder + PDF upload + sandboxed public viewer)
  - `codechef/`, `github/`
  - `learning/`, `resources/`
  - `events/`, `teams/` (standalone & event-linked teams + linked projects), `voting/`, `notifications/`
- **`web/src/pages/public/`** — `HomePage.tsx` and its components (`HomeHero`, `HomeSearchBand`, `HomeSpotlightCard`, `HomeStudentStrip`, `HomeEventsBand`)

### Read Often, Ask Lead Before Editing
- `web/src/App.tsx` (lazy routes, `PublicThemeProvider` vs `StudentThemeProvider`, `protectedShell()`, feature-flag route gating)
- `web/src/router/routePrefetch.ts` (hover prefetch loaders)
- `web/src/shared/ui/` (all 30 shared UI primitives — never build a second Button/Modal/Input!)
- `web/src/shared/layout/` (`AppLayout`, `Navbar`, `Sidebar`, `TopBar`, `CategorySubNav`, `BottomTabBar`, `PublicBottomTabBar`, `DoorsMenu`, `ThemeToggle`, `Footer`)
- `web/src/shared/motion/` (`BentoCard`, `KineticHeading`, `CountUpNumber`, `MorphAccordion`, `MorphActionButton`, `MorphBlob`, `MorphFilterBar`, `ViewModeMorph`) & `web/src/shared/mascot/` (`SparkMascot`, `PublicSparkCompanion`)
- `web/src/shared/api/` (`client.ts`, `upload.ts`, `publicVideos.ts`, `github.ts`, `oauth.ts`, `notificationPolling.ts`)
- `web/src/shared/lib/` (`queryClient.ts`, `motion.ts`, `theme.ts`, `cn.ts`, `celebrate.ts`, `flyToTarget.ts`)
- `web/src/shared/utils/` (`sessionBootstrap.ts` `#token=` capture, `safeUrl.ts`, `socialLinks.ts`, `notificationRouting.ts`, `prefetch.ts`, `cropImage.ts`, `formatDate.ts`, `status.ts`)
- `web/src/shared/hooks/` (`useTheme`, `useReducedMotion`, `useCountUp`, `useMediaQuery`, `useScrollCompact`, `useAutoHideControls`, `useKeyboardOpen`, `useSmoothScroll`, `useTypewriter`)
- `web/src/context/` (`SessionContext.tsx`, `ThemeContext.tsx`)
- `shared/tokens.mjs` & `shared/tokens.css` (coordinate token updates with Member 4 + Lead)

### Protected & Off-Limits
- **`web/src/features/portfolio/`** — Avoid unrequested edits outside explicitly scoped portfolio/team-project tasks.
- **`backend/`** and **`admin-client/`** — Coordinate via API contracts; leave their code to Members 2 & 4.
- **`web/.env`, `web/.env.production`** — Never open, print, or commit.

---

## 3. Master the Web Architecture & Core UI Systems

### A. Strict Layer Flow Inside Every Feature
```text
Page (pages/)  ──►  Components (components/)  ──►  Hooks (hooks/)  ──►  API (api/index.ts)  ──►  shared/api/client.ts
```
- **Pages (`pages/`):** Thin shells loaded lazily via `React.lazy` in `web/src/App.tsx`. Compose hooks + components.
- **Components (`components/`):** Render UI from props and shared primitives. **Never** call `axios`/`client` directly or fetch inside `useEffect` (`ARCH-12`).
- **Hooks (`hooks/`):** Own `useQuery` / `useMutation` and query keys (e.g., `CODECHEF_QUERY_KEY`).
- **API (`api/index.ts`):** Pure async functions calling `@/shared/api/client`.
- **Feature Isolation (`ARCH-13`):** Feature `A` never imports internals from Feature `B`. If two features need the same piece, move it to `web/src/shared/`. `shared/` **never** imports from `features/` (`.dependency-cruiser.cjs` and ESLint enforce this).

---

### B. Mastering Dark & Light Mode (How Theme Works End-to-End)
You will work with Light and Dark themes on **every single page**. Here is the exact machinery in `web/`:
1. **No-Flash Pre-Paint Script (`web/public/init-theme.js` loaded by `web/index.html`):**
   - Runs synchronously via `<script src="/init-theme.js">` in `<head>` *before* React loads (externalized for strict CSP without `'unsafe-inline'`). Reads `localStorage.getItem('elite-theme')` (`'light' | 'dark' | 'system'`, falling back to OS `prefers-color-scheme: dark`).
   - Writes `data-theme="light|dark"` AND toggles class `dark` on `<html>` (`document.documentElement`), plus sends a non-blocking `/health` wake ping in production.
2. **Theme Primitives (`web/src/shared/lib/theme.ts`):**
   - Single source of truth: `THEME_STORAGE_KEY = 'elite-theme'`, `readStoredTheme()`, `writeStoredTheme()`, `resolveTheme()`, `applyTheme()`.
   - Safely wrapped in `try/catch` for Safari private browsing.
3. **React State & Scopes (`web/src/context/ThemeContext.tsx` & `useTheme.ts`):**
   - `PublicThemeProvider` (`#public-root`) wraps public routes; `StudentThemeProvider` (`#student-root`) wraps signed-in routes. Both share the same `useThemeState()` hook so theme never flickers or resets when navigating.
   - `ThemeToggle.tsx` calls `useThemeState().toggleTheme()`.
4. **How Your Components Automatically Support Both Themes (`shared/tailwind-preset.mjs`):**
   - Never hardcode hex colors (`#ffffff`) or raw Tailwind palette classes (`bg-slate-900`, `text-rose-500`)!
   - Use **semantic token classes** backed by `shared/tokens.css`:
     - Surfaces: `bg-surface-canvas` (page background), `bg-surface` (cards), `bg-surface-raised`, `bg-surface-sunken`, `bg-surface-inset`
     - Text: `text-ink` (primary), `text-ink-secondary`, `text-ink-muted`, `text-ink-brand`
     - Borders: `border-edge`, `border-edge-strong`
     - Brand & Status: `bg-brand`, `hover:bg-brand-hover`, `text-on-brand`, `text-status-approved`, `bg-status-bg-approved`, etc.
   - Because CSS variables flip automatically under `[data-theme="dark"]`, `bg-surface text-ink border-edge` works in **both** Light and Dark modes without writing `dark:` overrides everywhere!
   - **Hard Rule:** **Zero CSS gradients** (`bg-gradient-*`, `linear-gradient`, etc.) anywhere. Solid flat fills only. Brand color is **ELITE red (`#E11D48`)**, not blue.

---

### C. Mastering Shared UI Primitives (`web/src/shared/ui/`)
Always check `web/src/shared/ui/index.ts` before creating any UI element. Key primitives you must master:

1. **`Button` (`web/src/shared/ui/Button.tsx`) — The Portal's ONLY Button:**
   - **Variants (`variant`):** `'primary'` (ELITE red CTA), `'secondary'` (bordered neutral), `'ghost'` (transparent hover), `'danger'` (destructive action), `'icon-only'` (square icon button).
   - **Sizes (`size`):** `'sm'` (`h-8`), `'md'` (`h-10`, default), `'lg'` (`h-12`).
   - **Built-in Double-Submit Protection (`loading` + `loadingLabel`):** Passing `loading={mutation.isPending}` automatically disables the button, sets `aria-busy`, replaces the icon with a spinning `Loader2`, and switches text to `loadingLabel` (e.g., `"Saving…"`).
   - **Accessibility Enforced by TypeScript:** When `iconOnly` is true, TypeScript **requires** `'aria-label'` — omitting it fails `tsc`!
   - **Motion:** Uses `useReducedMotion()` + `selectVariantsByName(shouldReduce, 'buttonPress')`. Never add `active:scale-*` CSS classes on `<Button>` because Framer's `whileTap` handles press scale.
2. **Form Primitives:** `Input`, `Textarea`, `Select`, `FileField`, `FileUploadZone`, `PhotoCropModal` (always render field-level validation errors inline from `ApiError.details`).
3. **Feedback & States (`ERR-17` — All 4 Required):**
   - **Loading:** `Skeleton` / `SkeletonPage` (match the real page layout so there is no layout jump!).
   - **Error:** `ErrorState` (shows safe user message + retry button calling `refetch()`).
   - **Empty:** `EmptyState` (clear message + next-step CTA).
   - **Toasts & Dialogs:** `useToast()` from `ToastProvider` (for non-field errors/successes — never `alert()` or `console.error`), `Modal` (bottom sheet on mobile, centered dialog on desktop), `ConfirmDialog` (always use before destructive deletes/disconnects).
4. **Data Display & Media:** `Card`, `Badge`, `Chip`, `Avatar`, `Tabs`, `ProgressBar`, `ProgressSteps`, `StepIndicator`, `RadialRing`, `MetricTile`, `VideoPlayer` (loads heavy media on demand with `preload="none"` and poster), `ReadmeExcerptView`, `PlatformIcons`.

---

### D. Mastering Motion (`web/src/shared/lib/motion.ts`)
- `App.tsx` wraps the app in `<MotionConfig reducedMotion="user">`.
- Never hardcode animation durations/easings in components. Use `selectVariantsByName(useReducedMotion(), 'staggerFastContainer' | 'staggerFastItem' | 'buttonPress' | ...)` from `@/shared/lib/motion`.
- Respect `useReducedMotion()` on every custom motion wrapper so users with vestibular sensitivity only get clean opacity fades.

---

### E. Mastering Session, Routing & Error Normalization
1. **Session (`context/SessionContext.tsx` & `shared/utils/sessionBootstrap.ts`):**
   - `bootstrapToken()` captures OAuth callback tokens from the URL hash fragment (`#token=...`) first and strips them immediately via `history.replaceState` (keeping tokens out of server logs and `Referer` headers).
   - Public routes (`/`, `/login`, `/students`, `/students/:rollNo`, `/students/:rollNo/resume`) render immediately without blocking on auth.
   - Hybrid routes (`/events`, `/events/:id`) show `StudentThemeProvider + AppLayout` if signed in, or `PublicThemeProvider` if signed out.
   - Protected routes use `protectedShell()`. While `authChecking` is true, show loading skeleton; if `/student/me` fails with `500`/network error (not `401`/`403`), show a **retry screen** instead of logging the student out! On `401`/`403` or cross-tab `storage` logout events, clear storage and call `queryClient.removeQueries()`.
2. **Error Handling & URL Safety (`shared/api/client.ts`, `queryClient.ts`, `shared/utils/safeUrl.ts`):**
   - `normalizeError(err)` produces `ApiError { code, message, status, details?, requestId? }`.
   - `queryClient` retries `GET` once on network/5xx errors, **never** retries `4xx`, and globally dispatches `elite-session-expired` on `401`.
   - Always sanitize user- or API-supplied links with `safeUrl()` before passing to `<a href>`, `<iframe src>`, or `window.open()`, and use `sandbox` on embedded viewers (`PublicResumeViewerPage`).
   - Map `ApiError.code` to friendly UI text (`ERR-16`); display `requestId` subtly or in support details when helpful, never raw server stacks.

---

## 4. How Every Web Feature Works (Quick Reference)

- **Onboarding & Dashboard (`features/onboarding/`, `features/dashboard/`):** Live Intro Studio multi-act onboarding (`OnboardingStudioPage`) + Dashboard readiness progress, task board, upcoming events, and Learning Hub quick card.
- **Profile & Directory (`features/profile/`, `features/public-profile/`, `features/directory/`):** Profile editing, photo crop + upload, academic change requests, public showcase by `:rollNo`, debounced directory filtering.
- **Video & Resume (`features/video/`, `features/resume/`):** Upload progress (`shared/api/upload.ts`), moderation feedback view, `<video src>` playback via 60s HMAC playback tickets (`?ticket=`, never long-lived JWTs), 8-step Resume Builder with portfolio prefill (`ResumePage.tsx`), PDF upload (`ResumeUploadSection.tsx`), and sandboxed `PublicResumeViewerPage.tsx`.
- **GitHub & CodeChef (`features/github/`, `features/codechef/`):** OAuth / handle connect, sync button with cooldown timer (`disabled` during cooldown), top-5 repo showcase picker, read-only skills, rating charts & heatmaps.
- **Learning Hub & Resources (`features/learning/`, `features/resources/`):** Gated by `VITE_FEATURE_LEARNINGHUB !== 'false'` (and CodeChef by `VITE_FEATURE_CODECHEF !== 'false'`). `VideoLessonPlayer` + `usePlayback` manage per-tab `VideoLease` heartbeats and use `fetch(..., { keepalive: true })` with `Authorization: Bearer` headers on `pagehide` (no `?token=`); `useNextLessonPrewarm` automatically pre-warms the next `VIDEO` lesson into R2 at 75% progress / final 90s / completion. `resources/` filters by allowed semesters.
- **Events, Teams, Voting & Notifications (`features/events/`, `teams/`, `voting/`, `notifications/`):** Deadline/capacity/eligibility-gated event registration forms, standalone & event-linked team creation (default 2–6 members), double-submit-guarded invite acceptance & linked project views, irreversible voting modal confirmation, unread notification badge & announcement detail page.

---

## 5. Step-by-Step: How to Build a New Web Feature from Scratch

1. **Create `web/src/features/<name>/types.ts`:** Define TypeScript types matching the backend DTO contract.
2. **Create `api/index.ts`:** Write API functions importing `client` from `@/shared/api/client`.
3. **Create `hooks/use<Name>.ts`:** Export a constant query key (`export const X_QUERY_KEY = ['x'] as const;`), `useQuery`, and `useMutation` (with `invalidateQueries` and toast feedback).
4. **Create `components/`:** Use `@/shared/ui` (`Button`, `Card`, `Input`, `Modal`, `Skeleton`, `EmptyState`, `ErrorState`). Style only with semantic tokens (`bg-surface`, `text-ink`, `border-edge`).
5. **Create `pages/<Name>Page.tsx`:** Handle loading (`SkeletonPage`), error (`ErrorState` with `onRetry={refetch}`), empty (`EmptyState`), and success.
6. **Wire Route (Ask Lead if modifying `App.tsx`):** Add `React.lazy(() => import(...))` in `web/src/App.tsx`, add prefetch entry in `router/routePrefetch.ts`, and gate with `VITE_FEATURE_*` if applicable.
7. **Write Tests:** Add unit/component tests next to your hook/page/API (`*.test.ts(x)`) covering all 4 states + error handling + mock-gate if applicable.

---

## 6. Checks You MUST Run Before Opening a PR

```sh
cd web
npx tsc --noEmit
npm run lint
npm test
npm run build

# From repo root: check bundle size budget
cd ..
node tools/check-bundle-size.mjs web/dist
```

---

## 7. Before You Write Any Code — Ask the Team Lead First!

1. **"Is the backend DTO contract finalized, and what error `code` + `details` fields will the API return?"**
2. **"Should this page be public, hybrid (public + logged-in), or protected-only in `web/src/App.tsx`?"**
3. **"Does `web/src/shared/ui/` already have the component I need, or should I coordinate with Member 4 on a new shared primitive/token?"**
4. **"Should this route and its Sidebar/Navbar link be hidden behind a `VITE_FEATURE_*` flag?"**
5. **"How do I handle empty state and mobile layout (`< 640px` bottom-sheet modal / `>= 44px` tap targets) for this screen?"**
