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

## 4. Cross-Platform Event Similarity Detection

**Goal**: Automatically detect similar events across Polymarket and Kalshi, link them via `MarketGroup`.

**Tasks**:

- [ ] Define similarity criteria for Events:
  - Event name/title text similarity (fuzzy matching)
  - Category matching
  - End date proximity (within X days)
  - Outcome structure similarity (same candidates/options)
- [ ] Research and select text similarity algorithm:
  - Levenshtein distance
  - Jaccard similarity
  - TF-IDF with cosine similarity
  - Or use existing library (e.g., `string-similarity`)
- [ ] Create `EventMatcherService` in `apps/api/src/integrations/`
  - Method: `findSimilarEvents(event)` - find potential matches on other platforms
  - Method: `calculateSimilarity(eventA, eventB)` - compute similarity score (0-1)
  - Method: `createMarketGroup(events[])` - create MarketGroup and link events
  - Method: `addEventToGroup(eventId, groupId)` - add event to existing group
- [ ] Implement matching workflow:
  - On new event sync, search for similar events on other platforms
  - If match found with confidence > threshold:
    - If matching event has MarketGroup → add to existing group
    - Else → create new MarketGroup for both events
  - Store `matchConfidence` in MarketGroup
- [ ] Create admin endpoints for manual linking:
  - `POST /api/admin/market-groups` - create MarketGroup manually
  - `POST /api/admin/market-groups/:id/events` - add event to group
  - `DELETE /api/admin/market-groups/:id/events/:eventId` - remove event from group
- [ ] Add similarity threshold configuration (default: 0.85)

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

## 6. Update Market APIs

**Goal**: Update APIs to return `MarketGroup`-based responses for cross-platform aggregated view.

**Tasks**:

- [ ] Review current endpoints in `apps/api/src/markets/`
- [ ] Update `GET /api/markets` (Market Index):
  - Return list of `MarketGroup` + standalone `Event` items
  - Each item includes:
    - `id` (MarketGroup ID or Event ID)
    - `type`: 'group' | 'event'
    - `name`, `description`, `category`
    - `platforms[]` - list of platforms with data
    - `aggregatedVolume`, `aggregatedLiquidity` - combined stats
    - `events[]` - summary of linked events (for groups)
  - Support filtering: `platform`, `category`, `status`
  - Support sorting: `volume`, `endDate`, `createdAt`
  - Pagination with `limit`, `offset`
- [ ] Update `GET /api/markets/:id` (Market Detail):
  - Accept MarketGroup ID or Event ID
  - Return full detail with:
    - All linked events with their markets and contracts
    - Platform comparison data (prices side-by-side by outcome)
    - Aggregated statistics
- [ ] Update `GET /api/markets/:id/contracts`:
  - Return contracts grouped by outcome
  - Each outcome shows prices from each platform
  - Include `bidPrice`, `askPrice` for Kalshi
- [ ] Update `GET /api/markets/:id/history`:
  - Return price history for all linked contracts
  - Support filtering by `platform`, `outcome`
  - Format for chart overlay display
- [ ] Add new endpoints:
  - `GET /api/market-groups` - list all MarketGroups only
  - `GET /api/market-groups/:id` - get MarketGroup detail
  - `GET /api/events` - list all events (lower-level view)
  - `GET /api/events/:id` - get single event detail
- [ ] Update DTOs and response schemas for new structure
- [ ] Update Swagger documentation

---

## Dependencies

This extension depends on:

- Completed Phase 1 base implementation
- Access to Polymarket and Kalshi APIs
- Understanding of both platform data models (documented in CLAUDE.md)

## Implementation Order

1. **Section 1**: Database schema and types (foundation)
2. **Section 2**: Polymarket integration refactor
3. **Section 3**: Kalshi integration refactor
4. **Section 5**: Polling and data aggregation (needs 2 & 3)
5. **Section 4**: Cross-platform similarity detection (needs data in DB)
6. **Section 6**: API updates (needs all above)

## Notes

- Prioritize data model (Section 1) before any integration work
- Test integrations individually before enabling similarity detection
- Consider caching strategies for aggregated MarketGroup data
- Monitor API rate limits during polling implementation
- MarketGroup is the primary UI display unit - design APIs accordingly
