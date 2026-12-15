# Design Patterns — Top to Bottom

## 1. Motion & Animations (Top Priority)

- Respect `prefers-reduced-motion` media query
- Short transitions: 150-300ms for state changes
- Functional motion only — guides attention, shows relationships, indicates state
- No decorative animations
- Hover effects: `transform: scale(1.05)` over 200ms
- Page transitions: 300ms fade (`opacity-0` to `opacity-1`)
- Skeletons during load: `animate-pulse`
- All animations must work without motion if user prefers reduced motion

## 2. Filter Chips (Second Level)

- Use taxonomy slugs from One Page Love (color, genre, platform, style, typeface)
- Active state: `bg-red-600 text-white` (brand color)
- Inactive state: `text-gray-500 hover:bg-gray-100`
- Include "Clear all" reset button
- Never use free-text queries when taxonomy slug exists
- Disable gray out when no results match current filters
- Transition: 150ms background color change

## 3. Grid Layout (Third Level)

- Masonry-style for variable-height cards
- Responsive columns:
  - 1 column (<640px / mobile)
  - 2 columns (<768px / tablet)
  - 3 columns (<1024px / laptop)
  - 4+ columns (lg / desktop)
- Gap between items: `gap-4` or `gap-6`
- Card aspect ratio: `aspect-square` or `aspect-video`
- Lazy load images: `loading="lazy"` below the fold
- Image fade-in: `transition-opacity 200ms` as image loads

## 4. Cards & Items (Fourth Level)

- Card container with rounded corners: `rounded-md` or `rounded-lg`
- Shadow: `shadow-sm` on hover, `shadow` on active
- Title line: truncate with ellipsis if long
- Description: 1-2 sentences max
- CTA button or link at bottom
- Consistent padding: `p-4` or `p-6`
- Keyboard focus state: visible outline

## 5. Hero Copy (Fifth Level)

- Extracted on-page text from One Page Love MCP
- Fields: headline, eyebrow, subtext, CTA labels (primary, secondary)
- ~1/3 of catalog has hero copy
- Display verbatim — never fabricate or edit
- Use when user asks about messaging, headlines, or copywriting
- Show only fields that are present; omit if result has none
- Trust the extraction — low-confidence ones are withheld

## 6. Images (Sixth Level)

- Base64 mode: renders inline in every image-capable client
- Do not switch image_mode to fix missing images
- Spec-correct images, work in every client
- If no image: show skeleton placeholder
- Image modes: base64 (default), markdown, resource_link, none
- Respect `prefers-reduced-motion` for any animated images

## 7. Empty & Error States (Seventh Level)

**Empty state:**
- Show when no results match current filters
- Honest message: "No sites match these filters"
- Offer: adjust filters or clear all

**Error state:**
- Message + retry button
- Network error: friendly text + retry
- API error: generic message, log detailed error
- Never leave view blank on failure

## 8. Pagination & Load More (Eighth Level)

- Batch calls: ONE call with `limit:N` (not repeated limit:1)
- Maximum 10 results per call
- "Load more" button triggers next batched call
- Infinite scroll possible with batched calls
- Never repeat same filters to get more items

## 9. Search Pattern (Ninth Level)

- Use taxonomy slugs, not free-text query
- When user asks: map phrase to dedicated param
  - "dark sites" → `color: dark`
  - "portfolio sites" → `genre: portfolio`
  - "Framer templates" → `platform: framer`
  - "websites using Inter" → `typeface: inter`
- `query` field only for descriptive fragments not in taxonomy
  - Example: "dark minimal", "futuristic"
- Full slug lists: GET `/v1/taxonomies?taxonomy=<name>`

## 10. One Page Love Best Practices (Tenth Level)

- Human-curated since 2008 by Rob Hope
- Results are hand-picked, not algorithmically generated
- ~9,000+ one-page websites in catalog
- ~1/3 have extracted hero copy
- Base64 images are spec-correct
- Low-confidence extractions are withheld — trust what you get
- Present results as returned; do not add summaries or bullet lists
- Trust the results — if fewer than expected, check calling pattern or filter narrowness

---
*Last updated: December 2026*