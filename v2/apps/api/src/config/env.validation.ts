import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL est requis'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET doit contenir au moins 32 caractères'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET doit contenir au moins 32 caractères'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('30d'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  APP_URL: z.string().default('http://localhost:3000'),
  MAIL_FROM: z.string().default('EsgisHub <no-reply@esgishub.local>'),
  SMTP_URL: z.string().optional(),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  EXECUTION_DAILY_QUOTA: z.coerce.number().int().positive().default(50),
  EXECUTION_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
  EXECUTION_WORKER_ONLY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  JUDGE0_URL: z.string().optional(),
  JUDGE0_API_KEY: z.string().optional(),
  PISTON_URL: z.string().optional(),
  UPLOAD_DIR: z.string().default('./var/uploads'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Configuration invalide :\n${details}`);
  }

  return parsed.data;
}
