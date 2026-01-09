# Build stage
FROM oven/bun:alpine
WORKDIR /usr/src/app

COPY ./.next/standalone ./
COPY ./.next/static ./apps/web/.next/static
COPY ./public ./apps/web/public

EXPOSE 3000

ENV NODE_ENV=production

CMD ["bun", "run", "apps/web/server.js"]
