-- Add unique constraints for upsert support
CREATE UNIQUE INDEX IF NOT EXISTS events_external_id_platform_unique ON events(external_id, platform);
CREATE UNIQUE INDEX IF NOT EXISTS markets_external_id_platform_unique ON markets(external_id, platform);

-- Phase 2: event similarity cache
CREATE TABLE IF NOT EXISTS event_similarity_cache (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_a_id     uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  event_b_id     uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  total_score    decimal(5,4),
  name_score     decimal(5,4),
  date_score     decimal(5,4),
  outcomes_score decimal(5,4),
  category_score decimal(5,4),
  is_match       boolean DEFAULT false,
  computed_at    timestamp with time zone DEFAULT now() NOT NULL,
  UNIQUE(event_a_id, event_b_id)
);
CREATE INDEX IF NOT EXISTS esc_event_a_idx ON event_similarity_cache(event_a_id);
CREATE INDEX IF NOT EXISTS esc_event_b_idx ON event_similarity_cache(event_b_id);
CREATE INDEX IF NOT EXISTS esc_is_match_idx ON event_similarity_cache(is_match) WHERE is_match = true;
