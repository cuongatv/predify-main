# Build stage
FROM oven/bun:1 AS builder

WORKDIR /app

# Copy entire monorepo (needed for proper dependency resolution)
COPY . .

# Install all dependencies
RUN bun install

# Build the application
RUN bun nx build api --skip-nx-cache

# Production stage
FROM oven/bun:1-slim

WORKDIR /app

# Copy built application and package.json from webpack output
COPY --from=builder /app/apps/api/dist ./

# Install production dependencies if package.json was generated
RUN if [ -f package.json ]; then bun install --production; fi

# Expose port
EXPOSE 3000

# Set NODE_ENV to production
ENV NODE_ENV=production

# Start the application
CMD ["bun", "run", "main.js"]
