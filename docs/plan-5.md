# Plan 5 — Events, Registrations, Teams & Voting Integrity, State Lifecycle, and Portal-Wide Verification

**Status:** Proposed Blueprint  
**Scope:** `web/src/features/events/` · `web/src/features/teams/` · `web/src/features/voting/` · `web/src/router/` · `backend/` (supporting team/event DTOs where needed)  
**Execution Model:** Multi-Subagent Parallel Execution (aligned with [Team Handbook](file:///home/candy/Projects/self-intro-portal/docs/team/README.md))  
**Companion To:** [plan-3.md](file:///home/candy/Projects/self-intro-portal/docs/plan-3.md) & [plan-4.md](file:///home/candy/Projects/self-intro-portal/docs/plan-4.md)  
**Goal:** Harden event deadline/capacity/eligibility gating, eliminate double-submit race conditions on team invitations and member management, synchronize team size limits (`min 2` / `max 6`), add irreversible ballot confirmation + deep-link state resets in Voting, clean up route-param/timer leaks, and establish a full verification suite across Plans 3–5.

---

## 0. Deep Codebase Audit — Events, Registrations, Teams & Voting (Verified Findings)

### 0.1 Events & Registrations (`web/src/features/events/`)

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **Deadline, Status & Capacity Ignored** | `web/src/features/events/types.ts:23-48`; `EventDetailPage.tsx:177-184,235`; `EventCard.tsx:62`; `PublicEventsPage.tsx:146`; `useEvents.ts:65` | Frontend `Event` interface omits `capacity` / `isEligible`, and UI logic never inspects `event.deadline` or `event.status` (`CLOSED`/`ARCHIVED`). Every unregistered event renders an `"Open"` badge (`EventCard.tsx:62`, `PublicEventsPage.tsx:146`), sits under the `"Open"` filter (`useEvents.ts:65`), and lets users click Register even after the deadline has passed. Events are also never sorted by date. |
| **Inconsistent Active Registration Rule** | `useEvents.ts:48` & `useEventDetail.ts:56` (`isActiveRegistration` at `events/types.ts:17-21`) vs `useRegistrations.ts:9-15` | `useRegistrations.ts` uses an inverse status blocklist and still special-cases a hardcoded `r.eventId === 'self-introduction-2026'` instead of sharing `isActiveRegistration`. |
| **Stale State Across `:id` Transitions** | `web/src/features/events/hooks/useEventDetail.ts:27-43` | Navigating directly from `/events/A` to `/events/B` keeps `modalOpen`, `answers`, `regTeamMode`, `regTeamId`, `regError`, `teamModalOpen`, `teamName`, and `teamError` from event A. |
| **Uncleaned Timer & Orphan Team Risk** | `useEventDetail.ts:190-200`; `PublicEventsPage.tsx:62-77` | `handleTeamSubmit` fires an uncleaned `1000ms` `setTimeout` (`:195-200`). In `new` team mode (`:190-191`), if `teamsApi.createTeam` succeeds and `eventsApi.attachTeamToRegistration` fails, an orphaned team remains created with no recovery path. `PublicEventsPage` updates state after `loadEvents()` with no unmount guard. |
| **Lost Return Context on Sign-In** | `PublicEventDetailPage.tsx:144-147` | Clicking Register when signed out redirects to OAuth without preserving `returnTo=/events/:id`. |
| **Error + Empty Simultaneous Render** | `RegistrationsPage.tsx:84-114` | On API failure, renders the error alert *and* falls through to `registrations.length === 0`, showing `"No active registrations"` simultaneously. |

### 0.2 Teams & Invitations (`web/src/features/teams/`)

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **Missing Double-Submit Guards** | `TeamInvitationsList.tsx:46-59` & `useTeams.ts:186-204`; `TeamCard.tsx:157-166` & `useTeams.ts:121-137` | `Accept` and `Decline` buttons have zero loading/disabled state, allowing users to fire duplicate concurrent accept/decline mutations. `handleRemoveMember` tracks no `removingMemberId`, letting rapid clicks fire duplicate removals. |
| **Conflicting Team Size Limits & Leader Gate** | `useEventDetail.ts:72-78` (`maxSize = ... ?? 4`); `EventDetailPage.tsx:83` (`min = 1`); `TeamCard.tsx:46` (`max = 6`); `useTeams.ts:164-184` | Event eligibility defaults `maxTeamSize` to `4` while `TeamCard` defaults to `6` and `EventDetailPage` defaults `min` to `1`. `eligibleTeams` (`useEventDetail.ts:73-78`) ignores `minSize` and fails to check `t.isLeader`. `useTeams` performs no client-side duplicate-invite or max-capacity check before `inviteMember`. |
| **Empty Roster Count & Standalone Flag** | `TeamCard.tsx:44`; `TeamsPage.tsx:63` | `TeamCard` computes `memberList.length || 1`, misreporting an empty `members` array as `1/6`. `TeamsPage` ignores `Team.isStandalone`. |
| **Generic Team Links & Uncleaned Timer** | `RegistrationCard.tsx:74`; `EventDetailPage.tsx:243`; `useTeams.ts:174-178` | Links point to `/teams` generically without `#team-${id}` or `?teamId=${id}`. `handleInvite` leaks a `1200ms` `setTimeout`: closing and reopening `InviteMemberModal` within `1.2s` causes the old timer to wipe `inviteRollNo` and close the new modal! |
| **Error + Empty & Sub-44px Controls** | `TeamsPage.tsx:178-221`; `TeamCard.tsx:160,202`; `CreateTeamModal.tsx:47,60,126,133`; `InviteMemberModal.tsx:39,44-46,87,94`; `EventTeamModal.tsx:56,69,156-174` | `TeamsPage` renders error + `"No teams formed yet"` together on fetch failure. Remove-member (`p-1` ~22px), Add/Manage, and modal close/action buttons fall below `44px`. `InviteMemberModal:44` close button omits `type="button"`. Custom portals lack `Escape`/focus-trap/disabled-while-submitting protections. |

### 0.3 Voting (`web/src/features/voting/`)

| Area | Verified Defect (`file:line`) | Impact & Root Cause |
|---|---|---|
| **No `hasVoted` or Tallies in UI** | `voting/types.ts:18-26`; `VotingCard.tsx:41,60` | Campaign model lacks `hasVoted`, vote counts, and percentages. Campaigns where the student already voted still show `"Active"` and `"View Candidates & Vote"`, only failing server-side after opening and submitting `VoteModal`. |
| **One-Click Irreversible Ballot** | `VoteModal.tsx:215-232` | Despite warning `"Ballots are final and cannot be modified once cast"`, clicking `Cast Ballot` submits immediately without a confirmation dialog (`useConfirm()`). |
| **Deep-Link & Modal Close Bugs** | `VotingPage.tsx:12`; `useVoting.ts:20,38-61,71-75` | `deepLinkHandled.current` never resets when `initialCampaignId` changes (`/voting/A` -> `/voting/B` breaks). `handleCloseVote` does not navigate from `/voting/:campaignId` back to `/voting`, and invalid `:campaignId` shows no "Campaign not found" state. `handleCastVote` leaks an uncleaned `1500ms` `setTimeout`. |
| **Error + Empty Simultaneous Render** | `VotingPage.tsx:76-103` | API error renders the error banner alongside `"No active voting campaigns"`. |

---

## 1. Phase 1 — Event Eligibility, Deadline & Registration Integrity

### Step 1.1 — Model Event Status, Deadlines & Eligibility (`features/events/`)

1. **Extend `Event` & Helper Functions (`web/src/features/events/types.ts:17-48`):**
   - Add optional server fields: `status?: 'DRAFT' | 'OPEN' | 'CLOSED' | 'ARCHIVED'`, `capacity?: number | null`, `registeredCount?: number`, `isEligible?: boolean`, `ineligibilityReason?: string | null`.
   - Create a single shared `classifyEventState(event, now = Date.now())` helper returning `{ isOpenForRegistration: boolean; badgeLabel: 'Open' | 'Deadline Passed' | 'Full' | 'Closed'; reason?: string }`:
     - Closed if `event.status === 'CLOSED' || event.status === 'ARCHIVED' || event.status === 'DRAFT'`.
     - Deadline passed if `event.deadline` parses to a valid timestamp `< now`.
     - Full if `typeof event.capacity === 'number' && typeof event.registeredCount === 'number' && event.registeredCount >= event.capacity`.
     - Otherwise open (checking `event.isEligible !== false`).
2. **Apply `classifyEventState` Uniformly:**
   - `EventCard.tsx:62` & `PublicEventsPage.tsx:146`: Display `"Deadline Passed"`, `"Full"`, or `"Closed"` badges instead of unconditionally rendering `"Open"`.
   - `useEvents.ts:65`: Filter `"Open"` tab using `classifyEventState(e).isOpenForRegistration && !registeredEventIds.has(e.id)`. Sort events deterministically (upcoming open events first by `startDate`/`deadline`, then closed/past descending).
   - `EventDetailPage.tsx:177-184,235` & `PublicEventDetailPage.tsx`: Disable Register CTA and show the exact closure/deadline/capacity/eligibility banner when `!state.isOpenForRegistration`.
3. **Unify `isActiveRegistration` (`useRegistrations.ts:9-15`):**
   - Remove the custom inverse blocklist and hardcoded `'self-introduction-2026'` check in `useRegistrations.ts`; import and reuse `isActiveRegistration` from `events/types.ts`.
4. **Preserve `returnTo` Across Public Sign-In (`PublicEventDetailPage.tsx:144-147` + Auth Callback):**
   - Store/pass `returnTo=/events/${encodeURIComponent(id)}` when redirecting signed-out users to OAuth/login from an event detail page so they return directly to the event to complete registration.

---

## 2. Phase 2 — Teams, Invitations & Double-Submit / Limit Integrity

### Step 2.1 — Guard All Concurrent Team & Invite Mutations

1. **`useTeams.ts:186-204` & `TeamInvitationsList.tsx:46-59`:**
   - Track `respondingInviteId: string | null` (or a `Set<string>`) while `acceptInvitation` / `declineInvitation` is in flight.
   - Disable both `Accept` and `Decline` buttons for the active invitation (`disabled={respondingInviteId === inv.id}`) with spinner feedback (`"Accepting…"` / `"Declining…"`).
2. **`useTeams.ts:121-137` & `TeamCard.tsx:157-166`:**
   - Track `removingMemberKey: string | null` (`${teamId}:${memberId}`) so double-clicking Remove never fires concurrent delete requests.
3. **`useTeams.ts:164-184` & `InviteMemberModal.tsx`:**
   - Validate before calling `inviteMember`:
     - Non-empty normalized roll number.
     - Member not already in `team.members` or `team.pendingInvitations`.
     - Current team size + pending invites (or active members) `< maxSize` (`team.maxSize ?? 6`).
   - Clear any pending close `setTimeout` via a `useRef` when the modal reopens, resets, or unmounts (`useTeams.ts:174-178`).

### Step 2.2 — Harmonize Team Size Constraints (`min 2` / `max 6`), Leader Rules & Deep Links

1. **Single Source of Truth for Team Bounds:**
   - Align defaults across `useEventDetail.ts:72-78`, `EventDetailPage.tsx:83`, and `TeamCard.tsx:44-46` (`DEFAULT_TEAM_MIN = 2`, `DEFAULT_TEAM_MAX = 6` unless overridden by `ev.teamMin`/`ev.teamMax`).
   - In `useEventDetail.ts:73-78` (`eligibleTeams`): require `t.isLeader !== false` (only team leaders should attach a team to an event registration), check `memberCount >= minSize && memberCount <= maxSize` (or surface a clear hint when a team needs more members before locking), and fix `TeamCard.tsx:44` `memberList.length || 1` -> `memberList.length` (`0/6` when empty, never `1/6`).
2. **Prevent Orphan Team on Two-Step Registration Attach (`useEventDetail.ts:190-191`):**
   - If `createTeam` succeeds (`created.id`) and `attachTeamToRegistration` fails:
     - Either roll back cleanly (or switch `teamActionMode` to `'existing'` with `attachTeamId = created.id` and preserve `teamError`: `"Team '${created.name}' was created, but linking failed. Click Retry to attach it."` so the user does not accidentally create a second duplicate team on retry).
3. **Deep-Link Specific Teams (`RegistrationCard.tsx:74`, `EventDetailPage.tsx:243`, `TeamsPage.tsx`):**
   - Link to `/teams?teamId=${encodeURIComponent(team.id)}` and highlight/scroll to the matching team card in `TeamsPage.tsx`, respecting `Team.isStandalone` badges clearly.

---

## 3. Phase 3 — Voting Integrity, Route-Param Reset & Unified Modals

### Step 3.1 — Explicit `hasVoted`, Ballot Confirmation & Deep-Link Fixes (`features/voting/`)

1. **Update `VotingCampaign` UI Model (`voting/types.ts:18-26`, `VotingCard.tsx:41,60`):**
   - Support `hasVoted?: boolean`, `votedCandidateId?: string | null`, and `totalVotes?: number` / `candidate.voteCount?: number` when exposed by the API.
   - Render a clear `"Voted"` badge and disabled/view-results CTA on `VotingCard` when `campaign.hasVoted` is true, instead of inviting a doomed `"View Candidates & Vote"` attempt.
2. **Two-Step Confirmation Before Casting Ballot (`VoteModal.tsx:222-232`):**
   - Keep `Cast Ballot` button calling a confirmation step (`useConfirm({ title: 'Submit final ballot?', description: 'Your vote for <Candidate> cannot be changed after submission.', confirmLabel: 'Confirm Vote', tone: 'danger' })` or an inline 2-click confirm inside the modal so there is no nested-portal z-index conflict).
3. **Fix `:campaignId` Deep Linking & Close Routing (`useVoting.ts:20,38-61,71-75`, `VotingPage.tsx`):**
   - Track `lastHandledCampaignIdRef` instead of a one-shot boolean `deepLinkHandled` so navigating `/voting/A` -> `/voting/B` updates `activeCampaign`.
   - When `handleCloseVote` runs while `initialCampaignId` is set, navigate back to `/voting` (`navigate('/voting', { replace: true })`) so closing the modal doesn't leave a stale URL.
   - When `initialCampaignId` is present after loading finishes and `campaigns.find(...)` returns `undefined`, display an explicit `"Campaign not found or no longer active"` `EmptyState` / `ErrorState` with a `"View all campaigns"` link instead of failing silently.
   - Store the `1500ms` close `setTimeout` (`:71-75`) in a `useRef` and clear it on unmount or when switching campaigns.

### Step 3.2 — Reset `:id` State, Fix Error+Empty Collisions & Unify Modals

1. **Reset `useEventDetail` State on `:id` Change (`useEventDetail.ts:27-43`):**
   - Add a `useEffect([id])` that resets `modalOpen`, `answers`, `regTeamMode`, `regTeamId`, `regNewTeamName`, `regError`, `teamModalOpen`, `teamName`, `teamError`, and `teamSuccess` and clears any pending `teamCloseTimerRef`.
2. **Guard `PublicEventsPage.tsx:62-77`:** Add `AbortController` / `cancelled` flag to `loadEvents()` (or migrate to TanStack Query matching `EventsPage`).
3. **Fix Error + Empty Simultaneous Display:**
   - In `RegistrationsPage.tsx:84-114`, `TeamsPage.tsx:178-221`, and `VotingPage.tsx:76-103`, render `<ErrorState ... onRetry={...} />` **instead of** the empty state when `error && items.length === 0`.
4. **Unify Modals & Fix Touch Targets:**
   - Migrate `RegistrationModal.tsx`, `EventTeamModal.tsx`, `CreateTeamModal.tsx`, `InviteMemberModal.tsx`, and `VoteModal.tsx` to share `Modal.tsx` (or consistent `Escape` + focus trap + `body` scroll lock + disabled close while `submitting`/`creatingTeam`/`inviting` + bottom-sheet mobile styling).
   - Add `type="button"` on `InviteMemberModal.tsx:44` and `min-h-[44px] min-w-[44px]` on `TeamCard.tsx:160,202` and all modal close/action buttons.
   - Clamp long event titles (`EventCard.tsx:82`, `EventTeamModal.tsx:63`), replace `focus:outline-hidden` (`EventCard.tsx:81`) with `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ring`, and scale `EventCard.tsx:80` title size responsively.

---

## 4. Phase 4 — Subagent Execution Blueprint & Verification Suite (Plans 3–5)

### 4.1 Disjoint Subagent Wave Plan

To keep parallel agents conflict-free and avoid quota bursts (max 2–3 concurrent subagents per wave):

```text
Wave 1 — Design Tokens, Shell & Security Foundations (Plan 3 Phases 1–2)
  ├── Subagent S1 (Tokens & Shared Primitives): shared/tokens.mjs -> tokens.css, tailwind-preset.mjs, Button.tsx, safeUrl.ts, cropImage.ts
  └── Subagent S2 (Shell & Navigation): TopBar.tsx, CategorySubNav.tsx, ThemeToggle.tsx, routePrefetch.ts, AppLayout.tsx

Wave 2 — Account & Readiness Surfaces (Plan 3 Phase 3 + Plan 4 Phases 1 & 4)
  ├── Subagent W1 (Profile & Notifications): features/profile/*, features/notifications/*, shared/api/notificationPolling.ts, shared/utils/socialLinks.ts
  ├── Subagent W2 (Dashboard): features/dashboard/*, shared/utils/celebrate.ts
  └── Subagent W3 (Resume): features/resume/*

Wave 3 — Learning, Portfolio & Campus Workspaces (Plan 4 Phases 2–3 + Plan 5 Phases 1–3)
  ├── Subagent W4 (Learn & Resources): features/learning/*, features/resources/*
  ├── Subagent W5 (Portfolio, GitHub, CodeChef & Video): features/portfolio/*, features/github/*, features/codechef/*, features/video/*
  └── Subagent W6 (Events, Teams & Voting): features/events/*, features/teams/*, features/voting/*

Wave 4 — Independent QA & Verification
  └── Subagent QA: Run typecheck, unit/component suite, contrast check, and grep security gates
```

### 4.2 Automated Regression Tests to Add Alongside Fixes

| Target Module | Required Test Cases (Vitest + Testing Library) |
|---|---|
| `shared/tokens` & `AnnouncementDetailPage` | Render `AnnouncementDetailPage` in `data-theme="dark"` and assert hero header does not combine `bg-surface-inverse` with `text-on-primary`; `npm run check:contrast` exits `0`. |
| `CategorySubNav` & `DashboardPage` | With `VITE_FEATURE_LEARNINGHUB='false'`, `/resources` renders no `/learning*` links; with `VITE_FEATURE_CODECHEF='false'`, `/dashboard` renders no `/codechef` link. |
| `useEditProfile` & `EditProfilePage` | Clearing a previously saved GitHub URL sends `""`/`null` (key present in JSON payload); failed initial load blocks form submission with `ErrorState`; dirty navigation prompts confirmation. |
| `useUnreadCount` & `useNotifications` | Pausing polling preserves the last cached unread count instead of overwriting with `0`. |
| `useDashboard` | `PENDING` video (`state: 'progress'`) keeps `completionPercentage < 100` and does not trigger `celebrate('complete')`; `handleClearAllNotifications` preserves notifications and shows error toast when API fails. |
| `VideoLessonPlayer` & `YouTubePlayer` & `QuizView` | Switching `lesson A -> lesson B` attributes A's final progress strictly to A; `usePlayback` unmount stops all timers; `QuizView` resets answers across `quiz.id` changes and ticks without interval churn. |
| `ResumeUploadCard` & `useResumeBuilder` | Dropping a `.pdf` file triggers upload (`preventDefault` called); `pollJob` stops on unmount and after terminal `404`/max retries; `ResumeMascot` eyes render visible `bg-*` classes. |
| `VideoUploadCard` & `useCodeChef` | Dropping a video file onto `VideoUploadCard` triggers `handleFileSelect(file)`; disconnecting CodeChef requires `useConfirm`; `CodeChefHeatmap` maps local dates to Sunday-aligned columns. |
| `events/`, `teams/`, `voting/` | Expired/closed events show closed state and block registration; `TeamInvitationsList` disables Accept/Decline while in flight; `useEventDetail` & `useVoting` reset state on `:id` / `:campaignId` changes; `VoteModal` requires confirmation before casting ballot; error + empty states never render simultaneously. |

### 4.3 Final Gate Commands

```bash
# 1. Regenerate tokens & verify WCAG AA contrast
npm run tokens && npm run check:contrast

# 2. Typecheck & unit/component tests across web
npm --prefix web run typecheck && npm --prefix web run test

# 3. Verify no token leaks or unsafe URL regressions remain
grep -rn "student_token" web/src/features/video/
grep -rn "text-on-primary" web/src/features/notifications/
```
