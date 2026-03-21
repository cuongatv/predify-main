-- Categories table: curated filter categories with visibility and ordering
CREATE TABLE IF NOT EXISTS "categories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" varchar(100) NOT NULL UNIQUE,
  "slug" varchar(100) NOT NULL UNIQUE,
  "visible" boolean DEFAULT true NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "categories_slug_idx" ON "categories" USING btree ("slug");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "categories_visible_sort_idx" ON "categories" USING btree ("visible", "sort_order");
--> statement-breakpoint

-- Seed the 6 curated categories
INSERT INTO "categories" ("name", "slug", "visible", "sort_order") VALUES
  ('Sports', 'sports', true, 1),
  ('Politics', 'politics', true, 2),
  ('Crypto', 'crypto', true, 3),
  ('Mentions', 'mentions', true, 4),
  ('Trending', 'trending', true, 5),
  ('Breaking', 'breaking', true, 6)
ON CONFLICT ("name") DO NOTHING;
