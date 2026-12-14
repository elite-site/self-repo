# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary (Student Web — `web/`):** Undergraduate engineering students (Years 1–4, Department of Information Technology, SASI Institute of Technology & Engineering) building their verified recruiter-ready showcase (skills, GitHub repos, CodeChef ratings, resume PDF, 60s intro video), discovering peers/events, and completing LearningHub courses.
- **Secondary (Public Visitors — `web/`):** Campus recruiters, faculty, and prospective peers browsing the public directory (`/students`), public student showcase (`/students/:rollNo`), intro videos, and public events (`/events`).
- **Tertiary (Coordinators & Faculty — `admin-client/`):** Department coordinators and administrators moderating intro videos/resumes, managing student rosters, GitHub/CodeChef sync, LearningHub courses/quizzes, email automations, roles, and analytics.

## Product Purpose

ELITE Student Portal turns fragmented academic profiles into a live, proof-of-work student showcase—combining automated GitHub & CodeChef verification, deterministic resume parsing, self-introduction videos, and structured LearningHub upskilling under one unified student and admin platform.

## Positioning

Unlike generic college LMSs or static resume forms, ELITE anchors every student profile on **verified proof-of-work** (GitHub repo/language evidence, CodeChef stats, magic-byte-verified resumes, and moderated 60-second video introductions) paired with an interactive **Live Intro Studio** onboarding experience.

## Operating Context

- Desktop and mobile browsers (`375px` to `1440px+`), often in campus computer labs or on student phones under both bright daylight (Light mode) and late-night study lighting (Dark mode).
- Shared design system in `shared/tokens.mjs` -> `shared/tokens.css` & `shared/tailwind-preset.mjs` consumed by both `web/` and `admin-client/`.
- Strict initial bundle performance budget (`tools/check-bundle-size.mjs`: 190 KB initial JS gzip) and automated WCAG AA contrast checks (`tools/check-contrast.mjs`, `tools/check-utilities.mjs`).

## Capabilities and Constraints

- **Frozen Boundary:** `web/src/features/portfolio/` and `backend/src/modules/portfolio/` MUST NOT be modified.
- **Security & Privacy (`SEC-1`–`SEC-10`):** Opaque `/api/public/media/...` URLs only (never expose Drive IDs), synthetic test data only, full keyboard & screen-reader accessibility (`UI-5`, `44px+` touch targets), and `prefers-reduced-motion` parity.
- **Confirmed Redesign Scope:** Full Student Portal (`web/`) + Admin Portal (`admin-client/`) visual world, typography, layout, and motion redesign—preserving `portfolio/` untouched.

## Brand Commitments

- **Brand Name:** ELITE — Department of Information Technology, SASI Institute of Technology and Engineering (`sasi.ac.in`).
- **Pinned Brand Anchor:** ELITE Red (`#E11D48` / `--brand`, derived from `#C41230`) MUST remain the primary interactive brand hue across Light and Dark modes.
- **Theme Parity:** Both Light and Dark themes are mandatory and controlled via `shared/tokens.mjs`.
- **Aesthetic & Motion Direction (User-Confirmed):** Fuse **Kinetic Studio** precision (crisp sans-serif display, asymmetric Bento grids, 180ms Linear-snappy physics, Spark mascot + GSAP MorphSVG), **Editorial & Typographic** clarity (sharp hierarchy, generous whitespace, deliberate rhythm), and **Bold Experimental Showcase** moments on Persuade/Experience surfaces (`HomePage`, `PublicStudentProfilePage`, `OnboardingStudioPage`).

## Evidence on Hand

- `web/` React 18 + Vite 6 + Tailwind + Framer Motion v13 + GSAP (`MorphSVGPlugin`) + `canvas-confetti` + Lucide icons (`lucide-react`).
- `admin-client/` React 18 + Vite + Tailwind + Framer Motion + Lucide icons.
- `shared/tokens.mjs`, `shared/tailwind-preset.mjs`, `tools/build-tokens.mjs`, `tools/check-contrast.mjs`, `tools/check-utilities.mjs`, `tools/check-bundle-size.mjs`.

## Product Principles

1. **Proof Over Claims:** Visually separate verified GitHub/CodeChef/moderated artifacts from self-declared claims across every student and admin view.
2. **Zero Blank Canvas:** Guide first-time users into motion and momentum before asking for manual form entry.
3. **One System, Two Modes:** Public showcase surfaces lead with atmospheric expression; daily Operate surfaces (`Dashboard`, `Learning`, `Admin`) lead with crisp scanability, speed, and zero clutter.
4. **Universal Accessibility & Speed:** Every kinetic surface respects `prefers-reduced-motion`, hits WCAG AA contrast in Light & Dark mode, and stays inside the initial JS budget.
