import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { createServer, Socket } from 'node:net';
import { join } from 'node:path';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer } from '@testcontainers/redis';
import {
  E2E_CONFIG_FILE,
  E2E_UPLOAD_DIR,
  type E2EConfig,
} from './e2e-config';

const API_ROOT = join(__dirname, '..');
const PISTON_SCRIPT = join(API_ROOT, '../scripts/mock-piston.js');

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

function waitForPort(port: number, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = new Socket();
      socket.once('connect', () => {
        socket.destroy();
        resolve();
      });
      socket.once('error', () => {
        socket.destroy();
        if (Date.now() > deadline) {
          reject(new Error(`Le port ${port} n'a pas répondu à temps`));
          return;
        }
        setTimeout(attempt, 100);
      });
      socket.connect(port, '127.0.0.1');
    };

    attempt();
  });
}

function migrate(databaseUrl: string): void {
  const prismaCli = require.resolve('prisma/build/index.js', {
    paths: [API_ROOT],
  });

  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: API_ROOT,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'inherit',
  });
}

export default async function globalSetup(): Promise<void> {
  const postgres = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('esgishub_test')
    .withUsername('test')
    .withPassword('test')
    .withStartupTimeout(180_000)
    .start();

  const redis = await new RedisContainer('redis:7-alpine')
    .withStartupTimeout(120_000)
    .start();

  const databaseUrl = `${postgres.getConnectionUri()}?schema=public&connection_limit=5`;
  migrate(databaseUrl);

  rmSync(E2E_UPLOAD_DIR, { recursive: true, force: true });

  const pistonPort = await freePort();
  const piston = spawn(process.execPath, [PISTON_SCRIPT], {
    env: { ...process.env, MOCK_PISTON_PORT: String(pistonPort) },
    stdio: 'ignore',
    detached: false,
  });
  await waitForPort(pistonPort);

  const config: E2EConfig = {
    databaseUrl,
    redisUrl: redis.getConnectionUrl(),
    pistonUrl: `http://127.0.0.1:${pistonPort}`,
    pistonPid: piston.pid ?? 0,
    uploadDir: E2E_UPLOAD_DIR,
    containerIds: [postgres.getId(), redis.getId()],
  };

  writeFileSync(E2E_CONFIG_FILE, JSON.stringify(config, null, 2));
  console.log(
    `[e2e] PostgreSQL ${postgres.getHost()}:${postgres.getPort()} · Redis ${redis.getHost()}:${redis.getPort()} · Piston mock ${config.pistonUrl}`,
  );
}
