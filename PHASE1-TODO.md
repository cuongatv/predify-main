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
