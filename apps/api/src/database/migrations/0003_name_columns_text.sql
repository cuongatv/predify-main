-- Widen name columns from varchar(500) to text.
-- Kalshi binary markets use the full question text as the market name,
-- which can exceed 500 characters.

ALTER TABLE "series" ALTER COLUMN "name" TYPE text;
ALTER TABLE "event_groups" ALTER COLUMN "name" TYPE text;
ALTER TABLE "events" ALTER COLUMN "name" TYPE text;
ALTER TABLE "markets" ALTER COLUMN "name" TYPE text;
