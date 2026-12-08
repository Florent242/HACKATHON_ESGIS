import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Dossier de stockage des fichiers uploadés.
 *
 * La valeur est lue à l'exécution (et non à l'import) car `ConfigModule`
 * charge le fichier `.env` dans `process.env` pendant l'initialisation.
 */
export function getUploadDir(): string {
  const dir = process.env.UPLOAD_DIR ?? './var/uploads';
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** Chemin absolu d'un fichier stocké localement. */
export function resolveUploadFile(storedName: string): string {
  return resolve(getUploadDir(), storedName);
}
