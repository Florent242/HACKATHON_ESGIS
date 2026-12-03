import { loadE2EConfig } from './e2e-config';

// Ce fichier est exécuté par Jest (`setupFiles`) avant le chargement des
// modules de test, donc avant `AppModule` et la validation de configuration.
const config = loadE2EConfig();

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = config.databaseUrl;
process.env.REDIS_URL = config.redisUrl;
process.env.PISTON_URL = config.pistonUrl;
process.env.JUDGE0_URL = '';
process.env.JUDGE0_API_KEY = '';

process.env.JWT_ACCESS_SECRET =
  'e2e-access-secret-0123456789-abcdefghijklmnop';
process.env.JWT_REFRESH_SECRET =
  'e2e-refresh-secret-0123456789-abcdefghijklmnop';
process.env.JWT_ACCESS_TTL = '15m';
process.env.JWT_REFRESH_TTL = '30d';

process.env.COOKIE_SECURE = 'false';
process.env.CORS_ORIGIN = 'http://localhost:3000';
process.env.APP_URL = 'http://localhost:3000';

process.env.STORAGE_DRIVER = 'local';
process.env.UPLOAD_DIR = config.uploadDir;
process.env.S3_PREFIX = 'uploads';

process.env.EXECUTION_DAILY_QUOTA = '50';
process.env.EXECUTION_TIMEOUT_MS = '10000';
process.env.EXECUTION_WORKER_ONLY = 'false';
