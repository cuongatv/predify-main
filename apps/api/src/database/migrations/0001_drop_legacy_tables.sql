-- Drop legacy tables: prices, contracts, market_activity_events
-- prices must be dropped before contracts (FK: prices.contract_id → contracts.id)
-- contracts must be dropped before markets relation is cleaned (FK: contracts.market_id → markets.id)
-- market_activity_events is independent (FK: market_activity_events.market_id → markets.id)

DROP TABLE IF EXISTS "prices";--> statement-breakpoint
DROP TABLE IF EXISTS "contracts";--> statement-breakpoint
DROP TABLE IF EXISTS "market_activity_events";
