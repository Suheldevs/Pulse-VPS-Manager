import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'ENCRYPTION_KEY must be 64 hex chars (32 bytes)'),
  GEMINI_API_KEY: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 chars'),
  JWT_EXPIRES_IN: z.string().default('30d'),
  PORT: z.coerce.number().int().positive().default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  SOCKET_CORS_ORIGIN: z.string().default('*'),
  // Metrics collection. Interval 0 disables the in-process scheduler (e.g. when a
  // Render Cron Job drives collection via POST /api/internal/collect-metrics instead).
  METRICS_INTERVAL_SECONDS: z.coerce.number().int().min(0).default(60),
  METRICS_RETENTION_DAYS: z.coerce.number().int().positive().default(7),
  // Inventory + knowledge collection cadence (slow-changing). 0 disables the in-process job.
  INVENTORY_INTERVAL_SECONDS: z.coerce.number().int().min(0).default(21600), // 6h
  // Optional shared secret guarding the internal collection endpoints.
  CRON_SECRET: z.string().min(1).optional(),
  // Firebase service-account JSON (stringified) for sending FCM push. Optional —
  // when absent, the notification layer no-ops (logs instead of sending).
  FIREBASE_SERVICE_ACCOUNT: z.string().min(1).optional(),
  // Minimum seconds between live-metric pushes per server (battery / FCM throttle).
  LIVE_NOTIFY_INTERVAL_SECONDS: z.coerce.number().int().min(30).default(120),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('❌ Invalid environment variables:');
  // eslint-disable-next-line no-console
  console.error(parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
