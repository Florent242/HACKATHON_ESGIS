#!/usr/bin/env node
//
// Faux serveur S3 pour tester `STORAGE_DRIVER=s3` en local, sans MinIO.
//
//   node scripts/mock-s3.js
//   STORAGE_DRIVER=s3 S3_ENDPOINT=http://localhost:9000 \
//   S3_ACCESS_KEY_ID=S3RVER S3_SECRET_ACCESS_KEY=S3RVER \
//   S3_BUCKET=esgishub S3_PUBLIC_URL=http://localhost:9000/esgishub \
//   npm run start:prod --workspace @esgishub/api
//
// Identifiants par défaut de s3rver : S3RVER / S3RVER.
const S3rver = require('s3rver');

const PORT = Number(process.env.MOCK_S3_PORT ?? 9000);
const DIRECTORY = process.env.MOCK_S3_DIR ?? '/tmp/esgishub-s3';

const server = new S3rver({
  port: PORT,
  address: '127.0.0.1',
  silent: false,
  directory: DIRECTORY,
  configureBuckets: [{ name: process.env.MOCK_S3_BUCKET ?? 'esgishub' }],
});

server.run().then(
  () =>
    console.log(
      `Faux S3 en écoute sur http://localhost:${PORT} (bucket ${process.env.MOCK_S3_BUCKET ?? 'esgishub'})`,
    ),
  (error) => {
    console.error('Impossible de démarrer le faux S3 :', error);
    process.exit(1);
  },
);
