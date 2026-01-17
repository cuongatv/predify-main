import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

// Load from apps/api/.env
import { config } from 'dotenv';
config({ path: './apps/api/.env' });

export default defineConfig({
  schema: './drizzle/schema.ts',
  out: './drizzle/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});
