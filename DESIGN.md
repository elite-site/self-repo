---
name: ELITE Student Portal
description: Proof-of-work student showcase, Live Intro Studio onboarding, and departmental admin platform anchored on ELITE Red and slate architectural surfaces.
colors:
  elite-red: "#E11D48"
  elite-red-deep: "#BE123C"
  elite-red-active: "#9F1239"
  elite-red-glow: "#FB7185"
  elite-red-soft: "#FFF1F2"
  elite-red-soft-dark: "#4C0519"
  canvas-light: "#F8FAFC"
  surface-light: "#FFFFFF"
  sunken-light: "#F1F5F9"
  border-light: "#E2E8F0"
  ink-light: "#0F172A"
  ink-secondary-light: "#475569"
  ink-muted-light: "#64748B"
  canvas-dark: "#020617"
  surface-dark: "#0F172A"
  surface-raised-dark: "#1E293B"
  border-dark: "#1E293B"
  ink-dark: "#F8FAFC"
  ink-secondary-dark: "#94A3B8"
  status-approved: "#16A34A"
  status-warning: "#D97706"
  status-danger: "#DC2626"
  status-info: "#2563EB"
typography:
  display:
    fontFamily: "'Bricolage Grotesque', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "'Geist', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Geist', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.015em"
  body:
    fontFamily: "'Geist', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  label:
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.38
    letterSpacing: "0em"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  2xl: "20px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.elite-red}"
    textColor: "{colors.surface-light}"
    rounded: "{rounded.pill}"
    height: "44px"
    padding: "0 16px"
  button-primary-hover:
    backgroundColor: "{colors.elite-red-deep}"
  button-secondary:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.pill}"
    height: "44px"
    padding: "0 16px"
  chip-selected:
    backgroundColor: "{colors.elite-red}"
    textColor: "{colors.surface-light}"
    rounded: "{rounded.pill}"
    padding: "6px 12px"
  card-default:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.lg}"
    padding: "24px"
  input-default:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.ink-light}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "8px 12px"
---

# Design System: ELITE Student Portal

## Overview

**Creative North Star: "ELITE Kinetic Proof Studio"**

ELITE Student Portal is engineered as a dual-mode system: **Persuade & Experience** surfaces (Home Showcase, Live Intro Studio, Public Student Profile) lead with expressive editorial typography, concentric proof-of-work telemetry rings, and tactile spring choreography; **Operate** surfaces (Student Dashboard, LearningHub, GitHub/CodeChef integrations, and the Admin Portal) favor architectural restraint, crisp table scanability, and zero ornamental clutter.

Every surface anchors on high-contrast cool slate planes (`#F8FAFC` / `#FFFFFF` in Light mode; `#020617` / `#0F172A` in Dark mode) with ELITE Red (`#E11D48`) reserved strictly for primary actions, active navigation focus, and live proof highlights. Both themes are first-class citizens generated from one canonical token source in `shared/tokens.mjs`.

**Key Characteristics:**
- **Proof Over Claims:** Verified GitHub repos, CodeChef ratings, and moderated artifacts carry distinct telemetry and status badges rather than generic decorative cards.
- **Architectural Type Pairing:** `Bricolage Grotesque` commands display titles while `Geist` handles UI/body clarity and `JetBrains Mono` locks tabular telemetry (`tabular-nums`).
- **Kinetic Precision:** Interactive transitions decelerate cleanly on `cubic-bezier(0.16, 1, 0.3, 1)` (`150ms–260ms`) and collapse to instant/static states under `prefers-reduced-motion`.

## Colors

The palette pairs one singular crimson brand accent (`#E11D48`, derived from SASI ELITE `#C41230`) against an 11-step cool slate neutral architecture and four WCAG AA-verified semantic utility colors.

### Primary
- **ELITE Red** (`#E11D48`): Primary CTA fills, active step/nav indicators, live readiness progress tracks, and Spark mascot focal highlights (clears 4.70:1 against `#FFFFFF` in both themes).
- **ELITE Crimson Hover** (`#BE123C`): Hover state on light-mode primary buttons and brand-soft text pairing (`#9F1239` active press, `#FFF1F2` soft wash).
- **ELITE Specular Coral** (`#FB7185` / `#F43F5E`): Dark-mode brand text, focus rings (`#F43F5E`), and Spark mascot 3D rim highlights inside the scoped onboarding stage.

### Neutral
- **Light Slate Canvas & Surfaces** (`#F8FAFC` canvas, `#FFFFFF` raised cards, `#F1F5F9` sunken wells, `#E2E8F0` hairline borders): Crisp architectural layering in daylight.
- **Dark Midnight Canvas & Surfaces** (`#020617` canvas, `#0F172A` card surface, `#1E293B` elevated panels and borders): Glare-free dark workspace parity.
- **Ink Hierarchy** (`#0F172A` / `#F8FAFC` primary ink; `#475569` / `#94A3B8` secondary ink; `#64748B` / `#94A3B8` muted captions): Every text pairing exceeds WCAG AA 4.5:1.

### Named Rules
**The Single-Brand-Hue Rule.** Interactive fills, focus rings, and active navigation indicators always use ELITE Red (`#E11D48` / `#F43F5E`); blue (`#2563EB`) exists exclusively for semantic `info` and `review` status badges.
**The Theme-Parity Rule.** Every color utility resolves through semantic CSS variables (`--surface`, `--ink`, `--brand`, `--edge`) so no component looks broken in Light or Dark mode.

## Typography

**Display Font:** `Bricolage Grotesque` (with `system-ui, -apple-system, 'Segoe UI', sans-serif`)
**Body Font:** `Geist` (with `'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif`)
**Label/Mono Font:** `JetBrains Mono` (with `ui-monospace, SFMono-Regular, Menlo, monospace`)

**Character:** Tight, architectural `Bricolage Grotesque` headlines (`-0.03em` to `-0.045em` tracking) establish authority above clean `Geist` interfaces and monospace `tabular-nums` roll numbers, dates, percentages, and sync counts.

### Hierarchy
- **Display** (700, `2.25rem`–`6rem`, `1.05`–`1.25` line-height): Hero titles and major studio section headings (`Bricolage Grotesque`).
- **Headline** (600, `1.5rem`–`1.75rem`, `1.29`–`1.35` line-height): Page headers and primary Bento titles (`Geist` / `Bricolage Grotesque`).
- **Title** (600, `1.25rem`, `1.4` line-height): Card headings, modal titles, and subsection headers.
- **Body** (400, `0.875rem`–`1rem`, `1.5`–`1.6` line-height, 65–75ch measure): Running prose, student biographies, and descriptions (`Geist`).
- **Label & Data Mono** (500–600, `0.6875rem`–`0.875rem`, `1.27`–`1.5` line-height): Form labels, navigation items, status pills, and tabular telemetry (`Geist` & `JetBrains Mono`).

### Named Rules
**The Zero-Eyebrow Rule.** Never place uppercase badge kickers directly above `<h1>` headings; let the `Bricolage Grotesque` heading establish hierarchy on its own.
**The Tabular Telemetry Rule.** Every counter, percentage, roll number, and date column uses `tabular-nums` (`JetBrains Mono` where appropriate) so live updates never jitter horizontally.

## Layout

Content spans `max-w-6xl` to `max-w-7xl` inside responsive asymmetrical grids (`AsymGrid`: 8-col featured + 4-col side intelligence panel on desktop; 7-col wizard + 5-col sticky `LiveProfileCard` in Live Intro Studio), collapsing cleanly to single-column stacks on mobile (`375px+`) with bottom safe-area clearance above the mobile tab bar.

Spacing adheres to a `4px` base grid (`4px`, `8px`, `16px`, `24px`, `32px`), keeping tight internal group gaps (`8px–12px`) and generous section breaks (`24px–32px`). Wide tables always scroll inside `.table-responsive` containers so the viewport never scrolls horizontally.

## Elevation & Depth

Surfaces rely primarily on hairline `1px` structural borders (`#E2E8F0` light, `#1E293B` dark) paired with subtle ambient shadows at rest, reserving deeper elevation for interactive cards, dropdown menus, drawers, and modals. In Dark mode, elevation shifts primarily through surface lightness (`#020617` -> `#0F172A` -> `#1E293B`).

### Shadow Vocabulary
- **Card Rest (`sm`)** (`box-shadow: 0 1px 3px 0 rgba(0,0,0,0.1), 0 1px 2px -1px rgba(0,0,0,0.1)`): Default cards and KPI tiles.
- **Interactive Hover (`md`)** (`box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)`): Interactive cards on hover.
- **Dropdown & Raised (`lg`)** (`box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)`): Popovers, floating toolbars, and command palettes.
- **Brand Action Glow (`brand`)** (`box-shadow: 0 4px 14px 0 rgba(225,29,72,0.35)`): Primary CTA hover emphasis.

### Named Rules
**The Flat-By-Default Rule.** Restrained borders carry static structure; shadows and `translateY(-2px)` lift appear intentionally on interactive hover or overlay focus.

## Shapes

Interactive controls use crisp circular pills (`9999px`) for buttons, filter chips, and status badges; inputs use `8px` (`rounded-md`); cards default to `12px` (`rounded-lg`); modal sheets and studio bento cards use `16px–20px` (`rounded-xl` / `rounded-2xl`). Decorative `border-left` / `border-right` accent bars thicker than `1px` are banned.

## Components

### Buttons
- **Shape:** Full pill (`9999px`), minimum `44px` hit height for standard controls (`36px` compact `sm`, `48px` hero `lg`).
- **Primary:** Solid ELITE Red (`#E11D48`) with white label (`#FFFFFF`), `0 4px 14px 0 rgba(225,29,72,0.35)` hover glow, and `scale(0.985)` press response.
- **Hover / Focus:** `2px` `#F43F5E` focus ring with `2px` surface-matched offset (`focus-visible:ring-offset-surface`).
- **Secondary / Ghost / Danger:** Bordered slate surface (`#FFFFFF` / `#0F172A`), transparent ghost, and `#DC2626` destructive variant.

### Chips
- **Style:** Full pill (`9999px`), `6px 12px` padding, `Geist` `14px` medium weight (`aria-pressed` semantic toggle).
- **State:** Unselected uses sunken neutral (`#F1F5F9` / `#020617`); selected switches to `#E11D48` with a leading checkmark icon so state never relies on color alone.

### Cards / Containers
- **Corner Style:** `12px` standard (`16px–20px` for featured studio/hero panels).
- **Background:** Semantic `surface` (`#FFFFFF` light / `#0F172A` dark) with `1px` hairline `border-edge`.
- **Shadow Strategy:** `sm` rest shadow lifting to `md` on `interactive` hover.
- **Internal Padding:** `24px` default (`16px` compact Bento tiles).

### Inputs / Fields
- **Style:** `8px` radius, `44px` height, `1px` `border-edge` stroke on `surface`, associated visible `<label>` above and `role="alert"` inline errors below.
- **Focus:** `border-brand` with `0 0 0 3px rgba(225, 29, 72, 0.35)` focus glow.

### Navigation
- **Style:** Sticky backdrop-blurred top bars (`Navbar`, `TopBar`, `AdminHeader`), Framer Motion `layoutId` sliding active indicators on desktop `Sidebar` and mobile `BottomTabBar`, and `⌘K` command palette with `160ms` exponential easing.
- **Top bar contents:** the student `TopBar` carries the brand lockup on the left (mark, `ELITE`, quiet `Student Portal` label) and utilities on the right (theme, notifications, account). It has **no search field** — the palette is the single search entry point and opens with `⌘K` / `Ctrl+K`, so no near-empty input competes with the page's own hierarchy.

### Signature Component: Live Intro Studio & Spark Mascot
- Split-stage onboarding studio pairing the layered SVG Spark mascot (12-mood state machine, 60fps `MotionValue` pupil tracking, GSAP `MorphSVGPlugin` stage aura/mouth/prop morphing) with a sticky 2×3 Bento `LiveProfileCard` featuring cursor-reactive specular glare, `layoutId` flying skill pills, and React Router `viewTransitionName` handoff to the Dashboard.

## Do's and Don'ts

### Do:
- **Do** use semantic CSS tokens from `shared/tokens.mjs` and run `npm run tokens:check`, `npm run check:contrast`, and `node tools/check-utilities.mjs` after any visual edit.
- **Do** enforce `44px` minimum touch targets, visible focus rings, and `prefers-reduced-motion` fallbacks on every animated or interactive component.
- **Do** use GPU-composited `transform` (`scaleX`/`scaleY`, `translate`) and `opacity` with `cubic-bezier(0.16, 1, 0.3, 1)` for progress bars and micro-interactions.

### Don't:
- **Don't** place uppercase eyebrow kickers above `<h1>` headings, use `animate-bounce`, or draw thick (`>1px`) left/right accent borders on cards or callouts.
- **Don't** use CSS gradients outside the explicitly scoped `web/src/features/onboarding/` studio stage (`AGENTS.md` §16), and never modify `web/src/features/portfolio/` or `backend/src/modules/portfolio/`.
- **Don't** hardcode raw Tailwind palette classes (`bg-slate-900`, `text-rose-500`) or expose raw Google Drive file IDs anywhere in client code.
