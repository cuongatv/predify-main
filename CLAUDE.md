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

**Note**: This project does not include tests. Focus on clean, maintainable code and thorough code reviews.

---

## Links

- **Knowledge Base**: https://github.com/baohoangstan/predify-kb
- **Knowledge Base CLAUDE.md**: https://github.com/baohoangstan/predify-kb/blob/main/CLAUDE.md
- **Code Base CLAUDE.md Template**: https://github.com/baohoangstan/predify-kb/blob/main/claude-md-codebase.temp.md
- **Figma Design**: https://www.figma.com/design/OI9tVE899RnmzgbVz2QY3Q/predify?node-id=0-1&t=yDYiE1mVjSrbNKl2-1
- **Polymarket API**: https://docs.polymarket.com/quickstart/overview
- **Kalshi API**: https://docs.kalshi.com/welcome
