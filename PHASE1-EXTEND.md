# Phase 1: Market Feature - Extension

Additional tasks to extend Phase 1 with improved data model and integrations.

---

## 1. Redefine Predify Data Model ✅

### Entity Hierarchy

```text
Series (Kalshi-only)
     │
MarketGroup (cross-platform linking)
     │
Event (Polymarket Event / Kalshi Event)
     │
Market (Polymarket Market / Kalshi Market)
     │
Contract (individual tradeable outcomes)
     │
Price (historical snapshots)
```

### Core Entities

#### `Series` (Kalshi-only)

| Predify Field | Kalshi Field | Description |
|---------------|--------------|-------------|
| `id` | - | UUID primary key |
| `ticker` | `series_ticker` | Unique series identifier |
| `name` | `title` | Series name |
| `description` | - | Optional description |
| `category` | `category` | Category classification |

**Relationships**: Series 1:N Events (Kalshi only)

---

#### `Event`

| Predify Field | Polymarket Field | Kalshi Field | Description |
|---------------|------------------|--------------|-------------|
| `id` | - | - | UUID primary key |
| `platform` | - | - | 'polymarket' \| 'kalshi' |
| `externalId` | `id` | `event_ticker` | Platform's event ID |
| `seriesId` | - | FK to series | Kalshi series reference |
| `name` | `title` | `title` | Event name/question |
| `description` | `description` | `sub_title` | Event description |
| `category` | `tags[0].label` | `category` | Primary category |
| `status` | `active`/`closed` | derived from markets | active/closed/resolved |
| `startDate` | - | - | Event start time |
| `endDate` | `end_date_iso` | `strike_date` | Event end/resolution time |
| `slug` | `slug` | - | Polymarket URL slug |
| `eventTicker` | - | `event_ticker` | Kalshi event ticker |
| `seriesTicker` | - | `series_ticker` | Kalshi series ticker |
| `mutuallyExclusive` | - | `mutually_exclusive` | Kalshi: outcomes are mutually exclusive |
| `marketGroupId` | - | - | FK to market_groups for cross-platform linking |
| `metadata` | remaining fields | remaining fields | JSONB for platform-specific data |

**Relationships**:

- Series 1:N Events (Kalshi only)
- Event 1:N Markets
- MarketGroup 1:N Events (cross-platform)

---

#### `Market`

| Predify Field | Polymarket Field | Kalshi Field | Description |
|---------------|------------------|--------------|-------------|
| `id` | - | - | UUID primary key |
| `eventId` | - | - | FK to events (required) |
| `platform` | - | - | 'polymarket' \| 'kalshi' |
| `externalId` | `condition_id` | `ticker` | Platform's market ID |
| `name` | `question` | `title` | Market question |
| `description` | `description` | `subtitle` | Market description |
| `question` | `question` | `title` | The question being asked |
| `status` | `active`/`closed` | `status` | active/closed/resolved |
| `openTime` | - | `open_time` | Market open time |
| `closeTime` | `end_date_iso` | `close_time` | Market close time |
| `expirationTime` | - | `expected_expiration_time` | Expected resolution |
| `resolutionSource` | `resolution_source` | - | How market resolves |
| `resolvedAt` | - | - | When market resolved |
| `result` | - | `result` | 'yes'/'no'/null |
| `conditionId` | `condition_id` | - | Polymarket condition ID |
| `marketSlug` | `market_slug` | - | Polymarket market slug |
| `ticker` | - | `ticker` | Kalshi market ticker |
| `marketType` | - | `market_type` | Kalshi market type |
| `totalVolume` | `volume` | `volume` | Aggregated volume |
| `totalLiquidity` | `liquidity` | `liquidity` | Aggregated liquidity |
| `tags` | `tags` | - | Category tags array |
| `metadata` | remaining fields | remaining fields | JSONB for platform-specific data |

**Relationships**:

- Event 1:N Markets
- Market 1:N Contracts

---

#### `Contract`

| Predify Field | Polymarket Field | Kalshi Field | Description |
|---------------|------------------|--------------|-------------|
| `id` | - | - | UUID primary key |
| `marketId` | - | - | FK to markets (required) |
| `platform` | - | - | 'polymarket' \| 'kalshi' |
| `externalId` | `tokens[i].token_id` | `ticker` + outcome | Unique contract ID |
| `name` | `tokens[i].outcome` | `title` | Contract name |
| `outcome` | `outcomes[i]` | 'Yes' / 'No' | Outcome label |
| `currentPrice` | `tokens[i].price` | midpoint(bid, ask) | Current probability |
| `bidPrice` | - | `yes_bid` / `no_bid` | Kalshi bid price |
| `askPrice` | - | `yes_ask` / `no_ask` | Kalshi ask price |
| `volume` | `volume` (per token) | `volume` | Contract volume |
| `liquidity` | `liquidity` | `liquidity` | Contract liquidity |
| `tokenId` | `tokens[i].token_id` | - | Polymarket token ID |
| `clobTokenId` | `clob_token_ids[i]` | - | Polymarket CLOB token |
| `isWinner` | `tokens[i].winner` | `result` == outcome | Resolution winner |
| `metadata` | remaining fields | remaining fields | JSONB for platform-specific data |

**Relationships**:

- Market 1:N Contracts
- Contract 1:N Prices

**Note**: Both platforms create contracts for each outcome:

- Polymarket: One contract per `outcomes[]` entry (Yes, No, or multiple choices)
- Kalshi: Two contracts per market (Yes outcome, No outcome)

---

#### `Price`

| Predify Field | Polymarket Field | Kalshi Field | Description |
|---------------|------------------|--------------|-------------|
| `id` | - | - | UUID primary key |
| `contractId` | - | - | FK to contracts (required) |
| `price` | price history | `yes_price` / `no_price` | Price at timestamp |
| `bidPrice` | - | bid at time | Bid price snapshot |
| `askPrice` | - | ask at time | Ask price snapshot |
| `volume` | volume | `volume` | Volume at timestamp |
| `timestamp` | timestamp | `ts` | Price timestamp |

**Relationships**: Contract 1:N Prices

---

#### `MarketGroup` (Cross-Platform Linking)

| Predify Field | Description |
|---------------|-------------|
| `id` | UUID primary key |
| `name` | Group name (e.g., "2024 US Presidential Election") |
| `description` | Group description |
| `category` | Category for filtering |
| `slug` | URL-friendly identifier |
| `matchConfidence` | Similarity score (0-1) if auto-matched |
| `isManualMatch` | Whether manually linked |

**Relationships**: MarketGroup 1:N Events (across platforms)

---

### Platform Data Flow

**Polymarket**:

```text
Polymarket Event    → Predify Event (platform='polymarket')
  └── Market        → Predify Market (eventId=event.id)
        └── Token   → Predify Contract (one per outcome)
```

**Kalshi**:

```text
Kalshi Series       → Predify Series
  └── Event         → Predify Event (platform='kalshi', seriesId=series.id)
        └── Market  → Predify Market (eventId=event.id)
              ├── YES → Predify Contract (outcome='Yes')
              └── NO  → Predify Contract (outcome='No')
```

---

### UI Display Strategy

**Primary Display Unit**: `MarketGroup` for cross-platform aggregated view, `Event` for standalone.

```text
MarketGroup: "2024 US Presidential Election Winner"
     │
     ├── Event A1 (platform='polymarket')
     │     └── Markets → Contracts (Trump, Biden, Harris...)
     │
     └── Event B1 (platform='kalshi')
           └── Markets → Contracts (Yes/No per candidate)
```

#### Market Index Page (`/markets`)

- Each row = one `MarketGroup` (combined view)
- Shows aggregated stats from all linked platforms (total volume, liquidity)
- Platform badges: "Polymarket + Kalshi" or platform icons
- Expanding row shows breakdown by platform with individual event details
- Events without a MarketGroup appear as standalone rows

#### Market Detail Page (`/markets/:id`)

When viewing a MarketGroup:

- **Header**: Combined question/title with platform badges
- **Platform Comparison**: Side-by-side prices from each platform
- **Contracts Grid**: Grouped by outcome, showing prices from each platform
- **Price Chart**: Overlay price histories from all platforms

---

### Tasks

**Database Schema**:

- [x] Review current database schema in `drizzle/schema.ts`
- [x] Create `series` table (Kalshi-only grouping)
- [x] Create `events` table with all fields from spec above
- [x] Create `market_groups` table for cross-platform linking
- [x] Rename existing `events` → `market_activity_events` (avoid collision)
- [x] Modify `markets` table:
  - Add `eventId` FK (required)
  - Add Polymarket fields: `conditionId`, `marketSlug`
  - Add Kalshi fields: `ticker`, `marketType`
  - Add `question`, `openTime`, `closeTime`, `expirationTime`, `result`
- [x] Modify `contracts` table:
  - Add `bidPrice`, `askPrice` for Kalshi order book
  - Add `tokenId`, `clobTokenId` for Polymarket
  - Add `isWinner` for resolution
- [x] Modify `prices` table:
  - Add `bidPrice`, `askPrice` columns
- [x] Add all foreign key relationships and indexes
- [x] Push schema changes with `bun drizzle:push`

**TypeScript Types**:

- [x] Create `Series` interface in `packages/types/src/lib/market.ts`
- [x] Create `Event` interface with platform-specific fields
- [x] Create `MarketGroup` interface
- [x] Update `Market` interface with new fields
- [x] Update `Contract` interface with bid/ask, tokenId fields
- [x] Update `Price` interface with bid/ask fields
- [x] Export all types from `packages/types/src/index.ts`

**Data Migration** (deferred until data exists):

- [ ] Create migration script for existing data
- [ ] Migrate existing markets → create corresponding events (1:1)
- [ ] Update market records with `eventId` references
- [ ] Create NO-outcome contracts for existing Kalshi markets

---

## 2. Refactor Polymarket Integration ✅

**API Documentation**:

- [Get Markets](https://docs.polymarket.com/developers/gamma-markets-api/get-markets)
- [Get Events](https://docs.polymarket.com/developers/gamma-markets-api/get-events)
- [Search Markets](https://docs.polymarket.com/developers/gamma-markets-api/get-public-search)

**Tasks**:

- [x] Review `apps/api/src/integrations/polymarket/polymarket.service.ts`
- [x] Update API client to use documented endpoints:
  - `GET /events` for event discovery (primary)
  - `GET /events/slug/{slug}` for single event lookup
  - `GET /markets` for market listing
  - `GET /markets/slug/{slug}` for single market lookup
- [x] Implement proper pagination using `limit` and `offset`
- [ ] Add tag-based filtering for category support (deferred)
- [x] Update response type definitions:
  - `PolymarketEvent` with `id`, `slug`, `title`, `tags`, `markets[]`
  - `PolymarketMarket` with `condition_id`, `question`, `outcomes`, `outcomePrices`
- [x] Update data transformation to new Predify model:
  - Polymarket Event → Predify `Event` (platform='polymarket')
  - Polymarket Market → Predify `Market` (with `eventId` FK)
  - Polymarket Token/Outcome → Predify `Contract` (one per outcome)
- [x] Store all Polymarket identifiers:
  - `externalId` = Event `id`
  - `slug` = Event `slug`
  - `conditionId` = Market `condition_id`
  - `tokenId` = Token `token_id`
  - `clobTokenId` = Market `clob_token_ids[i]`
- [x] Add comprehensive error handling for API responses
- [ ] Implement rate limiting compliance (deferred)

---

## 3. Refactor Kalshi Integration ✅

**API Documentation**:

- [OpenAPI Spec](https://docs.kalshi.com/openapi.yaml)
- [Get Events](https://docs.kalshi.com/api-reference/events/get-events)
- [Get Series List](https://docs.kalshi.com/api-reference/market/get-series-list)
- [Get Series](https://docs.kalshi.com/api-reference/market/get-series)
- [Get Markets](https://docs.kalshi.com/api-reference/market/get-markets)

**Tasks**:

- [x] Review `apps/api/src/integrations/kalshi/kalshi.service.ts`
- [x] Update API client to use documented endpoints:
  - `GET /series` for series listing
  - `GET /events` for event listing
  - `GET /markets` for market/ticker listing
  - Historical data endpoint for price history
- [x] Implement proper pagination (cursor-based if applicable)
- [x] Update response type definitions:
  - `KalshiSeries` with `series_ticker`, `title`, `category`
  - `KalshiEvent` with `event_ticker`, `series_ticker`, `title`, `mutually_exclusive`
  - `KalshiMarket` with `ticker`, `title`, `yes_bid`, `yes_ask`, `no_bid`, `no_ask`
- [x] Update data transformation to new Predify model:
  - Kalshi Series → Predify `Series`
  - Kalshi Event → Predify `Event` (platform='kalshi', with `seriesId` FK)
  - Kalshi Market → Predify `Market` (with `eventId` FK)
  - Create TWO contracts per market:
    - YES contract: `outcome='Yes'`, `bidPrice`=`yes_bid`, `askPrice`=`yes_ask`
    - NO contract: `outcome='No'`, `bidPrice`=`no_bid`, `askPrice`=`no_ask`
- [x] Store all Kalshi identifiers:
  - Series `ticker` = `series_ticker`
  - Event `externalId` = `event_ticker`
  - Event `seriesTicker` = `series_ticker`
  - Market `ticker` = market `ticker`
- [x] Add comprehensive error handling for API responses
- [ ] Implement rate limiting compliance (deferred)

---

## 4. Cross-Platform Event Similarity Detection ✅

**Goal**: Automatically detect similar events across Polymarket and Kalshi, link them via `MarketGroup`.

**Tasks**:

- [x] Define similarity criteria for Events:
  - Event name/title text similarity (fuzzy matching)
  - Category matching
  - End date proximity (within X days)
  - Outcome structure similarity (same candidates/options)
- [x] Research and select text similarity algorithm:
  - Levenshtein distance (via `fastest-levenshtein` library)
  - Jaccard similarity (custom implementation)
  - Combined weighted approach: 60% Levenshtein + 40% Jaccard
- [x] Create `EventMatcherService` in `apps/api/src/integrations/event-matcher/`
  - Method: `findSimilarEvents(eventId)` - find potential matches on other platforms
  - Method: `calculateSimilarity(eventA, eventB)` - compute similarity score (0-1)
  - Method: `createMarketGroup(eventIds[], confidence)` - create MarketGroup and link events
  - Method: `addEventToGroup(eventId, groupId)` - add event to existing group
  - Method: `removeEventFromGroup(eventId)` - unlink event from group
  - Method: `processNewEvent(eventId)` - auto-match single event
  - Method: `runBatchMatching()` - match all unlinked events
- [x] Implement matching workflow:
  - On sync completion, run batch matching on all unlinked events
  - If match found with confidence > threshold:
    - If matching event has MarketGroup → add to existing group
    - Else → create new MarketGroup for both events
  - Store `matchConfidence` in MarketGroup
- [x] Create admin endpoints for manual linking:
  - `POST /api/admin/market-groups` - create MarketGroup manually
  - `POST /api/admin/market-groups/:id/events` - add event to group
  - `DELETE /api/admin/market-groups/:id/events/:eventId` - remove event from group
  - `DELETE /api/admin/market-groups/:id` - delete MarketGroup
  - `POST /api/admin/market-groups/match/batch` - trigger batch matching
  - `GET /api/admin/market-groups/match/candidates/:eventId` - find match candidates
- [x] Add similarity threshold configuration:
  - `SIMILARITY_THRESHOLD` env var (default: 0.85)
  - `ENABLE_AUTO_MATCHING` env var (default: true)

**Similarity Scoring Algorithm**:

| Factor | Weight | Calculation |
|--------|--------|-------------|
| Name | 45% | Combined Levenshtein + Jaccard on event names |
| Category | 15% | Exact match = 1.0 with alias mapping |
| Date Proximity | 20% | 0 days = 1.0, 1-3 = 0.9, 4-7 = 0.7, 8-30 = 0.5, 31+ = 0.2 |
| Outcomes | 20% | Jaccard similarity on normalized contract outcomes |

---

## 5. Polling and Data Aggregation ✅

**Goal**: Fetch data from both platforms, transform to unified model, detect cross-platform matches.

**Tasks**:

- [x] Review current sync implementation in `market-aggregator.service.ts`
- [x] Implement robust polling mechanism:
  - Configurable polling intervals per platform (env vars: `POLYMARKET_SYNC_INTERVAL_MS`, `KALSHI_SYNC_INTERVAL_MS`)
  - Staggered polling to avoid simultaneous API calls (5s delay between platforms)
  - Error tracking per platform with `errorCount` and `lastError`
- [x] Update `MarketAggregatorService` for new model:
  - Method: `syncPolymarket()`:
    - Fetch Events via `GET /events`
    - Transform to Predify Events, Markets, Contracts
    - Upsert to database
  - Method: `syncKalshi()`:
    - Fetch Series via `GET /series`
    - Fetch Events via `GET /events`
    - Transform to Predify Series, Events, Markets, Contracts (YES + NO)
    - Upsert to database
  - Method: `detectAndLinkSimilarEvents()` (deferred to Section 4):
    - After sync, run EventMatcherService on new events
    - Create/update MarketGroups for matches
- [x] Add sync status tracking (in-memory):
  - `platform`, `lastSyncAt`, `lastSuccessAt`, `errorCount`, `lastError`
  - Methods: `getSyncStatus()`, `getPlatformSyncStatus()`, `getAllPlatformSyncStatus()`
- [x] Create sync management endpoints:
  - `GET /api/sync/status` - get overall sync status
  - `GET /api/sync/status/platforms` - get sync status for all platforms
  - `GET /api/sync/status/:platform` - get sync status for specific platform
  - `POST /api/sync/trigger/all` - trigger full sync
  - `POST /api/sync/trigger/polymarket` - trigger Polymarket sync
  - `POST /api/sync/trigger/kalshi` - trigger Kalshi sync
  - `POST /api/sync/trigger/event` - sync specific event
  - `POST /api/sync/trigger/price-history` - sync price history for contract
  - `POST /api/sync/schedule/start` - start scheduled sync
  - `POST /api/sync/schedule/stop` - stop scheduled sync

**Deferred**:

- [ ] Implement incremental sync (track last sync timestamp in database, use API params for updated data only)
- [ ] Persist sync status to database table (currently in-memory)

---

## 6. Update Market APIs ✅

**Goal**: Update APIs to return `MarketGroup`-based responses for cross-platform aggregated view.

### 6.1 Fix Broken Markets Service (Critical) ✅

The current `markets.service.ts` references columns that don't exist in the new schema.

- [x] Fix `findAll()` - joins with events table for category, status, endDate
- [x] Fix `findOne()` - includes event context, series, marketGroup, and all contract fields
- [x] Fix `getContracts()` - includes `bidPrice`, `askPrice`, `tokenId`, `clobTokenId`, `isWinner`, `outcome`
- [x] Fix `getHistory()` - includes `bidPrice`, `askPrice`, `outcome`, `contractName` in price data
- [x] Update sort column mapping for new schema (volume, endDate on events)

### 6.2 Update Existing Market Endpoints ✅

- [x] Update `GET /api/markets`:
  - Joins with events table for metadata (category, status, endDate)
  - Includes `event: { id, name, category, status, endDate, slug, eventTicker }`
  - Filtering uses events table where appropriate
  - Includes `platform`, `ticker`, `conditionId`, `marketSlug`
- [x] Update `GET /api/markets/:id`:
  - Includes parent Event details with `series` and `marketGroup`
  - Returns all new contract fields
- [x] Update `GET /api/markets/:id/contracts`:
  - Includes `bidPrice`, `askPrice` (Kalshi)
  - Includes `tokenId`, `clobTokenId` (Polymarket)
  - Includes `isWinner`, `outcome`, `externalId`
- [x] Update `GET /api/markets/:id/history`:
  - Includes `bidPrice`, `askPrice` in history points
  - Includes `contractId`, `contractName`, `outcome` per data point

### 6.3 Create Events Endpoints ✅

- [x] Create `EventsModule` with controller and service
- [x] `GET /api/events` - List all events:
  - Includes market count, aggregated volume/liquidity
  - Supports filtering: `platform`, `category`, `status`, `hasMarketGroup`
  - Supports sorting: `endDate`, `createdAt`, `name`
  - Pagination with `limit`, `offset`
- [x] `GET /api/events/:id` - Get single event:
  - Returns event with all markets and contracts
  - Includes MarketGroup info if linked
  - Includes Series info for Kalshi events
- [x] `GET /api/events/platform/:platform/external/:externalId` - Get by external ID

### 6.4 Create MarketGroups Endpoints ✅

- [x] Create `MarketGroupsModule` with controller and service
- [x] `GET /api/market-groups` - List all MarketGroups:
  - Includes linked events count per platform
  - Includes aggregated stats across all platforms
  - Supports filtering: `category`
  - Pagination with `limit`, `offset`
- [x] `GET /api/market-groups/:id` - Get MarketGroup detail:
  - Returns all linked Events with their Markets and Contracts
  - Platform comparison data (`outcomeComparison` with prices by outcome)
  - Aggregated statistics

### 6.5 Create Series Endpoints (Kalshi-only) ✅

- [x] Create `SeriesModule` with controller and service
- [x] `GET /api/series` - List all Kalshi series:
  - Includes event count per series
  - Supports filtering: `category`
- [x] `GET /api/series/:id` - Get series by ID
- [x] `GET /api/series/ticker/:ticker` - Get series by ticker with all events and contracts

### 6.6 Update DTOs and Documentation

- [x] Swagger documentation auto-generated via decorators
- [ ] Create formal Zod DTOs (optional - currently using inline types):
  - `EventResponseDto`, `EventListResponseDto`
  - `MarketResponseDto`, `ContractResponseDto`
  - `MarketGroupResponseDto`, `MarketGroupListResponseDto`
  - `SeriesResponseDto`, `PriceHistoryResponseDto`

**New API Endpoints Summary:**

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/events` | GET | List all events with filters |
| `/api/events/:id` | GET | Get event with markets/contracts |
| `/api/events/platform/:platform/external/:externalId` | GET | Get event by platform ID |
| `/api/market-groups` | GET | List all market groups |
| `/api/market-groups/:id` | GET | Get market group with cross-platform comparison |
| `/api/series` | GET | List all Kalshi series |
| `/api/series/:id` | GET | Get series by ID |
| `/api/series/ticker/:ticker` | GET | Get series by ticker with events |

---

## 7. Update Web Frontend

**Goal**: Update Next.js frontend to consume new API endpoints and display the unified data model with MarketGroups as the primary display entity.

### 7.1 Update API Client and Types ✅

- [x] Update API client in `apps/web/src/lib/api.ts` or create new client
- [x] Add new endpoint functions:
  - `fetchEvents(params)` - list events with filters
  - `fetchEvent(id)` - get event detail
  - `fetchMarketGroups(params)` - list market groups
  - `fetchMarketGroup(id)` - get market group detail
  - `fetchSeries(params)` - list Kalshi series
  - `fetchSeriesByTicker(ticker)` - get series detail
- [x] Update existing `fetchMarkets()` to handle new response shape (includes `event` object)
- [x] Import shared types from `@predify/types` package

### 7.2 Update Market Index Page (`/markets`) - Unified View ✅

**Primary Display**: MarketGroups as the unified cross-platform view.

- [x] Update to fetch MarketGroups from `/api/market-groups` endpoint
- [x] Each row = one MarketGroup (aggregated cross-platform view)
- [x] Display aggregated stats across all linked platforms:
  - `eventCount`, `marketCount`, `totalVolume`, `totalLiquidity`
- [x] Show platform badges indicating data sources (Polymarket, Kalshi, or both)
- [x] Standalone events (not linked to any MarketGroup) appear as individual rows
- [x] Add filter controls:
  - Platform filter (All, Polymarket, Kalshi)
  - Category filter
  - Status filter (Active, Closed, Resolved)
- [x] Update sorting options: `endDate`, `volume`, `createdAt`
- [x] Expandable row shows platform breakdown with price comparison

### 7.3 Update Market Detail Page (`/markets/[id]`) - MarketGroup Detail ✅

**Primary Display**: MarketGroup detail with cross-platform comparison.

- [x] Update to fetch MarketGroup detail from `/api/market-groups/:id`
- [x] Display MarketGroup header with:
  - Group name and description
  - Platform badges (all platforms involved)
  - Aggregated stats across platforms
  - Category
- [x] **Platform Comparison Section**:
  - Side-by-side prices from each platform
  - Use `outcomeComparison` data from API
  - Highlight price differences/arbitrage opportunities
- [x] **Events Section**:
  - List all linked events grouped by platform
  - Show markets and contracts per event
  - Display Kalshi bid/ask prices, Polymarket prices
  - `isWinner` badge for resolved contracts
- [ ] **Price Chart**:
  - Overlay price histories from all platforms
  - Color-code by platform

### 7.4 Fallback for Standalone Events

For events not linked to any MarketGroup:

- [ ] Display as individual rows in `/markets` list
- [ ] Detail page shows single-platform event view
- [ ] Link to create MarketGroup (future: admin feature)

### 7.5 Create Series Pages (Kalshi-only)

- [ ] Create `/series` index page:
  - List all Kalshi series
  - Show event count per series
  - Filter by category
- [ ] Create `/series/[ticker]` detail page:
  - Series header with name and ticker
  - List all events in the series
  - Show markets and contracts

### 7.6 Update Components ✅

- [x] Create/Update `EventCard` component:
  - Display event summary
  - Platform badge
  - Market count, volume stats
  - End date
- [x] Create/Update `ContractRow` component:
  - Outcome label
  - Price display (with bid/ask for Kalshi)
  - Volume/liquidity
  - Winner badge
- [x] Create `PlatformBadge` component:
  - Polymarket badge (purple)
  - Kalshi badge (blue)
  - Combined badge for MarketGroups
- [ ] Create `PriceComparison` component:
  - Side-by-side platform prices
  - Highlight price differences
- [ ] Update `PriceChart` component:
  - Support multiple series (overlay)
  - Platform color coding
  - Bid/ask spread display (optional)

### 7.7 Update State Management ✅

- [x] Update TanStack Query hooks:
  - `useEvents(params)` - list events
  - `useEvent(id)` - single event
  - `useMarketGroups(params)` - list market groups
  - `useMarketGroup(id)` - single market group
  - `useSeries(params)` - list series
  - `useSeriesByTicker(ticker)` - single series
- [x] Update existing `useMarkets` and `useMarket` hooks for new response shape
- [x] Add proper cache invalidation strategies

### 7.8 Update Navigation

- [ ] Update main navigation:
  - Markets → Unified MarketGroups view (primary)
  - Series → Kalshi Series browser (optional)
- [ ] Add breadcrumb navigation:
  - Markets → MarketGroup Detail → Event → Market
  - Series → Event → Market
- [ ] Update mobile navigation

### 7.9 Responsive Design (Mobile-First)

- [ ] Ensure all new pages follow mobile-first approach
- [ ] Test on 320px-768px viewport
- [ ] Platform comparison should stack vertically on mobile
- [ ] Contract list should be touch-friendly

---

## Dependencies

This extension depends on:

- Completed Phase 1 base implementation
- Access to Polymarket and Kalshi APIs
- Understanding of both platform data models (documented in CLAUDE.md)

## Implementation Order

1. **Section 1**: Database schema and types (foundation) ✅
2. **Section 2**: Polymarket integration refactor ✅
3. **Section 3**: Kalshi integration refactor ✅
4. **Section 5**: Polling and data aggregation (needs 2 & 3) ✅
5. **Section 4**: Cross-platform similarity detection (needs data in DB)
6. **Section 6**: API updates (needs all above) ✅
7. **Section 7**: Web frontend updates (needs Section 6) ✅ (core complete, price chart pending)

## Notes

- Prioritize data model (Section 1) before any integration work
- Test integrations individually before enabling similarity detection
- Consider caching strategies for aggregated MarketGroup data
- Monitor API rate limits during polling implementation
- MarketGroup is the primary UI display unit - design APIs accordingly
- Follow mobile-first development approach for all frontend work
- Reference Figma design for component styling
