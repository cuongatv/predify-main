# Predify - Prediction Market Aggregator

Monorepo for Predify prediction market aggregation platform. Aggregates predictions from Polymarket and Kalshi.

**Knowledge Base**: https://github.com/baohoangstan/predify-kb
**Figma Design**: https://www.figma.com/design/OI9tVE899RnmzgbVz2QY3Q/predify?node-id=0-1&t=yDYiE1mVjSrbNKl2-1

---

## Tech Stack

- **Runtime**: Bun (JavaScript runtime and package manager)
- **Monorepo**: Nx.js
- **Frontend**: Next.js (App Router) + shadcn/ui + Tailwind CSS
- **Backend**: NestJS + Drizzle ORM + Zod (validation)
- **Database**: PostgreSQL with full-text search
- **Container**: Bun Docker container
- **State Management**: React Context + Zustand
- **Data Fetching**: TanStack Query (React Query)
- **Charts**: Recharts
- **Icons**: Lucide React

---

## Repository Structure

```
predify/
├── apps/
│   ├── web/          # Next.js frontend (Port 3000)
│   └── api/          # NestJS backend (Port 3333)
├── libs/             # Shared libraries
│   ├── types/        # Shared TypeScript types
│   └── utils/        # Shared utilities
└── drizzle/          # Database schema and migrations
```

---

## Design Principles

**Mobile-First Development** 🎯

- All development starts with mobile layouts (320px-768px)
- Progressive enhancement for tablet and desktop
- Touch-friendly UI elements
- Optimized performance for mobile devices
- Responsive breakpoints: mobile → tablet → desktop

**Figma Design System** 🎨

- Figma design is built on top of **shadcn/ui** component library
- Use shadcn/ui components as the base, customize with Figma design tokens
- Extract colors, typography, and spacing from Figma to extend Tailwind config
- Maintain consistency between Figma designs and implemented components

---

## Development

### Prerequisites

- Bun 1.0+
- PostgreSQL 15+

### Setup

```bash
# Install dependencies
bun install

# Set up environment variables
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

# Set up database
bun drizzle:push
bun db:seed
```

### Common Commands

```bash
# Development
bun dev                    # Start both web and api in dev mode
bun dev:web                # Start web only
bun dev:api                # Start api only

# Build
bun build                  # Build all apps
bun build:web              # Build web only
bun build:api              # Build api only

# Lint
bun lint                   # Lint all apps
bun lint:fix               # Fix linting issues

# Database
bun drizzle:generate        # Generate migrations
bun drizzle:push            # Push schema to database
bun drizzle:studio          # Open Drizzle Studio
bun db:seed                 # Seed database

# Generate
bun nx generate             # Run Nx generators
```

---

## Phase 1: Market Feature

**Current Focus**: Market index page and contract detail page

### Key Endpoints

- `GET /api/markets` - List all markets with aggregated data
- `GET /api/markets/:id` - Contract detail with full metadata
- `GET /api/markets/:id/history` - Historical data for charts

### Data Sources

- **Polymarket API**: https://docs.polymarket.com/quickstart/overview
- **Kalshi API**: https://docs.kalshi.com/welcome

### Polymarket Data Model

Polymarket organizes data in a three-tier hierarchy:

```
Event (top-level)
└── Market (tradable binary outcome)
    └── Outcomes & Prices (1:1 mapped arrays)
```

**Event** - Top-level entity representing a question (e.g., "Who will win the 2024 election?")

| Field     | Type    | Description                                     |
| --------- | ------- | ----------------------------------------------- |
| `id`      | string  | Unique identifier                               |
| `slug`    | string  | URL-friendly identifier                         |
| `title`   | string  | Event question/description                      |
| `active`  | boolean | Live status                                     |
| `closed`  | boolean | Resolution status                               |
| `tags`    | array   | Category objects with `id`, `label`, and `slug` |
| `markets` | array   | Array of market objects                         |

**Market** - Individual tradable outcome within an event

| Field           | Type   | Description                              |
| --------------- | ------ | ---------------------------------------- |
| `id`            | string | Unique market identifier                 |
| `question`      | string | Market description                       |
| `clobTokenIds`  | array  | Token identifiers for trading            |
| `outcomes`      | array  | Outcome labels (e.g., `["Yes", "No"]`)   |
| `outcomePrices` | array  | Price strings representing probabilities |

**Key Relationship**: `outcomes` and `outcomePrices` arrays are positionally aligned:

- Index 0: "Yes" → 0.20 (20% probability)
- Index 1: "No" → 0.80 (80% probability)

**Discovery**: Query with `active=true&closed=false` for live, tradable events.

### Polymarket API Endpoints

**Base URL**: `https://gamma-api.polymarket.com`

#### List Events

```
GET /events
```

| Parameter   | Type    | Description                             |
| ----------- | ------- | --------------------------------------- |
| `order`     | string  | Sort field (e.g., `id`)                 |
| `ascending` | boolean | Sort direction (`false` = newest first) |
| `closed`    | boolean | Filter active/inactive events           |
| `limit`     | number  | Results per page (recommended: 50)      |
| `offset`    | number  | Pagination offset                       |
| `tag_id`    | string  | Filter by category tag                  |

#### List Markets

```
GET /markets
```

| Parameter        | Type    | Description                    |
| ---------------- | ------- | ------------------------------ |
| `tag_id`         | string  | Filter by tag identifier       |
| `closed`         | boolean | Include/exclude closed markets |
| `limit`          | number  | Results per page               |
| `offset`         | number  | Pagination offset              |
| `related_tags`   | boolean | Include related tag markets    |
| `exclude_tag_id` | string  | Exclude specific tags          |

#### Single Resource Lookup

```
GET /events/slug/{slug}    # Event by slug
GET /markets/slug/{slug}   # Market by slug
```

#### Pagination

Increment `offset` by `limit` for successive pages:

```
Page 1: ?limit=50&offset=0
Page 2: ?limit=50&offset=50
Page 3: ?limit=50&offset=100
```

**Tips**:

- Use slug-based retrieval for known individual markets (better performance)
- Use tag filtering to reduce API calls
- Events endpoint is most efficient for comprehensive market discovery

**API Documentation**:

- [Get Markets](https://docs.polymarket.com/developers/gamma-markets-api/get-markets)
- [Get Events](https://docs.polymarket.com/developers/gamma-markets-api/get-events)
- [Search Markets](https://docs.polymarket.com/developers/gamma-markets-api/get-public-search)

### Kalshi Glossary

Key terms from the Kalshi exchange:

| Term       | Definition                                                                                                         |
| ---------- | ------------------------------------------------------------------------------------------------------------------ |
| **Series** | A collection of related events. Events examine similar data across distinct, non-overlapping time periods.         |
| **Event**  | A collection of markets and the basic unit that members interact with. Primary organizational unit for trading.    |
| **Market** | A single binary market. Low-level object representing a specific tradable outcome (e.g., Trump wins, Harris wins). |
| **Ticker** | Unique identifier for markets, events, and series. Found in "Timeline and Payout" dropdown on market pages.        |

**Hierarchy**:

```
Series (collection of related events)
└── Event (collection of markets, primary trading unit)
    └── Market (single binary outcome with unique ticker)
```

**Key Principles**:

- Events within a series examine similar data across non-overlapping time periods
- No logical outcome dependencies between events in a series
- All events in a series share the same ticker prefix

**API Documentation**:

- [OpenAPI Spec](https://docs.kalshi.com/openapi.yaml)
- [Get Events](https://docs.kalshi.com/api-reference/events/get-events)
- [Get Series List](https://docs.kalshi.com/api-reference/market/get-series-list)
- [Get Series](https://docs.kalshi.com/api-reference/market/get-series)
- [Get Markets](https://docs.kalshi.com/api-reference/market/get-markets)

### Predify Unified Data Model

Predify aggregates data from multiple platforms into a unified hierarchy:

```text
MarketGroup (cross-platform linking, primary UI display unit)
     │
     ├── Event (Polymarket Event / Kalshi Event)
     │     │
     │     └── Market (tradeable market)
     │           │
     │           └── Contract (individual outcome: Yes, No, Trump, etc.)
     │                 │
     │                 └── Price (historical snapshots)
     │
     └── Series (Kalshi-only grouping above events)
```

**Cross-Platform Linking Example**:

```text
MarketGroup: "2024 US Presidential Election Winner"
     │
     ├── Event (platform='polymarket')
     │     └── Markets → Contracts (Trump, Biden, Harris...)
     │
     └── Event (platform='kalshi')
           └── Markets → Contracts (Yes/No per candidate)
```

#### UI Display Strategy

**Market Index Page** (`/markets`):

- Each row = one `MarketGroup` (aggregated cross-platform view)
- Shows combined stats from all linked platforms (total volume, liquidity)
- Platform badges indicate data sources (e.g., "Polymarket + Kalshi")
- Expanding row shows breakdown by platform
- Standalone events (not linked) appear as individual rows

**Market Detail Page** (`/markets/:id`):

- Header with combined title and platform badges
- Platform comparison section with side-by-side prices
- Contracts grid grouped by outcome, showing prices from each platform
- Price chart with overlaid histories from all platforms

---

## Project Structure Conventions

### Frontend (Next.js)

- Use App Router (not Pages Router)
- Components: `apps/web/src/components/`
- Pages: `apps/web/src/app/`
- Hooks: `apps/web/src/hooks/`
- Utilities: `apps/web/src/utils/` or `libs/utils/`
- Types: `apps/web/src/types/` or `libs/types/`

### Backend (NestJS)

Use Nx generators to create NestJS resources:

```bash
# Generate a complete resource (module, controller, service, DTOs, entities)
bun nx g @nx/nest:resource <name> --project=api

# Generate individual components
bun nx g @nx/nest:module <name> --project=api
bun nx g @nx/nest:controller <name> --project=api
bun nx g @nx/nest:service <name> --project=api
```

Generated resource structure (e.g., `markets`):

```text
apps/api/src/
├── app/
│   └── app.module.ts          # Import resources here
└── markets/                    # Resource directory (generated)
    ├── markets.module.ts       # Module definition
    ├── markets.controller.ts   # HTTP endpoints
    ├── markets.service.ts      # Business logic
    ├── dto/                    # Data Transfer Objects
    │   ├── create-market.dto.ts
    │   └── update-market.dto.ts
    └── entities/               # Entity definitions
        └── market.entity.ts
```

---

## Database Schema

See `drizzle/schema.ts` for the full schema.

Key tables:

- `markets` - Prediction market data
- `contracts` - Individual prediction contracts
- `prices` - Historical price data
- `events` - Market events and outcomes

---

## Environment Variables

### Web (apps/web/.env)

```env
NEXT_PUBLIC_API_URL=http://localhost:3333
```

### API (apps/api/.env)

```env
DATABASE_URL=postgresql://user:password@localhost:5432/predify
POLYMARKET_API_URL=https://gamma-api.polymarket.com
KALSHI_API_URL=https://api.kalshi.com
```

---

## Contributing

1. Follow mobile-first development approach
2. Use TypeScript strict mode
3. Follow existing code style
4. Update documentation as needed

**Testing**: Backend has 73 passing tests across 11 suites (Jest). Frontend test infrastructure (Vitest + RTL) is planned (TODO-010).

---

## Ship & Release Flow

Standard workflow for shipping changes to production. Run these steps in order:

### 1. Commit & Push

```bash
git add <files>
git commit -m "feat: description of changes"
git push origin main
```

### 2. Database Migration (if schema changed)

```bash
bun run drizzle:push
```

**If `drizzle:push` fails with "Interactive prompts require a TTY terminal"** (common in non-interactive shells), run the migration SQL directly:

```bash
# Option A: Run migration file directly via psql
psql "$DATABASE_URL" -f apps/api/src/database/migrations/<migration-file>.sql

# Option B: Create a temp runner script
cat > /tmp/run-migration.mjs << 'SCRIPT'
import postgres from 'postgres';
import { readFileSync } from 'fs';
const sql = postgres(process.env.DATABASE_URL);
const migration = readFileSync(process.argv[2], 'utf8');
const clean = migration.replace(/--> statement-breakpoint/g, '');
await sql.unsafe(clean);
await sql.end();
console.log('Migration applied');
SCRIPT
bun /tmp/run-migration.mjs apps/api/src/database/migrations/<migration-file>.sql
```

Migration files live in `apps/api/src/database/migrations/` with `--> statement-breakpoint` separators.

### 3. Build Docker Containers

```bash
bun run build:docker
```

Builds both `api` and `web` images via Nx.

### 4. Release to GHCR

```bash
bun run release
```

Publishes Docker images to `ghcr.io/baohoangstan/predify-api` and `ghcr.io/baohoangstan/predify-web`.

Version format: `YYMM.DD.shortCommitSha` (e.g., `2603.21.f7f6b96`).

The `release` script uses `--dockerVersionScheme=production --yes` to bypass interactive prompts.

**Note:** `bun run release` only pushes the versioned tag. It does NOT update `latest`. After release, manually tag and push `latest`:

```bash
# Read the version that was just released
VERSION=$(cat tmp/apps/api/.docker-version | sed 's/.*://')
docker tag ghcr.io/baohoangstan/predify-api:$VERSION ghcr.io/baohoangstan/predify-api:latest
docker tag ghcr.io/baohoangstan/predify-web:$VERSION ghcr.io/baohoangstan/predify-web:latest
docker push ghcr.io/baohoangstan/predify-api:latest
docker push ghcr.io/baohoangstan/predify-web:latest
```

### 5. Deploy

*Not yet implemented.* Target: AWS Lightsail with 3-process architecture (`api`, `cron`, `worker`) via `PROCESS_TYPE` env var.

---

## Links

- **Knowledge Base**: https://github.com/baohoangstan/predify-kb
- **Knowledge Base CLAUDE.md**: https://github.com/baohoangstan/predify-kb/blob/main/CLAUDE.md
- **Code Base CLAUDE.md Template**: https://github.com/baohoangstan/predify-kb/blob/main/claude-md-codebase.temp.md
- **Figma Design**: https://www.figma.com/design/OI9tVE899RnmzgbVz2QY3Q/predify?node-id=0-1&t=yDYiE1mVjSrbNKl2-1
- **Polymarket API**: https://docs.polymarket.com/quickstart/overview
- **Kalshi API**: https://docs.kalshi.com/welcome

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## gstack

### Setup (required for all contributors)

```bash
git clone https://github.com/garrytan/gstack.git ~/.claude/skills/gstack && cd ~/.claude/skills/gstack && ./setup
```

Use the `/browse` skill from gstack for all web browsing. Never use `mcp__claude-in-chrome__*` tools directly.

Available gstack skills:
- `/plan-ceo-review` - Review plans from a CEO perspective
- `/plan-eng-review` - Review plans from an engineering perspective
- `/review` - Code review
- `/ship` - Ship code changes
- `/browse` - Web browsing (use this for ALL web browsing)
- `/qa` - QA testing
- `/setup-browser-cookies` - Set up browser cookies
- `/retro` - Retrospective

---

## General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
