import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface E2EConfig {
  databaseUrl: string;
  redisUrl: string;
  pistonUrl: string;
  pistonPid: number;
  uploadDir: string;
  containerIds: string[];
}

export const E2E_CONFIG_FILE = join(tmpdir(), 'esgishub-e2e.json');
export const E2E_UPLOAD_DIR = join(tmpdir(), 'esgishub-e2e-uploads');

export function loadE2EConfig(): E2EConfig {
  return JSON.parse(readFileSync(E2E_CONFIG_FILE, 'utf8')) as E2EConfig;
}
