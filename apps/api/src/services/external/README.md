# External API Integration Services

This directory contains services for integrating with external prediction market platforms (Polymarket and Kalshi).

## Services

### PolymarketService

Handles integration with the Polymarket API.

**Methods:**
- `fetchMarkets(limit, offset)` - Fetch all active markets
- `fetchMarketById(externalId)` - Fetch a specific market by ID
- `fetchPriceHistory(tokenId, startTime, endTime)` - Fetch historical price data
- `clearCache()` - Clear the internal cache

**Features:**
- Automatic caching (5-minute TTL)
- Error handling with proper logging
- Data transformation to internal format
- Rate limit handling

### KalshiService

Handles integration with the Kalshi API.

**Methods:**
- `fetchMarkets(limit, cursor)` - Fetch all active markets
- `fetchMarketById(ticker)` - Fetch a specific market by ticker
- `fetchPriceHistory(ticker, startTime, endTime)` - Fetch historical price data
- `clearCache()` - Clear the internal cache

**Features:**
- Authentication support (API key)
- Automatic caching (5-minute TTL)
- Error handling with proper logging
- Data transformation to internal format
- Rate limit handling

### MarketAggregatorService

Coordinates data fetching from both platforms and synchronizes with the database.

**Methods:**
- `syncAllMarkets()` - Sync all markets from both platforms
- `syncMarket(platform, externalId)` - Sync a specific market
- `syncPriceHistory(platform, contractExternalId, startDate, endDate)` - Sync price history
- `startScheduledSync()` - Start automatic sync every 5 minutes
- `stopScheduledSync()` - Stop automatic sync
- `getSyncStatus()` - Get current sync status

**Features:**
- Automatic scheduled sync (configurable, defaults to 5 minutes)
- Parallel fetching from both platforms
- Database upsert operations (insert or update)
- Comprehensive error handling
- Detailed logging
- Graceful failure handling (one platform can fail while other succeeds)

### SyncController

REST API endpoints for managing synchronization.

**Endpoints:**
- `POST /sync/all` - Manually trigger sync for all markets
- `POST /sync/market` - Sync a specific market
- `POST /sync/price-history` - Sync price history for a contract
- `GET /sync/status` - Get current sync status
- `POST /sync/schedule/start` - Start scheduled sync
- `POST /sync/schedule/stop` - Stop scheduled sync

## Utilities

### retry.util.ts

Provides resilience patterns for API calls:

**`retryWithBackoff(fn, options)`**
- Executes a function with retry logic
- Exponential backoff between retries
- Configurable retry attempts and delays
- Handles network errors and specific HTTP status codes

**`CircuitBreaker`**
- Implements circuit breaker pattern
- Prevents cascading failures
- Automatic recovery testing
- Configurable thresholds and timeouts

## Configuration

Environment variables (in `apps/api/.env`):

```env
# API URLs
POLYMARKET_API_URL=https://gamma-api.polymarket.com
KALSHI_API_URL=https://api.kalshi.com

# Optional: Kalshi API key (if required)
KALSHI_API_KEY=your_api_key_here

# Optional: Disable automatic sync (defaults to enabled)
ENABLE_AUTO_SYNC=true
```

## Usage Examples

### Manually Trigger Sync

```bash
# Sync all markets from both platforms
curl -X POST http://localhost:3333/sync/all

# Sync a specific market
curl -X POST http://localhost:3333/sync/market \
  -H "Content-Type: application/json" \
  -d '{"platform":"polymarket","externalId":"0x123..."}'

# Check sync status
curl http://localhost:3333/sync/status
```

### Programmatic Usage

```typescript
import { MarketAggregatorService } from './services/external';

// Inject service in your controller/service
constructor(private readonly aggregator: MarketAggregatorService) {}

// Sync all markets
const result = await this.aggregator.syncAllMarkets();
console.log(`Synced ${result.total} markets`);

// Sync specific market
await this.aggregator.syncMarket('polymarket', 'market-id');
```

## Data Flow

1. **External APIs** → Services fetch raw data from Polymarket/Kalshi APIs
2. **Transformation** → Services transform platform-specific data to internal format
3. **Aggregation** → MarketAggregatorService combines data from both platforms
4. **Persistence** → Data is stored in PostgreSQL via Drizzle ORM
5. **Scheduling** → Automatic sync runs every 5 minutes (configurable)

## Error Handling

The services implement comprehensive error handling:

- **Network Errors**: Logged with retry recommendations
- **Rate Limiting (429)**: Logged with warnings, respects platform limits
- **Authentication Errors (401/403)**: Logged as errors, requires configuration check
- **Not Found (404)**: Logged as warnings, returns null
- **Server Errors (5xx)**: Logged as errors, data fetch fails gracefully
- **Partial Failures**: One platform can fail while other continues

## Testing

Build the API to verify integration:

```bash
bun run build:api
```

Start the API server:

```bash
bun run dev:api
```

Visit Swagger docs at http://localhost:3333/docs to test endpoints.

## Future Enhancements

- [ ] Implement circuit breaker pattern for failing APIs
- [ ] Add retry logic with exponential backoff
- [ ] Create health check endpoints for each platform
- [ ] Add metrics and monitoring
- [ ] Implement webhook receivers for real-time updates
- [ ] Add data validation and sanitization
- [ ] Create integration tests with mock responses
