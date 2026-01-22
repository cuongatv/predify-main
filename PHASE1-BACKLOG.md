# Phase 1: Market Feature - Backlog

Items moved from PHASE1-TODO.md for future implementation.

---

## Error Handling & Resilience

- [ ] Implement retry logic with exponential backoff
- [ ] Add circuit breaker pattern for failing APIs
- [ ] Set up monitoring/alerts for integration failures

---

## Frontend - Figma Design Extraction

**Figma Design URL**: <https://www.figma.com/design/OI9tVE899RnmzgbVz2QY3Q/predify?node-id=0-1>

### Design Context & Screenshots

- [ ] Use `mcp__figma__get_design_context` to extract UI code and specifications for each page/component
  - Extract Market Index page design (node-id from Figma URL)
  - Extract Market Detail page design
  - Extract shared component designs (cards, buttons, badges)
- [ ] Use `mcp__figma__get_screenshot` to capture visual references for implementation
  - Capture mobile layouts (320px-768px)
  - Capture tablet layouts (768px-1024px)
  - Capture desktop layouts (1024px+)

### Component Metadata

- [ ] Use `mcp__figma__get_metadata` to understand component structure
  - Get layer hierarchy for complex components
  - Identify component variants and states
  - Extract position and size information for responsive breakpoints

### Design System Rules

- [ ] Use `mcp__figma__create_design_system_rules` to generate design system documentation
  - Document component usage patterns
  - Define spacing and layout rules
  - Establish color usage guidelines

---

## Frontend - Mobile-First Styling

- [ ] Implement touch-friendly tap targets (min 44x44px)
- [ ] Add proper spacing for mobile readability
- [ ] Use responsive typography (text-sm on mobile, text-base on desktop)
- [ ] Optimize for thumb navigation zones

---

## Frontend - Market Index Page Enhancements

- [ ] Add pull-to-refresh on mobile (optional)
- [ ] Add filter chips to show active filters

---

## Frontend - Market Detail Page Enhancements

- [ ] Create `PriceChart.tsx` component using Recharts
- [ ] Implement time range selector for chart
- [ ] Add Winners & Losers section
- [ ] Add Largest Holders section
- [ ] Implement additional tabs (Prices, Positions, Open Interest, Trades)

---

## Database

- [ ] Generate initial migration with `bun drizzle:generate`
- [ ] Review generated migration files
