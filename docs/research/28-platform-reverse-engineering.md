# Deep Reverse-Engineering Dossier: 28 Upskilling, Showcase & Motion Platforms

> **Purpose:** Technical and UX reverse-engineering of 28 leading consumer, EdTech, developer-portfolio, and SaaS web platforms—capturing **how they actually work under the hood** (rendering engines, state machines, animation timings, media/WebRTC pipelines, data ingestion, and behavioral loops) and translating each pattern into concrete architecture for **ELITE Live Intro Studio** ([live-intro-studio.md](../features/live-intro-studio.md)).

---

## Contents

1. [Reverse-Engineering Methodology & Core Architectural Patterns](#1-reverse-engineering-methodology--core-architectural-patterns)
2. [Deep Teardowns: Core Consumer Benchmarks (1–3)](#2-deep-teardowns-core-consumer-benchmarks-13)
3. [Deep Teardowns: Upskilling & Interactive EdTech (4–11)](#3-deep-teardowns-upskilling--interactive-edtech-411)
4. [Deep Teardowns: Developer Profiles & Proof-of-Work Portfolios (12–17)](#4-deep-teardowns-developer-profiles--proof-of-work-portfolios-17)
5. [Deep Teardowns: Competitive Coding & Structured Career Upskilling (18–22)](#5-deep-teardowns-competitive-coding--structured-career-upskilling-1822)
6. [Deep Teardowns: SaaS Motion & Micro-Interaction Leaders (23–28)](#6-deep-teardowns-saas-motion--micro-interaction-leaders-2328)
7. [Cross-Cutting Engineering Blueprints Extracted](#7-cross-cutting-engineering-blueprints-extracted)

---

## 1. Reverse-Engineering Methodology & Core Architectural Patterns

Across all 28 platforms, top-performing onboarding and upskilling experiences consistently separate into **five repeatable engineering layers**:

1. **Rendering Split (DOM/SVG vs. Canvas/WebGL):**
   - **DOM + SVG + CSS Variables** handles interactive UI cards, accessible controls, clickable nodes, and expressive vector shapes up to ~50 moving elements (Brilliant.org, Linear, Read.cv, Bento.me).
   - **Canvas / WebGL** handles high-frequency physics, particles, or skeletal rigs (Duolingo Rive runtime, Canva/Figma canvas, confetti particle bursts).
2. **Motion & Timing Architecture:**
   - **UI Chrome Speed (`120–200ms`):** Asymmetric `cubic-bezier(0.16, 1, 0.3, 1)` deceleration curves on strictly GPU-composited properties (`transform`, `opacity`)—zero `width`/`height`/`top`/`left` reflows (Linear, Raycast).
   - **Expressive Character Motion (`300–650ms` + Springs):** Layered state machines separating continuous idle loops from interruptible reaction triggers (Duolingo, Loom).
3. **Optimistic "0ms" Local State:**
   - Never block UI transitions behind network round-trips. Mutate local React state / React Query cache immediately on click while background syncs resolve asynchronously (Linear, Notion, Spotify).
4. **Bidirectional Auto-Ingestion ("Zero Blank Canvas"):**
   - Pull existing user artifacts (GitHub OAuth repos/languages, LinkedIn/PDF resumes) before asking users to type a bio or tag list manually (Peerlist, Read.cv, Contra).
5. **Visual Proof-of-Work + Mastery Loops:**
   - Replace plain text claims with real metrics (language byte bars, repo stars, rating badges, mastery grids, clickable roadmap nodes) so progress feels earned and tangible (GitHub, CodeChef, Khan Academy, roadmap.sh).

---

## 2. Deep Teardowns: Core Consumer Benchmarks (1–3)

### 1. Duolingo (`duolingo.com`)
- **Product Surface:** Gamified language onboarding, daily streaks, and character-led lessons.
- **Under-the-Hood Architecture:**
  - **Rive State Machine Engine (`.riv`):** Replaced static MP4s and linear Lottie JSONs with GPU-accelerated vector state machines. Separate animation layers run concurrently: a continuous *Base Idle Layer* (blinking, subtle breathing, pupil tracking) and an *Action Layer* driven by scalar inputs (`moodIndex`, `isListening`, `emotionTrigger`).
  - **Viseme Lip-Syncing:** Audio streams map phonetic shapes (*visemes*) onto state-machine blend states without pre-rendering frame-by-frame videos.
  - **Delayed Registration Wall ("Play First, Profile Second"):** Lets new users complete their first lesson and earn XP *before* hitting account creation, leveraging completion bias.
  - **Goal-Gradient Progress Bar:** Segmented top bar increments smoothly on every single sub-action rather than waiting for full-screen submits.
- **What Breaks / Pitfalls to Avoid:** Mandatory nagging reminders without a clean dismiss/snooze option frustrate returning power users.
- **ELITE Implementation Hook:** 12-mood Spark Mascot (`IntroMascot.tsx`) with layered blink/eye-tracking + segmented Goal-Gradient `StudioTopBar` + procedural Web Audio SFX (`soundEffects.ts`) + guilt-free `"Skip to Dashboard"` persistence.

### 2. Netflix (`netflix.com`)
- **Product Surface:** Profile onboarding, taste selection, and interactive card previews.
- **Under-the-Hood Architecture:**
  - **Intent-Driven Cold-Start Matrix:** Rather than asking users to type genres, presents a high-contrast visual tile matrix; selecting 3+ tiles triggers immediate server/client catalog re-ranking.
  - **Delayed Hover Expansion (`~300–500ms` intent timer):** Hovering a card cancels accidental pass-overs via a short debounce before expanding scale + loading preview assets lazily (`PERF-3`).
- **What Breaks / Pitfalls to Avoid:** Auto-playing audio unmuted on hover hurts accessibility and surprises students in classrooms/labs.
- **ELITE Implementation Hook:** **Act 0 Intent Tiles** (`Placement`, `Hackathons`, `Open Source`, `Explore`) + **Act 3 Tap-to-Shape Skill Matrix** where every tap immediately re-shapes the Right-Stage Bento Card.

### 3. Spotify (`spotify.com`)
- **Product Surface:** Taste-profile onboarding, artist bubble grids, and ambient personalization.
- **Under-the-Hood Architecture:**
  - **Recursive Bubble / Chip Expansion:** Selecting an initial artist animates spring-scaled neighbor recommendations directly into view, using `requestAnimationFrame`-smooth physics and optimistic local selection arrays.
  - **Skeleton Shimmer Choreography:** Wait states render shaped skeleton placeholders matching exact final typography/avatar bounds instead of generic spinners.
  - **Dynamic Dominant-Hue Accenting:** Extracts primary artwork hues to subtly tint active containers.
- **What Breaks / Pitfalls to Avoid:** Heavy full-viewport color washes can break WCAG AA text contrast if unchecked.
- **ELITE Implementation Hook:** **Skill Fountain (`layoutId`)** + shaped skeleton shimmers during GitHub OAuth polling and PDF resume extraction, strictly anchored to ELITE Red (`#E11D48`) tokens (`UI-10`).

---

## 3. Deep Teardowns: Upskilling & Interactive EdTech (4–11)

### 4. Brilliant.org (`brilliant.org`)
- **Product Surface:** Diagnostic STEM onboarding and interactive visual problem solving.
- **Under-the-Hood Architecture:**
  - **Strategic SVG vs. Canvas Rendering Split:** Uses **React + DOM SVG** for interactive nodes, sliders, and circuits (where individual shape `onPointerDown`/`onPointerMove` hits and crisp vector scaling matter), and reserves **`<canvas>`** strictly for multi-body physics/particle simulations (>50 moving objects) to prevent DOM layout thrashing.
  - **Coordinate Transformation Loop:** Maps screen pointer deltas back into SVG `viewBox` coordinates with constraint snapping (grid locks, min/max clamping) and instant client-side rule evaluation.
- **What Breaks / Pitfalls to Avoid:** Long multi-screen diagnostic quizzes before letting the user see their own workspace cause drop-off if unskippable.
- **ELITE Implementation Hook:** **DOM SVG (`IntroMascot`, Morphing Aura) + Canvas (`canvas-confetti` finale)** rendering split, plus interactive pointer-clamped eye tracking (`useMascotEyeTracking.ts`).

### 5. Mimo (`mimo.org`)
- **Product Surface:** Mobile-first coding career paths and micro-exercises.
- **Under-the-Hood Architecture:**
  - **Thumb-Zone Card Mechanics:** Onboarding flows use single-thumb bottom-anchored CTAs (`Fitt's Law`), tap-to-assemble code blocks, and immediate spring transitions (`~200ms`) tailored for narrow mobile screens.
  - **Career-Path Framing:** Frames raw syntax topics into concrete destinations (*"Build Websites"*, *"Python & AI"*, *"Full-Stack"*).
- **What Breaks / Pitfalls to Avoid:** Aggressive "lives/hearts" monetization gates create anxiety; a college portal should reward progress without punitive lockouts.
- **ELITE Implementation Hook:** Mobile-first bottom-anchored navigation + collapsible **Live Card Bottom Sheet** (`bottomSheetVariants`) + career-intent framing in Act 0.

### 6. Codecademy (`codecademy.com`)
- **Product Surface:** Career-path quiz, split-screen interactive workspace, and syllabus checklists.
- **Under-the-Hood Architecture:**
  - **Split-Viewport State Synchronization:** Pairs a guided instruction pane (left) with a live preview/output pane (right) sharing a single reactive store—changes on the left reflect instantaneously on the right without page reloads.
  - **Time-to-Complete Transparency:** Displays realistic minute estimates on onboarding steps to reduce abandonment anxiety.
- **What Breaks / Pitfalls to Avoid:** Multi-page marketing questionnaires before reaching the split-screen workspace feel disconnected.
- **ELITE Implementation Hook:** **Split-Stage Intro Studio** (Left = interactive steps + Spark mascot; Right = live Bento Public Profile Card) + honest *"~90 seconds"* framing in Act 0.

### 7. Scrimba (`scrimba.com`)
- **Product Surface:** Interactive "scrim" video-code screencasts and zero-setup browser coding.
- **Under-the-Hood Architecture:**
  - **Code-as-Data Event Timeline (Not Raster Video):** Records keystrokes, cursor positions, and file-tree diffs as timestamped JSON events synced to an audio track. Pausing turns the player directly into an editable IDE (backed by **WebContainers** for full-stack Node execution).
- **What Breaks / Pitfalls to Avoid:** Heavy browser sandboxes aren't needed for profile setup—the UX lesson is **instant inline editability**.
- **ELITE Implementation Hook:** When Resume PDF or GitHub auto-build completes, extracted skills, URLs, and bio drop directly into **inline-editable draft controls**—zero read-only dead ends.

### 8. Frontend Mentor (`frontendmentor.io`)
- **Product Surface:** Tiered real-world frontend challenges and community-reviewed portfolios.
- **Under-the-Hood Architecture:**
  - **Challenge-Tier Routing & Automated Checks:** Matches developers by tier (*Newbie → Guru*), scores submissions with automated accessibility/HTML checks, and awards XP/badges for peer code reviews.
  - **Artifact-First Loop:** Every completed task produces a public portfolio URL rather than an isolated checkmark.
- **What Breaks / Pitfalls to Avoid:** Leaving beginners alone with a blank Figma spec without starter hints hurts completion.
- **ELITE Implementation Hook:** **Public Showcase Framing**—every onboarding step visibly improves the student's live `/students/:rollNo` recruiter card and directory ranking.

### 9. freeCodeCamp (`freecodecamp.org`)
- **Product Surface:** Frictionless browser curriculum and visual certification skill trees.
- **Under-the-Hood Architecture:**
  - **Expandable Curriculum Tree + Project Gates:** Organizes hundreds of micro-lessons into nested visual milestones culminating in 5 capstone projects per certification. Clean, zero-dependency dark/light CSS token parity keeps page loads instantaneous.
- **What Breaks / Pitfalls to Avoid:** Ultra-dense text lists without visual grouping feel overwhelming on mobile.
- **ELITE Implementation Hook:** Categorized skill/domain grouping + direct progression bridge from Intro Studio into **LearningHub** courses (`modules/learning-courses/`).

### 10. Khan Academy (`khanacademy.org`)
- **Product Surface:** Diagnostic warm-ups, mastery grids, Energy Points, and unlockable avatars.
- **Under-the-Hood Architecture:**
  - **Mastery-Tier State Machine:** Instead of binary done/todo booleans, tracks multi-level proficiency (*Unstarted → Practiced → Leveling Up → Mastered*) rendered as stacked colored grid cells.
  - **Supportive Pedagogical Tone:** Failure or skipping triggers encouraging guidance rather than red error walls.
- **What Breaks / Pitfalls to Avoid:** Childish avatar rewards can feel out of place for final-year engineering students unless grounded in professional proof-of-work.
- **ELITE Implementation Hook:** **Multi-tier skill provenance** (*GitHub-Verified* > *Resume-Matched* > *Self-Selected*) + `supportive` mascot mood when students skip optional steps.

### 11. Coursera (`coursera.org`)
- **Product Surface:** Goal-setting onboarding, calendar-synced deadlines, and verified credentials.
- **Under-the-Hood Architecture:**
  - **Commitment Anchoring:** Asks weekly hour targets during onboarding, generates dynamic milestone dates, and ties completion bars directly to shareable LinkedIn/PDF certificates.
- **What Breaks / Pitfalls to Avoid:** Overly academic, low-emotion UI lacks the micro-interaction spark of consumer apps.
- **ELITE Implementation Hook:** **Explicit Value Messaging** on every act (showing *why* verified skills, resume, and video boost recruiter discovery and LearningHub readiness).

---

## 4. Deep Teardowns: Developer Profiles & Proof-of-Work Portfolios (12–17)

### 12. Peerlist (`peerlist.io`)
- **Product Surface:** Developer professional network anchored on verified "Proof of Work."
- **Under-the-Hood Architecture:**
  - **Bidirectional Ingestion Pipeline:** Combines **LinkedIn PDF/URL import** (structured JSON hydration of experience/skills) with **GitHub OAuth + GraphQL/REST sync** (pinned repos, contribution stats, language breakdown).
  - **Verification Badges:** Distinguishes self-written claims from API-verified work history/code.
- **What Breaks / Pitfalls to Avoid:** Relying solely on paid external LLM APIs for PDF extraction introduces latency, cost, and PII leakage risks.
- **ELITE Implementation Hook:** **Dual Auto-Build Engine** (GitHub OAuth in Act 1 + deterministic in-memory PDF extraction in Act 2 via `resumeParser.service.ts` with zero PII logged).

### 13. Read.cv (`read.cv`)
- **Product Surface:** Editorial, typography-led minimalist developer/designer web profiles.
- **Under-the-Hood Architecture:**
  - **PDF-to-Structured-Blocks Importer + Editorial Defaults:** Parses an uploaded PDF resume into clean typographic sections with generous whitespace and balanced grid proportions so even sparse profiles look intentional.
- **What Breaks / Pitfalls to Avoid:** Pure text layouts lack the visual richness needed to spotlight video introductions and coding graphs.
- **ELITE Implementation Hook:** **Graceful Sparse-State Bento Typography**—a Year-1 student with 0 repos and 3 skills still sees a sharp, balanced `LiveProfileCard`.

### 14. Bento.me / OpenBento (`bento.me`)
- **Product Surface:** Modular "link-in-bio" visual grid canvas for creators and engineers.
- **Under-the-Hood Architecture:**
  - **Coordinate Bento CSS Grid (`grid-auto-flow: dense`):** Stores widgets with `{ type, content, layout: { colSpan, rowSpan } }` rendered via CSS Grid on desktop (`grid-cols-6`) and collapsed cleanly to a vertical stack on mobile (`grid-cols-1`).
  - **Live Rich Embeds:** GitHub tiles render language stats, stars, and README previews directly on the card instead of forcing outbound clicks.
- **What Breaks / Pitfalls to Avoid:** Drag-and-drop grid builders (`dnd-kit`) add complexity during initial onboarding; fixed smart Bento templates work far faster on Day 1.
- **ELITE Implementation Hook:** **2×3 Responsive Bento `LiveProfileCard`** (Avatar/Identity `2×1`, Bio `4×1`, Skills Cluster `3×2`, GitHub Tile `3×1`, CodeChef Tile `3×1`, Resume + Video Spotlight `6×1`) with spring card transitions.

### 15. Contra (`contra.com`)
- **Product Surface:** Visual project-first showcase for independent builders.
- **Under-the-Hood Architecture:**
  - **Media-First Case Study Cards:** Elevates cover media, specialty pills, and live project links above dense paragraphs; onboarding walks through specialty selection before profile writing.
- **What Breaks / Pitfalls to Avoid:** Requiring high-res project screenshots upfront blocks students who only have GitHub repos and a resume.
- **ELITE Implementation Hook:** **Video & Top-Repo Spotlight Tile**—treats the student's self-intro video and top GitHub repositories as visual centerpiece tiles.

### 16. GitHub Profile & Octocat (`github.com`)
- **Product Surface:** Developer identity, contribution heatmap, language bars, and achievement mascots.
- **Under-the-Hood Architecture:**
  - **Automated Repo & Manifest Aggregation:** Computes language byte distributions (`/languages`), parses manifests (`package.json`, `requirements.txt`), and uses conditional **ETag (`If-None-Match`)** polling to stay within rate limits (`GITHUB_RATE_RESERVE`).
  - **Achievement Mascots (Mona/Octocat):** Celebrates milestones (*Pull Shark*, *Starstruck*) with expressive mascot badges.
- **What Breaks / Pitfalls to Avoid:** Exposing raw OAuth tokens or forcing students to re-tag languages GitHub already detected.
- **ELITE Implementation Hook:** Leverage our existing `modules/github/` `SkillSourceMap` engine directly in Act 1 with `returnTo=/onboarding` + display repo/language evidence counts in `LiveProfileCard`.

### 17. LinkedIn (`linkedin.com`)
- **Product Surface:** Legacy corporate profile setup and resume upload wizard.
- **Under-the-Hood Architecture & Anti-Pattern Analysis:**
  - Despite having resume upload, forces rigid multi-page form corrections, buries GitHub/portfolio work under generic plain-text links, and gives zero live preview of how recruiters see the profile during setup.
- **ELITE Anti-Patterns Avoided:**
  1. Never auto-overwrite student-edited fields silently.
  2. Never hide GitHub/CodeChef metrics as bare links.
  3. Always show the live recruiter-facing preview side-by-side.

---

## 5. Deep Teardowns: Competitive Coding & Structured Career Upskilling (18–22)

### 18. roadmap.sh (`roadmap.sh`)
- **Product Surface:** Visual interactive developer skill trees and career roadmaps.
- **Under-the-Hood Architecture:**
  - **Clickable DAG / Flowchart Nodes:** Renders role-based and skill-based trees with 3-state progress (`pending → in-progress → done`), a **"Beginner Map" filter** that hides overwhelming advanced nodes for newcomers, and slide-over resource drawers per node.
- **What Breaks / Pitfalls to Avoid:** Showing a 150-node enterprise DevOps tree to a Year-1 student induces panic.
- **ELITE Implementation Hook:** **Year-Aware Skill & Course Bridge**—in Act 3/Act 5, filter recommended skills by `focusIntent` + academic `year` and link directly to matching **LearningHub** courses (`modules/learning-courses/`).

### 19. LeetCode (`leetcode.com`)
- **Product Surface:** Interview-prep tracks, submission heatmaps, and difficulty breakdowns.
- **Under-the-Hood Architecture:**
  - **Data-Dense Mastery Visualization:** Tracks topic-by-topic counts (*Arrays, DP, Graphs*) and daily activity heatmaps optimized for placement readiness.
- **What Breaks / Pitfalls to Avoid:** Cold, zero-guidance entry intimidates first-time students without competitive coding experience.
- **ELITE Implementation Hook:** Surface coding profile URLs (`leetcodeUrl`, `codechefUrl`) cleanly inside Act 1 with instant URL normalization (`profile.schema.ts`) and placement-readiness framing.

### 20. CodeChef (`codechef.com`)
- **Product Surface:** Star ratings (1★–7★), divisions (Div 1–4), and contest ratings.
- **Under-the-Hood Architecture:**
  - **Rating & Star-Tier Identity:** Compresses competitive programming achievement into universally recognized star badges and numeric ratings.
- **What Breaks / Pitfalls to Avoid:** Cluttered legacy contest pages make manual screenshot/stat sharing tedious.
- **ELITE Implementation Hook:** **Live CodeChef Tile** on `LiveProfileCard` backed by our existing `modules/codechef/` (`syncAccountFromProfile`), rendering stars, current rating, and solved count immediately.

### 21. HackerRank (`hackerrank.com`)
- **Product Surface:** Structured domain tracks, Gold/Silver/Bronze badges, and completion rings.
- **Under-the-Hood Architecture:**
  - **Per-Domain Progress Rings:** Breaks a broad profile into clear circular progress meters (`RadialRing`) with discrete milestone unlocks.
- **What Breaks / Pitfalls to Avoid:** Static badge icons without interactive feedback feel dated compared to modern spring UI.
- **ELITE Implementation Hook:** Animate `RadialRing` (`web/src/shared/ui/RadialRing.tsx`) + `useCountUp` in Act 5 to visualize overall showcase readiness (*Starter → Showcase Ready → ELITE All-Star*).

### 22. Polywork / Wellfound (`wellfound.com`)
- **Product Surface:** Role-preference candidate onboarding and "how recruiters see you" previews.
- **Under-the-Hood Architecture:**
  - **Recruiter-Lens Onboarding:** Lets candidates toggle role/focus tags and preview their exact public/recruiter card before flipping `visibility = public`.
- **What Breaks / Pitfalls to Avoid:** Publishing half-built profiles publicly without explicit student consent violates trust (`SEC-9`).
- **ELITE Implementation Hook:** Explicit **Public Visibility Preview & Toggle** on the Act 5 Launch screen (`isPublic` controlled deliberately by the student).

---

## 6. Deep Teardowns: SaaS Motion & Micro-Interaction Leaders (23–28)

### 23. Linear (`linear.app`)
- **Product Surface:** High-velocity workspace, keyboard command system, and ultra-crisp motion.
- **Under-the-Hood Architecture:**
  - **Asymmetric Snap Timing (`120–200ms`):** Uses custom deceleration curves (`cubic-bezier(0.16, 1, 0.3, 1)`) strictly on GPU-composited `transform` and `opacity` properties—never animating `width`, `height`, or `margin`.
  - **Local-First Optimistic UI:** Updates state at `0ms` on interaction so animations start instantaneously while mutations persist asynchronously.
- **ELITE Implementation Hook:** Optimistic React Query cache updates on chip taps + snappy `180ms` step controls (`cubic-bezier(0.16, 1, 0.3, 1)`) paired with keyboard shortcuts (`Enter`, `1–4`, `Esc`).

### 24. Notion (`notion.so`)
- **Product Surface:** Contextual starter templates, slash-command menus, and calm progressive disclosure.
- **Under-the-Hood Architecture:**
  - **Template-First Blank Slate Removal:** Pre-populates empty inputs with clickable starter prompts and reveals secondary controls only on hover/focus.
- **ELITE Implementation Hook:** **1-Click Bio Starters** in Act 3 (*"Year {Y} {Branch} student building..."*) + inline-contextual hints instead of multi-popup modal tours.

### 25. Figma (`figma.com`)
- **Product Surface:** Interactive canvas onboarding, spotlight dimming, and multiplayer presence.
- **Under-the-Hood Architecture:**
  - **Spotlight Focus Layering:** Dims non-essential chrome slightly around active tutorial targets while preserving spatial context across the canvas.
- **ELITE Implementation Hook:** **Ambient Spotlight Glow** behind the active stage + cursor-reactive parallax on `LiveProfileCard` to create tactile spatial presence.

### 26. Raycast (`raycast.com`)
- **Product Surface:** Instantaneous command palette, hotkey onboarding, and action feedback flashes.
- **Under-the-Hood Architecture:**
  - **Zero-Latency Keyboard Loop:** Every keystroke filters dynamically with spring-animated highlight pills (`layoutId`) and instant confirmation micro-badges.
- **ELITE Implementation Hook:** Fast search/filter bar inside the Act 3 Skill Matrix (matching `Skill` catalog instantly) + spring-animated active category tab indicator (`MOTION_SPRINGS.tab`).

### 27. Loom (`loom.com`)
- **Product Surface:** Browser video/audio capture, pre-recording hardware check, and reactive viewers.
- **Under-the-Hood Architecture:**
  - **WebRTC + Web Audio `AnalyserNode` Pipeline:**
    1. Enumerates inputs via `navigator.mediaDevices.enumerateDevices()`.
    2. Requests `getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: true })`.
    3. Connects `MediaStreamAudioSourceNode` → `AnalyserNode` (`fftSize = 512`, `smoothingTimeConstant = 0.8`)—never to `ctx.destination` (avoiding speaker echo).
    4. Reads `analyser.getByteFrequencyData()` inside `requestAnimationFrame` to drive live bouncing mic bars.
    5. Pipes validated stream into `MediaRecorder` (WebM/MP4) when recording starts.
- **ELITE Implementation Hook:** **Act 4 Low-Anxiety Video Studio** featuring an optional live camera/mic `AnalyserNode` meter + **auto-generated 3-bullet teleprompter script** populated from the student's newly extracted skills and top GitHub repo.

### 28. Canva (`canva.com`)
- **Product Surface:** Quiz-to-template personalization, magnetic alignment guides, and launch celebrations.
- **Under-the-Hood Architecture:**
  - **Intent-to-Template Routing + Reward Payoffs:** Immediate preference questions select tailored starter layouts; glowing gradient highlights draw focus to smart auto-fill actions, culminating in `canvas-confetti` celebration on completion.
- **ELITE Implementation Hook:** Animated ELITE-red shimmer border whenever Resume/GitHub auto-fill populates a Bento tile + **Act 5 Launch Celebration** (`canvas-confetti` + `RadialRing` scorecard).

---

## 7. Cross-Cutting Engineering Blueprints Extracted

| Reverse-Engineered Mechanism | Origin Platforms | Exact Implementation Location in ELITE Intro Studio |
|---|---|---|
| **Segmented Goal-Gradient Progress Bar** | Duolingo, Coursera | `web/src/features/onboarding/components/StudioTopBar.tsx` |
| **12-Mood Layered Mascot (Idle + Action + Cursor Eyes)** | Duolingo, GitHub Octocat | `IntroMascot.tsx`, `useMascotState.ts`, `useMascotEyeTracking.ts` |
| **SVG vs. Canvas Rendering Split** | Brilliant.org | DOM SVG for `IntroMascot` & Morphing Aura; `<canvas>` for `canvas-confetti` |
| **Asymmetric `180ms` Snap Curves + `0ms` Optimistic UI** | Linear, Raycast | `web/src/shared/lib/motion.ts` + optimistic React Query mutations in `useOnboarding.ts` |
| **2×3 Modular Bento Card + Graceful Sparse State** | Bento.me, Read.cv, Peerlist | `web/src/features/onboarding/components/live-card/LiveProfileCard.tsx` |
| **Bidirectional Auto-Build (GitHub + In-Memory PDF)** | Peerlist, Read.cv, GitHub | `modules/github/` (`returnTo`) + `resumeParser.service.ts` |
| **Evidence-Tiered Skills + `roadmap.sh` LearningHub Bridge** | GitHub, Khan Academy, roadmap.sh | `ActInterestsAndBio.tsx` + `ActLaunchFinale.tsx` → `modules/learning-courses/` |
| **`AnalyserNode` Mic/Cam Check + Auto-Teleprompter** | Loom, Scrimba | `web/src/features/onboarding/components/steps/ActVideoIntro.tsx` |
| **Procedural Web Audio Micro-SFX** | Duolingo, Mimo | `web/src/features/onboarding/utils/soundEffects.ts` |
| **Native View Transition Route Morph** | React Router 7 + Linear | `navigate('/dashboard', { viewTransition: true })` via `view-transition-name: student-intro-card` |
