# 2603.21.f7f6b96 (2026-03-21)

### 🚀 Features

- **home:** Sprint 3 Home Page UI — categories table, YES/NO prices, card thumbnails ([f7f6b96](https://github.com/baohoangstan/predify/commit/f7f6b96))

### ❤️ Thank You

- Bao Hoang
- Claude Opus 4.6

# 2603.20.0dd4de2 (2026-03-20)

### 🚀 Features

- **sync:** separate API/cron/worker processes via PROCESS_TYPE env var ([0dd4de2](https://github.com/baohoangstan/predify/commit/0dd4de2))
- **event-matcher:** fan-out similarity scoring to dedicated BullMQ queue ([699c5e8](https://github.com/baohoangstan/predify/commit/699c5e8))

### 🩹 Fixes

- **event-matcher:** yield to event loop every 50 candidates during similarity scoring ([715f49a](https://github.com/baohoangstan/predify/commit/715f49a))

### 🔥 Performance

- **sync:** cap sync to ~1,000 events per platform (down from 15,000) ([04cd983](https://github.com/baohoangstan/predify/commit/04cd983))

### ❤️ Thank You

- Bao Hoang
- Claude Opus 4.6
- Claude Sonnet 4.6

# 2603.18.699c5e8 (2026-03-18)

### 🚀 Features

- **event-matcher:** fan-out similarity scoring to dedicated BullMQ queue ([699c5e8](https://github.com/baohoangstan/predify/commit/699c5e8))

### 🩹 Fixes

- **event-matcher:** yield to event loop every 50 candidates during similarity scoring ([715f49a](https://github.com/baohoangstan/predify/commit/715f49a))

### 🔥 Performance

- **sync:** cap sync to ~1,000 events per platform (down from 15,000) ([04cd983](https://github.com/baohoangstan/predify/commit/04cd983))

### ❤️ Thank You

- Bao Hoang
- Claude Sonnet 4.6

# 2603.18.04cd983 (2026-03-18)

### 🔥 Performance

- **sync:** cap sync to ~1,000 events per platform (down from 15,000) ([04cd983](https://github.com/baohoangstan/predify/commit/04cd983))

### ❤️ Thank You

- Bao Hoang
- Claude Sonnet 4.6

# 2603.18.c9d0748 (2026-03-18)

### 🩹 Fixes

- **workers:** set lockDuration=5min on all BullMQ processors ([c9d0748](https://github.com/baohoangstan/predify/commit/c9d0748))

### ❤️ Thank You

- Bao Hoang
- Claude Sonnet 4.6

# 2603.17.e8b8937 (2026-03-17)

### 🩹 Fixes

- **event-matcher:** chunk similarity cache inserts to avoid Postgres param limit ([e8b8937](https://github.com/baohoangstan/predify/commit/e8b8937))
- **schema:** widen name columns from varchar(500) to text ([6a1d848](https://github.com/baohoangstan/predify/commit/6a1d848))

### ❤️ Thank You

- Bao Hoang
- Claude Sonnet 4.6

# 2603.17.7eac985 (2026-03-17)

### 🚀 Features

- **sprint-3:** group promotion, cross-platform delta UI ([3e25ed2](https://github.com/baohoangstan/predify/commit/3e25ed2))
- **api:** Phase 2 Sprint 2 — incremental event matching + maintenance queue ([a811dbd](https://github.com/baohoangstan/predify/commit/a811dbd))
- **api:** full paginated sync + streaming upserts + 2-min cron ([8e3707a](https://github.com/baohoangstan/predify/commit/8e3707a))
- **api:** Phase 2 Sprint 1 — BullMQ sync infrastructure ([0ca8345](https://github.com/baohoangstan/predify/commit/0ca8345))

### 🩹 Fixes

- **scheduler:** replace CronExpression.EVERY_2_MINUTES with literal string ([7eac985](https://github.com/baohoangstan/predify/commit/7eac985))

### ❤️ Thank You

- Bao Hoang
- Claude Sonnet 4.6

# 2603.11.fea1be2 (2026-03-11)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2603.11.20f7781 (2026-03-11)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2603.11.e43e05e (2026-03-11)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2602.28.e90efd2 (2026-02-28)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.29.ea57295 (2026-01-29)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.29.0ad456e (2026-01-29)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.28.7436a76 (2026-01-28)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.20.881b366 (2026-01-20)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.20.bf00358 (2026-01-20)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.20.c1cfd3e (2026-01-20)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.20.d068c44 (2026-01-20)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.20.cf40b7a (2026-01-20)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.20.6725e11 (2026-01-20)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.20.ea51ce1 (2026-01-20)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.20.34924bc (2026-01-20)

This was a version bump only for api to align it with other projects, there were no code changes.

# 2601.20.f4f6e96 (2026-01-20)

### 🚀 Features

- implement data integration with Polymarket and Kalshi APIs ([ea85c83](https://github.com/baohoangstan/predify/commit/ea85c83))

### ❤️ Thank You

- Claude