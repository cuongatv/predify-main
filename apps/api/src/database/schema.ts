import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  decimal,
  jsonb,
  index,
  pgEnum,
  boolean,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const platformEnum = pgEnum('platform', ['polymarket', 'kalshi']);
export const marketStatusEnum = pgEnum('market_status', [
  'active',
  'closed',
  'resolved',
]);

// ============================================================================
// Series table (Kalshi-only grouping)
// ============================================================================
export const series = pgTable(
  'series',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ticker: varchar('ticker', { length: 100 }).notNull().unique(),
    name: varchar('name', { length: 500 }).notNull(),
    description: text('description'),
    category: varchar('category', { length: 100 }),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('series_ticker_idx').on(table.ticker),
    index('series_category_idx').on(table.category),
  ]
);

// ============================================================================
// EventGroups table (cross-platform linking) - renamed from MarketGroups
// ============================================================================
export const eventGroups = pgTable(
  'event_groups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: varchar('name', { length: 500 }).notNull(),
    description: text('description'),
    category: varchar('category', { length: 100 }),
    slug: varchar('slug', { length: 255 }).unique(),
    matchConfidence: decimal('match_confidence', { precision: 5, scale: 4 }),
    isManualMatch: boolean('is_manual_match').default(false),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('event_groups_slug_idx').on(table.slug),
    index('event_groups_category_idx').on(table.category),
  ]
);

// ============================================================================
// Events table (Polymarket Event / Kalshi Event)
// ============================================================================
export const events = pgTable(
  'events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    platform: platformEnum('platform').notNull(),
    externalId: varchar('external_id', { length: 255 }).notNull(),
    seriesId: uuid('series_id').references(() => series.id, {
      onDelete: 'set null',
    }),
    eventGroupId: uuid('event_group_id').references(() => eventGroups.id, {
      onDelete: 'set null',
    }),
    name: varchar('name', { length: 500 }).notNull(),
    description: text('description'),
    category: varchar('category', { length: 100 }),
    status: marketStatusEnum('status').default('active').notNull(),
    startDate: timestamp('start_date', { withTimezone: true }),
    endDate: timestamp('end_date', { withTimezone: true }),
    // Polymarket-specific
    slug: varchar('slug', { length: 255 }),
    // Kalshi-specific
    eventTicker: varchar('event_ticker', { length: 100 }),
    seriesTicker: varchar('series_ticker', { length: 100 }),
    mutuallyExclusive: boolean('mutually_exclusive'),
    icon: varchar('icon', { length: 1000 }),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('events_platform_idx').on(table.platform),
    index('events_external_id_idx').on(table.externalId),
    index('events_series_id_idx').on(table.seriesId),
    index('events_event_group_id_idx').on(table.eventGroupId),
    index('events_category_idx').on(table.category),
    index('events_status_idx').on(table.status),
    index('events_slug_idx').on(table.slug),
    index('events_event_ticker_idx').on(table.eventTicker),
  ]
);

// ============================================================================
// Markets table (Polymarket Market / Kalshi Market)
// ============================================================================
export const markets = pgTable(
  'markets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventId: uuid('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    platform: platformEnum('platform').notNull(),
    externalId: varchar('external_id', { length: 255 }).notNull(),
    name: varchar('name', { length: 500 }).notNull(),
    description: text('description'),
    question: text('question'),
    status: marketStatusEnum('status').default('active').notNull(),
    openTime: timestamp('open_time', { withTimezone: true }),
    closeTime: timestamp('close_time', { withTimezone: true }),
    expirationTime: timestamp('expiration_time', { withTimezone: true }),
    resolutionSource: varchar('resolution_source', { length: 255 }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    result: varchar('result', { length: 50 }),
    // Polymarket-specific
    conditionId: varchar('condition_id', { length: 255 }),
    marketSlug: varchar('market_slug', { length: 255 }),
    // Polymarket outcome data (stored directly, not in contracts)
    outcomes: jsonb('outcomes'), // Array of outcome labels: ["Yes", "No"] or ["Trump", "Harris", ...]
    outcomePrices: jsonb('outcome_prices'), // Array of prices: [0.45, 0.55]
    clobTokenIds: jsonb('clob_token_ids'), // Array of token IDs for trading
    // Kalshi-specific
    ticker: varchar('ticker', { length: 100 }),
    marketType: varchar('market_type', { length: 50 }),
    // Kalshi outcome data (binary yes/no)
    yesBid: decimal('yes_bid', { precision: 10, scale: 4 }),
    yesAsk: decimal('yes_ask', { precision: 10, scale: 4 }),
    noBid: decimal('no_bid', { precision: 10, scale: 4 }),
    noAsk: decimal('no_ask', { precision: 10, scale: 4 }),
    yesSubTitle: varchar('yes_sub_title', { length: 255 }),
    noSubTitle: varchar('no_sub_title', { length: 255 }),
    // Common price data
    lastPrice: decimal('last_price', { precision: 10, scale: 4 }),
    bestBid: decimal('best_bid', { precision: 10, scale: 4 }),
    bestAsk: decimal('best_ask', { precision: 10, scale: 4 }),
    // Aggregated data
    totalVolume: decimal('total_volume', { precision: 20, scale: 2 }).default(
      '0'
    ),
    volume24h: decimal('volume_24h', { precision: 20, scale: 2 }).default('0'),
    volume1w: decimal('volume_1w', { precision: 20, scale: 2 }).default('0'),
    volume1m: decimal('volume_1m', { precision: 20, scale: 2 }).default('0'),
    totalLiquidity: decimal('total_liquidity', {
      precision: 20,
      scale: 2,
    }).default('0'),
    icon: varchar('icon', { length: 1000 }),
    tags: jsonb('tags'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('markets_event_id_idx').on(table.eventId),
    index('markets_platform_idx').on(table.platform),
    index('markets_external_id_idx').on(table.externalId),
    index('markets_status_idx').on(table.status),
    index('markets_condition_id_idx').on(table.conditionId),
    index('markets_ticker_idx').on(table.ticker),
  ]
);

// ============================================================================
// Contracts table (individual tradeable outcomes) - KEPT FOR NOW (deferred removal)
// ============================================================================
export const contracts = pgTable(
  'contracts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    marketId: uuid('market_id')
      .notNull()
      .references(() => markets.id, { onDelete: 'cascade' }),
    platform: platformEnum('platform').notNull(),
    externalId: varchar('external_id', { length: 255 }).notNull(),
    name: varchar('name', { length: 500 }).notNull(),
    outcome: varchar('outcome', { length: 100 }),
    currentPrice: decimal('current_price', { precision: 10, scale: 4 }).default(
      '0'
    ),
    // Kalshi bid/ask prices
    bidPrice: decimal('bid_price', { precision: 10, scale: 4 }),
    askPrice: decimal('ask_price', { precision: 10, scale: 4 }),
    volume: decimal('volume', { precision: 20, scale: 2 }).default('0'),
    liquidity: decimal('liquidity', { precision: 20, scale: 2 }).default('0'),
    // Polymarket-specific
    tokenId: varchar('token_id', { length: 255 }),
    clobTokenId: varchar('clob_token_id', { length: 255 }),
    // Resolution
    isWinner: boolean('is_winner'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('contracts_market_id_idx').on(table.marketId),
    index('contracts_platform_idx').on(table.platform),
    index('contracts_external_id_idx').on(table.externalId),
    index('contracts_token_id_idx').on(table.tokenId),
  ]
);

// ============================================================================
// Prices table (historical price data) - KEPT FOR NOW (deferred removal)
// ============================================================================
export const prices = pgTable(
  'prices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    contractId: uuid('contract_id')
      .notNull()
      .references(() => contracts.id, { onDelete: 'cascade' }),
    price: decimal('price', { precision: 10, scale: 4 }).notNull(),
    bidPrice: decimal('bid_price', { precision: 10, scale: 4 }),
    askPrice: decimal('ask_price', { precision: 10, scale: 4 }),
    volume: decimal('volume', { precision: 20, scale: 2 }),
    timestamp: timestamp('timestamp', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('prices_contract_id_idx').on(table.contractId),
    index('prices_timestamp_idx').on(table.timestamp),
    index('prices_contract_timestamp_idx').on(table.contractId, table.timestamp),
  ]
);

// ============================================================================
// Market Activity Events table (market activity logs)
// ============================================================================
export const marketActivityEvents = pgTable(
  'market_activity_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    marketId: uuid('market_id')
      .notNull()
      .references(() => markets.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 50 }).notNull(),
    data: jsonb('data'),
    timestamp: timestamp('timestamp', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('market_activity_events_market_id_idx').on(table.marketId),
    index('market_activity_events_type_idx').on(table.type),
    index('market_activity_events_timestamp_idx').on(table.timestamp),
  ]
);

// ============================================================================
// Relations
// ============================================================================

export const seriesRelations = relations(series, ({ many }) => ({
  events: many(events),
}));

export const eventGroupsRelations = relations(eventGroups, ({ many }) => ({
  events: many(events),
}));

export const eventsRelations = relations(events, ({ one, many }) => ({
  series: one(series, {
    fields: [events.seriesId],
    references: [series.id],
  }),
  eventGroup: one(eventGroups, {
    fields: [events.eventGroupId],
    references: [eventGroups.id],
  }),
  markets: many(markets),
}));

export const marketsRelations = relations(markets, ({ one, many }) => ({
  event: one(events, {
    fields: [markets.eventId],
    references: [events.id],
  }),
  contracts: many(contracts),
  activityEvents: many(marketActivityEvents),
}));

export const contractsRelations = relations(contracts, ({ one, many }) => ({
  market: one(markets, {
    fields: [contracts.marketId],
    references: [markets.id],
  }),
  prices: many(prices),
}));

export const pricesRelations = relations(prices, ({ one }) => ({
  contract: one(contracts, {
    fields: [prices.contractId],
    references: [contracts.id],
  }),
}));

export const marketActivityEventsRelations = relations(
  marketActivityEvents,
  ({ one }) => ({
    market: one(markets, {
      fields: [marketActivityEvents.marketId],
      references: [markets.id],
    }),
  })
);

// ============================================================================
// Type exports for use in application
// ============================================================================

// Series
export type Series = typeof series.$inferSelect;
export type NewSeries = typeof series.$inferInsert;

// EventGroup (renamed from MarketGroup)
export type EventGroup = typeof eventGroups.$inferSelect;
export type NewEventGroup = typeof eventGroups.$inferInsert;

// Event
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;

// Market
export type Market = typeof markets.$inferSelect;
export type NewMarket = typeof markets.$inferInsert;

// Contract (kept for now - deferred removal)
export type Contract = typeof contracts.$inferSelect;
export type NewContract = typeof contracts.$inferInsert;

// Price (kept for now - deferred removal)
export type Price = typeof prices.$inferSelect;
export type NewPrice = typeof prices.$inferInsert;

// MarketActivityEvent
export type MarketActivityEvent = typeof marketActivityEvents.$inferSelect;
export type NewMarketActivityEvent = typeof marketActivityEvents.$inferInsert;
