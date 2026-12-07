# EsgisHub

Plateforme de hackathons et de challenges pour les développeurs et les
passionnés de cybersécurité.

Le backend PHP historique a été retiré du dépôt. L'application active vit
entièrement dans [`v2/`](./v2) :

| Couche | Technologie |
|---|---|
| API | NestJS 11 + Prisma 6 + MySQL 8 |
| Frontend | Next.js 16 (App Router) + React 19 + Tailwind CSS 4 |
| File d'attente | BullMQ + Redis |
| Stockage | Disque local ou S3 / MinIO |
| Tests | Jest + Supertest + Testcontainers, Playwright |

## Démarrage rapide

```bash
cd v2
cp .env.example .env
# Renseigner JWT_ACCESS_SECRET et JWT_REFRESH_SECRET, puis :
docker compose up -d mysql redis minio
npm install
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev:api   # http://localhost:4000/api
npm run dev:web   # http://localhost:3000
```

La documentation complète (configuration, endpoints, migration des données,
tests et déploiement) se trouve dans [`v2/README.md`](./v2/README.md).

## Ancien backend PHP

Le code PHP n'est plus présent sur `main`, mais reste accessible pour
référence ou rollback grâce au tag Git :

```bash
git show php-baseline:backend/api.php
git checkout php-baseline
```

Le dump SQL historique nécessaire aux tests de migration est conservé dans
`v2/apps/api/test/fixtures/hackathon_db.sql`.
