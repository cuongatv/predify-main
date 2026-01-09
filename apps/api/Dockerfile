# Build stage
FROM oven/bun:alpine
WORKDIR /usr/src/app

COPY ./dist/package.json ./
RUN bun install

COPY ./dist .

EXPOSE 3000

ENV NODE_ENV=production

CMD ["bun", "run", "main.js"]
