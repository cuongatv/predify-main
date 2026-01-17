# Phase 1: Market Feature - Todo List

## Backend API Endpoints

### Module Setup
- [ ] Create `apps/api/src/modules/markets/` directory
- [ ] Create `markets.module.ts` (NestJS module)
- [ ] Create `markets.controller.ts` (handles HTTP requests)
- [ ] Create `markets.service.ts` (business logic)
- [ ] Register markets module in `apps/api/src/app.module.ts`

### DTOs (Data Transfer Objects)
- [ ] Create `apps/api/src/dto/markets/` directory
- [ ] Create `list-markets.dto.ts` (query params for filtering/pagination)
  - Fields: platform, category, status, limit, offset, sort
- [ ] Create `market-detail.dto.ts` (response for single market)
- [ ] Create `market-history.dto.ts` (query params and response)
  - Fields: startDate, endDate, interval (1h, 1d, 1w)

### GET /api/markets - List All Markets
- [ ] Create service method `findAll()` in `markets.service.ts`
  - Query markets table with Drizzle ORM
  - Apply filters: platform, category, status
  - Aggregate contract data (count, total volume)
  - Implement pagination (limit/offset)
  - Implement sorting (by volume, activity, created date)
- [ ] Create controller endpoint `@Get()` in `markets.controller.ts`
  - Accept query parameters via DTO
  - Call service method
  - Return formatted response
- [ ] Add input validation using class-validator
- [ ] Test endpoint with Postman/curl
  - Test without filters (all markets)
  - Test with platform filter (polymarket/kalshi)
  - Test with pagination
  - Test with sorting

### GET /api/markets/:id - Market Detail
- [ ] Create service method `findOne(id)` in `markets.service.ts`
  - Query market by ID
  - Join with contracts table
  - Include current prices, volume, liquidity
  - Include market metadata and statistics
- [ ] Create controller endpoint `@Get(':id')` in `markets.controller.ts`
  - Accept ID parameter
  - Call service method
  - Handle 404 if market not found
- [ ] Add ID validation (UUID format)
- [ ] Test endpoint
  - Test with valid market ID
  - Test with invalid ID (404 error)
  - Verify all contract data included

### GET /api/markets/:id/history - Historical Data
- [ ] Create service method `getHistory(id, params)` in `markets.service.ts`
  - Query prices table filtered by contract_id
  - Filter by date range (startDate, endDate)
  - Aggregate data by interval (1h, 1d, 1w)
  - Return time-series data for charts
- [ ] Create controller endpoint `@Get(':id/history')` in `markets.controller.ts`
  - Accept ID and query parameters
  - Call service method
  - Handle 404 if market not found
- [ ] Add date validation and interval validation
- [ ] Test endpoint
  - Test with different date ranges
  - Test with different intervals
  - Verify chart-ready data format

### Error Handling & Validation
- [ ] Create global exception filter for consistent error responses
- [ ] Add validation pipe to transform and validate DTOs
- [ ] Handle database errors (connection, query failures)
- [ ] Add proper HTTP status codes (200, 400, 404, 500)
- [ ] Create error response DTO with standard format

### API Documentation
- [ ] Add Swagger/OpenAPI decorators to endpoints
- [ ] Document request/response schemas
- [ ] Document query parameters and validation rules
- [ ] Add example requests and responses

## Data Integration

### External API Services Setup
- [ ] Create `apps/api/src/services/external/` directory
- [ ] Create `polymarket.service.ts` for Polymarket integration
- [ ] Create `kalshi.service.ts` for Kalshi integration
- [ ] Create `market-aggregator.service.ts` to combine data from both platforms
- [ ] Install HTTP client library (axios or native fetch)

### Polymarket API Integration
- [ ] Review Polymarket API documentation (https://docs.polymarket.com/quickstart/overview)
- [ ] Identify required endpoints:
  - Markets list endpoint
  - Market detail endpoint
  - Historical price data endpoint
- [ ] Create `PolymarketService` class
  - Method: `fetchMarkets()` - get all active markets
  - Method: `fetchMarketById(id)` - get market details
  - Method: `fetchPriceHistory(id)` - get historical data
- [ ] Implement HTTP requests with proper headers
- [ ] Map Polymarket response to internal data structure
  - Transform market data to match `markets` table schema
  - Transform contract data to match `contracts` table schema
  - Transform price data to match `prices` table schema
- [ ] Add error handling for API failures
  - Handle rate limiting (429 errors)
  - Handle network timeouts
  - Handle invalid responses
- [ ] Add request caching to avoid excessive API calls
- [ ] Test Polymarket integration
  - Test fetching markets list
  - Test fetching individual market
  - Test data transformation accuracy

### Kalshi API Integration
- [ ] Review Kalshi API documentation (https://docs.kalshi.com/welcome)
- [ ] Check authentication requirements (API keys, OAuth)
- [ ] Identify required endpoints:
  - Markets/events list endpoint
  - Market detail endpoint
  - Historical price data endpoint
- [ ] Create `KalshiService` class
  - Method: `fetchMarkets()` - get all active markets
  - Method: `fetchMarketById(id)` - get market details
  - Method: `fetchPriceHistory(id)` - get historical data
- [ ] Implement authentication flow (if required)
- [ ] Implement HTTP requests with proper headers and auth
- [ ] Map Kalshi response to internal data structure
  - Transform market data to match `markets` table schema
  - Transform contract data to match `contracts` table schema
  - Transform price data to match `prices` table schema
- [ ] Add error handling for API failures
  - Handle rate limiting
  - Handle authentication errors
  - Handle network timeouts
- [ ] Add request caching
- [ ] Test Kalshi integration
  - Test authentication flow
  - Test fetching markets list
  - Test fetching individual market
  - Test data transformation accuracy

### Data Aggregation & Sync
- [ ] Create `MarketAggregatorService` to unify data from both platforms
  - Method: `syncAllMarkets()` - fetch and store data from both APIs
  - Method: `syncMarket(id)` - sync specific market
  - Method: `syncPriceHistory()` - update historical data
- [ ] Implement data normalization
  - Standardize market categories across platforms
  - Normalize price formats (decimals, percentages)
  - Unify timestamp formats
- [ ] Store fetched data in database using Drizzle ORM
  - Upsert markets (insert or update)
  - Upsert contracts
  - Insert price history records
- [ ] Implement sync scheduling
  - Create cron job or scheduled task for periodic sync
  - Configure sync interval (e.g., every 5 minutes)
- [ ] Add logging for sync operations
  - Log successful syncs
  - Log failures and retries
  - Track sync duration and data volumes

### Error Handling & Resilience
- [ ] Implement retry logic with exponential backoff
- [ ] Add circuit breaker pattern for failing APIs
- [ ] Create fallback mechanisms (use cached data if API is down)
- [ ] Set up monitoring/alerts for integration failures
- [ ] Handle partial failures (one platform down, other working)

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

- [ ] Use `mcp__figma__get_variable_defs` to extract design system variables
  - Extract color tokens (primary, secondary, accent, semantic colors)
  - Extract spacing tokens (margins, padding, gaps)
  - Extract typography tokens (font sizes, weights, line heights)
  - Extract border radius values
  - Extract shadow definitions
- [ ] Map Figma variables to Tailwind CSS configuration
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

- [ ] Verify Next.js App Router setup in `apps/web/`
- [ ] Verify shadcn/ui components installed
- [ ] Verify Tailwind CSS configured with mobile-first breakpoints
- [ ] Install TanStack Query (React Query) for data fetching
- [ ] Install Zustand for state management
- [ ] Install Recharts for chart visualization
- [ ] Verify Lucide React for icons
- [ ] Validate `NEXT_PUBLIC_API_URL` environment variable at build time

### TanStack Query & API Client Setup

- [ ] Create `apps/web/src/lib/query-client.ts`
  - Configure QueryClient with default options (staleTime, cacheTime, retry)
- [ ] Create `apps/web/src/providers/query-provider.tsx`
  - Wrap app with QueryClientProvider
- [ ] Update `apps/web/src/app/layout.tsx` to include QueryProvider
- [ ] Create `apps/web/src/lib/api.ts`
  - Configure API base URL from `NEXT_PUBLIC_API_URL`
  - Create typed fetch wrapper with error handling
  - Handle common error responses (400, 404, 500)

### Type Definitions

- [ ] Create/verify `libs/types/src/market.ts`
  - `Market` interface (id, name, platform, category, status, metadata)
  - `Contract` interface (id, marketId, question, outcome, currentPrice, volume)
  - `PriceHistory` interface (timestamp, price, volume)
- [ ] Create `libs/types/src/api.ts`
  - `ApiResponse<T>` generic wrapper
  - `PaginatedResponse<T>` for list endpoints
  - `ApiError` interface for error responses
- [ ] Export types from `libs/types/src/index.ts`

### Shared Components & Layout

- [ ] Create `apps/web/src/components/layout/` directory
- [ ] Create `Header.tsx` component (mobile-first)
  - Logo/brand
  - Navigation menu (hamburger on mobile)
  - Search functionality (optional Phase 1)
- [ ] Create `Footer.tsx` component
- [ ] Create `Layout.tsx` wrapper component
- [ ] Add shadcn/ui components using CLI (not manual creation):
  - `bunx shadcn-ui@latest add card` for Card component
  - `bunx shadcn-ui@latest add badge` for Badge component
  - `bunx shadcn-ui@latest add skeleton` for Skeleton component
- [ ] Create `apps/web/src/components/ui/ErrorState.tsx`
  - Display error message with retry button
  - Mobile-friendly layout
- [ ] Create `apps/web/src/components/ui/EmptyState.tsx`
  - Display when no data available
  - Helpful message and optional action

### Routing & Navigation

- [ ] Create `apps/web/src/app/page.tsx` with redirect to `/markets`
  - Use `redirect()` from `next/navigation`
- [ ] Create `apps/web/src/app/not-found.tsx` for 404 page
  - Mobile-friendly design
  - Link back to markets page

### Market Index Page - /markets

- [ ] Create `apps/web/src/app/markets/page.tsx`
- [ ] Add SEO meta tags using Next.js Metadata API
  - Title, description, Open Graph tags
- [ ] Implement responsive layout (mobile-first: 320px-768px)
  - Single column on mobile
  - 2 columns on tablet (768px+)
  - 3 columns on desktop (1024px+)

#### Data Fetching & State

- [ ] Create `apps/web/src/hooks/useMarkets.ts` hook
  - Use TanStack Query to fetch from `/api/markets`
  - Implement pagination logic
  - Handle loading and error states
- [ ] Create `apps/web/src/stores/filterStore.ts` (Zustand store)
  - Platform filter (all/polymarket/kalshi)
  - Category filter
  - Sort options (volume, activity, date)
  - Persist filter state in URL query params (optional)

#### UI Components

- [ ] Create `MarketCard.tsx` component
  - Market title/question (truncated on mobile)
  - Current price/probability display
  - Volume indicator
  - Platform badge (Polymarket/Kalshi)
  - Category badge
  - Tap/click to navigate to detail
- [ ] Create `MarketFilters.tsx` component (mobile-optimized)
  - Platform filter buttons/chips
  - Category dropdown/sheet on mobile
  - Sort dropdown
- [ ] Create `MarketList.tsx` container component
  - Render market cards in grid
  - Handle empty states
  - Show loading skeletons

#### Mobile-First Styling

- [ ] Implement touch-friendly tap targets (min 44x44px)
- [ ] Add proper spacing for mobile readability
- [ ] Use responsive typography (text-sm on mobile, text-base on desktop)
- [ ] Test on mobile viewport (320px, 375px, 414px)
- [ ] Test on tablet viewport (768px, 1024px)
- [ ] Optimize for thumb navigation zones

#### Functionality

- [ ] Implement infinite scroll or pagination
- [ ] Add pull-to-refresh on mobile (optional)
- [ ] Add filter chips to show active filters
- [ ] Add loading states with skeletons
- [ ] Add error boundary for failed requests
- [ ] Test with empty state (no markets)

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

- [ ] Create `apps/web/src/utils/format.ts`
  - `formatPrice()` - format prices/probabilities
  - `formatVolume()` - format large numbers (1K, 1M)
  - `formatDate()` - format timestamps
  - `formatPercentageChange()` - format +/- changes
- [ ] Move API utilities to `apps/web/src/lib/api.ts` (created in setup section)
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
- [ ] Create `drizzle/schema.ts` file
- [ ] Define `markets` table schema
  - Fields: id, name, platform (polymarket/kalshi), category, status, metadata
  - Indexes: platform, category, status
- [ ] Define `contracts` table schema
  - Fields: id, market_id, question, outcome, current_price, volume, liquidity
  - Foreign key: market_id → markets.id
  - Indexes: market_id, platform
- [ ] Define `prices` table schema (for historical data)
  - Fields: id, contract_id, price, timestamp
  - Foreign key: contract_id → contracts.id
  - Indexes: contract_id, timestamp
- [ ] Define `events` table schema
  - Fields: id, market_id, type, data, timestamp
  - Foreign key: market_id → markets.id
  - Indexes: market_id, type, timestamp

### Migrations
- [ ] Generate initial migration with `bun drizzle:generate`
- [ ] Review generated migration files
- [ ] Push schema to database with `bun drizzle:push`
- [ ] Verify tables created in PostgreSQL

### Seeding
- [ ] Create seed script in `apps/api/src/seed/` directory
- [ ] Add sample Polymarket data (5-10 markets)
- [ ] Add sample Kalshi data (5-10 markets)
- [ ] Add sample historical price data
- [ ] Run seed with `bun db:seed`
- [ ] Verify seeded data in database

## Setup & Configuration

### Prerequisites
- [ ] Verify Bun 1.0+ installed (`bun --version`)
- [ ] Verify PostgreSQL 15+ installed and running
- [ ] Create PostgreSQL database: `predify`
- [ ] Create database user with appropriate permissions

### Project Installation
- [ ] Clone repository
- [ ] Run `bun install` to install all dependencies
- [ ] Verify Nx workspace setup (`bun nx --version`)

### Environment Variables - API (apps/api/.env)
- [ ] Copy `apps/api/.env.example` to `apps/api/.env`
- [ ] Set `DATABASE_URL=postgresql://user:password@localhost:5432/predify`
- [ ] Set `POLYMARKET_API_URL=https://gamma-api.polymarket.com`
- [ ] Set `KALSHI_API_URL=https://api.kalshi.com`
- [ ] Add API keys if required (check API documentation)
- [ ] Set `PORT=3333` for API server

### Environment Variables - Web (apps/web/.env)
- [ ] Copy `apps/web/.env.example` to `apps/web/.env`
- [ ] Set `NEXT_PUBLIC_API_URL=http://localhost:3333`

### Database Connection
- [ ] Test database connection from API
- [ ] Verify Drizzle ORM configuration in `apps/api/`
- [ ] Run `bun drizzle:studio` to verify Drizzle setup

### API Integration Testing
- [ ] Create test script to fetch from Polymarket API
- [ ] Verify Polymarket API response structure
- [ ] Create test script to fetch from Kalshi API
- [ ] Verify Kalshi API response structure
- [ ] Document any API authentication requirements
- [ ] Test error handling for failed API calls

### Development Server Testing
- [ ] Start API server with `bun dev:api`
- [ ] Verify API running on http://localhost:3333
- [ ] Start web server with `bun dev:web`
- [ ] Verify web running on http://localhost:3000
- [ ] Test API connection from web frontend
