import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { E2E_CONFIG_FILE, E2E_UPLOAD_DIR, type E2EConfig } from './e2e-config';

export default async function globalTeardown(): Promise<void> {
  if (!existsSync(E2E_CONFIG_FILE)) {
    return;
  }

  const config = JSON.parse(
    readFileSync(E2E_CONFIG_FILE, 'utf8'),
  ) as E2EConfig;

  if (config.pistonPid) {
    try {
      process.kill(config.pistonPid, 'SIGTERM');
    } catch {
      // Processus déjà arrêté.
    }
  }

  for (const id of config.containerIds ?? []) {
    try {
      execFileSync('docker', ['rm', '-f', id], { stdio: 'ignore' });
    } catch {
      // Testcontainers / Ryuk a déjà supprimé le conteneur.
    }
  }

  rmSync(E2E_UPLOAD_DIR, { recursive: true, force: true });
  rmSync(E2E_CONFIG_FILE, { force: true });
}
