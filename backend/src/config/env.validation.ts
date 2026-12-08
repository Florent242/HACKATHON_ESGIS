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
  // `lax` convient quand le frontend proxifie l'API sur la même origine.
  // `none` (obligatoirement avec COOKIE_SECURE=true) est requis quand le
  // navigateur appelle directement l'API sur un autre domaine.
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  ADMIN_EMAIL: z.string().email().optional(),
  ADMIN_PASSWORD: z.string().min(8).optional(),
  APP_URL: z.string().default('http://localhost:3000'),
  MAIL_FROM: z.string().default('EsgisHub <no-reply@esgishub.local>'),
  SMTP_URL: z.string().optional(),
  REDIS_URL: z.string().default('redis://localhost:6379'),
  EXECUTION_DAILY_QUOTA: z.coerce.number().int().positive().default(50),
  EXECUTION_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
  CODE_EXECUTION_RETENTION_DAYS: z.coerce
    .number()
    .int()
    .min(0)
    .default(30),
  CODE_EXECUTION_PURGE_INTERVAL_HOURS: z.coerce
    .number()
    .int()
    .positive()
    .default(6),
  EXECUTION_WORKER_ONLY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  JUDGE0_URL: z.string().optional(),
  JUDGE0_API_KEY: z.string().optional(),
  PISTON_URL: z.string().optional(),
  UPLOAD_DIR: z.string().default('./var/uploads'),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  S3_PUBLIC_URL: z.string().optional(),
  S3_PREFIX: z.string().default('uploads'),
}).superRefine((env, ctx) => {
  if (env.COOKIE_SAMESITE === 'none' && !env.COOKIE_SECURE) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['COOKIE_SECURE'],
      message:
        'COOKIE_SECURE doit être true quand COOKIE_SAMESITE=none (les navigateurs rejettent SameSite=None sur HTTP)',
    });
  }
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
