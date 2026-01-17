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

- [ ] Verify `markets` table schema
- [ ] Verify `contracts` table schema
- [ ] Verify `prices` table schema (for historical data)
- [ ] Verify `events` table schema
- [ ] Seed database with initial data

## Setup & Configuration

- [ ] Configure environment variables (API URLs)
- [ ] Test Polymarket API connection
- [ ] Test Kalshi API connection
