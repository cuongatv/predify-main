# Phase 1: Market Feature - Todo List

## Backend API Endpoints

- [ ] `GET /api/markets` - List all markets with aggregated data
- [ ] `GET /api/markets/:id` - Contract detail with full metadata
- [ ] `GET /api/markets/:id/history` - Historical data for charts

## Data Integration

- [ ] Integrate Polymarket API (https://docs.polymarket.com/quickstart/overview)
- [ ] Integrate Kalshi API (https://docs.kalshi.com/welcome)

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

- [ ] Configure environment variables (API URLs)
- [ ] Test Polymarket API connection
- [ ] Test Kalshi API connection
