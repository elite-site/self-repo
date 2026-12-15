# Redesign Plan — Every Page (Continuous)

## Overview

This plan covers all frontend pages in the student portal. Each section follows the same design patterns for consistency. Patterns are from `docs/design-patterns.md`: motion (150-300ms, respects `prefers-reduced-motion`), taxonomy-driven filters, responsive grids, hero copy, and base64 images.

---

## 1. Public Homepage

**Purpose**: First impression, showcase platform value.

**Redesign Plan**:
- **Hero section**: Full-width background image (base64 mode), headline with eyebrow, CTA button (`bg-red-600 text-white`)
- **Featured sites grid**: 3-column desktop, 2-column tablet, 1-column mobile. Masonry layout for variable-height cards.
- **Filter chips** above grid: color, genre, platform (taxonomy slugs). Active state: `bg-red-600 text-white`. "Clear all" reset.
- **Motion**: 
  - Page transition: 300ms fade
  - Hover on cards: `transform: scale(1.05)` over 200ms
  - Respect `prefers-reduced-motion`: all transitions become instant
- **Empty state**: If no sites match filters: "No sites match these filters. Adjust filters or clear all."
- **Error state**: Message + retry button for API failures.
- **Pagination**: "Load more" button triggers batched `search_inspiration` call with `limit:5`. Never repeat same filters.
- **Hero copy**: Display verbatim from MCP if available (~1/3 of sites). Fields: headline, eyebrow, subtext, CTA labels.

---

## 2. Resume Page

**Purpose**: Students build and display their resume.

**Redesign Plan**:
- **Stepper navigation**: Horizontal steps at top (`PersonalStep`, `EducationStep`, `ExperienceStep`, `ProjectsStep`, `SkillsStep`, `AchievementsStep`, `ReviewStep`). Each step has number + label. Active step highlighted with `bg-red-100 text-red-600`. Completed steps: `bg-red-600 text-white`.
- **Motion**: 
  - Stepper: 200ms background color change on hover
  - Step transition: 300ms fade when moving between steps
  - Respect `prefers-reduced-motion`: skip animations, show all steps instantly
- **Forms**: 
  - Inline field errors (red text below input) per `ERR-17`
  - Submit button disabled while pending, shows loading spinner
  - Double-submit prevention: button disabled during pending state
- **File upload**: 
  - Drop zone with `drop-zone` styling
  - Validated by size and magic bytes (not extension) per `SEC-7`
  - Preview of uploaded file before submission
- **Grid**: Site examples below form (if showing inspirational sites). Same grid pattern as homepage.
- **Empty state**: "Your resume is empty. Add sections above to build it."
- **Error state**: Form validation errors show inline. Network errors: friendly message + retry.

---

## 3. Dashboard Page

**Purpose**: Student dashboard — overview of activity.

**Redesign Plan**:
- **Sidebar navigation** (left on desktop, hamburger menu on mobile):
  - Home
  - Resume builder
  - Learning courses
  - Events
  - Profile
  - Settings
  - Logout
- **Top bar**: Student name + profile picture (circle, `rounded-full`). Notification icon with badge.
- **Main content area**:
  - **Welcome section**: Greeting + quick stats (courses enrolled, events attended).
  - **Recent activity**: List of latest actions (completed course, updated resume, etc.).
  - **Quick links**: Cards for common actions ( "Build Resume", "Browse Courses", "Upcoming Events").
- **Motion**:
  - Sidebar: 200ms slide-in/out on mobile toggle
  - Cards hover: `transform: scale(1.02)` over 150ms
  - Respect `prefers-reduced-motion`: instant toggle, no card hover scaling
- **Grid**: Quick links grid — 4 columns desktop, 2 tablet, 1 mobile. `gap-4`, `aspect-square` cards.
- **Empty state**: "No recent activity. Start by building your resume or enrolling in a course."
- **Error state**: Network errors show friendly message + retry. API errors: generic message.

---

## 4. Profile Page

**Purpose**: Student displays personal info and portfolio.

**Redesign Plan**:
- **Header**: Student name (large), tagline, profile picture (circle at top).
- **Tabs** at top: `Profile`, `Settings`, `Resume`. Tab selection changes content below.
- **Profile section**: 
  - Edit fields: name, roll number, email, phone, biography.
  - Inline validation on blur or save.
  - "Save changes" button at bottom.
- **Motion**:
  - Tab switch: 250ms fade transition
  - Profile picture hover: slight scale 1.1 over 200ms
  - Respect `prefers-reduced-motion`: instant tab switch, no hover scale
- **Images**: Profile picture uploaded, validated by magic bytes. Display as base64 inline.
- **Empty state**: "Add a biography to tell others about yourself."
- **Error state**: Validation errors inline. Network errors: retry.

---

## 5. Settings Page

**Purpose**: Student configures account preferences.

**Redesign Plan**:
- **Form sections**:
  - **Account**: Email, password change, connected accounts.
  - **Notifications**: Email toggles, push notifications.
  - **Appearance**: Theme select (light/dark), motion preference toggle (`prefers-reduced-motion`).
  - **Delete account**: Danger button, confirmation modal.
- **Motion**:
  - Section expand/collapse: 200ms slide
  - Theme toggle: immediate, no animation needed (just class change on `html` element)
  - Respect `prefers-reduced-motion`: instant section toggle, motion toggle labeled clearly
- **Empty state**: Not applicable (always has content).
- **Error state**: 
  - Password change: show strength meter, inline errors if too short/weak.
  - Network errors: friendly message + retry on each save.
- **Success feedback**: Toast message on successful save ("Changes saved"). Per `ERR-20`, mutations show success/failure through shared toast.

---

## 6. Learning Courses Page

**Purpose**: Browse and enroll in courses.

**Redesign Plan**:
- **Grid of courses**: 
  - 4 columns desktop, 3 tablet, 2 mobile.
  - Each card: course image (base64 or placeholder), title, instructor, duration, "Enroll" button.
- **Filter chips** above grid: genre, level (beginner/intermediate/advanced). Active: `bg-red-600 text-white`.
- **Search**: Top of page, `search_inspiration` pattern mapped to taxonomy. "dark minimal" → `query` field (not a slug). "portfolio style" → `style: portfolio`.
- **Motion**:
  - Card hover: `transform: scale(1.05)` over 200ms
  - "Enroll" button fade-in on hover
  - Respect `prefers-reduced-motion`: instant hover, no button fade
- **Empty state**: "No courses match these filters."
- **Error state**: Network error + retry. API error: generic message.
- **Pagination**: "Load more" batched calls, max 10 per call.

---

## 7. Course Detail Page

**Purpose**: Show course information and lessons.

**Redesign Plan**:
- **Sidebar**: Course overview, progress bar ("50% complete").
- **Main area**: Lesson list with play buttons.
- **Breadcrumbs** at top: `Home > Learning > Course Name`.
- **Motion**:
  - Progress bar animate when percentage updates
  - Lesson item fade-in as scroll into view
  - Respect `prefers-reduced-motion`: progress bar updates without animation, lessons appear instantly
- **Empty state**: "No lessons available for this course."
- **Error state**: Network error + retry.

---

## 8. Lesson Player Page

**Purpose**: Display video lesson content.

**Redesign Plan**:
- **Video player** with poster image (first frame, base64).
- **Controls**: Play/pause, seek bar, volume.
- **Transcript** section below video (collapsible).
- **Notes** section: students can add notes timestamped to video.
- **Motion**:
  - Video player controls fade in on hover (200ms)
  - Progress bar seek animation
  - Respect `prefers-reduced-motion`: controls appear immediately, no fade. Remove non-essential animations.
- **Empty state**: "Video not available."
- **Error state**: 
  - Video fail to load: show error message + "Watch on YouTube" link.
  - Network error: retry button.

---

## 9. Events Page

**Purpose**: Show upcoming and past events.

**Redesign Plan**:
- **Two tabs**: `Upcoming`, `Past`.
- **Grid of events**: 
  - Card: event image, title, date, location, "Register" button.
  - 3 columns desktop, 2 tablet, 1 mobile.
- **Filter**: By category (workshop, seminar, social). Active chip state: `bg-red-600 text-white`.
- **Motion**:
  - Card hover: `transform: scale(1.03)` over 150ms
  - Register button background color change on hover (150ms)
  - Respect `prefers-reduced-motion`: instant hover states
- **Empty state**: "No events match these filters."
- **Error state**: Network error + retry.

---

## 10. Video Page

**Purpose**: Watch intro video or featured videos.

**Redesign Plan**:
- **Video player** with large poster image.
- **Below video**: Related videos grid (same pattern as events grid).
- **Motion**:
  - Video `preload="none"`, `play` button on poster
  - Related videos fade-in on scroll
  - Respect `prefers-reduced-motion`: `preload="none"`, controls minimal, no decorative fade
- **Empty state**: "No related videos."
- **Error state**: Video fail to load + fallback image.

---

## 11. Public Profile Page

**Purpose**: Public view of student profile (shared with visitors).

**Redesign Plan**:
- **Header**: Student name, tagline, avatar (circle).
- **Sections**: 
  - Resume summary (headline + brief text).
  - Education timeline.
  - Experience.
  - Projects.
  - Skills (progress bars).
- **Motion**:
  - Section scroll-into-view fade-in (300ms)
  - Progress bars animate width on scroll
  - Respect `prefers-reduced-motion`: sections appear immediately, progress bars show final width without animation
- **Empty state**: "This student has not added any information yet."
- **Error state**: Not applicable (static display).

---

## 12. Directory Page

**Purpose**: Search and browse student profiles.

**Redesign Plan**:
- **Search bar** at top: free-text search. Map phrases to fields:
  - "software engineer" → search name/role
  - "design" → search skills
  - "inter" → `typeface: inter` (if using taxonomy)
- **Filter chips** below search: location, role, graduation year. Active: `bg-red-600 text-white`.
- **Grid of profiles**: 
  - Card: avatar, name, role, institution.
  - 4 columns desktop, 2 tablet, 1 mobile.
- **Motion**:
  - Card hover: `transform: scale(1.04)` over 200ms
  - Respect `prefers-reduced-motion`: instant
- **Empty state**: "No profiles match your search."
- **Error state**: Network error + retry.

---

## 13. Teams Page

**Purpose**: Team collaboration or group projects.

**Redesign Plan**:
- **Team list** left sidebar (desktop) or top accordion (mobile).
- **Team member cards** main area: name, role, avatar.
- **Filter**: By team year, by role. Active chips: `bg-red-600 text-white`.
- **Motion**:
  - Sidebar slide-in/out: 200ms
  - Member card hover: `transform: scale(1.03)` over 150ms
  - Respect `prefers-reduced-motion`: instant
- **Empty state**: "No teams found."
- **Error state**: Network error + retry.

---

## 14. Resources Page

**Purpose**: Downloadable files, links, readings.

**Redesign Plan**:
- **Tabs**: `Downloads`, `Links`, `Readings`.
- **List items** under each tab: 
  - Title (link to file/URL).
  - Description (1-2 sentences).
  - File size (for downloads).
  - Date added.
- **Motion**:
  - List fade-in as scroll into view (300ms)
  - Respect `prefers-reduced-motion`: instant appearance
- **Empty state**: "No resources available."
- **Error state**: Link broken + report button.

---

## 15. Voting Page

**Purpose**: Polls or decisions.

**Redesign Plan**:
- **Question** at top.
- **Options** list with radio buttons or buttons.
- **Vote button** at bottom.
- **Results** below (bar chart or percentages).
- **Motion**:
  - Results bar animate width when data loads (400ms)
  - Vote button disable + loading state
  - Respect `prefers-reduced-motion`: bars update without animation, button state changes instantly
- **Empty state**: Not applicable.
- **Error state**: Network error + retry vote.

---

## 16. CodeChef Page

**Purpose**: CodeChef integration (ratings, contests).

**Redesign Plan**:
- **Connect card**: Button to link CodeChef account.
- **Rating chart**: If connected, display rating over time line chart.
- **Contest list**: Upcoming + past contests.
- **Motion**:
  - Chart animate when data loads
  - Contest item fade-in on scroll
  - Respect `prefers-reduced-motion`: chart updates without animation, items appear instantly
- **Error state**: API error (show generic, log detailed). Not connected state: "Connect CodeChef account to see ratings."

---

## 17. Notifications Page

**Purpose**: Student notification preferences and history.

**Redesign Plan**:
- **Two sections**: 
  - **Active notifications**: List of current alerts.
  - **Notification history**: Past notifications (last 30 days).
- **Toggle switches** per notification type: enabled/disabled.
- **Motion**:
  - Toggle switch slide (200ms)
  - List fade-in on load (300ms)
  - Respect `prefers-reduced-motion`: instant toggle, instant list
- **Empty state**: "No notifications."
- **Error state**: Not applicable.

---

## 18. Announcements Page

**Purpose**: School/organization announcements.

**Redesign Plan**:
- **List of announcements**: 
  - Title (link).
  - Date posted.
  - Brief text (truncated).
- **Filter**: By date (last 7 days, last 30 days, all).
- **Motion**:
  - List items staggered fade-in (100ms each, total 300ms)
  - Respect `prefers-reduced-motion`: all items appear instantly with no stagger
- **Empty state**: "No announcements."
- **Error state**: Network error + retry.

---

## 19. Email Automation (Admin Only)

**Purpose**: Send bulk emails to students.

**Redesign Plan**:
- **Form**: Recipient filter (all students, specific role, specific year). Taxonomy-driven filters: `genre`, `year` if applicable.
- **Content**: Subject line, HTML body preview.
- **Send button**: Primary, disabled while sending.
- **Motion**:
  - Form field focus: 200ms border color change
  - Send button loading spinner (200ms)
  - Respect `prefers-reduced-motion`: instant focus state, button spinner appears immediately
- **Empty state**: Not applicable.
- **Error state**: 
  - Validation errors inline (missing subject, no recipients).
  - API error: generic message, log detailed. Show "Some emails failed. View log?" button.
- **Success feedback**: Toast "Email sent to X students". Per `ERR-20`, mutations show feedback through shared toast.

---

## 20. General Rules for All Pages

**Motion** (applies everywhere):
1. Respect `prefers-reduced-motion` media query first.
2. All transitions: 150-300ms maximum.
3. No decorative animations that cannot be disabled.
4. Functional motion only: guides attention, shows state change, indicates relationship.

**Filters** (applies to grid/list pages):
1. Use taxonomy slugs from One Page Love (`color`, `genre`, `platform`, `style`, `typeface`).
2. Never use free-text `query` when a slug exists.
3. Active filter: `bg-red-600 text-white`.
4. "Clear all" reset button on every filterable page.
5. Batched calls: ONE `limit:N` (not repeated `limit:1`).

**Grids** (applies to all list pages):
1. Responsive columns: 1 (<640px), 2 (<768px), 3 (<1024px), 4+ (lg).
2. `gap-4` or `gap-6` between items.
3. `aspect-square` or `aspect-video` for cards.
4. `loading="lazy"` for images below fold.
5. Image fade-in: `transition-opacity 200ms`.

**Hero Copy** (applies to pages showing One Page Love sites):
1. Display verbatim from MCP.
2. Fields: headline, eyebrow, subtext, CTA labels.
3. ~1/3 of sites have hero copy. Omit if result has none.
4. Never fabricate or edit copied text.

**Images**:
1. Base64 mode default, renders inline.
2. Do not switch image_mode to fix missing images.
3. Validate uploads by magic bytes (not extension).
4. Skeleton placeholder during load.

**Error & Empty States** (applies everywhere):
1. Never leave view blank on failure.
2. Error: message + retry button.
3. Empty: honest message + action suggestion (adjust filters, add content, etc.).
4. Network errors: friendly text, retry.
5. API errors: generic message, detailed logged server-side.

**Success Feedback** (mutations, per `ERR-20`):
1. Toast message on successful save/action.
2. Button disabled + loading state during pending.
3. Double-submit prevention.
4. Success/failure feedback through shared toast component.

---
*Last updated: December 2026*
*Total pages: 19 (plus general rules)*