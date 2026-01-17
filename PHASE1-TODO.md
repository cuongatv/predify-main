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

- [ ] Market index page (listing all markets)
- [ ] Contract detail page (individual contract view with charts)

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
