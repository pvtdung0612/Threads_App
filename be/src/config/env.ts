import { z } from 'zod';

/** subset + defaults; process.env chỉ có string */
export const envSchema = z.object({
  NODE_ENV: z.string().optional(),
  PORT: z.coerce.number().int().positive().max(65535).default(4110),
  SCRAPER_TIMEOUT_MS: z.coerce.number().int().positive().max(120000).default(45000),
  HEADLESS: z
    .string()
    .default('true')
    .transform((s) => {
      const v = s.toLowerCase();
      return v !== 'false' && v !== '0';
    }),
  USE_SYSTEM_CHROME: z
    .string()
    .default('')
    .transform((s) => s.toLowerCase() === 'true'),
  THREADS_STORAGE_STATE: z.string().optional(),
  DISABLE_LOG_CURL: z.string().optional(),
  LOG_CURL_DATABASE_URL: z.string().optional(),
  LOG_CURL_DB_URL: z.string().optional(),
  LOG_CURL_PUBLIC_BASE: z.string().optional(),
  PUBLIC_API_BASE: z.string().optional(),
  OUTBOUND_LOG_MAX: z.string().optional()
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error(parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment variables');
  }
  return parsed.data;
}

let cachedEnv: Env | null = null;

/** Parse once; safe to call from routes after `dotenv/config` in entry. */
export function getEnv(): Env {
  if (!cachedEnv) cachedEnv = loadEnv();
  return cachedEnv;
}
