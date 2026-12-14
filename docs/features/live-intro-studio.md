# Live Intro Studio: Interactive Student Onboarding & Mascot Architecture

> **Document Type:** Comprehensive Product Specification, Research Synthesis & Implementation Plan  
> **Status:** Proposed (Unconstrained Creative & Technical Blueprint)  
> **Primary Scope:** `web/src/features/onboarding/`, `backend/src/modules/students/`, `backend/src/modules/github/`, `backend/prisma/schema.prisma`, `shared/tokens.mjs`, `tools/check-bundle-size.mjs`  
> **Frozen Boundary:** `backend/src/modules/portfolio/` and `web/src/features/portfolio/` MUST remain untouched (`AGENTS.md` §16).

> **Implementation status (December 2026).** Shipped: the split-stage studio and its six acts, the layered SVG Spark mascot with the 12-mood selector and MorphSVG stage/aura/prop morphing, the Live Bento card with `layoutId` handoff, the persistent corner companion (`components/mascot/MascotCompanion.tsx`), and the data-aware entry step (`utils/entryStep.ts`) so the studio opens on the first act whose data is missing instead of re-asking for what the profile already holds. Not shipped: the Rive state-machine track (§8), in-browser `MediaRecorder` capture, and the full teleprompter/analyser readiness flow. The scoped gradient/bundle exemptions in §4 apply only inside `web/src/features/onboarding/`.

---

## Table of Contents

1. [Executive Summary & Problem Statement](#1-executive-summary--problem-statement)
2. [Deep Research Synthesis & 28-Website UX Review](#2-deep-research-synthesis--28-website-ux-review)
   - [2.1 Core Benchmarks (Duolingo, Netflix, Spotify)](#21-core-benchmarks-duolingo-netflix-spotify)
   - [2.2 Group A — Upskilling & Interactive EdTech Platforms (8 Websites)](#22-group-a--upskilling--interactive-edtech-platforms-8-websites)
   - [2.3 Group B — Developer Profiles, Resumes & Proof-of-Work Portfolios (6 Websites)](#23-group-b--developer-profiles-resumes--proof-of-work-portfolios-6-websites)
   - [2.4 Group C — Competitive Coding & Structured Career Upskilling (5 Websites)](#24-group-c--competitive-coding--structured-career-upskilling-5-websites)
   - [2.5 Group D — Consumer & SaaS Micro-Interaction Leaders (6 Websites)](#25-group-d--consumer--saas-micro-interaction-leaders-6-websites)
   - [2.6 Cross-Platform Synthesis: New Upskilling Upgrades Added to ELITE Intro Studio](#26-cross-platform-synthesis-new-upskilling-upgrades-added-to-elite-intro-studio)
3. [Animation & Shape-Morphing Technology Matrix](#3-animation--shape-morphing-technology-matrix)
4. [Governance & Constraint Override Matrix](#4-governance--constraint-override-matrix)
5. [Product Experience: "Live Intro Studio" (Split-Stage Design)](#5-product-experience-live-intro-studio-split-stage-design)
6. [The ELITE Companion Mascot ("Spark") & State Machine](#6-the-elite-companion-mascot-spark--state-machine)
7. [JS Motion, Shape Morphing & Micro-Interaction Engineering](#7-js-motion-shape-morphing--micro-interaction-engineering)
8. [Rive Pipeline Alternative (Full Duolingo State Machine)](#8-rive-pipeline-alternative-full-duolingo-state-machine)
9. [Web Audio API Micro-SFX Synthesizer](#9-web-audio-api-micro-sfx-synthesizer)
10. [Auto-Build Engine: GitHub, CodeChef & Resume Extraction](#10-auto-build-engine-github-codechef--resume-extraction)
11. [Database Schema & Migration Plan](#11-database-schema--migration-plan)
12. [Backend API Contracts & Service Architecture](#12-backend-api-contracts--service-architecture)
13. [Frontend Module Architecture (`web/`)](#13-frontend-module-architecture-web)
14. [Theme Tokens, Accessibility & Responsive Spec](#14-theme-tokens-accessibility--responsive-spec)
15. [Security, Privacy & Resource Guardrails](#15-security-privacy--resource-guardrails)
16. [Comprehensive Testing & Verification Matrix](#16-comprehensive-testing--verification-matrix)
17. [Phased Delivery Roadmap & 5-Member Team Split](#17-phased-delivery-roadmap--5-member-team-split)

---

## 1. Executive Summary & Problem Statement

### 1.1 The Current Cold-Start Friction
Right now, when a student signs in via Google Workspace SSO (`backend/src/modules/auth/sso.service.ts`), the frontend (`web/src/features/auth/pages/LoginPage.tsx`) immediately redirects them to `/dashboard`. On first login, the student encounters:
- A mostly empty `DashboardBanner` at `0%` profile completion (`web/src/features/dashboard/components/DashboardBanner.tsx`).
- Six disconnected "To Do" cards inside `DashboardTaskBoard.tsx` (`photo`, `bio`, `skills`, `resume`, `projects`, `video`), each navigating away to an isolated page (`/profile/edit`, `/resume`, `/portfolio`, `/intro-video`).
- A separate `DashboardGithubBanner` nudge (`web/src/features/dashboard/components/DashboardGithubBanner.tsx`) that isn't sequenced ahead of manual skill entry.

As a result, students are asked to type bios and pick skills manually **before** connecting the two richest automated data sources we already support—**GitHub** (which auto-derives `GithubStudentSkill` entries via `SkillSourceMap` in `backend/src/modules/github/`) and their **Resume PDF**.

### 1.2 The Vision: "Live Intro Studio"
Instead of dropping a first-time student onto a fragmented checklist, we greet them in **Live Intro Studio** (`/onboarding`)—a personal, progress-aware, animation-rich setup studio inspired by **Duolingo**, **Netflix**, and **Spotify**:
1. **An Interactive ELITE Mascot ("Spark")** greets the student by first name, branch, and academic year, follows their cursor/focus with spring-physics eyes, morphs geometry cleanly as they move across stages, and reacts emotionally to every action (syncing GitHub, dropping a resume, tapping interest chips, skipping without guilt, or launching at 100%).
2. **Pre-Detail Auto-Build ("Zero Blank Canvas")**: Connecting GitHub, CodeChef, and dropping a Resume PDF happens **first**, automatically generating draft skills, links, repos, and a bio summary before the student ever types a sentence.
3. **Live Generative Profile Card**: Next to the wizard, a miniature live preview of the student's **Public Profile Card** physically builds itself in real time—skills fly from the GitHub/Resume step onto the card via `layoutId`, skeletons shimmer into real links, and a readiness ring morphs toward `100%`.
4. **Re-Entry as a Personal Progress Intro Page**: Returning students who skipped or partially completed their profile can revisit `/onboarding` anytime from the dashboard banner. The mascot remembers what is already done, celebrates completed milestones, and guides them directly to the next missing step.

---

## 2. Deep Research Synthesis (Summary & Link to Full Dossier)

We reverse-engineered **28 leading consumer, EdTech, developer-portfolio, competitive-coding, and SaaS websites** to uncover the exact rendering pipelines, state machines, motion timings, and auto-ingestion mechanics behind high-converting onboarding and upskilling experiences.

> **Full Technical Teardowns:** See [28-platform-reverse-engineering.md](../research/28-platform-reverse-engineering.md) for the complete platform-by-platform reverse-engineering dossier (Duolingo, Netflix, Spotify, Brilliant.org, Mimo, Codecademy, Scrimba, Frontend Mentor, freeCodeCamp, Khan Academy, Coursera, Peerlist, Read.cv, Bento.me, Contra, GitHub, LinkedIn, roadmap.sh, LeetCode, CodeChef, HackerRank, Polywork/Wellfound, Linear, Notion, Figma, Raycast, Loom, Canva).

### Key Reverse-Engineered Patterns Integrated Into This Plan
1. **Layered State-Machine Mascot & Segmented Momentum (Duolingo + Brilliant.org):** DOM SVG for crisp interactive layers (`IntroMascot`, cursor-tracked `MotionValue` eyes, GSAP `MorphSVG` backdrop) paired with `<canvas>` strictly for high-particle effects (`canvas-confetti`), plus a segmented Goal-Gradient progress bar.
2. **`0ms` Optimistic UI & `180ms` Snap Physics (Linear + Raycast):** Instant local state updates on chip taps/intent selection using asymmetric deceleration (`cubic-bezier(0.16, 1, 0.3, 1)` on GPU-composited `transform`/`opacity`), plus full keyboard shortcuts (`1–4`, `Enter`, `Esc`).
3. **Bidirectional Auto-Build & 2×3 Bento Showcase (Peerlist + Bento.me + Read.cv):** GitHub OAuth + deterministic in-memory PDF extraction populate a responsive 2×3 Bento `LiveProfileCard` with graceful sparse-state typography even before video/resume are uploaded.
4. **Evidence-Tiered Skills + `roadmap.sh` → `LearningHub` Upskilling Loop (GitHub + Khan Academy + roadmap.sh):** Distinguishes *GitHub-Verified* vs. *Resume-Matched* vs. *Self-Declared* skills and bridges Act 5 directly into personalized `LearningHub` courses.
5. **Low-Anxiety WebRTC/Web Audio Video Studio (Loom + Scrimba):** Pre-recording mic/camera readiness via `AnalyserNode` (`fftSize = 512`) paired with an auto-generated 3-bullet teleprompter script from the student's extracted profile.

---

## 3. Animation & Shape-Morphing Technology Matrix

Because we explicitly lifted the restrictive 100 KB chunk cap to evaluate **every** top-tier animation option for `web/`, here is the full technical comparison across modern React 18 + Vite 6 stacks:

| Criterion | Track A: Framer Motion + Matched/Flubber SVG | Track B: GSAP + `MorphSVGPlugin` + Framer Motion | Track C: Rive (`@rive-app/react-canvas`) + Framer Motion | Track D: Native Browser View Transitions (`react-router-dom` v7) |
|---|---|---|---|---|
| **Core Mechanism** | Declarative React (`motion.path`, `layoutId`, `useSpring`) + `flubber` path interpolator | Imperative timelines (`useGSAP`) + `MorphSVGPlugin` (now 100% free via Webflow) | Compiled `.riv` binary vector + visual State Machine rendered on GPU Canvas/WebGL | Compositor-level snapshot morphing via `viewTransition` prop & `view-transition-name` |
| **Arbitrary SVG Shape Morphing** | Native if point counts match; **unlimited** with `flubber` (~10–15 KB gzip) | **Industry Gold Standard**—handles mismatched vertices, sub-paths, rotational alignment automatically | Native vector/mesh deformation authored in Rive Editor | Bounding-box crossfade/morph only (not SVG `d` path morphing) |
| **Character Rigging & Eye Tracking** | Coded SVG layers + `useMotionValue` / `useSpring` trigonometry | Coded SVG layers + GSAP `quickTo` | **Native Bones, IK, Blend Spaces, Eye Tracking** | N/A |
| **Live CSS Theme Tokens (`--brand`, Dark/Light)** | **100% Native** (DOM SVG reads `var(--...)` directly, zero sync bugs) | **100% Native** (DOM SVG reads CSS vars directly) | **Manual Bridge Needed** (Canvas ignores CSS vars; JS must pass RGB/state inputs on theme toggle) | **100% Native** |
| **Approx. Added Gzip Footprint** | `0 KB` (Framer already installed) or `~12 KB` with `flubber` | `~35–40 KB` (`gsap` + `MorphSVGPlugin` + `@gsap/react`) | `~100 KB` (canvas lite) to `~550 KB` (WASM) + `.riv` asset | `0 KB` (Browser standard) |
| **Screen Reader / DOM A11y** | Native DOM SVG (`aria-hidden="true"` + sibling `aria-live`) | Native DOM SVG (`aria-hidden="true"` + sibling `aria-live`) | Canvas element (needs wrapper ARIA + external `aria-live` state mirror) | Native DOM |
| **Authoring Workflow** | 100% TypeScript/React code—every PR is diffable | 100% TypeScript/React code + Illustrator/Figma SVG paths | Requires Rive Desktop/Web Editor workflow & binary `.riv` versioning | CSS + Router props |

### 3.1 Recommended Hybrid Architecture ("Best of All Worlds")
To get **maximum visual beauty, true shape morphing, zero external editor bottleneck, and instant Light/Dark theme parity**, we recommend **Track A+B+D Combined**:
1. **Framer Motion (`framer-motion` ^13.5.0, already in `web/package.json`)** for:
   - Cursor-tracking mascot pupils (`useMotionValue` + `useSpring`).
   - `layoutId` shared-element flying animations (skill pills flying from GitHub/Resume dropzone onto the Live Profile Card).
   - Step transitions, spring button/card tactility, and `AnimatePresence` step choreography.
2. **GSAP + `MorphSVGPlugin` (or lightweight `flubber` isolated inside the lazy onboarding chunk)** for:
   - Seamless, unbreakable **SVG shape morphing** of the mascot's aura backdrop, contextual props (GitHub badge ↔ Document ↔ Spark Star ↔ Camera ↔ Trophy Shield), and expressive mouth/posture paths—without needing manual vertex-count matching in Figma.
3. **React Router 7 `viewTransition` (`react-router-dom` ^7.18.4, already installed)** for:
   - The grand finale transition: clicking **"Launch Into Portal"** morphs the Live Profile Card smoothly from `/onboarding` into `/dashboard` or `/students/:rollNo` using `view-transition-name`.
4. **Optional Phase-2 Upgrade to Track C (Rive)**:
   - Isolate the mascot behind a clean `<IntroMascot mood={...} progress={...} />` prop boundary so an inline SVG+GSAP/Framer mascot ships immediately in pure TypeScript, and a dedicated animator can swap in a `.riv` state machine later without changing a single onboarding hook or step component.

---

## 4. Governance & Constraint Override Matrix

Per Team Lead directive, **only three core boundaries are preserved** for Live Intro Studio; **every other engineering/bundle/visual restraint is explicitly overridden** inside the lazy `/onboarding` studio so we can ship the richest, most expressive student experience possible:

### Preserved Non-Negotiables (Keep)
1. **Portfolio Freeze (`AGENTS.md` §16):** `backend/src/modules/portfolio/` and `web/src/features/portfolio/` MUST NOT be modified.
2. **Security, Privacy & Accessibility (`SEC-1`–`SEC-10`, `UI-5`, `UI-10`):**
   - Server-side ownership checks, magic-byte upload validation, allowlisted GitHub `returnTo`, zero raw Drive IDs in DTOs (`SEC-4`), zero student PII in logs/tests (`SEC-5`).
   - Full keyboard navigation (`44px+` touch targets), `aria-hidden="true"` on decorative SVG/Canvas, `aria-live="polite"` on mascot speech, WCAG AA text contrast in **both** Light and Dark modes, and `useReducedMotion()` instant/fade fallbacks.
3. **ELITE Red Brand Anchor (`AGENTS.md` §16):** Interactive primary brand hue stays **ELITE Red (`#E11D48` / `--brand`)** — never shifted to blue/purple as the brand color.

### Overridden Constraints (Unconstrained Inside `/onboarding`)
| Rule / Check | Current Repo Baseline | Team Lead Override for Live Intro Studio |
|---|---|---|
| **Bundle & Chunk Budget (`tools/check-bundle-size.mjs`)** | `INITIAL_KB = 190`, `CHUNK_KB = 100` gzip | **OVERRIDDEN:** Exempt lazy `onboarding-*` / `rive-*` / `gsap-*` async chunks (or remove chunk cap enforcement on lazy studio bundles). Public pages stay fast because `/onboarding` is `React.lazy`. |
| **Dependency Restraint (`PERF-7`)** | No new deps if platform handles it | **OVERRIDDEN:** Free to combine `gsap` (`MorphSVGPlugin`) + `@rive-app/react-canvas` + `framer-motion` + `flubber` + `pdf-parse`/`pdfjs-dist` + Web Audio SFX as needed. |
| **No CSS/SVG Gradients (`AGENTS.md` §16)** | Flat solid color fills only | **OVERRIDDEN (Scoped to `/onboarding`):** Unlock radial stage halos, subtle ELITE-red-anchored mesh glows, 3D mascot shading gradients, and animated shimmer borders inside Intro Studio (keeping text AA-legible). |
| **Motion Restraint (`UI-6`, `motion.ts`)** | Minimal functional transitions only | **OVERRIDDEN (Scoped to `/onboarding`):** Full Duolingo-grade expressive choreography—ambient floating orbits, 3D card tilt/parallax, continuous blink/breathing loops, flying `layoutId` pills, multi-stage confetti, and procedural micro-SFX (all respecting `useReducedMotion()`). |
| **File / Component Minimalism (`SIZE-*`, `DRY-*`)** | Minimal helper primitives | **OVERRIDDEN (Scoped to `/onboarding`):** Dedicated bespoke studio components (`AmbientStage`, `TiltLiveCard`, `MascotRig`, `RiveOrSvgBridge`, `SoundEngine`) permitted under `web/src/features/onboarding/`. |

> **Note for Phase 1 Implementation:** When coding starts, record the scoped gradient/bundle exemptions cleanly in `AGENTS.md` §16 / `tools/check-bundle-size.mjs` so CI (`ci-ok`) stays green without silent workarounds.

---

## 5. Product Experience: "Live Intro Studio" (Split-Stage Design)

### 5.1 Triggering & Re-Entry Rules
- **First-Time Login:** Immediately after Google SSO (`LoginPage` → `SessionContext` verifies `/api/student/me`), if `student.onboardingStatus === 'PENDING'` (new field, default `'PENDING'` for students who haven't completed or dismissed onboarding, and backfilled `'COMPLETED'` for existing active students who already have >50% completion or submitted videos), redirect from `/login` → `/onboarding` instead of `/dashboard`.
- **Non-Trapping Escape Hatch:** Top-right header always displays **"Skip to Dashboard →"**. Clicking it persists `onboardingStatus = 'DISMISSED'` (`POST /api/student/onboarding/dismiss`), takes the student straight to `/dashboard`, and never force-redirects them again.
- **Revisit Anytime ("My Progress Intro"):** On `/dashboard`, students with `< 100%` completion see an inviting **"Continue in Intro Studio"** button inside `DashboardBanner` (and even at `100%`, a subtle **"Replay Intro Showcase"** option), allowing them to view their animated progress overview and fill any missing section.

### 5.2 Split-Stage Viewport Architecture (2×3 Bento Showcase)

```text
┌──────────────────────────────────────────────────────────────────────────┐
│  ELITE Intro Studio   [███████████░░░░░░░] 65%   🔊 SFX   [Skip →]      │
├───────────────────────────────────┬──────────────────────────────────────┤
│  LEFT STAGE (Interactive Wizard)  │  RIGHT STAGE (2×3 Bento Live Card)   │
│                                   │  ┌──────────────┬─────────────────┐  │
│   ╭─────────────────────────╮     │  │ [Avatar]     │ Bio / Tagline   │  │
│   │  (Morphing Aura SVG)    │     │  │ Name · Y3 IT │ (live editable) │  │
│   │      [ Mascot SVG ]     │     │  ├──────────────┴─────────────────┤  │
│   │   "Awesome! Pulled 9    │     │  │ Verified Skills (layoutId fly)  │  │
│   │    skills from GitHub!" │     │  │ [✓ React] [✓ TS] [✦ Python]     │  │
│   ╰─────────────────────────╯     │  ├────────────────┬───────────────┤  │
│                                   │  │ GitHub Proof   │ CodeChef      │  │
│   ── Step Content Area ──         │  │ 14 repos · 320 │ ★★★ 1640      │  │
│   [ Connect GitHub ]              │  ├────────────────┴───────────────┤  │
│   [ CodeChef Handle ]             │  │ Resume: ✓  │ Video: Spotlight  │  │
│   [ LinkedIn URL ]                │  └────────────┴───────────────────┘  │
│   [ ← Back ]      [ Continue → ]  │   ▲ Tilts subtly + shimmers on sync! │
└───────────────────────────────────┴──────────────────────────────────────┘
```

- **Bento Grid & Sparse-State Dignity (`Bento.me` + `Read.cv`):** Built as a CSS Grid (`grid-cols-1 md:grid-cols-6`) where empty tiles render subtle editorial placeholders rather than ugly blank gaps, and populated tiles pulse once with an ELITE-red shimmer border (`Canva` pattern).
- **Optimistic `0ms` Feel & Keyboard Speed (`Linear` + `Raycast`):** Tapping chips or intent tiles updates the Live Bento Card instantaneously at `0ms` via optimistic React state using snappy `180ms` `cubic-bezier(0.16, 1, 0.3, 1)` transitions; keyboard shortcuts (`1–4` intent select, `Enter` next, `Esc` skip prompt) speed up power users.
- **Mobile Layout (`< 1024px`)**:
  - Compact sticky mascot header bar (mini morphing mascot + single-line speech bubble + segmented progress bar).
  - Main step interaction fills the thumb-friendly center viewport (`44px+` tap targets per `Mimo`).
  - Floating bottom pill **"Preview Live Card (65%)"** opens a spring-animated bottom sheet (`bottomSheetVariants` from `motion.ts`) showing the collapsed single-column Bento Card.

### 5.3 The 6 Interactive Acts (Sequential Flow)

#### Act 0: Personalized Greeting Hook (Auto-plays ~1.2s, interactive immediately)
- **Visuals:** Mascot drops in with `MOTION_SPRINGS.bounce`, waves, and morphs the backdrop into an expanding ELITE emblem. `TypewriterText` (`web/src/shared/ui/TypewriterText.tsx`) types a personalized greeting using `session.name`, `session.branch`, and `session.year`:
  - *"Hey {FirstName}! Ready to build your Year {Year} {Branch} showcase in 90 seconds?"*
- **Quick Intent Choice (Netflix Style):** Student picks their primary focus goal (optional 1-tap):
  - `Placement & Internships` | `Hackathons & Teams` | `Open Source & Projects` | `Just Exploring`
  - **Reaction:** Selecting a tile morphs the mascot's prop icon (Briefcase / Rocket / Code Bracket / Compass) and tailors copy across subsequent steps.

#### Act 1: Auto-Build from Coding Profiles (GitHub + CodeChef + LinkedIn)
- **Goal:** Pull maximum profile data with minimum typing.
- **GitHub 1-Click OAuth Connect:**
  - Clicking **"Connect GitHub"** calls `POST /api/student/github/connect` with `{ returnTo: '/onboarding?step=1' }`.
  - On return (`?connected=1`), the mascot enters `syncing` mood (animated scanning pulse + morphing gear/octo aura) while polling `GET /api/student/github/summary`.
  - As repos and `GithubStudentSkill` rows land, **skill pills visibly pop into existence** with `staggerFastContainerVariants` and fly onto the Live Public Card via `layoutId`.
  - Student can pick up to 5 featured repos right inside the step using compact toggle chips.
- **CodeChef & LinkedIn Quick Inputs:**
  - Inline validated inputs (`codechefHandle`, `linkedinUrl`, `leetcodeUrl`, `portfolioUrl`).
  - Typing into any input makes the mascot's pupils track downward toward the active field (`listening` / `curious` mood).
  - Validating a CodeChef handle triggers `syncAccountFromProfile` and pops their star rating badge onto the Live Card.

#### Act 2: Resume PDF Drop & Smart Draft Extraction
- **Goal:** Turn a static PDF upload into an instant profile builder.
- **Drag-and-Drop Zone:** Uses `FileUploadZone` enhanced with a magnetic hover scale and animated paper-fold SVG morph while uploading.
- **What happens during upload (`POST /api/student/onboarding/resume-extract` or combined resume upload):**
  1. File passes existing `ValidationService` magic-byte PDF verification (`SEC-7`) and uploads to Google Drive via `resume.service.ts` (`uploadStudentResume`).
  2. In parallel (in memory, before buffer GC), our deterministic PDF parser extracts:
     - **Candidate Skills** matched against our database `Skill` catalog (deduped against GitHub skills).
     - **Social/Coding URLs** found in the PDF (`github.com/...`, `linkedin.com/in/...`, `codechef.com/users/...`, `leetcode.com/...`) that aren't filled yet.
     - **Draft Bio / Headline** candidate (first summary/objective paragraph trimmed to ≤300 chars, stripped of phone/email PII).
  3. **Review Draft Overlay (Non-Destructive):** Mascot shifts to `reading` → `impressed` mood and presents a **"Found in your Resume"** checklist card where the student can check/uncheck which extracted items to apply to their profile with one tap (**"Apply Selected to Card"**).

#### Act 3: Netflix-Style Interest Matrix, Skills & Bio Polish
- **Goal:** Combine auto-derived skills + chosen interests + photo + crisp bio.
- **Interest & Skill Matrix:**
  - Displays categorized, tappable `Chip` tiles grouped by domain (*Languages, Frontend, Backend, AI/Data, Tools/Cloud, Soft Skills*) with **Auto-Detected from GitHub/Resume** badges pre-highlighted!
  - Tapping a chip triggers a spring pop (`chipEnterVariants`), plays a soft marimba note (if SFX on), adds the pill to the Live Card via `layoutId`, and makes the mascot nod (`nodding` mood).
- **Bio & Tagline Editor:**
  - Pre-filled with the Resume-extracted draft (if accepted) or quick-start sentence starters (*"3rd-year IT student passionate about..."*, *"Full-stack builder focused on..."*).
  - Live character counter (`300` max matching `StudentProfile.biography @db.VarChar(300)`).
- **Profile Photo Quick Crop:**
  - Reuses `PhotoCropModal` (`web/src/shared/ui/PhotoCropModal.tsx`) so students can drop a headshot, crop it, and watch their avatar pop live onto the Public Card.

#### Act 4: Loom-Style Self-Intro Video Studio (Check / Prompt / Upload / Defer)
- **Goal:** Demystify the 60–90s intro video without forcing a hard block if they aren't camera-ready right now.
- **Two Clean Paths:**
  - **Ready Now (`Loom` + `Scrimba` pattern):**
    - Optional 1-click **Mic & Camera Readiness Check** powered by `navigator.mediaDevices.getUserMedia` + Web Audio `AnalyserNode` (`fftSize = 512`) rendering live bouncing audio bars so students know their mic works before recording/uploading.
    - Embedded **Auto-Populated 3-Bullet Teleprompter Card** dynamically filled from their freshly built profile (*"1. Hi, I'm {Name} from Year {Year} {Branch}..."*, *"2. My core stack is {Top3VerifiedSkills}..."*, *"3. Check out my project {TopRepo}..."*), paired with direct video upload or browser `MediaRecorder` capture.
  - **Not Camera-Ready?:** Prominent **"Save Video for Later"** button. Mascot switches to `supportive` mood (*"Totally fine—everything else is live and saved. Your video slot is waiting on your Dashboard whenever you're ready!"*).

#### Act 5: Grand Finale — Launch, LearningHub Bridge & View-Transition Morph
- **Goal:** Give the Duolingo-style emotional payoff *and* immediately launch the student into ongoing upskilling (`roadmap.sh` + `Khan Academy` loop)!
- **Visual & Progression Sequence:**
  1. Mascot morphs into `celebrating` state; surrounding aura morphs into a crisp ELITE Shield/Star; `canvas-confetti` fires a celebratory burst in ELITE Red (`#E11D48`), Slate, and Status Green.
  2. Summary scorecard animates in (`MetricTile` + `RadialRing`): e.g., *"Profile Readiness: 85% · 11 Skills (7 GitHub-Verified) · 4 Repos Showcased · Resume Attached"*, plus explicit `isPublic` recruiter visibility toggle (`Wellfound` pattern).
  3. **Upskilling Next-Step Cards (`roadmap.sh` → `LearningHub`):** Displays 2–3 recommended **LearningHub** courses (`recommendedCourses` returned by `/api/student/onboarding` when `FEATURE_LEARNINGHUB` is active) matched to the student's `focusIntent` and skill gaps.
  4. Primary CTA: **"Enter My Dashboard"** (`POST /api/student/onboarding/complete`), using React Router 7 `viewTransition` so the Live Bento Card smoothly morphs into the Dashboard's hero banner!
  5. Secondary CTA: **"View My Public Profile"** → navigates to `/students/:rollNo` (when `isPublic` is enabled) or **"Jump to Recommended Course"** → navigates to `/learning/courses/:slugOrId`.

---

## 6. The ELITE Companion Mascot ("Spark") & State Machine

### 6.1 Character Design Language & Ambient Stage Depth
To anchor the ELITE Red brand (`#E11D48` / `shared/tokens.mjs`) natively in both Light and Dark mode while taking full advantage of our scoped gradient & expressive motion overrides:
- **Form Factor:** A friendly, geometric, slightly squircle-rounded **Code/Spark Bot** (minimalist rounded head/body silhouette with expressive oversized eyes—leveraging the *Baby Schema* effect—plus two small floating antenna/ear accents and a contextual prop dock).
- **Color Binding & Gradient Depth (ELITE Red Anchored):**
  - Body Primary Fill: ELITE Red gradient from `var(--brand)` (`#E11D48`) to `var(--brand-hover)` (`#BE123C`) with soft specular highlight (`#FB7185`) for dimensional tactile polish.
  - Face Visor / Inner Screen: `var(--surface-inverse)` (deep slate-900/950) so glowing white/soft-rose eyes pop with >10:1 contrast in **both** Light and Dark modes.
  - Eye Whites / Pupils: `#FFFFFF` sclera with `#0F172A` pupils + dual `#FFFFFF` catchlight sparkles.
  - Ambient Aura Backdrop Shape: Radial ELITE-red glow (`radial-gradient` from `rgba(225, 29, 72, 0.22)` to transparent) behind a crisp morphing SVG shape (`var(--brand-soft)` in Light Mode, `rgba(244, 63, 94, 0.16)` in Dark Mode).
  - Live Card 3D Tilt & Shimmer: Right-stage `LiveProfileCard` uses subtle cursor-reactive perspective tilt (`rotateX`/`rotateY` ±3deg via `useSpring`) and an ELITE-red shimmer border highlight whenever new GitHub/Resume items land.
  - Approval / Milestone Accents: `var(--status-approved)` (`#16A34A` light / `#4ADE80` dark).

### 6.2 Modular SVG Rig Hierarchy
Author the SVG with clean, named semantic `<g>` layers so Framer Motion + GSAP `MorphSVG` can animate each layer independently without tearing:

```xml
<svg viewBox="0 0 280 280" aria-hidden="true">
  <!-- Layer 1: Morphing Backdrop Aura (Circle -> Octagon -> Document -> Star -> Shield) -->
  <path id="mascot-aura" d="..." />

  <!-- Layer 2: Floating Particle / Orbit Accents (code brackets, sparkles, check) -->
  <g id="mascot-orbit-accents">...</g>

  <!-- Layer 3: Body & Head Silhouette (squash & stretch + subtle tilt transform origin bottom) -->
  <g id="mascot-body-rig">
    <path id="mascot-silhouette" d="..." />
    <rect id="mascot-visor" ... />

    <!-- Layer 4: Eyes (blinking scaleY wrapper + cursor-tracked pupils) -->
    <g id="mascot-eyes">
      <g id="left-eye-socket">
        <ellipse ... />
        <motion.circle id="left-pupil" style={{ x: smoothLeftX, y: smoothLeftY }} />
        <circle id="left-catchlight" />
      </g>
      <g id="right-eye-socket"> ... </g>
    </g>

    <!-- Layer 5: Morphing Mouth / Expression Path (smile, "o" surprised, wavy thinking, wide grin) -->
    <path id="mascot-mouth" d="..." />

    <!-- Layer 6: Waving / Pointing Hands (translate/rotate with spring) -->
    <g id="mascot-hands">...</g>
  </g>

  <!-- Layer 7: Contextual Prop Badge (morphs between GitHub mark, PDF doc, Star, Camera, Trophy) -->
  <g id="mascot-prop-slot">
    <path id="mascot-prop-shape" d="..." />
  </g>
</svg>
```

### 6.3 Complete 12-Mood Mascot State Machine

Every state is computed deterministically via a pure selector `deriveMascotState(step, actionState, completionPct, activeField)` so it is 100% unit-testable:

| Mood ID | Trigger Condition | Posture & Eye Behavior | Morphing Aura & Prop | Speech Bubble Tone |
|---|---|---|---|---|
| `greeting` | Landing on Act 0 or initial load | Gentle bounce-in (`bounce` spring), right hand waves 2x, happy curved smile | Soft squircle aura; ELITE spark prop | *"Hey {FirstName}! Let's get your showcase built in under 2 minutes."* |
| `curious` | Hovering an intent card or focusing an input | Head tilts `6deg` toward pointer; pupils track cursor/input | Aura elongates slightly toward active side | *"Ooh, good choice—tell me more!"* |
| `listening` | Actively typing in Bio or URL field | Pupils look down toward input box; micro-nod every few keystrokes | Subtle pulsing ring around visor | *"Looking good—keep it crisp and authentic."* |
| `syncing` | GitHub OAuth callback returned & polling sync | Eyes scan left-right rhythmically; antenna pulses | Aura morphs into rotating segmented gear/ring; Prop morphs to GitHub icon | *"Scanning your public repos & mapping skills…"* |
| `impressed` | GitHub/CodeChef sync finds repos/skills or Resume parses ≥3 items | Eyes scale up `1.15x` ("sparkle eyes"), mouth morphs to excited `"O"` then wide grin | Aura bursts outward (`scale: [1, 1.08, 1]`), confetti spark pops | *"Nice! Pulled {N} skills and {M} repos automatically!"* |
| `reading` | Resume PDF file dropped / uploading | Visor shifts slightly down; eyes scan top-to-bottom | Prop morphs into folded PDF document with scanning line | *"Reading your resume to pre-fill your links and skills…"* |
| `nodding` | Student toggles an interest chip or applies resume draft | Single snappy `y: [0, 5, 0]` vertical nod (`spring` tight) | Matching skill spark pulses once | *"Added {Skill}! Recruiters search for that a lot."* |
| `supportive` | Student skips a step (e.g., Video later) or has 0 GitHub repos | Warm half-smile, gentle empathetic tilt (`-4deg`) | Aura softens to calm neutral slate | *"No worries at all—you can always add this later from your Dashboard."* |
| `error_gentle` | Upload fails magic-byte check or invalid URL entered | Rapid subtle horizontal head-shake (`x: [-4, 4, -3, 3, 0]`), quizzical brow tilt | Prop flashes status-warning amber | *"Hmm, that didn't look like a valid PDF/link—want to try another?"* |
| `sleepy` | User idle on screen for >20 seconds | Eyelids droop (`scaleY: 0.45`), slow breathing scale (`1 → 1.02 → 1` over 4s) | Aura dims to low-contrast rest shape | *"Still here whenever you're ready—even 1 step boosts your visibility!"* |
| `celebrating` | Reaching Act 5 / 100% completion | Big celebratory jump (`y: [0, -14, 0]`), happy crescent eyes (`^^`) | Aura morphs into crisp 8-point Achievement Star; Prop morphs to Shield/Check | *"Boom! Your ELITE showcase is live and ready!"* |
| `launching` | Clicking "Enter Dashboard" | Shrinks smoothly into rocket/arrow trajectory while triggering `viewTransition` | Morphs into dashboard banner ring | *"Off you go—welcome to ELITE!"* |

---

## 7. JS Motion, Shape Morphing & Micro-Interaction Engineering

### 7.1 Cursor-Tracking Pupils (60fps Zero-Re-Render Implementation)
To prevent React re-renders on `mousemove`, pupil positions live purely in Framer Motion `MotionValue`s and `useSpring` hooks—zero `useState` updates per mouse move:

```ts
// Conceptual hook: web/src/features/onboarding/hooks/useMascotEyeTracking.ts
const leftX = useMotionValue(0);
const leftY = useMotionValue(0);
const smoothLeftX = useSpring(leftX, { stiffness: 180, damping: 18 });
const smoothLeftY = useSpring(leftY, { stiffness: 180, damping: 18 });
```

- **Throttling & Reduced Motion:**
  - If `useReducedMotion()` is `true` or device has coarse pointer (`matchMedia('(pointer: coarse)')`), skip `mousemove` listener entirely and center pupils cleanly.
  - On `pointermove` (guarded by `requestAnimationFrame`), compute `atan2(clientY - eyeCenterY, clientX - eyeCenterX)` and clamp travel radius to `maxRadius = eyeRadius * 0.38` so pupils never clip outside the visor sockets.
- **Natural Blink Loop:**
  - An independent `setTimeout` loop triggers a `140ms` eyelid `scaleY: [1, 0.08, 1]` blink at randomized intervals between `2800ms` and `5200ms` (paused when mood is `celebrating` or `sleepy` or when reduced motion is active).

### 7.2 Shape Morphing Engine (`gsap` + `MorphSVGPlugin` vs. `flubber`)
Inside a dedicated hook `useMorphPath(targetPath: string, shouldReduce: boolean)`:
- **Option A — GSAP `MorphSVGPlugin` (Recommended for maximum visual fluidity):**
  - Install `gsap` and `@gsap/react` in `web/`.
  - `MorphSVGPlugin.convertToPath()` + `gsap.to(pathRef.current, { morphSVG: targetPath, duration: 0.55, ease: 'power3.inOut' })`.
  - Handles completely arbitrary paths: e.g., morphing the **Backdrop Aura** smoothly between:
    1. Organic Greeting Blob (Act 0)
    2. Rounded Hex-Tech Frame (Act 1: GitHub)
    3. Folded Document Silhouette (Act 2: Resume)
    4. Multi-Faceted Gem / Tag Cloud Frame (Act 3: Interests)
    5. 16:9 Cinema Frame (Act 4: Video)
    6. Crisp 8-Point Shield / Badge (Act 5: Launch)
  - When `shouldReduce === true`, bypass interpolation and swap the `d` attribute immediately with a `150ms` opacity crossfade.
- **Option B — `flubber` + Framer Motion (`animate(progress, 1, { onUpdate: v => path.set(interpolator(v)) })`):**
  - If we want to stay 100% inside the Framer Motion ecosystem (~12 KB gzip instead of ~35 KB), `flubber.interpolate(fromPath, toPath, { maxSegmentLength: 4 })` pairs directly with `framer-motion`'s `animate()` function.

### 7.3 Shared-Element Flying Pills (`layoutId`) & Stagger Choreography
- **Flying Skills:** When a student taps a skill chip in the Netflix Interest Matrix or accepts a Resume/GitHub skill, give the pill a shared `layoutId={`skill-pill-${skill.id}`}` (or animate a Ghost Pill from the chip list to the Right-Stage Live Profile Card) using `MOTION_SPRINGS.tab` (`stiffness: 380, damping: 28`).
- **Card Section Reveal:** Each block on the Live Profile Card enters via `staggerFastContainerVariants` + `staggerFastItemVariants` from `web/src/shared/lib/motion.ts` (`y: 12 → 0`, `200ms`).
- **Number Count-Up:** Readiness percentage reuses the existing `useCountUp` hook (`web/src/shared/hooks/useCountUp.ts`) already powering `DashboardBanner.tsx`.

### 7.4 React Router 7 View Transitions (`viewTransition`)
`web/package.json` already runs `react-router-dom` `^7.18.4`, which natively supports the Document View Transitions API:
- Give the Live Profile Card container `style={{ viewTransitionName: 'student-intro-card' }}` on `/onboarding`.
- Give the hero completion card in `DashboardPage.tsx` (or public header card in `PublicStudentProfilePage.tsx`) the matching `viewTransitionName: 'student-intro-card'`.
- Navigate using `navigate('/dashboard', { viewTransition: true })` on launch so the browser smoothly morphs the card across routes in hardware-accelerated CSS (`::view-transition-group(student-intro-card)`), with zero extra JS weight and automatic fallback on browsers without View Transitions support.

### 7.5 Concrete Implementation Blueprints (Copy-Ready Reference Patterns)

#### A. `useMascotEyeTracking.ts` (Zero-Re-Render 60fps Pupil Tracking)
```ts
import { useEffect, type RefObject } from 'react';
import { useMotionValue, useSpring, type MotionValue } from 'framer-motion';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

interface EyeTrackingResult {
  leftX: MotionValue<number>;
  leftY: MotionValue<number>;
  rightX: MotionValue<number>;
  rightY: MotionValue<number>;
}

const PUPIL_SPRING = { stiffness: 180, damping: 18, mass: 0.4 } as const;

export function useMascotEyeTracking(
  svgRef: RefObject<SVGSVGElement | null>,
  leftSocketId = 'left-eye-socket',
  rightSocketId = 'right-eye-socket',
): EyeTrackingResult {
  const shouldReduce = useReducedMotion();
  const rawLeftX = useMotionValue(0);
  const rawLeftY = useMotionValue(0);
  const rawRightX = useMotionValue(0);
  const rawRightY = useMotionValue(0);

  const leftX = useSpring(rawLeftX, PUPIL_SPRING);
  const leftY = useSpring(rawLeftY, PUPIL_SPRING);
  const rightX = useSpring(rawRightX, PUPIL_SPRING);
  const rightY = useSpring(rawRightY, PUPIL_SPRING);

  useEffect(() => {
    if (shouldReduce || typeof window === 'undefined') {
      rawLeftX.set(0);
      rawLeftY.set(0);
      rawRightX.set(0);
      rawRightY.set(0);
      return;
    }

    const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches;
    if (isCoarsePointer) return;

    let rafId = 0;

    const computeOffset = (el: Element | null, clientX: number, clientY: number) => {
      if (!el) return { x: 0, y: 0 };
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const angle = Math.atan2(dy, dx);
      const distance = Math.hypot(dx, dy);
      const maxTravel = Math.max(4, rect.width * 0.24);
      const clamped = Math.min(distance * 0.04, maxTravel);
      return {
        x: Math.cos(angle) * clamped,
        y: Math.sin(angle) * clamped,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const svg = svgRef.current;
        if (!svg) return;
        const leftEl = svg.querySelector(`#${leftSocketId}`);
        const rightEl = svg.querySelector(`#${rightSocketId}`);
        const left = computeOffset(leftEl, e.clientX, e.clientY);
        const right = computeOffset(rightEl, e.clientX, e.clientY);
        rawLeftX.set(left.x);
        rawLeftY.set(left.y);
        rawRightX.set(right.x);
        rawRightY.set(right.y);
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [shouldReduce, svgRef, leftSocketId, rightSocketId, rawLeftX, rawLeftY, rawRightX, rawRightY]);

  return { leftX, leftY, rightX, rightY };
}
```

#### B. `useMorphPath.ts` (GSAP MorphSVG Wrapper With Reduced-Motion Safety)
```ts
import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
import { useReducedMotion } from '@/shared/hooks/useReducedMotion';

gsap.registerPlugin(MorphSVGPlugin);

export function useMorphPath(
  pathRef: RefObject<SVGPathElement | null>,
  targetPathD: string,
  durationSec = 0.55,
): void {
  const shouldReduce = useReducedMotion();

  useEffect(() => {
    const el = pathRef.current;
    if (!el) return;

    if (shouldReduce) {
      el.setAttribute('d', targetPathD);
      return;
    }

    const tween = gsap.to(el, {
      duration: durationSec,
      morphSVG: { shape: targetPathD, shapeIndex: 'auto' },
      ease: 'power3.inOut',
      overwrite: 'auto',
    });

    return () => {
      tween.kill();
    };
  }, [pathRef, targetPathD, durationSec, shouldReduce]);
}
```

#### C. `soundEffects.ts` (Zero-Asset Web Audio API Micro-SFX)
```ts
const SFX_PREF_KEY = 'elite:onboarding:sfx';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) sharedCtx = new Ctx();
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function isSfxEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SFX_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSfxEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SFX_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // Non-fatal in private browsing
  }
}

function playNotes(frequencies: number[], stepMs: number, peakGain = 0.06): void {
  if (!isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  frequencies.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + (idx * stepMs) / 1000;
    const stop = start + 0.14;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, stop);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(stop);
  });
}

export const onboardingSfx = {
  chipTap: () => playNotes([523.25, 659.25], 45, 0.05),
  stepAdvance: () => playNotes([523.25, 659.25, 783.99], 65, 0.06),
  syncComplete: () => playNotes([783.99, 987.77, 1174.66], 70, 0.06),
  gentleError: () => playNotes([220, 174.61], 75, 0.04),
  launchFanfare: () => playNotes([523.25, 659.25, 783.99, 1046.5], 85, 0.07),
};
```

#### D. `useMicLevelMeter.ts` (Loom-Style WebRTC + `AnalyserNode` Pre-Flight Check)
```ts
import { useEffect, useRef, useState } from 'react';

export function useMicLevelMeter(active: boolean) {
  const [level, setLevel] = useState(0); // 0..1 normalized amplitude
  const [error, setError] = useState<string | null>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setLevel(0);
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        ctx = new AudioContext();
        const source = ctx.createMediaStreamAudioSourceNode(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.8;
        // Connect strictly to analyser (never ctx.destination) to prevent feedback echo
        source.connect(analyser);

        const bins = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(bins);
          let sum = 0;
          for (let i = 0; i < bins.length; i += 1) sum += bins[i];
          setLevel(Math.min(1, sum / (bins.length * 128)));
          rafRef.current = window.requestAnimationFrame(tick);
        };
        rafRef.current = window.requestAnimationFrame(tick);
      } catch {
        if (!cancelled) setError('Microphone unavailable—you can still upload a recorded video file.');
      }
    }

    void start();

    return () => {
      cancelled = true;
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx) void ctx.close().catch(() => {});
    };
  }, [active]);

  return { level, error };
}
```

---

## 8. Rive Pipeline Alternative (Full Duolingo State Machine)

If the team has access to a motion designer in the **Rive Editor** and chooses to build a `.riv` rigged character instead of code-authored SVG paths:

### 8.1 Rive Runtime Integration
- Install `@rive-app/react-canvas` (lazy-loaded **only** inside `web/src/features/onboarding/components/RiveMascot.tsx` so initial bundle stays unaffected).
- Store asset at `web/src/features/onboarding/assets/elite-spark.riv` (or `web/public/assets/elite-spark.riv` to keep JS bundle smaller and allow preloading on `/onboarding` entry).

### 8.2 State Machine Contract (`OnboardingStateMachine`)
| Rive Input Name | Type | Driven By (React) | Purpose |
|---|---|---|---|
| `moodIndex` | `Number` (0–11) | `MASCOT_MOOD_INDEX[mood]` | Transitions between idle, syncing, impressed, supportive, celebrating |
| `progress` | `Number` (0–100) | `completionPercentage` | Scales mascot badge glow & posture confidence |
| `pointerX` / `pointerY` | `Number` (-1 to 1) | Normalized cursor relative to mascot box | Drives Rive Blend Space 2D for eye/head tracking |
| `isDarkTheme` | `Boolean` | `useTheme().resolvedTheme === 'dark'` | Switches internal Rive surface/stroke fills to match theme |
| `celebrateTrigger` | `Trigger` | Fired on GitHub connect, Resume parse, Launch | One-shot celebratory jump & confetti spark |
| `nodTrigger` | `Trigger` | Fired on skill chip tap | One-shot snappy acknowledgement nod |

### 8.3 Fallback Guarantee
Wrap `<RiveMascot />` in a lightweight error/loading boundary that renders the flat-SVG `SparkFallback` while `.riv` loads or when `useReducedMotion()` is enabled, ensuring instant first paint (`<100ms`) and full accessibility.

---

## 9. Web Audio API Micro-SFX Synthesizer

To capture Duolingo's tactile auditory polish **without shipping a single `.mp3` or `.wav` file** (0 KB asset weight, instant latency):

### 9.1 Procedural Sound Engine (`web/src/features/onboarding/utils/soundEffects.ts`)
- Built on the standard browser `AudioContext` + `OscillatorNode` + `GainNode` (triangle/sine waves with soft exponential decay envelopes):
  - `playChipTap()` — crisp 2-note soft marimba pluck (`C5 → E5`, `70ms`, gain `0.06`).
  - `playStepSuccess()` — warm ascending triad (`C5 → E5 → G5`, `180ms`, gain `0.08`).
  - `playSyncComplete()` — bright harmonic shimmer (`G5 → B5 → D6`, `240ms`, gain `0.08`).
  - `playGentleError()` — soft muted low woodblock tap (`A3 → F3`, `120ms`, gain `0.05`—never harsh).
  - `playLaunchFanfare()` — clean 4-note chord arpeggio (`C5 → E5 → G5 → C6`, `420ms`).
- **Strict UX Guardrails:**
  - **Opt-in / Respectful Toggle:** Provide a visible `Volume2` / `VolumeX` toggle in the Intro Studio top bar persisted in `localStorage` (`elite:onboarding:sfx`), defaulting cleanly and never initializing `AudioContext` until a real user gesture occurs (respecting browser autoplay policies).
  - **Reduced Motion / Accessibility:** Never trigger loud or continuous audio; mute automatically if the user toggles SFX off.

---

## 10. Auto-Build Engine: GitHub, CodeChef & Resume Extraction

This is the functional core behind the animations—turning a 10-minute manual setup into a 60-second review-and-confirm flow.

### 10.1 GitHub Auto-Build Integration (Reusing `modules/github/`)
- **Existing Capability:** `backend/src/modules/github/` already computes `GithubStudentSkill` rows from repo languages, manifests (`package.json`, `requirements.txt`, etc.), and topics via `SkillSourceMap`, and tracks showcased repos (`isShowcased` up to 30).
- **Gap to Fix:** Currently `handleCallback` in `backend/src/modules/github/github.controller.ts` hardcodes redirect back to `/github` (`env.STUDENT_APP_LOGIN_URL.replace(/\/login\/?$/, '/github')`).
- **Upgrade Spec:**
  1. Accept optional `returnTo` on `POST /api/student/github/connect` (`'/github'` or `'/onboarding'`), validated against a strict server allowlist (`ALLOWED_GITHUB_RETURN_PATHS = ['/github', '/onboarding']` — zero open-redirect risk).
  2. Persist `returnTo` on `GithubOAuthState` (or inside a signed/encrypted state record in `githubOAuthStates`).
  3. On OAuth callback, redirect to `${frontendOrigin}${stateRecord.returnTo}?connected=1` (e.g., `/onboarding?step=1&connected=1`).
  4. In the frontend, when `connected=1` is detected on `/onboarding`, poll `GET /api/student/github/summary` every `1.5s` (up to `20s`) while the mascot plays `syncing`, then transition to `impressed` and stream newly derived skills + top repos into the Live Card!

### 10.2 Deterministic Resume PDF Extraction Engine
Instead of sending sensitive student resumes to an external third-party LLM API (which violates `SEC-5` data minimization, adds latency, and costs money per student), build a **fast, deterministic, in-memory extraction service** (`backend/src/modules/students/services/resumeParser.service.ts`):

1. **PDF Text Extraction (In-Memory Only):**
   - Extract raw text directly from `resumeFile.buffer` using `pdf-parse` (or `pdfjs-dist` legacy Node build, already compatible with Node ESM/CJS—verify via `scripts/verify-esm-interop.js`).
   - Enforce a strict **5-second parse timeout** and **50,000-character text cap** so malformed PDFs cannot stall the 512 MB Render event loop.
   - Wrap extraction in a non-fatal `try/catch` (`ERR-9`): if a scanned image-only PDF yields `< 20` characters of selectable text, still succeed the Resume upload cleanly and return `{ extracted: null, extractionStatus: 'SCANNED_OR_EMPTY' }` so the mascot politely says *"Uploaded! This looks like a scanned PDF—pick your skills below."*

2. **Deterministic Signal Extractors (Pure Functions, Zero DB Calls):**
   - **URL & Handle Extractor:** Scans extracted text and PDF link annotations for:
     - `github.com/<username>`
     - `linkedin.com/in/<slug>`
     - `codechef.com/users/<handle>`
     - `leetcode.com/(u/)?<handle>`
     - `hackerrank.com/(profile/)?<handle>`
     - `codeforces.com/profile/<handle>`
   - **Canonical Skill Matcher:** Loads active rows from the `Skill` table (`id`, `name`, `category`) + `SkillSourceMap` aliases (cached in `ttlCache.ts` for 10 min), normalizes resume tokens (`C++`, `Node.js`, `Next.js`, `PostgreSQL`, `PyTorch`, `Docker`, etc.) using word-boundary/token-aware regexes so `"Java"` does not falsely match `"JavaScript"` and `"C"` does not match random letters.
   - **Draft Bio / Summary Extractor:** Looks for standard section headers (`SUMMARY`, `OBJECTIVE`, `ABOUT ME`, `PROFILE`), takes the first 1–2 clean sentences, strips email addresses, phone numbers, street addresses, and roll numbers (`SEC-5` sanitization), and truncates cleanly at sentence/word boundary `<= 300` chars (matching `StudentProfile.biography @db.VarChar(300)`).

3. **Non-Destructive Merge Rule:**
   - The extraction endpoint **never** overwrites existing `StudentProfile` fields directly.
   - It returns a `ResumeExtractionDraft` payload to the UI, where existing non-empty fields are marked `alreadySet: true` and new discoveries are pre-checked for 1-click confirmation by the student.

### 10.3 Netflix-Style Interest & Skill Catalog Mapping
- Group `Skill` records (seeded in `backend/prisma/seedSkillsData.ts`) into 6–8 visual **Interest Domains** (*Web & Mobile, AI & Data Science, Systems & Cloud, Competitive Coding, UI/UX & Product, Core CS & Hardware*) for Act 3.
- Selecting a domain highlights top starter skills inside that domain, letting students tap 3–10 skills effortlessly without scrolling a 100-item dropdown.

---

## 11. Database Schema & Migration Plan

Following `DB-4` (immutable migrations, additive Expand/Switch/Contract sequence, human-applied migrations only):

### 11.1 Additive Schema Changes (`backend/prisma/schema.prisma`)

```prisma
enum OnboardingStatus {
  PENDING
  DISMISSED
  COMPLETED
}
```

Add to `model Student`:
```prisma
  // Guided Intro Studio onboarding state (additive Phase-1 Expand fields)
  onboardingStatus      OnboardingStatus @default(PENDING)
  onboardingStep        Int              @default(0)
  onboardingCompletedAt DateTime?
  onboardingDismissedAt DateTime?
  focusIntent           String?          @db.VarChar(40) // e.g., "PLACEMENT" | "HACKATHONS" | "OPEN_SOURCE" | "EXPLORE"
```

Add to `model GithubOAuthState` (optional safe return path):
```prisma
  returnTo              String?          @db.VarChar(64)
```

### 11.2 Expand / Switch / Contract Safety
1. **Expand Migration (Release N):**
   - Adding `OnboardingStatus` enum + nullable/defaulted columns on `Student` and `GithubOAuthState` is **100% additive and non-locking** (Postgres `ADD COLUMN ... DEFAULT` metadata-only in PG 11+).
   - No `CONCURRENTLY` inside Prisma transactions, no destructive drops (`tools/check-migrations.mjs` passes cleanly).
   - **Existing Student Backfill (Safe SQL in same migration or conditional startup script):** Set `onboardingStatus = 'COMPLETED'` for existing students who already have a `StudentProfile.biography`, an `IntroVideo`, or a `Resume` so existing active students aren't suddenly forced into first-time onboarding.
2. **Code Compatibility:**
   - `me.service.ts` and `overview.serializer.ts` expose `onboardingStatus`, `onboardingStep`, `focusIntent` additively on `/api/student/me` (`API-6`).

---

## 12. Backend API Contracts & Service Architecture

All new code respects `route → controller → service → repository → Prisma` (`ARCH-1`–`ARCH-5`), wraps async handlers in `asyncHandler` (`ERR-3`), validates at the boundary (`ERR-8`), and throws typed `AppError` subclasses (`ERR-1`).

### 12.1 Endpoint Catalogue

| Method | Path | Auth & Rate Limit | Purpose |
|---|---|---|---|
| `GET` | `/api/student/onboarding` | `requireStudentAuth` | Returns hydrated Intro Studio state: student identity, current `onboardingStatus`/`Step`/`focusIntent`, profile completion breakdown, connected GitHub/CodeChef summary, existing links/bio/skills/photo/resume/video status, and categorized `Skill` catalog for the interest matrix. |
| `PATCH` | `/api/student/onboarding/progress` | `requireStudentAuth` | Saves current step (`0..5`), optional `focusIntent`, and partial progress smoothly on step transitions. |
| `POST` | `/api/student/onboarding/apply-draft` | `requireStudentAuth` | Transactional (`prisma.$transaction`) application of confirmed onboarding data: updates `StudentProfile` (`biography`, social URLs, `isPublic`), syncs selected `StudentSkill` IDs, and optionally triggers CodeChef sync if `codechefUrl` changed. |
| `POST` | `/api/student/onboarding/complete` | `requireStudentAuth` | Marks `onboardingStatus = 'COMPLETED'`, sets `onboardingCompletedAt = now()`, clears public student cache (`clearPublicStudentCaches()`), and returns updated readiness summary. |
| `POST` | `/api/student/onboarding/dismiss` | `requireStudentAuth` | Marks `onboardingStatus = 'DISMISSED'`, sets `onboardingDismissedAt = now()` when student clicks **"Skip to Dashboard"**. |
| `POST` | `/api/student/resume` *(enhanced)* or `POST /api/student/onboarding/resume-extract` | `requireStudentAuth` + `uploadLimiter` (10/min) | Uploads PDF resume via existing `resume.service.ts` + runs `resumeParser.service.ts` in memory to return `{ resume, extraction: { status, matchedSkills, detectedLinks, draftBio } }`. |
| `POST` | `/api/student/github/connect` *(enhanced)* | `requireStudentAuth` | Accepts optional `{ returnTo?: '/github' \| '/onboarding' }` validated against allowlist so OAuth callback returns the student directly into Act 1 of Intro Studio. |

### 12.2 Response DTO Examples

#### `GET /api/student/onboarding` (200 OK)
```json
{
  "onboarding": {
    "status": "PENDING",
    "currentStep": 1,
    "focusIntent": "PLACEMENT",
    "completedAt": null,
    "dismissedAt": null
  },
  "student": {
    "firstName": "Aarav",
    "name": "Aarav Sharma",
    "rollNo": "24XX1A1201",
    "year": 3,
    "branch": "IT",
    "photoUrl": "/api/public/media/photo/prof_123"
  },
  "profile": {
    "biography": "",
    "isPublic": true,
    "links": {
      "githubUrl": "https://github.com/aarav-dev",
      "linkedinUrl": "",
      "codechefUrl": "",
      "leetcodeUrl": "",
      "portfolioUrl": ""
    },
    "manualSkillIds": ["sk_react", "sk_ts"],
    "derivedGithubSkills": [
      { "skillId": "sk_node", "name": "Node.js", "category": "Backend", "repoCount": 4 }
    ]
  },
  "integrations": {
    "githubConnected": true,
    "githubSyncStatus": "IDLE",
    "githubRepoCount": 14,
    "codechefConnected": false
  },
  "assets": {
    "hasResume": false,
    "videoStatus": null
  },
  "skillCatalog": [
    {
      "domain": "Web & Mobile",
      "skills": [
        { "id": "sk_react", "name": "React", "category": "Frameworks" }
      ]
    }
  ],
  "recommendedCourses": [
    {
      "id": "crs_1",
      "slug": "fullstack-typescript",
      "title": "Full-Stack TypeScript Foundations",
      "reason": "Matches your Placement focus & React/Node stack"
    }
  ]
}
```

#### `POST /api/student/onboarding/resume-extract` (201 Created)
```json
{
  "resume": {
    "id": "res_abc",
    "hasFile": true,
    "viewUrl": "/api/public/media/resume/res_abc"
  },
  "extraction": {
    "status": "EXTRACTED",
    "matchedSkills": [
      { "id": "sk_py", "name": "Python", "category": "Languages", "source": "RESUME" },
      { "id": "sk_pg", "name": "PostgreSQL", "category": "Databases", "source": "RESUME" }
    ],
    "detectedLinks": {
      "linkedinUrl": "https://linkedin.com/in/aarav-demo",
      "githubUrl": "https://github.com/aarav-dev",
      "codechefUrl": "https://www.codechef.com/users/aarav_cc"
    },
    "draftBio": "Third-year IT student building full-stack TypeScript web apps and backend APIs with PostgreSQL."
  }
}
```

### 12.3 Error Codes (`backend/src/modules/students/students.errors.ts`)
- `ONBOARDING_INVALID_STEP` (`400`, `ValidationError`)
- `ONBOARDING_INVALID_RETURN_URL` (`400`, `ValidationError`)
- `RESUME_EXTRACTION_UNSUPPORTED` (`400`, `ValidationError` — thrown only by `ValidationService` on invalid magic bytes; text extraction failure itself degrades gracefully as non-fatal `EXTRACTED_EMPTY`)

### 12.4 File Layout (Backend)
- `backend/src/modules/students/routes/onboarding.routes.ts`
- `backend/src/modules/students/controllers/onboarding.controller.ts`
- `backend/src/modules/students/schemas/onboarding.schema.ts`
- `backend/src/modules/students/services/onboarding.service.ts`
- `backend/src/modules/students/services/resumeParser.service.ts` (pure helper/service—no Express or Prisma imports; matches against injected skill catalog)
- `backend/src/modules/students/students.repository.ts` (add explicit-`select` onboarding queries + transactional `applyOnboardingDraft`)
- `backend/src/modules/github/github.schemas.ts` & `github.controller.ts` (allowlisted `returnTo`)

---

## 13. Frontend Module Architecture (`web/`)

Following `ARCH-11`–`ARCH-15` (`page → component → hook → API client → shared primitives/tokens`):

### 13.1 Feature Folder Structure
```text
web/src/features/onboarding/
├── api/
│   └── index.ts                  # Typed onboardingApi using @/shared/api/client
├── components/
│   ├── mascot/
│   │   ├── IntroMascot.tsx       # Orchestrates SVG rig, blink, mood, reduced-motion
│   │   ├── mascotPaths.ts        # Canonical SVG path geometries (aura, mouths, props)
│   │   └── SpeechBubble.tsx      # aria-live="polite" dialogue + TypewriterText
│   ├── live-card/
│   │   ├── LiveProfileCard.tsx   # Generative miniature public card with layoutId pills
│   │   └── LiveCardDrawer.tsx    # Mobile bottom-sheet preview wrapper
│   ├── steps/
│   │   ├── ActWelcome.tsx        # Greeting + Netflix intent selector cards
│   │   ├── ActConnectProfiles.tsx# GitHub OAuth + CodeChef + social links
│   │   ├── ActResumeDrop.tsx     # PDF upload + "Found in your Resume" checklist
│   │   ├── ActInterestsAndBio.tsx# Netflix skill matrix + bio + PhotoCropModal
│   │   ├── ActVideoIntro.tsx     # Video prompt teleprompter + upload or skip
│   │   └── ActLaunchFinale.tsx   # Confetti, Readiness RadialRing, ViewTransition CTA
│   ├── StudioTopBar.tsx          # Goal-Gradient progress bar, SFX toggle, Skip button
│   └── index.ts
├── hooks/
│   ├── useOnboarding.ts          # React Query fetch + mutations + cache invalidation
│   ├── useMascotState.ts         # Pure mood state machine + idle sleepy timer
│   ├── useMascotEyeTracking.ts   # MotionValue + useSpring pupil tracking
│   └── useMorphPath.ts           # GSAP MorphSVG / flubber wrapper with reducedMotion
├── pages/
│   └── OnboardingStudioPage.tsx  # Thin route orchestrator (<200 lines)
├── utils/
│   ├── soundEffects.ts           # Procedural Web Audio API micro-SFX
│   └── deriveDraftMerge.ts       # Pure helper merging GitHub + Resume + Manual edits
├── tests/
│   ├── useMascotState.test.ts
│   ├── deriveDraftMerge.test.ts
│   └── OnboardingStudioPage.test.tsx
└── types.ts
```

### 13.2 Query Keys & Cache Synchronization (`web/src/shared/lib/queryClient.ts`)
- Export `ONBOARDING_QUERY_KEY = ['student', 'onboarding'] as const` alongside `useOnboarding.ts` (and cross-invalidate on mutations):
  - Applying draft / connecting GitHub / uploading resume / completing onboarding invalidates:
    - `ONBOARDING_QUERY_KEY`
    - `SESSION_QUERY_KEY` (`['session']`)
    - `['dashboard']`
    - `['profile']`
    - `['github']`
  - So returning to `/dashboard` or `/profile` shows fresh data immediately without stale cache flash.

### 13.3 Routing, Code-Splitting & Vite Chunks
1. **`web/src/App.tsx`:**
   - Lazy import: `const OnboardingStudioPage = lazy(() => import('@/features/onboarding/pages/OnboardingStudioPage'));`
   - Register inside `protectedShell()`: `<Route path="/onboarding" element={<OnboardingStudioPage />} />`
   - First-login redirect in `LoginPage.tsx` / `SessionContext`: when `session?.onboardingStatus === 'PENDING'`, redirect to `/onboarding` instead of `/dashboard`.
2. **`web/src/router/routePrefetch.ts`:**
   - Register `'/onboarding': () => import('@/features/onboarding/pages/OnboardingStudioPage')` so hovering "Continue in Intro Studio" on Dashboard prefetches the chunk silently.
3. **`web/vite.config.ts` & `tools/check-bundle-size.mjs`:**
   - Add `morph: ['gsap']` (or `flubber` / `@rive-app/react-canvas`) to `manualChunks` in `web/vite.config.ts`.
   - Because `OnboardingStudioPage` is lazy-loaded, **public visitors (`HomePage`, `/students`, `/events`) and `/dashboard` never download the onboarding or morphing chunk** (`PERF-1` preserved).
   - Update `tools/check-bundle-size.mjs` (if GSAP/Rive exceeds 100 KB gzip) by either splitting GSAP core vs. MorphSVG or increasing `--chunk-kb` in `.github/workflows/ci.yml` with a documented comment.

---

## 14. Theme Tokens, Accessibility & Responsive Spec

### 14.1 Theme Token Mapping (`shared/tokens.mjs`)
Every color in the mascot, speech bubble, progress bar, and live card uses semantic Tailwind token classes or CSS variables from `shared/tokens.css`:

| Element | Light Theme Resolution | Dark Theme Resolution | Tailwind / CSS Token |
|---|---|---|---|
| Studio Canvas | `#F8FAFC` (`slate-50`) | `#020617` (`slate-950`) | `bg-surface-canvas` |
| Live Card / Step Card | `#FFFFFF` | `#0F172A` / `#1E293B` | `bg-surface border-edge` |
| Mascot Primary Body | `#E11D48` (`red-600`) | `#E11D48` (`red-600`) | `fill-[var(--brand)]` |
| Mascot Visor | `#0F172A` (`slate-900`) | `#020617` (`slate-950`) | `fill-[var(--surface-inverse)]` |
| Aura Backdrop | `#FFF1F2` (`red-50`) | `rgba(244,63,94,0.14)` | `fill-[var(--brand-soft)]` |
| Selected Interest Tile | `#FFF1F2` + `#E11D48` border | `#4C0519` + `#F43F5E` border | `bg-brand-soft border-border-brand text-text-brand` |
| Completed Pill / Milestone | `#DCFCE7` / `#16A34A` | `#14532D` / `#4ADE80` | `bg-status-bg-approved text-status-approved` |

### 14.2 Accessibility Checklist (`UI-3`, `UI-4`, `UI-5`, `UI-6`)
- **Keyboard Navigation:** All Netflix-style interest chips use real `<button type="button" aria-pressed={isSelected}>` elements with visible focus rings (`focus-visible:ring-2 focus-visible:ring-brand-ring`).
- **Touch Targets:** Every interest tile, skip link, step pill, and CTA maintains `min-h-[44px]`.
- **Screen Readers:** Mascot `<svg>` carries `aria-hidden="true"` and `focusable="false"`. Speech bubble text sits in `<p aria-live="polite" aria-atomic="true">`.
- **Reduced Motion (`prefers-reduced-motion`):**
  - Pupils stop cursor tracking.
  - Shape morphs swap instantly (`duration: 0`).
  - `layoutId` flying pills crossfade (`opacity: 0 → 1`) instead of translating across the viewport.
  - Confetti respects `disableForReducedMotion: true` in `canvas-confetti`.

---

## 15. Security, Privacy & Resource Guardrails

1. **No Open Redirect on GitHub OAuth (`SEC-1`, `SEC-2`):**
   - `returnTo` is validated server-side against an exact path allowlist (`'/github'` or `'/onboarding'`). Arbitrary URLs or `//evil.com` strings throw `ValidationError` (`400`).
2. **Resume Parsing Memory & PII Hygiene (`SEC-5`, `SEC-7`):**
   - Upload still passes `ValidationService` magic-byte PDF verification before touching Google Drive or the text parser.
   - Extracted raw text stays strictly ephemeral in local function scope—**never** persisted to the database, **never** returned wholesale in the API response (only `matchedSkills`, `detectedLinks`, and sanitized `draftBio`), and **never** written to `logger`.
   - Regex scrubbing strips `@` email strings, 10+ digit phone sequences, and roll-number patterns before forming `draftBio`.
3. **Opaque Media URLs (`SEC-4`):**
   - Photo URLs and resume view URLs returned by `GET /api/student/onboarding` and `POST /api/student/onboarding/resume-extract` MUST use app-owned routes (`/api/public/media/photo/:id`, `/api/public/media/resume/:id`) and **never** expose raw `driveFileId` or `drive.google.com` links.
4. **Render 512 MB Memory Safety:**
   - Resume parsing runs sequentially per upload request (rate-limited at 10 req/min via `uploadLimiter`) with explicit text length caps so large PDFs cannot cause OOM crashes.

---

## 16. Comprehensive Testing & Verification Matrix

Following `TEST-1`–`TEST-6`, every layer ships with automated tests using synthetic fixtures (`SEC-5`):

### 16.1 Backend Tests (`backend/tests/`)
| Test File | What It Verifies |
|---|---|
| `onboarding.service.test.ts` | Status transitions (`PENDING → DISMISSED`, `PENDING → COMPLETED`), transactional `applyOnboardingDraft` rollback when skill ID is invalid, non-destructive merge rules, ownership scoping by `req.studentId`. |
| `resumeParser.service.test.ts` | Skill word-boundary matching (`Java` vs `JavaScript`, `C` vs `CSS`), URL extraction (GitHub, LinkedIn, CodeChef, LeetCode), PII stripping (emails/phones removed from `draftBio`), graceful non-fatal handling on scanned/corrupted/timeout PDFs. |
| `github.returnTo.test.ts` | Allowlisted `returnTo=/onboarding` redirects properly after callback; open-redirect payloads (`https://evil.com`, `//evil.com`) return `400 VALIDATION_ERROR`. |
| `onboarding.routes.test.ts` | Supertest integration: `401` unauthenticated, `400` invalid step/intent, `429` upload rate limit, `requestId` envelope on failures, zero `driveFileId` leakage (`SEC-4`). |

### 16.2 Frontend Tests (`web/src/features/onboarding/tests/`)
| Test File | What It Verifies |
|---|---|
| `useMascotState.test.ts` | Pure state machine transitions across all 12 moods, idle timer entering `sleepy`, `error_gentle` override on validation failure. |
| `deriveDraftMerge.test.ts` | Never overwrites existing non-empty student bio or links; deduplicates GitHub + Resume + manual skills cleanly. |
| `OnboardingStudioPage.test.tsx` | Renders loading/error/empty/success states (`ERR-17`), step navigation, Netflix chip `aria-pressed` toggles, skip-to-dashboard persistence, `prefers-reduced-motion` disables cursor tracking & confetti, `aria-live` updates on mascot speech change. |

### 16.3 End-to-End & CI Verification
- **Playwright E2E (`web/tests/onboarding-studio.spec.ts`):** Mints local synthetic session → lands on `/onboarding` → selects intent + interest chips → verifies Live Profile Card updates → skips video → completes onboarding → verifies redirect to `/dashboard` and no re-redirect on reload.
- **Monorepo Checks:**
  - `cd backend && npx tsc --noEmit && npm run lint && npm test && npx prisma validate`
  - `cd web && npx tsc --noEmit && npm run lint && npm test && npm run build`
  - `npm run tokens:check && npm run check:contrast && node tools/check-utilities.mjs`
  - `node tools/check-bundle-size.mjs web/dist` (with updated CI budget if GSAP/Rive chunk exceeds 100 KB gzip)

---

## 17. Phased Delivery Roadmap & 5-Member Team Split

### Phase 0: Stage-1 Contract Freeze (Lead + All)
- Agree on `OnboardingStatus` schema addition, `GET /api/student/onboarding` & `POST /apply-draft` DTOs, `returnTo` allowlist on GitHub OAuth, and final animation stack choice (GSAP `MorphSVG` vs. `flubber` vs. Rive) + chunk-budget adjustment.

### Phase 1: Interactive Visual Prototype (`web/` Only, Mocked Locally in Dev)
- Build `IntroMascot.tsx`, `mascotPaths.ts`, `useMascotEyeTracking.ts`, `useMorphPath.ts`, `LiveProfileCard.tsx`, and `soundEffects.ts`.
- Test cursor tracking, SVG shape morphing, Light & Dark mode contrast, mobile bottom-sheet preview, and `prefers-reduced-motion` live in browser (`npm run dev:web`).

### Phase 2: Backend Auto-Build Engine & Schema Expansion
- **Member 1 (Lead):** Add `OnboardingStatus` fields to `schema.prisma` + additive migration + backfill SQL; approve `github.controller.ts` `returnTo` allowlist.
- **Member 2 (Backend):** Implement `resumeParser.service.ts`, `onboarding.service.ts`, `onboarding.controller.ts`, `onboarding.routes.ts`, and backend Vitest/Supertest suites.

### Phase 3: Full-Stack Integration & Dashboard Wiring
- **Member 3 (Student Web):** Wire `useOnboarding.ts` to live endpoints, handle GitHub OAuth `?connected=1` polling, Resume draft confirmation checklist, first-login routing in `App.tsx`, and **"Continue in Intro Studio"** banner link in `DashboardPage.tsx`.
- **Member 4 (Admin & Design):** Verify `shared/tokens.mjs` contrast across Light/Dark themes and polish `StudioTopBar` / Live Card typography and spacing.

### Phase 4: QA, Bundle Verification & Rollout
- **Member 5 (QA):** Run backend + web test suites, Playwright onboarding smoke, `SEC-4` / `SEC-5` audit on responses, mobile `375px` viewport check (zero horizontal scroll), and verify `ci-ok`.

---

## 18. Mascot Copy Deck & Personalization Matrix

To make the mascot feel genuinely tailored rather than generic, copy templates adapt across **Academic Year**, **Selected Intent**, and **Live Completion Tier**:

### 18.1 Personalized Opening Greetings (Act 0)
| Student Context | Mascot Greeting Copy |
|---|---|
| **Year 1 (`0%` complete)** | *"Welcome to ELITE, {FirstName}! Let's set up your foundation early—it takes 90 seconds and grows with you every semester."* |
| **Year 2 (`0%` complete)** | *"Hey {FirstName}! Ready to turn your projects and coding profiles into a sharp {Branch} showcase?"* |
| **Year 3 (`0%` complete)** | *"Hey {FirstName}! Placement prep starts with a strong first impression—let's auto-build your showcase from GitHub and your resume."* |
| **Year 4 (`0%` complete)** | *"Hey {FirstName}! Recruiters filter the ELITE directory by skills and video—let's get your final-year profile 100% showcase-ready."* |
| **Returning (`1–99%` complete)** | *"Welcome back, {FirstName}! You're already {Pct}% ready—just {NextMissing} left to unlock full visibility."* |
| **Returning (`100%` complete)** | *"Looking sharp, {FirstName}! All {TotalSteps} showcase pillars are live—want to polish anything?"* |

### 18.2 Intent-Tailored Encouragement (When Tapping Act 0 Tiles)
| `focusIntent` | Immediate Mascot Reaction | Act 3 / Act 4 Emphasis |
|---|---|---|
| `PLACEMENT` | *"Placement mode activated! Recruiters check skills, resume, and your 60s intro first."* | Highlights resume bio polish + top 6 searchable skills. |
| `HACKATHONS` | *"Love the builder energy! Let's highlight your tech stack so teammates can find you fast."* | Highlights GitHub repos + collaborative stack tags. |
| `OPEN_SOURCE` | *"Awesome—let's pull your top GitHub repos and auto-map your languages."* | Prioritizes GitHub connect & repo showcase selection. |
| `EXPLORE` | *"No pressure at all—let's get the basics glowing in under a minute."* | Keeps optional fields light and emphasizes quick skip paths. |

---

## 19. Deterministic Resume Parser & Non-Destructive Merge Blueprint

### 19.1 `resumeParser.service.ts` Extraction Pipeline
```text
PDF Buffer (already magic-byte verified)
  │
  ├─► [Timeout Guard: 5000ms] ──► pdf-parse(buffer, { max: 4 pages })
  │                                  │
  │                                  ├─ text.length < 20 ──► { status: 'SCANNED_OR_EMPTY' }
  │                                  │
  │                                  └─ text.slice(0, 50_000)
  │                                        ├─► 1. Extract Links (GitHub, LinkedIn, CodeChef, LeetCode)
  │                                        ├─► 2. Match Canonical Skills (cached Skill catalog)
  │                                        └─► 3. Extract & Scrub Summary Bio (<= 300 chars, zero PII)
```

### 19.2 Edge-Case Rules for Skill Token Matching
Naive `text.includes(skillName)` creates embarrassing false positives (e.g., `"C"` matching `"Computer"`, `"R"` matching `"React"`, `"Go"` matching `"Good"`). Follow these deterministic matching rules:
1. **Boundary Tokens:** Require non-alphanumeric boundaries around skill names (`(^|[^a-z0-9+#.])skill($|[^a-z0-9+#.])` case-insensitive), preserving `+`, `#`, and `.` so `C++`, `C#`, and `Node.js` match accurately.
2. **High-Ambiguity Allowlist (`C`, `R`, `Go`):** Require exact uppercase token or pairing context (e.g., `C,` / `C /` / `C++` / `Golang` / `R Studio` / `R programming`) so ordinary English words never trigger false skills.
3. **Alias Dictionary:** Map common resume variants to canonical `Skill` names (`reactjs` → `React`, `nextjs` → `Next.js`, `postgres` → `PostgreSQL`, `ts` → `TypeScript`, `k8s` → `Kubernetes`, `scikit-learn` → `Scikit-Learn`).

### 19.3 `deriveDraftMerge.ts` Precedence Rules
1. **Bio (`biography`):** If `profile.biography` is already non-empty, keep it untouched (`locked: true`) and show the extracted resume bio only as an optional *"Replace with Resume summary"* toggle (unchecked by default). If empty, pre-fill with `draftBio` (checked by default).
2. **Social URLs (`githubUrl`, `linkedinUrl`, `codechefUrl`, `leetcodeUrl`):** Apply detected URLs only to fields that are currently blank; normalize via `normalizeProfileLinks` rules matching `backend/src/modules/students/schemas/profile.schema.ts`.
3. **Skills (`StudentSkill` + `GithubStudentSkill`):**
   - GitHub-derived skills (`GithubStudentSkill`) remain displayed as verified auto-derived badges.
   - Manual + Resume-matched + Netflix-tapped skills merge into a single deduplicated `selectedSkillIds` set capped by the backend schema limit (`<= 50`).

---

## 20. Funnel Telemetry & Admin Visibility (Zero PII)

To measure whether Live Intro Studio actually improves student completion rates (before vs. after launch, `PERF-8` / product validation), track **aggregate, non-PII milestone metrics**:

| Event / Metric | Where Recorded | What It Measures (Zero PII) |
|---|---|---|
| `onboarding_started` | `ActivityLog` (`category: 'ONBOARDING'`) or structured logger (`ERR-12`: `studentId` only, never email/name) | First-time entries into `/onboarding` |
| `onboarding_github_connected` | `onboarding.service.ts` | % of students connecting GitHub during Act 1 |
| `onboarding_resume_extracted` | `onboarding.service.ts` (`status` only: `EXTRACTED` vs `SCANNED_OR_EMPTY`) | Resume parser hit rate without logging any resume text |
| `onboarding_dismissed` | `onboarding.service.ts` (includes `atStep`) | Which step causes students to click "Skip to Dashboard" |
| `onboarding_completed` | `onboarding.service.ts` (includes `durationSec`, `completionPct`) | Median time-to-complete and average profile completion exiting the studio |

In a follow-up **Admin Portal** enhancement (`admin-client/src/features/analytics/`), Team Member 4 can render an aggregate **Onboarding Funnel Card** (`Started → GitHub Connected → Resume Uploaded → Completed`) segmented by `year` and `branch`—giving college coordinators clear visibility into batch readiness without exposing individual private drafts.

---

## Appendix A: Quick Reference — Existing Files Touched or Reused

| Existing File | How Live Intro Studio Uses / Extends It |
|---|---|
| `backend/prisma/schema.prisma` | Additive `OnboardingStatus` enum & `Student` onboarding columns; `GithubOAuthState.returnTo` |
| `backend/src/modules/students/services/me.service.ts` | Exposes `onboardingStatus` in `/api/student/me` |
| `backend/src/modules/students/services/resume.service.ts` | Reused for Drive upload + magic-byte validation (`ValidationService`) |
| `backend/src/modules/students/services/profile.service.ts` | Pattern reference for `CodeChef` sync + `clearPublicStudentCaches()` |
| `backend/src/modules/github/github.controller.ts` | Allowlisted `returnTo` redirect after GitHub OAuth callback |
| `web/src/App.tsx` & `web/src/router/routePrefetch.ts` | Registers lazy `/onboarding` route inside `protectedShell()` |
| `web/src/shared/lib/motion.ts` | Reuses `MOTION_SPRINGS`, `MOTION_DURATIONS`, `selectVariants`, adds onboarding variants |
| `web/src/shared/ui/` | Reuses `Card`, `Chip`, `Button`, `FileUploadZone`, `PhotoCropModal`, `RadialRing`, `MetricTile`, `TypewriterText`, `ToastProvider` |
| `web/src/features/dashboard/components/DashboardBanner.tsx` | Adds "Continue in Intro Studio" CTA & `view-transition-name` anchor |
| `tools/check-bundle-size.mjs` & `.github/workflows/ci.yml` | Explicit Team Lead override for lazy onboarding motion chunk budget |
