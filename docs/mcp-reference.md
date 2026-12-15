# MCP Reference & Design Details

## Model Context Protocol (MCP) Server

**Endpoint**: `POST https://api.onepagelove.com/mcp`

**Purpose**: Model Context Protocol server for the One Page Love API — provides access to 9,000+ curated one-page websites with design references, sections, and inspiration.

### Connection Requirements

- **Accept header**: Must include `application/json, text/event-stream`
- **Content-Type**: Must be `application/json`
- **Transport**: SSE (Server-Sent Events) with JSON messages

### Initialization

```json
POST /mcp
Content-Type: application/json
Accept: application/json, text/event-stream

{
  "jsonrpc": "2.0",
  "method": "initialize",
  "params": {
    "protocolVersion": "2024-11-05",
    "clientInfo": {
      "name": "freebuff",
      "version": "0.1.0"
    },
    "capabilities": {
      "tools": { "listChanged": true }
    }
  },
  "id": 1
}
```

**Response**: Returns `serverInfo` with name, version, description and `tools` capabilities.

## Available Tools

### 1. `search_inspiration`

**Purpose**: Search full-page websites with visual design references.

**Filters** (use taxonomy slugs, not free-text `query` when possible):

| Filter | Type | Description |
|--------|------|-------------|
| `section_type` | **required** | Section type slug |
| `color` | optional | Color slug (26 options: dark, colorful, blue, white, grey, etc.) |
| `genre` | optional | Industry slug (25 options: portfolio, landing-page, product, saas, etc.) |
| `platform` | optional | Site-builder slug (17 options: webflow, wordpress, framer, squarespace, etc.) |
| `style` | optional | Design style slug ( illustrative, minimal, flat-design, 3d, gradients, etc.) |
| `typeface` | optional | Font slug (25 top fonts: inter, open-sans, proxima-nova, etc.) |
| `limit` | integer (1-10, default 5) | Results per call |
| `image_mode` | optional | base64 (default), markdown, resource_link, none |

**Calling pattern**:

- **Batched**: One call with `limit:N` for N distinct results (REQUIRED for any "show me N X" request)
- **Interleaved**: Multiple calls with `limit:1` only when each call has different filters/prose between each

**Never**: Repeat same filters — ranking is stable, identical calls return same top result.

**Hero copy**: Results include extracted on-page text (headline, eyebrow, subtext, CTA labels). Use verbatim; never fabricate.

**Image modes**: `base64` renders inline in every image-capable client. Do not switch mode to fix image issues.

### 2. `search_sections`

**Purpose**: Search cropped section examples (pricing tables, testimonials, FAQs, team sections, etc.).

**Required filter**: `section_type` — must be one of:

```
pricing-table, testimonial-grid, client-logos, screenshots, contact-form,
mockup-device, infographics, faq-accordion, header-navigation,
off-canvas-navigation-menu, leads, off-canvas-navigation-menu,
big-footer, testimonial-slider, scroll-hint, dot-navigation,
client-logo-grid, metrics, cta
```

**Optional filters**: `color`, `genre`, `platform`, `style` (scope the PARENT site).

**Same calling pattern** as `search_inspiration`: batched with `limit:N` preferred.

## Design System & UI Patterns

### Motion & Morphing Elements

- **Respect `prefers-reduced-motion`**: All animations must honor the user's reduced-motion preference
- **Short transitions only**: 150-300ms for state changes, nothing decorative
- **Functional motion**: Use motion to guide attention, show relationships, or indicate state
- **Morphing shapes**: Use `transition: transform 0.2s ease` for subtle shape changes on hover

### Highlters (Filters) Design

- **Taxonomy-driven**: Filters use precise slugs from the One Page Love taxonomy
- **Clear visual state**: Active filter should be highlighted with `red-600` (brand color)
- **Disabled state**: Greyed out when no results match current filter combination
- **Reset option**: "Clear all" button to reset filter state

### Grids Layout

- **Masonry layout** for variable-height cards (common in design galleries)
- **Column count**: Responsive - 1 column (<640px), 2 columns (<768px), 3 columns (<1024px), 4+ columns (lg)
- **Gap**: Consistent `gap-4` or `gap-6` between items
- **Card aspect ratio**: Maintain `aspect-square` or `aspect-video` depending on content type
- **Lazy loading**: `loading="lazy"` for images below the fold

### Animations

1. **Page transitions**: 300ms fade with `opacity-0` to `opacity-1`
2. **Hover effects**: 200ms scale up (`transform: scale(1.05)`) with `transition-all duration-200`
3. **Filter selection**: 150ms background color change + border animation
4. **Image load**: `transition-opacity 200ms` fade-in as image loads
5. **Skeleton placeholders**: `animate-pulse` for loading states

**Respect `prefers-reduced-motion`**:

```css
@media (prefers-reduced-motion: reduce) {
  * {
    transition: none !important;
    animation: none !important;
    duration: 0ms !important;
  }
}
```

## MCP Integration Patterns

### Search Flow

```typescript
// 1. Initialize MCP connection
// 2. Call search_inspiration with batched limit
// 3. Display results with hero copy and images
// 4. Apply filter chips with proper taxonomy slugs
// 5. Use batched calls - never repeat same filters
```

### Filter Chip Component

```tsx
// Props: filterName, isActive, onSelect, taxonomySlug
// Visual: 
// - Active: bg-red-600 text-white
// - Inactive: text-gray-500 hover:bg-gray-100
// - Respects prefers-reduced-motion for transition
```

### Grid Gallery Component

```tsx
// Responsive grid with masonry-like layout
// - loading skeletons during fetch
// - error state with retry button
// - empty state when no filters match
// - infinite scroll or "load more" batched calls
```

## One Page Love Taxonomy Reference

### Colors (top 26)

```
dark, colorful, blue, white, grey, green, red, black, brown, orange,
purple, pink, yellow, beige, black-and-white, turquoise, pastel, gold,
monochrome, maroon, cyan, teal, lime, magenta, duotone, earth-tones
```

**Note**: `dark` is its own slug (1,420 sites). A site tagged `color=black` or `color=blue` is NOT in `color=dark`.

### Genres (top 25)

```
portfolio, landing-page, product, launching-soon, app, service, personal,
event, informational, music-related, experimental, restaurant, finance,
photography, startup, game, product-physical, saas, e-commerce, sport,
website-builder, announcement, non-profit, annual-report, no-code
```

### Platforms (all 17)

```
webflow, wordpress, framer, squarespace, craft-cms, elementor, readymag,
shopify, wix, carrd, kirby, tilda, figma, figma-sites, drupal, ghost
```

### Styles (top)

```
illustrative, scroll-effects, minimal, flat-design, typographic, fun,
horizontal-layout, retro-vintage, 3d, gradients, brutalism, grunge,
glassmorphism, futuristic, pixel-art, glitch, luxury, skeuomorphism, editorial
```

### Typefaces (top 25 of ~1,065)

```
inter, open-sans, proxima-nova, montserrat, helvetica-neue, lato, roboto,
system-ui, futura, helvetica, brandon-grotesque, source-sans, poppins,
gotham, playfair-display, neue-montreal, graphik, raleway, arial, suisse,
avenir, georgia, work-sans, maison-neue, apercu
```

## Design Best Practices from One Page Love

1. **Human-curated since 2008**: Results are hand-picked, not algorithmically generated
2. **Hero copy is genuine**: Extracted on-page text; ~1/3 of catalog has hero copy
3. **Image processing**: Base64 images are spec-correct; works in every image-capable client
4. **Low-confidence extractions**: Withheld - what you get is trusted
5. **No editorializing**: Present results as returned; don't add summaries or bullet lists
6. **Trust the results**: If fewer results than expected, check calling pattern or filter narrowness

## Error Handling

**MCP errors** return standard JSON-RPC 2.0 format:

```json
{
  "jsonrpc": "2.0",
  "error": {
    "code": number,
    "message": string
  },
  "id": null
}
```

**Common error codes**:

- `-32600`: Parse error
- `-32600`: Invalid request
- `-32601`: Method not found
- `-32602`: Invalid params
- `-32603`: Internal error (server error)

**Client errors** (4xx equivalents): Validation failures, unsupported media types, not acceptable

## Development Checklist

- [ ] MCP connection uses correct Accept header
- [ ] Initialization sends `clientInfo` and `capabilities`
- [ ] Search calls use batched `limit:N` (not repeated `limit:1` calls)
- [ ] Filter chips use taxonomy slugs, not free-text queries
- [ ] Grid layout is responsive with proper breakpoints
- [ ] All animations respect `prefers-reduced-motion`
- [ ] Hero copy is displayed verbatim, never fabricated
- [ ] Image mode stays as `base64` unless client can't render it
- [ ] No raw Drive IDs or Google URLs exposed to clients