# Phase 1: Market Feature - Todo List

## Backend API Endpoints

### Generate Markets Resource (Nx CLI)

- [x] Run `bun nx g @nx/nest:resource markets --project=api` to generate:
  - `apps/api/src/markets/markets.module.ts`
  - `apps/api/src/markets/markets.controller.ts`
  - `apps/api/src/markets/markets.service.ts`
  - `apps/api/src/markets/dto/create-market.dto.ts`
  - `apps/api/src/markets/dto/update-market.dto.ts`
  - `apps/api/src/markets/entities/market.entity.ts`
- [x] Verify markets module is auto-imported in `apps/api/src/app/app.module.ts`

### Customize Generated DTOs (Zod Schemas + nestjs-zod)

- [x] Replace generated DTOs with Zod schemas in `apps/api/src/markets/dto/`
- [x] Create `list-markets.dto.ts` using Zod schema + `createZodDto()`
  - Fields: platform, category, status, limit, offset, sort
- [x] Create `market-params.dto.ts` (UUID validation for :id param)
- [x] Create `market-history.dto.ts` using Zod schema + `createZodDto()`
  - Fields: startDate, endDate, interval (1h, 1d, 1w)

### GET /api/markets - List All Markets

- [x] Implement `findAll()` method in generated `apps/api/src/markets/markets.service.ts`
  - Query markets table with Drizzle ORM
  - Apply filters: platform, category, status
  - Aggregate contract data (count, total volume)
  - Implement pagination (limit/offset)
  - Implement sorting (by volume, activity, created date)
- [x] Update generated controller `apps/api/src/markets/markets.controller.ts`
  - Accept query parameters via Zod DTO
  - Call service method
  - Return formatted response
- [x] Add input validation using Zod schemas with `nestjs-zod`

### GET /api/markets/:id - Market Detail

- [x] Implement `findOne(id)` method in `apps/api/src/markets/markets.service.ts`
  - Query market by ID
  - Join with contracts table
  - Include current prices, volume, liquidity
  - Include market metadata and statistics
- [x] Update controller endpoint in `apps/api/src/markets/markets.controller.ts`
  - Accept ID parameter
  - Call service method
  - Handle 404 if market not found
- [x] Add ID validation (UUID format) using Zod

### GET /api/markets/:id/history - Historical Data

- [x] Add `getHistory(id, params)` method in `apps/api/src/markets/markets.service.ts`
  - Query prices table filtered by contract_id
  - Filter by date range (startDate, endDate)
  - Aggregate data by interval (1h, 1d, 1w)
  - Return time-series data for charts
- [x] Add controller endpoint `@Get(':id/history')` in `apps/api/src/markets/markets.controller.ts`
  - Accept ID and query parameters
  - Call service method
  - Handle 404 if market not found
- [x] Add date validation and interval validation using Zod

### Error Handling & Validation (Zod + nestjs-zod)

- [x] Install `zod` and `nestjs-zod` packages
- [x] Configure `ZodValidationPipe` globally in `main.ts`
- [x] Create global exception filter for consistent error responses
- [x] Create Zod schemas for request validation (replace class-validator DTOs)
- [x] Use `createZodDto()` from `nestjs-zod` to generate DTO classes from Zod schemas
- [x] Handle database errors (connection, query failures)
- [x] Add proper HTTP status codes (200, 400, 404, 500)
- [x] Create error response schema with standard format

### API Documentation

- [x] Add Swagger/OpenAPI decorators to endpoints
- [x] Document request/response schemas
- [x] Document query parameters and validation rules
- [x] Swagger available at http://localhost:3333/docs

## Data Integration

### External API Services Setup
- [x] Create `apps/api/src/integrations/` directory (refactored from `services/external/`)
- [x] Create `polymarket.service.ts` for Polymarket integration
- [x] Create `kalshi.service.ts` for Kalshi integration
- [x] Create `market-aggregator.service.ts` to combine data from both platforms
- [x] Install HTTP client library (`@nestjs/axios`)

### Polymarket API Integration
- [x] Review Polymarket API documentation (https://docs.polymarket.com/quickstart/overview)
- [x] Identify required endpoints:
  - Markets list endpoint
  - Market detail endpoint
  - Historical price data endpoint
- [x] Create `PolymarketService` class
  - Method: `fetchMarkets()` - get all active markets
  - Method: `fetchMarketById(id)` - get market details
  - Method: `fetchPriceHistory(id)` - get historical data
- [x] Implement HTTP requests with proper headers
- [x] Map Polymarket response to internal data structure
  - Transform market data to match `markets` table schema
  - Transform contract data to match `contracts` table schema
  - Transform price data to match `prices` table schema
- [x] Add error handling for API failures
  - Handle rate limiting (429 errors)
  - Handle network timeouts
  - Handle invalid responses
- [x] Add request caching to avoid excessive API calls (5 min TTL)
- [ ] Test Polymarket integration
  - Test fetching markets list
  - Test fetching individual market
  - Test data transformation accuracy

### Kalshi API Integration
- [x] Review Kalshi API documentation (https://docs.kalshi.com/welcome)
- [x] Check authentication requirements (API keys, OAuth)
  - **Updated**: Now using unauthenticated elections API (https://api.elections.kalshi.com/trade-api/v2)
  - See: https://docs.kalshi.com/getting_started/quick_start_market_data
- [x] Identify required endpoints:
  - Markets/events list endpoint
  - Market detail endpoint
  - Historical price data endpoint
- [x] Create `KalshiService` class
  - Method: `fetchMarkets()` - get all active markets
  - Method: `fetchMarketById(id)` - get market details
  - Method: `fetchPriceHistory(id)` - get historical data
- [x] ~~Implement authentication flow (Bearer token)~~ - No longer needed (unauthenticated API)
- [x] Implement HTTP requests with proper headers
- [x] Map Kalshi response to internal data structure
  - Transform market data to match `markets` table schema
  - Transform contract data to match `contracts` table schema
  - Transform price data to match `prices` table schema
- [x] Add error handling for API failures
  - Handle rate limiting
  - ~~Handle authentication errors~~ - No longer needed
  - Handle network timeouts
- [x] Add request caching (5 min TTL)
- [ ] Test Kalshi integration
  - ~~Test authentication flow~~ - No longer needed
  - Test fetching markets list
  - Test fetching individual market
  - Test data transformation accuracy

### Data Aggregation & Sync
- [x] Create `MarketAggregatorService` to unify data from both platforms
  - Method: `syncAllMarkets()` - fetch and store data from both APIs
  - Method: `syncMarket(id)` - sync specific market
  - Method: `syncPriceHistory()` - update historical data
- [x] Implement data normalization
  - Standardize market categories across platforms
  - Normalize price formats (decimals, percentages)
  - Unify timestamp formats
- [x] Store fetched data in database using Drizzle ORM
  - Upsert markets (insert or update)
  - Upsert contracts
  - Insert price history records
- [x] Implement sync scheduling
  - Create scheduled task for periodic sync (OnModuleInit)
  - Configure sync interval (5 minutes)
- [x] Add logging for sync operations
  - Log successful syncs
  - Log failures and retries
  - Track sync duration and data volumes
- [x] Create sync controller with manual trigger endpoints
  - POST /sync/all - sync all markets
  - POST /sync/market - sync specific market
  - POST /sync/price-history - sync price history
  - GET /sync/status - get sync status
  - POST /sync/schedule/start - start scheduled sync
  - POST /sync/schedule/stop - stop scheduled sync

### Error Handling & Resilience
- [ ] Implement retry logic with exponential backoff
- [ ] Add circuit breaker pattern for failing APIs
- [x] Create fallback mechanisms (use cached data if API is down)
- [ ] Set up monitoring/alerts for integration failures
- [x] Handle partial failures (one platform down, other working) - uses `Promise.allSettled`

### Testing & Validation
- [ ] Create integration tests for Polymarket service
- [ ] Create integration tests for Kalshi service
- [ ] Test aggregator with mock API responses
- [ ] Test data transformation and normalization
- [ ] Verify database persistence after sync
- [ ] Test error scenarios (API down, rate limits, etc.)

## Frontend Pages (Mobile-First)

### Figma Design Extraction (Using Figma MCP)

**Figma Design URL**: <https://www.figma.com/design/OI9tVE899RnmzgbVz2QY3Q/predify?node-id=0-1>

**Note**: The Figma design is built on top of **shadcn/ui** component library. Use shadcn/ui components as the base and customize them with extracted Figma design tokens (colors, typography, spacing).

Use Figma MCP tools to extract design tokens, styles, and component specifications directly from the Figma desktop app.

#### Design Context & Screenshots

- [ ] Use `mcp__figma__get_design_context` to extract UI code and specifications for each page/component
  - Extract Market Index page design (node-id from Figma URL)
  - Extract Market Detail page design
  - Extract shared component designs (cards, buttons, badges)
- [ ] Use `mcp__figma__get_screenshot` to capture visual references for implementation
  - Capture mobile layouts (320px-768px)
  - Capture tablet layouts (768px-1024px)
  - Capture desktop layouts (1024px+)

#### Design Variables & Tokens

- [x] Use `mcp__figma__get_variable_defs` to extract design system variables
  - Extract color tokens (primary, secondary, accent, semantic colors)
  - Extract spacing tokens (margins, padding, gaps)
  - Extract typography tokens (font sizes, weights, line heights)
  - Extract border radius values
  - Extract shadow definitions
- [x] Map Figma variables to Tailwind CSS configuration
  - Update `tailwind.config.js` with extracted color palette
  - Add custom spacing values if needed
  - Configure typography scale

#### Component Metadata

- [ ] Use `mcp__figma__get_metadata` to understand component structure
  - Get layer hierarchy for complex components
  - Identify component variants and states
  - Extract position and size information for responsive breakpoints

#### Design System Rules

- [ ] Use `mcp__figma__create_design_system_rules` to generate design system documentation
  - Document component usage patterns
  - Define spacing and layout rules
  - Establish color usage guidelines

#### Implementation Workflow

1. **Before building each component**:
   - Get design context with `get_design_context` for the specific node
   - Get screenshot for visual reference
   - Extract relevant variables with `get_variable_defs`
2. **During implementation**:
   - Reference extracted styles for accurate CSS values
   - Match spacing, colors, and typography exactly
3. **After implementation**:
   - Compare with Figma screenshot for pixel-perfect accuracy

### Project Setup & Dependencies

- [x] Verify Next.js App Router setup in `apps/web/`
- [x] Verify shadcn/ui components installed
- [x] Verify Tailwind CSS configured with mobile-first breakpoints
- [x] Install TanStack Query (React Query) for data fetching
- [x] Install Zustand for state management
- [x] Install Recharts for chart visualization
- [x] Verify Lucide React for icons
- [x] Validate `NEXT_PUBLIC_API_URL` environment variable at build time

### TanStack Query & API Client Setup

- [x] Create `apps/web/src/lib/query-client.ts`
  - Configure QueryClient with default options (staleTime, cacheTime, retry)
- [x] Create `apps/web/src/providers/query-provider.tsx`
  - Wrap app with QueryClientProvider
- [x] Update `apps/web/src/app/layout.tsx` to include QueryProvider
- [x] Create `apps/web/src/lib/api.ts`
  - Configure API base URL from `NEXT_PUBLIC_API_URL`
  - Create typed fetch wrapper with error handling
  - Handle common error responses (400, 404, 500)

### Type Definitions

- [x] Create/verify `packages/types/src/lib/market.ts`
  - `Market` interface (id, name, platform, category, status, metadata)
  - `Contract` interface (id, marketId, question, outcome, currentPrice, volume)
  - `PriceHistory` interface (timestamp, price, volume)
- [x] Create `packages/types/src/lib/api.ts`
  - `ApiResponse<T>` generic wrapper
  - `PaginatedResponse<T>` for list endpoints
  - `ApiError` interface for error responses
- [x] Export types from `packages/types/src/index.ts`

### Shared Components & Layout (shadcn/ui Base)

The Figma design is built on shadcn/ui. Install base components first, then customize with Figma design tokens.

#### shadcn/ui Setup

- [x] Initialize shadcn/ui: `bunx shadcn@latest init`
- [x] Add required components using CLI:
  - `bunx shadcn@latest add card`
  - `bunx shadcn@latest add badge`
  - `bunx shadcn@latest add skeleton`
  - `bunx shadcn@latest add button`
  - `bunx shadcn@latest add input`
  - `bunx shadcn@latest add select`
  - `bunx shadcn@latest add dropdown-menu`
  - `bunx shadcn@latest add sheet` (for mobile navigation)
- [ ] Customize shadcn/ui theme in `components.json` to match Figma tokens

#### Custom Layout Components

- [x] Create `apps/web/src/components/layout/` directory
- [x] Create `Header.tsx` component (mobile-first, using shadcn/ui Sheet for mobile menu)
  - Logo/brand
  - Navigation menu (hamburger on mobile)
  - Search functionality (optional Phase 1)
- [x] Create `Footer.tsx` component
- [ ] Create `Layout.tsx` wrapper component
- [ ] Create `apps/web/src/components/ui/ErrorState.tsx`
  - Display error message with retry button (use shadcn/ui Button)
  - Mobile-friendly layout
- [ ] Create `apps/web/src/components/ui/EmptyState.tsx`
  - Display when no data available
  - Helpful message and optional action

### Routing & Navigation

- [x] Create `apps/web/src/app/page.tsx` with redirect to `/markets`
  - Use `redirect()` from `next/navigation`
- [x] Create `apps/web/src/app/not-found.tsx` for 404 page
  - Mobile-friendly design
  - Link back to markets page

### Market Index Page - /markets

**Figma Design**: <https://www.figma.com/design/OI9tVE899RnmzgbVz2QY3Q/predify?node-id=23-4119&m=dev>

- [x] Create `apps/web/src/app/markets/page.tsx` (placeholder)
- [ ] Add SEO meta tags using Next.js Metadata API
  - Title, description, Open Graph tags
- [x] Implement responsive layout (mobile-first: 320px-768px)
  - Single column on mobile
  - 2 columns on tablet (768px+)
  - 3 columns on desktop (1024px+)
  - Max-width 1280px container for desktop

#### Data Fetching & State

- [x] Create `apps/web/src/hooks/useMarkets.ts` hook
  - Use TanStack Query to fetch from `/api/markets`
  - Implement pagination logic
  - Handle loading and error states
- [x] Create `apps/web/src/stores/filter-store.ts` (Zustand store)
  - Platform filter (all/polymarket/kalshi)
  - Category filter
  - Sort options (volume, activity, date)
  - Persist filter state in URL query params (optional)

#### UI Components

- [x] Create `MarketCard.tsx` component
  - Market title/question (truncated on mobile)
  - Current price/probability display
  - Volume indicator
  - Platform badge (Polymarket/Kalshi)
  - Category badge
  - Tap/click to navigate to detail
- [x] Create `MarketFilters.tsx` component (mobile-optimized)
  - Platform filter buttons/chips
  - Category dropdown/sheet on mobile
  - Sort dropdown
  - Responsive layout for desktop (600px search, side-by-side filters)
- [x] Create `MarketList.tsx` container component
  - Render market cards in grid
  - Handle empty states
  - Show loading skeletons
- [x] Create `MarketTable.tsx` component for desktop view
  - Columns: Market, Source, Volume, Open Interest, Ends, Tags, Description
  - Responsive column visibility (Open Interest on xl, Description on 2xl)
  - Sortable columns
- [x] Create `StatsCard.tsx` component
  - Total value display
  - Platform breakdown with progress bars
  - Responsive padding and typography

#### Mobile-First Styling

- [ ] Implement touch-friendly tap targets (min 44x44px)
- [ ] Add proper spacing for mobile readability
- [ ] Use responsive typography (text-sm on mobile, text-base on desktop)
- [ ] Test on mobile viewport (320px, 375px, 414px)
- [ ] Test on tablet viewport (768px, 1024px)
- [ ] Optimize for thumb navigation zones

#### Functionality

- [x] Implement infinite scroll or pagination
  - Pagination component with page numbers
  - Results count display
- [ ] Add pull-to-refresh on mobile (optional)
- [ ] Add filter chips to show active filters
- [x] Add loading states with skeletons
- [x] Add error boundary for failed requests
- [x] Test with empty state (no markets)

### Market Detail Page - /markets/[id]

- [ ] Create `apps/web/src/app/markets/[id]/page.tsx`
- [ ] Create `apps/web/src/app/markets/[id]/not-found.tsx` for invalid market IDs
- [ ] Add dynamic SEO meta tags using `generateMetadata` function
  - Market title as page title
  - Market description for meta description
  - Open Graph tags for social sharing
- [ ] Implement mobile-first layout
  - Stacked sections on mobile
  - Sidebar layout on desktop (optional Phase 1)

#### Data Fetching

- [ ] Create `apps/web/src/hooks/useMarket.ts` hook
  - Fetch from `/api/markets/:id`
  - Handle loading and error states
  - Trigger `notFound()` for 404 responses
- [ ] Create `apps/web/src/hooks/useMarketHistory.ts` hook
  - Fetch from `/api/markets/:id/history`
  - Support different time ranges (24h, 7d, 30d)

#### UI Components - Market Header

- [ ] Create `MarketHeader.tsx` component
  - Back button (mobile)
  - Market question/title (multi-line on mobile)
  - Platform and category badges
  - Share button (optional)

#### UI Components - Price Display

- [ ] Create `PriceCard.tsx` component
  - Current probability/price (large, prominent)
  - Price change indicator (+/- with color)
  - Volume display
  - Liquidity display

#### UI Components - Chart

- [ ] Create `PriceChart.tsx` component using Recharts
  - Responsive chart sizing (full-width on mobile)
  - Time range selector (24h, 7d, 30d, All)
  - Touch-friendly chart interactions
  - Tooltips on hover/touch
  - Loading skeleton
- [ ] Implement chart data transformation
  - Format timestamps for x-axis
  - Format prices/probabilities for y-axis
  - Handle empty data states

#### UI Components - Market Info

- [ ] Create `MarketInfo.tsx` component
  - Market description (expandable on mobile)
  - Resolution criteria
  - End date/deadline
  - Trading volume stats
  - Platform link (external)

#### Mobile-First Styling

- [ ] Implement swipeable tabs for different sections (optional)
- [ ] Use collapsible sections to save space on mobile
- [ ] Ensure chart is scrollable/zoomable on mobile
- [ ] Test touch interactions (tap, swipe, pinch)
- [ ] Optimize chart performance on mobile devices

#### Functionality

- [ ] Implement time range selector for chart
- [ ] Add refresh button to reload data
- [ ] Handle 404 for invalid market IDs (use not-found.tsx)
- [ ] Test with various market data scenarios

### Shared Utilities

- [x] Create `apps/web/src/utils/format.ts`
  - `formatPrice()` - format prices/probabilities
  - `formatVolume()` - format large numbers (1K, 1M)
  - `formatDate()` - format timestamps
  - `formatPercentageChange()` - format +/- changes
- [x] Move API utilities to `apps/web/src/lib/api.ts` (created in setup section)
  - Error handling utilities
  - Request/response interceptors (if needed)

### Testing & Optimization

- [ ] Test on real mobile devices (iOS and Android)
- [ ] Test on various screen sizes (320px to 1920px)
- [ ] Verify touch targets meet accessibility guidelines
- [ ] Test with slow 3G network (throttling)
- [ ] Optimize images and assets for mobile
- [ ] Test loading states and error states
- [ ] Verify keyboard navigation works (accessibility)
- [ ] Test with screen readers (basic accessibility)

## Database

### Schema Setup
- [x] Create `apps/api/src/database/schema.ts` file
- [x] Define `markets` table schema
  - Fields: id, name, platform (polymarket/kalshi), category, status, metadata
  - Indexes: platform, category, status
- [x] Define `contracts` table schema
  - Fields: id, market_id, question, outcome, current_price, volume, liquidity
  - Foreign key: market_id → markets.id
  - Indexes: market_id, platform
- [x] Define `prices` table schema (for historical data)
  - Fields: id, contract_id, price, timestamp
  - Foreign key: contract_id → contracts.id
  - Indexes: contract_id, timestamp
- [x] Define `events` table schema
  - Fields: id, market_id, type, data, timestamp
  - Foreign key: market_id → markets.id
  - Indexes: market_id, type, timestamp

### Migrations
- [ ] Generate initial migration with `bun drizzle:generate`
- [ ] Review generated migration files
- [x] Push schema to database with `bun drizzle:push`
- [x] Verify tables created in PostgreSQL

### Seeding
- [ ] Create seed script in `apps/api/src/seed/` directory
- [ ] Add sample Polymarket data (5-10 markets)
- [ ] Add sample Kalshi data (5-10 markets)
- [ ] Add sample historical price data
- [ ] Run seed with `bun db:seed`
- [ ] Verify seeded data in database

## Setup & Configuration

### Prerequisites
- [x] Verify Bun 1.0+ installed (`bun --version`)
- [x] Verify PostgreSQL 15+ installed and running
- [x] Create PostgreSQL database: `predify`
- [x] Create database user with appropriate permissions

### Project Installation
- [x] Clone repository
- [x] Run `bun install` to install all dependencies
- [x] Verify Nx workspace setup (`bun nx --version`)

### Environment Variables - API (apps/api/.env)

- [x] Copy `apps/api/.env.example` to `apps/api/.env`
- [x] Set `DATABASE_URL=postgresql://user:password@localhost:5432/predify`
- [x] Set `POLYMARKET_API_URL=https://gamma-api.polymarket.com`
- [x] Set `KALSHI_API_URL=https://api.elections.kalshi.com/trade-api/v2` (unauthenticated API)
- [x] ~~Add API keys if required~~ - Kalshi API key no longer needed (using unauthenticated endpoint)
- [x] Set `PORT=3333` for API server

### Environment Variables - Web (apps/web/.env)

- [x] Copy `apps/web/.env.example` to `apps/web/.env`
- [x] Set `NEXT_PUBLIC_API_URL=http://localhost:3333`

### Database Connection

- [x] Test database connection from API
- [x] Verify Drizzle ORM configuration in `apps/api/`
- [ ] Run `bun drizzle:studio` to verify Drizzle setup

### API Integration Testing

- [ ] Create test script to fetch from Polymarket API
- [ ] Verify Polymarket API response structure
- [ ] Create test script to fetch from Kalshi API
- [ ] Verify Kalshi API response structure
- [x] Document any API authentication requirements
  - Polymarket: No authentication required
  - Kalshi: No authentication required (using elections API endpoint)
- [ ] Test error handling for failed API calls

### Development Server Testing

- [ ] Start API server with `bun dev:api`
- [ ] Verify API running on <http://localhost:3333>
- [ ] Start web server with `bun dev:web`
- [ ] Verify web running on <http://localhost:3000>
- [ ] Test API connection from web frontend
