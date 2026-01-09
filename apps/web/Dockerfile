# Build stage
FROM oven/bun:1 AS builder

WORKDIR /app

# Copy entire monorepo (needed for proper dependency resolution)
COPY . .

# Install all dependencies
RUN bun install

# Build the Next.js application
RUN bun nx build web --skip-nx-cache

# Production stage
FROM oven/bun:1-slim

WORKDIR /app

# Copy Next.js build output
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /app/apps/web/public ./apps/web/public

# Expose port
EXPOSE 3000

# Set NODE_ENV to production
ENV NODE_ENV=production

# Start the Next.js application
CMD ["bun", "run", "apps/web/server.js"]
