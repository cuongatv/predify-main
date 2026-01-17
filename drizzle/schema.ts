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
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const platformEnum = pgEnum('platform', ['polymarket', 'kalshi']);
export const marketStatusEnum = pgEnum('market_status', ['active', 'closed', 'resolved']);

// Markets table
export const markets = pgTable(
  'markets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    externalId: varchar('external_id', { length: 255 }).notNull(),
    platform: platformEnum('platform').notNull(),
    name: varchar('name', { length: 500 }).notNull(),
    description: text('description'),
    category: varchar('category', { length: 100 }),
    status: marketStatusEnum('status').default('active').notNull(),
    endDate: timestamp('end_date', { withTimezone: true }),
    resolutionSource: varchar('resolution_source', { length: 255 }),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('markets_platform_idx').on(table.platform),
    index('markets_category_idx').on(table.category),
    index('markets_status_idx').on(table.status),
    index('markets_external_id_idx').on(table.externalId),
  ]
);

// Contracts table (individual outcomes within a market)
export const contracts = pgTable(
  'contracts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    marketId: uuid('market_id')
      .notNull()
      .references(() => markets.id, { onDelete: 'cascade' }),
    externalId: varchar('external_id', { length: 255 }).notNull(),
    name: varchar('name', { length: 500 }).notNull(),
    outcome: varchar('outcome', { length: 100 }),
    currentPrice: decimal('current_price', { precision: 10, scale: 4 }).default('0'),
    volume: decimal('volume', { precision: 20, scale: 2 }).default('0'),
    liquidity: decimal('liquidity', { precision: 20, scale: 2 }).default('0'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('contracts_market_id_idx').on(table.marketId),
    index('contracts_external_id_idx').on(table.externalId),
  ]
);

// Prices table (historical price data)
export const prices = pgTable(
  'prices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    contractId: uuid('contract_id')
      .notNull()
      .references(() => contracts.id, { onDelete: 'cascade' }),
    price: decimal('price', { precision: 10, scale: 4 }).notNull(),
    volume: decimal('volume', { precision: 20, scale: 2 }),
    timestamp: timestamp('timestamp', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('prices_contract_id_idx').on(table.contractId),
    index('prices_timestamp_idx').on(table.timestamp),
    index('prices_contract_timestamp_idx').on(table.contractId, table.timestamp),
  ]
);

// Events table (market events and outcomes)
export const events = pgTable(
  'events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    marketId: uuid('market_id')
      .notNull()
      .references(() => markets.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 50 }).notNull(),
    data: jsonb('data'),
    timestamp: timestamp('timestamp', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('events_market_id_idx').on(table.marketId),
    index('events_type_idx').on(table.type),
    index('events_timestamp_idx').on(table.timestamp),
  ]
);

// Relations
export const marketsRelations = relations(markets, ({ many }) => ({
  contracts: many(contracts),
  events: many(events),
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

export const eventsRelations = relations(events, ({ one }) => ({
  market: one(markets, {
    fields: [events.marketId],
    references: [markets.id],
  }),
}));

// Type exports for use in application
export type Market = typeof markets.$inferSelect;
export type NewMarket = typeof markets.$inferInsert;
export type Contract = typeof contracts.$inferSelect;
export type NewContract = typeof contracts.$inferInsert;
export type Price = typeof prices.$inferSelect;
export type NewPrice = typeof prices.$inferInsert;
export type Event = typeof events.$inferSelect;
export type NewEvent = typeof events.$inferInsert;
