import { join } from 'node:path';
import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  // Turbopack résout le workspace npm à la racine de `v2/`.
  turbopack: {
    root: join(__dirname, '../..'),
  },
  outputFileTracingRoot: join(__dirname, '../..'),
  transpilePackages: ['@esgishub/contracts'],
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiUrl}/api/:path*`,
      },
      {
        // Fichiers servis par le stockage local (STORAGE_DRIVER=local).
        source: '/uploads/:path*',
        destination: `${apiUrl}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
