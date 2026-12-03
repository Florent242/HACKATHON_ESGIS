import {
  CreateBucketCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { getUploadDir, resolveUploadFile } from '../utils/upload-path';

export type StorageDriver = 'local' | 's3';

export interface SaveFileInput {
  buffer: Buffer;
  originalName: string;
  mimetype: string;
  /** Sous-dossier logique : `avatars`, `deliverables`, ... */
  folder?: string;
}

export interface StoredFile {
  /** Clé interne (nom de fichier relatif pour le local, clé S3 pour S3). */
  key: string;
  /** URL publique utilisable directement dans le frontend. */
  url: string;
}

/**
 * Stockage des fichiers déposés par les utilisateurs.
 *
 * - `local` (défaut) : écrit dans `UPLOAD_DIR`, servi par `/uploads`.
 * - `s3` : compatible S3 / MinIO / Scaleway / R2, activé par `STORAGE_DRIVER=s3`.
 *
 * Le reste de l'application ne manipule que `key` et `url`, jamais le disque.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver: StorageDriver;
  private readonly prefix: string;
  private readonly publicUrl?: string;
  private readonly bucket?: string;
  private readonly s3?: S3Client;

  constructor(private readonly config: ConfigService) {
    this.driver =
      this.config.get<StorageDriver>('STORAGE_DRIVER', 'local') === 's3'
        ? 's3'
        : 'local';
    this.prefix = this.config
      .get<string>('S3_PREFIX', 'uploads')
      .replace(/^\/+|\/+$/g, '');
    this.publicUrl = this.config.get<string>('S3_PUBLIC_URL') || undefined;

    if (this.driver === 's3') {
      this.bucket = this.config.get<string>('S3_BUCKET');
      if (!this.bucket) {
        throw new Error('S3_BUCKET est requis quand STORAGE_DRIVER=s3');
      }

      this.s3 = new S3Client({
        region: this.config.get<string>('S3_REGION', 'us-east-1'),
        endpoint: this.config.get<string>('S3_ENDPOINT') || undefined,
        forcePathStyle: this.config.get<boolean>('S3_FORCE_PATH_STYLE', true),
        credentials: {
          accessKeyId: this.config.get<string>('S3_ACCESS_KEY_ID', ''),
          secretAccessKey: this.config.get<string>('S3_SECRET_ACCESS_KEY', ''),
        },
      });
    }
  }

  driverName(): StorageDriver {
    return this.driver;
  }

  async onModuleInit(): Promise<void> {
    if (this.driver !== 's3' || !this.s3 || !this.bucket) {
      return;
    }

    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      this.logger.log(`Création du bucket S3 « ${this.bucket} »`);
      try {
        await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
      } catch (error) {
        this.logger.error(
          `Impossible de créer le bucket : ${this.message(error)}`,
        );
        return;
      }
    }

    // Bucket public en lecture : les URLs sont stockées en base et doivent
    // rester accessibles sans signature (avatars, livrables).
    try {
      await this.s3.send(
        new PutBucketPolicyCommand({
          Bucket: this.bucket,
          Policy: JSON.stringify({
            Version: '2012-10-17',
            Statement: [
              {
                Effect: 'Allow',
                Principal: { AWS: ['*'] },
                Action: ['s3:GetObject'],
                Resource: [`arn:aws:s3:::${this.bucket}/${this.prefix}/*`],
              },
            ],
          }),
        }),
      );
    } catch (error) {
      this.logger.warn(
        `Politique publique non appliquée (à configurer côté fournisseur) : ${this.message(error)}`,
      );
    }
  }

  async save(input: SaveFileInput): Promise<StoredFile> {
    const folder = sanitizeSegment(input.folder ?? 'misc');
    const name = buildFileName(input.originalName);
    const key = `${folder}/${name}`;

    if (this.driver === 's3') {
      return this.saveS3(key, input);
    }

    const target = resolveUploadFile(key);
    await mkdir(join(getUploadDir(), folder), { recursive: true });
    await writeFile(target, input.buffer);

    return { key, url: `/uploads/${key}` };
  }

  async remove(keyOrUrl: string): Promise<void> {
    if (this.driver === 's3') {
      const key = this.keyFromUrl(keyOrUrl);
      if (!key || !this.s3 || !this.bucket) {
        return;
      }
      try {
        await this.s3.send(
          new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
        );
      } catch (error) {
        this.logger.warn(`Suppression S3 impossible : ${this.message(error)}`);
      }
      return;
    }

    const key = this.keyFromUrl(keyOrUrl);
    if (!key) {
      return;
    }
    try {
      await unlink(resolveUploadFile(key));
    } catch {
      // Fichier déjà absent : rien à faire.
    }
  }

  /** Extrait la clé de stockage d'une URL publique ou d'une clé brute. */
  keyFromUrl(keyOrUrl: string): string | null {
    if (!keyOrUrl) {
      return null;
    }

    if (keyOrUrl.startsWith('/uploads/')) {
      return sanitizeKey(keyOrUrl.slice('/uploads/'.length));
    }

    if (this.publicUrl && keyOrUrl.startsWith(this.publicUrl)) {
      return sanitizeKey(
        keyOrUrl.slice(this.publicUrl.length).replace(/^\/+/, ''),
      );
    }

    if (this.bucket && keyOrUrl.includes(`/${this.bucket}/`)) {
      return sanitizeKey(keyOrUrl.split(`/${this.bucket}/`)[1] ?? '');
    }

    if (/^https?:\/\//.test(keyOrUrl)) {
      return null;
    }

    return sanitizeKey(keyOrUrl);
  }

  private async saveS3(
    key: string,
    input: SaveFileInput,
  ): Promise<StoredFile> {
    if (!this.s3 || !this.bucket) {
      throw new Error('Stockage S3 non initialisé');
    }

    const objectKey = `${this.prefix}/${key}`;
    await this.s3.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: objectKey,
        Body: input.buffer,
        ContentType: input.mimetype,
        CacheControl: 'public, max-age=86400',
      }),
    );

    return { key: objectKey, url: this.buildPublicUrl(objectKey) };
  }

  private buildPublicUrl(objectKey: string): string {
    if (this.publicUrl) {
      return `${this.publicUrl.replace(/\/+$/, '')}/${objectKey}`;
    }

    const endpoint = this.config.get<string>('S3_ENDPOINT');
    if (endpoint) {
      return `${endpoint.replace(/\/+$/, '')}/${this.bucket}/${objectKey}`;
    }

    const region = this.config.get<string>('S3_REGION', 'us-east-1');
    return `https://${this.bucket}.s3.${region}.amazonaws.com/${objectKey}`;
  }

  private message(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}

function buildFileName(originalName: string): string {
  const extension = extname(originalName)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, '')
    .slice(0, 12);
  return `${Date.now()}-${randomBytes(8).toString('hex')}${extension}`;
}

function sanitizeSegment(value: string): string {
  return value.replace(/[^a-z0-9_-]/gi, '') || 'misc';
}

function sanitizeKey(value: string): string | null {
  const normalized = normalize(value).replace(/^([/\\])+/, '');
  if (!normalized || normalized.split(sep).includes('..')) {
    return null;
  }
  return normalized;
}
