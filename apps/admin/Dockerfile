# Build stage
FROM oven/bun:alpine
WORKDIR /usr/src/app

COPY ./.next/standalone ./
COPY ./.next/static ./apps/admin/.next/static
COPY ./public ./apps/admin/public

EXPOSE 3000

ENV NODE_ENV=production

CMD ["bun", "run", "apps/admin/server.js"]
