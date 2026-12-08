# syntax=docker/dockerfile:1

# Image du frontend Next.js (build `standalone`).
# Contexte de build : racine du dépôt.
#   docker build -f frontend/Dockerfile -t esgishub-web .

FROM node:22-alpine AS base
WORKDIR /app

# Dépendances : uniquement le frontend (+ types partagés).
FROM base AS deps
COPY package.json package-lock.json tsconfig.base.json ./
COPY frontend/package.json frontend/package.json
COPY packages/contracts/package.json packages/contracts/package.json
RUN npm ci

FROM deps AS build
COPY packages/contracts packages/contracts
COPY frontend frontend

# NEXT_PUBLIC_API_URL est figé dans le bundle au build.
# Vide = appels relatifs `/api/*` proxifiés par Next (même origine).
ARG NEXT_PUBLIC_API_URL=""
# API_URL sert aux rewrites Next (/api et /uploads) : URL interne de l'API.
ARG API_URL="http://api:4000"
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV API_URL=$API_URL
RUN npm run build --workspace @esgishub/web

# Image d'exécution minimale : serveur Node généré par Next.
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/frontend/.next/standalone ./
COPY --from=build --chown=node:node /app/frontend/.next/static ./frontend/.next/static
USER node
EXPOSE 3000
CMD ["node", "frontend/server.js"]
