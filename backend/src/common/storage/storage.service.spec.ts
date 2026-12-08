import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { resolveUploadFile } from '../utils/upload-path';
import { StorageService } from './storage.service';

describe('StorageService (driver local)', () => {
  let directory: string;
  let previousUploadDir: string | undefined;
  let storage: StorageService;

  beforeAll(() => {
    previousUploadDir = process.env.UPLOAD_DIR;
    directory = mkdtempSync(join(tmpdir(), 'esgishub-storage-'));
    process.env.UPLOAD_DIR = directory;
    storage = new StorageService(
      new ConfigService({ STORAGE_DRIVER: 'local' }),
    );
  });

  afterAll(() => {
    if (previousUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = previousUploadDir;
    }
    rmSync(directory, { recursive: true, force: true });
  });

  it('expose le driver local par défaut', () => {
    expect(storage.driverName()).toBe('local');
  });

  it('écrit un fichier dans un sous-dossier et renvoie son URL', async () => {
    const stored = await storage.save({
      buffer: Buffer.from('contenu'),
      originalName: 'Photo ÉTÉ.PNG',
      mimetype: 'image/png',
      folder: 'avatars',
    });

    expect(stored.key).toMatch(/^avatars\/\d+-[a-f0-9]+\.png$/);
    expect(stored.url).toBe(`/uploads/${stored.key}`);
    expect(existsSync(resolveUploadFile(stored.key))).toBe(true);
  });

  it('supprime un fichier à partir de sa clé ou de son URL', async () => {
    const stored = await storage.save({
      buffer: Buffer.from('à supprimer'),
      originalName: 'livrable.pdf',
      mimetype: 'application/pdf',
      folder: 'deliverables',
    });

    const absolute = resolveUploadFile(stored.key);
    expect(existsSync(absolute)).toBe(true);

    await storage.remove(stored.url);
    expect(existsSync(absolute)).toBe(false);

    // Une seconde suppression ne doit pas lever d'erreur.
    await expect(storage.remove(stored.url)).resolves.toBeUndefined();
  });

  it('extrait la clé des URLs publiques et rejette les traversées', () => {
    expect(storage.keyFromUrl('/uploads/avatars/a.png')).toBe(
      'avatars/a.png',
    );
    expect(storage.keyFromUrl('avatars/a.png')).toBe('avatars/a.png');
    expect(storage.keyFromUrl('/uploads/../../etc/passwd')).toBeNull();
    expect(storage.keyFromUrl('https://cdn.example.com/a.png')).toBeNull();
    expect(storage.keyFromUrl('')).toBeNull();
  });

  it('refuse le driver S3 sans bucket', () => {
    expect(
      () =>
        new StorageService(
          new ConfigService({ STORAGE_DRIVER: 's3', S3_BUCKET: undefined }),
        ),
    ).toThrow('S3_BUCKET');
  });
});
