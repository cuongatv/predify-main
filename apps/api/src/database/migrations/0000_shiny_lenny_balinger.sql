CREATE TYPE "public"."market_status" AS ENUM('active', 'closed', 'resolved');--> statement-breakpoint
CREATE TYPE "public"."platform" AS ENUM('polymarket', 'kalshi');--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"market_id" uuid NOT NULL,
	"external_id" varchar(255) NOT NULL,
	"name" varchar(500) NOT NULL,
	"outcome" varchar(100),
	"current_price" numeric(10, 4) DEFAULT '0',
	"volume" numeric(20, 2) DEFAULT '0',
	"liquidity" numeric(20, 2) DEFAULT '0',
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"market_id" uuid NOT NULL,
	"type" varchar(50) NOT NULL,
	"data" jsonb,
	"timestamp" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "markets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"external_id" varchar(255) NOT NULL,
	"platform" "platform" NOT NULL,
	"name" varchar(500) NOT NULL,
	"description" text,
	"category" varchar(100),
	"status" "market_status" DEFAULT 'active' NOT NULL,
	"end_date" timestamp with time zone,
	"resolution_source" varchar(255),
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "prices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"contract_id" uuid NOT NULL,
	"price" numeric(10, 4) NOT NULL,
	"volume" numeric(20, 2),
	"timestamp" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_market_id_markets_id_fk" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_market_id_markets_id_fk" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_contract_id_contracts_id_fk" FOREIGN KEY ("contract_id") REFERENCES "public"."contracts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contracts_market_id_idx" ON "contracts" USING btree ("market_id");--> statement-breakpoint
CREATE INDEX "contracts_external_id_idx" ON "contracts" USING btree ("external_id");--> statement-breakpoint
CREATE INDEX "events_market_id_idx" ON "events" USING btree ("market_id");--> statement-breakpoint
CREATE INDEX "events_type_idx" ON "events" USING btree ("type");--> statement-breakpoint
CREATE INDEX "events_timestamp_idx" ON "events" USING btree ("timestamp");--> statement-breakpoint
CREATE INDEX "markets_platform_idx" ON "markets" USING btree ("platform");--> statement-breakpoint
CREATE INDEX "markets_category_idx" ON "markets" USING btree ("category");--> statement-breakpoint
CREATE INDEX "markets_status_idx" ON "markets" USING btree ("status");--> statement-breakpoint
CREATE INDEX "markets_external_id_idx" ON "markets" USING btree ("external_id");--> statement-breakpoint
CREATE INDEX "prices_contract_id_idx" ON "prices" USING btree ("contract_id");--> statement-breakpoint
CREATE INDEX "prices_timestamp_idx" ON "prices" USING btree ("timestamp");--> statement-breakpoint
CREATE INDEX "prices_contract_timestamp_idx" ON "prices" USING btree ("contract_id","timestamp");