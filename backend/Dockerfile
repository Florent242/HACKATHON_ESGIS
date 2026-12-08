# syntax=docker/dockerfile:1

# Image de l'API NestJS.
# Contexte de build : racine du dépôt.
#   docker build -f backend/Dockerfile -t esgishub-api .

FROM node:22-alpine AS base
WORKDIR /app
# Alpine fournit libssl3, requis par le moteur de requête Prisma.

# Dépendances : uniquement le backend (le frontend n'est pas copié).
FROM base AS deps
COPY package.json package-lock.json tsconfig.base.json ./
COPY backend/package.json backend/package.json
RUN npm ci

# Compilation TypeScript + génération du client Prisma.
FROM deps AS build
COPY backend backend
RUN npx prisma generate --schema backend/prisma/schema.prisma \
  && npm run build --workspace @esgishub/api

# Dépendances de production (sans devDependencies).
# `npm prune` est nécessaire car npm conserve les devDependencies des
# workspaces malgré `--omit=dev`.
FROM base AS prod-deps
ENV NODE_ENV=production
COPY package.json package-lock.json tsconfig.base.json ./
COPY backend/package.json backend/package.json
RUN npm ci --omit=dev && npm prune --omit=dev

# Cible « one-shot » pour appliquer les migrations avant le démarrage.
FROM build AS migrate
CMD ["npx", "prisma", "migrate", "deploy", "--schema", "backend/prisma/schema.prisma"]

# Image d'exécution : ni sources TypeScript, ni devDependencies.
FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
# Client Prisma généré pendant le build (moteur de requête inclus).
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/prisma ./backend/prisma
COPY backend/package.json ./backend/package.json
# Stockage local des uploads (ignoré si STORAGE_DRIVER=s3).
RUN mkdir -p /app/var/uploads && chown -R node:node /app/var
USER node
EXPOSE 4000
CMD ["node", "backend/dist/main.js"]
