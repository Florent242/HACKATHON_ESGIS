# EsgisHub — API NestJS + Frontend Next.js

Plateforme de hackathons et de challenges pour les développeurs et les
passionnés de cybersécurité.

Le legacy PHP a été retiré du dépôt : ce dépôt contient désormais **deux
applications séparées** (un backend NestJS et un frontend Next.js) qui partagent
des types via un package commun. L'ancien état PHP reste accessible via le tag
Git `php-baseline` pour référence ou rollback.

## Sommaire

- [Stack](#stack)
- [Structure du dépôt](#structure-du-dépôt)
- [Démarrage rapide](#démarrage-rapide)
- [Scripts utiles](#scripts-utiles)
- [Tests automatisés](#tests-automatisés)
- [Authentification](#authentification)
- [Endpoints de l'API](#endpoints-de-lapi)
- [Pages du frontend](#pages-du-frontend)
- [Règles métier](#règles-métier)
- [Prisma et migration des données](#prisma-et-migration-des-données)
- [Déploiement](#déploiement)
- [Sécurité](#sécurité)
- [État des chantiers](#état-des-chantiers)

## Stack

| Couche | Technologie |
|---|---|
| Backend | NestJS 11 + TypeScript |
| ORM / DB | Prisma 6 + PostgreSQL 16 |
| Auth | JWT access + refresh token en cookies `httpOnly` |
| Validation | `class-validator` / `class-transformer` |
| Documentation API | Swagger (`/api/docs`) |
| Frontend | Next.js 16 (App Router) + React 19 + Tailwind CSS 4 |
| Types partagés | `@esgishub/contracts` (Zod) |
| File d'attente | BullMQ + Redis (exécution de code, tâches async) |
| Stockage fichiers | Disque local ou S3 / MinIO / Scaleway / R2 |
| Tests | Jest + Supertest + Testcontainers (API), Playwright (web) |
| Infra locale | Docker Compose (PostgreSQL + Redis + MinIO) |
| Déploiement | Docker : images API et frontend indépendantes |

## Structure du dépôt

```text
.
├── backend/                 # API NestJS (Prisma, auth, métier, tests)
│   ├── Dockerfile           # image API + cible `migrate`
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   ├── src/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── hackathons/
│   │   ├── challenges/
│   │   ├── projects/
│   │   ├── admin/
│   │   ├── common/
│   │   └── config/
│   ├── scripts/
│   │   └── migrate-php.ts
│   └── test/
│       └── fixtures/hackathon_db.sql
├── frontend/                # Application Next.js
│   ├── Dockerfile           # image Next.js `standalone`
│   ├── app/                 # routes App Router
│   ├── components/          # composants UI partagés
│   ├── lib/                 # api, hooks, types, format
│   └── e2e/                 # tests Playwright
├── packages/
│   └── contracts/           # schémas Zod + types partagés
├── docs/
│   └── migration-plan.md
├── scripts/
│   ├── smoke.sh
│   └── mock-piston.js
├── docker-compose.yml       # infra locale (PostgreSQL, Redis, MinIO)
├── docker-compose.prod.yml  # API + worker + frontend
├── package.json             # workspaces npm
├── package-lock.json
├── tsconfig.base.json
└── .env.example
```

Les deux applications sont indépendantes mais pilotées depuis la racine par npm
workspaces : `backend` et `frontend` sont des packages à part entière.

## Démarrage rapide

### 1. Variables d'environnement

```bash
cp .env.example .env
```

Générer deux secrets JWT solides :

```bash
openssl rand -base64 48
openssl rand -base64 48
```

Renseigner `JWT_ACCESS_SECRET` et `JWT_REFRESH_SECRET` dans `.env`.

Remplacer également les valeurs `a-definir` :

- `POSTGRES_USER`, `POSTGRES_DB` et `POSTGRES_APP_CREDENTIAL` (identifiants PostgreSQL) ;
- `DATABASE_URL`, avec le même mot de passe que `POSTGRES_APP_CREDENTIAL` ;
- `MINIO_ROOT_CREDENTIAL` si le stockage S3/MinIO local est utilisé.

Aucun identifiant n'est codé en dur dans les fichiers suivis : `docker-compose.yml`
et `docker-compose.prod.yml` les lisent depuis `.env`.

### 2. Base de données, Redis et stockage

```bash
docker compose up -d postgres redis minio
```

| Service | Port local | Identifiants |
|---|---|---|
| PostgreSQL | `localhost:5433` | `POSTGRES_USER` / `POSTGRES_APP_CREDENTIAL`, base `POSTGRES_DB` |
| Redis | `localhost:6380` | — |
| MinIO | `localhost:9000` (console `9001`) | `MINIO_ROOT_USER` / `MINIO_ROOT_CREDENTIAL` |

Les ports sont décalés pour éviter les conflits avec des services déjà installés.
Le bucket `esgishub` est créé automatiquement au démarrage de l'API en mode S3.

### 3. Installation et migration

```bash
npm install
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
```

Le seed crée les comptes de démonstration à partir de `ADMIN_EMAIL` et
`ADMIN_PASSWORD` (admin, organisateur, juge, participant), ainsi que les
technologies.

### 4. Lancer les applications

Dans deux terminaux :

```bash
npm run dev:api   # http://localhost:4000/api
npm run dev:web   # http://localhost:3000
```

- Frontend : <http://localhost:3000>
- Swagger : <http://localhost:4000/api/docs>
- Healthcheck : <http://localhost:4000/api/health>

## Scripts utiles

Tous les scripts se lancent **depuis la racine du dépôt**.

| Commande | Effet |
|---|---|
| `npm run dev:api` | API NestJS en watch |
| `npm run dev:web` | Next.js en dev |
| `npm run build` | Build contracts + API + web |
| `npm run build:api` | Build du backend seul |
| `npm run build:web` | Build du frontend seul |
| `npm run db:generate` | Génère le client Prisma |
| `npm run db:migrate -- --name <nom>` | Crée une migration |
| `npm run db:deploy` | Applique les migrations en production |
| `npm run db:seed` | Seed des comptes et technologies |
| `npm run db:migrate:php` | Importe les données de l'ancienne base PHP |
| `npm run db:studio` | Prisma Studio |
| `npm test` | Tests unitaires Jest (backend) |
| `npm run test:e2e` | Tests e2e API (Jest + Supertest + Testcontainers) |
| `npm run test:e2e:web` | Tests e2e navigateur (Playwright) |
| `npm run test:smoke` | Test de fumée de l'API |
| `npm run lint` | Typecheck TypeScript des workspaces |

## Tests automatisés

### API — Jest + Supertest + Testcontainers

```bash
npm run test:e2e
```

La suite démarre elle-même deux conteneurs jetables (PostgreSQL 16 et Redis 7),
applique les migrations Prisma, lance un faux moteur Piston puis exerce l'API :
auth et sessions, hackathons, équipes et invitations, challenges et flags,
phases et qualifications, projets et évaluations, uploads locaux, exécution
asynchrone BullMQ, administration et erreurs HTTP. Les conteneurs sont supprimés
à la fin.

Une suite dédiée démarre un MySQL source (base PHP historique) chargé depuis
`backend/test/fixtures/hackathon_db.sql` et des fixtures PHP, puis vérifie le
dry-run, l'import réel et l'idempotence vers PostgreSQL. Prérequis : Docker et
les images `postgres:16-alpine` / `redis:7-alpine` / `mysql:8.4` (ou un accès
réseau pour les tirer).

### Web — Playwright

```bash
npm run test:e2e:web
```

Playwright démarre Next.js si nécessaire (`reuseExistingServer`) et vérifie les
parcours publics : accueil, navigation, filtres, validation des formulaires et
protection du dashboard. Le navigateur système Chrome est utilisé s'il est
présent ; sinon installer Chromium avec `npx playwright install chromium`.

### Test de fumée

`scripts/smoke.sh` valide les parcours critiques sur une API démarrée :
inscription/connexion, hackathon, challenge et flag (anti-double crédit),
équipes et invitations, phases et qualifications, ressources, chat, projets et
évaluations, livrables et avatar, notifications, RBAC et réinitialisation de mot
de passe.

```bash
npm run db:deploy && npm run db:seed
npm run build:api && npm run start:prod --workspace @esgishub/api &
API_LOG=/tmp/esg-api.log npm run test:smoke
```

Le script crée ses propres comptes et données (suffixe horodaté) : il est
rejouable sans réinitialiser la base. `API_LOG` est optionnel ; sans lui, le
scénario de réinitialisation de mot de passe est sauté (le lien est journalisé
par l'API). Prérequis : `curl`, `jq` et les comptes admin/juge du seed.

## Authentification

1. `POST /api/auth/register` crée le compte **non vérifié** et envoie un lien
   de vérification valable 24 heures. Aucun cookie de session n'est posé.
2. L'utilisateur ouvre `APP_URL/verify-email?token=…` : l'appel
   `POST /api/auth/verify-email` marque l'email comme vérifié (lien à usage
   unique). `POST /api/auth/resend-verification` renvoie un lien si le compte
   existe et n'est pas encore vérifié.
3. `POST /api/auth/login` vérifie l'email **ou** le username. Un compte dont
   l'email n'est pas vérifié reçoit un `403` jusqu'à la validation du lien.
   Une fois connecté, le serveur pose deux cookies :
   - `access_token` (15 min par défaut, path `/`)
   - `refresh_token` (30 jours par défaut, path `/api/auth`)
4. `GET /api/auth/me` lit le cookie `access_token` (ou un Bearer token).
5. `POST /api/auth/refresh` fait tourner le refresh token et en émet un nouveau.
6. `POST /api/auth/logout` révoque le refresh token et supprime les cookies.

Sans `SMTP_URL`, les emails (vérification et réinitialisation) sont écrits dans
les logs du backend en mode développement. En production, configurer
`SMTP_URL` et `APP_URL` (URL publique du frontend) pour que les liens soient
cliquables. Les comptes créés avant l'introduction de la vérification ont été
marqués vérifiés par la migration.

Les mots de passe PHP (`$2y$`, bcrypt) sont vérifiés nativement par `bcryptjs`,
puis réécrits en `$2b$` au premier login réussi. Aucun utilisateur existant n'est
perdu lors de la migration.

## Endpoints de l'API

### Socle

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/health` | public |
| POST | `/api/auth/register` | public (envoie le lien de vérification) |
| POST | `/api/auth/verify-email` | public (token à usage unique) |
| POST | `/api/auth/resend-verification` | public (email si le compte existe) |
| POST | `/api/auth/login` | public (refusé tant que l'email n'est pas vérifié) |
| POST | `/api/auth/refresh` | cookie refresh |
| POST | `/api/auth/logout` | cookie refresh |
| GET | `/api/auth/me` | authentifié |
| GET | `/api/auth/check` | authentifié |
| POST | `/api/auth/check-email` | public |
| POST | `/api/auth/check-username` | public |
| POST | `/api/auth/forgot-password` | public (email si le compte existe) |
| POST | `/api/auth/reset-password` | public (token à usage unique) |
| POST | `/api/contact` | public (formulaire de contact, 5 req/min) |
| GET | `/api/users/me` | authentifié |
| PATCH | `/api/users/me` | authentifié |
| GET | `/api/users` | admin |
| GET | `/api/users/:id` | soi-même ou admin |

### Tableau de bord participant

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/users/:id/dashboard` | soi-même ou admin |
| GET | `/api/users/:id/stats` | soi-même ou admin |
| GET | `/api/users/:id/hackathons` | soi-même ou admin |
| GET | `/api/users/:id/current-hackathons` | soi-même ou admin |
| GET | `/api/users/:id/teams` | soi-même ou admin |
| GET | `/api/users/:id/projects` | soi-même ou admin |
| GET | `/api/users/:id/current-challenges` | soi-même ou admin |
| GET | `/api/users/:id/ongoing-challenges` | soi-même ou admin |
| GET | `/api/users/:id/completed-challenges` | soi-même ou admin |
| GET | `/api/users/:id/recent-activities` | soi-même ou admin |
| GET | `/api/users/:id/activities` | soi-même ou admin |
| GET | `/api/users/:id/next-event` | soi-même ou admin |
| GET | `/api/hackers` | authentifié (annuaire + points) |
| GET | `/api/hackers/top` | authentifié |

### Hackathons

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/hackathons` | public (filtres `status`, `search`, pagination) |
| GET | `/api/hackathons/:id` | public |
| GET | `/api/hackathons/:id/leaderboard` | public |
| GET | `/api/hackathons/:id/participants` | créateur ou admin |
| POST | `/api/hackathons` | admin / organisateur |
| PATCH | `/api/hackathons/:id` | créateur ou admin |
| DELETE | `/api/hackathons/:id` | créateur ou admin |

### Équipes

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/teams` | authentifié (filtres `hackathonId`, `search`) |
| GET | `/api/teams/:id` | authentifié |
| POST | `/api/teams` | authentifié (devient leader) |
| PATCH | `/api/teams/:id` | leader ou admin |
| DELETE | `/api/teams/:id` | leader ou admin |
| POST | `/api/teams/:id/members` | leader ou admin (`identifier` = email/username) |
| DELETE | `/api/teams/:id/members/:userId` | leader ou admin |
| POST | `/api/teams/:id/leave` | membre non leader |
| GET | `/api/teams/:id/invitation-code` | leader ou admin |
| POST | `/api/teams/:id/invitation-code/regenerate` | leader ou admin |
| POST | `/api/teams/join` | authentifié (code d'invitation) |
| PATCH | `/api/teams/:id/leader` | leader ou admin |
| POST | `/api/teams/:id/requests` | authentifié (demande d'adhésion) |
| GET | `/api/teams/:id/requests` | leader ou admin |
| POST | `/api/teams/:id/requests/:userId/accept` | leader ou admin |
| POST | `/api/teams/:id/requests/:userId/reject` | leader ou admin |

### Challenges

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/challenges` | public (filtres `hackathonId`, `difficulty`, `type`, `search`) |
| GET | `/api/challenges/:id` | public (valeurs des flags masquées) |
| GET | `/api/challenges/:id/me` | authentifié (soumissions, flags, progression) |
| POST | `/api/challenges/:id/submissions` | authentifié |
| GET | `/api/challenges/:id/submissions` | juge, créateur ou admin |
| PATCH | `/api/challenges/submissions/:submissionId` | juge, créateur ou admin |
| GET | `/api/challenges/:id/flags` | créateur ou admin |
| POST | `/api/challenges/:id/flags` | créateur ou admin |
| DELETE | `/api/challenges/:id/flags/:flagId` | créateur ou admin |
| POST | `/api/challenges/:id/flags/validate` | authentifié |
| POST | `/api/challenges` | admin / organisateur |
| PATCH | `/api/challenges/:id` | créateur ou admin |
| DELETE | `/api/challenges/:id` | créateur ou admin |

### Projets et évaluations

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/projects` | public (filtres `hackathonId`, `teamId`, `status`, `search`) |
| GET | `/api/projects/:id` | public |
| GET | `/api/projects/:id/evaluations` | authentifié |
| POST | `/api/projects` | leader de l'équipe (ou admin) |
| PATCH | `/api/projects/:id` | leader ou admin |
| DELETE | `/api/projects/:id` | leader ou admin |
| PATCH | `/api/projects/:id/status` | admin |
| POST | `/api/projects/:id/evaluations` | juge ou admin |
| GET | `/api/projects/:id/attachments` | authentifié |
| POST | `/api/projects/:id/attachments` | leader de l'équipe ou admin (multipart, 20 Mo) |
| DELETE | `/api/attachments/:id` | auteur, leader ou admin |
| POST | `/api/uploads/avatar` | authentifié (multipart, 2 Mo) |

Les fichiers passent par `StorageService`, qui choisit le backend avec
`STORAGE_DRIVER` :

- `local` (défaut) : écriture dans `UPLOAD_DIR` (`./var/uploads` côté backend,
  ignoré par Git) et service sur `/uploads/<fichier>` ;
- `s3` : envoi vers un bucket compatible S3 (MinIO, Scaleway, Cloudflare R2,
  AWS). Le bucket est créé au démarrage s'il n'existe pas et une politique de
  lecture publique est appliquée sur le préfixe `S3_PREFIX`.

En mode S3, renseigner `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`,
`S3_SECRET_ACCESS_KEY` et éventuellement `S3_PUBLIC_URL`. Les URLs stockées en
base restent directement consommables par le frontend.

### Phases, scores et qualifications

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/hackathons/:id/phases` | public |
| GET | `/api/hackathons/:id/phases/active` | authentifié |
| POST | `/api/hackathons/:id/phases` | admin / organisateur |
| PATCH | `/api/phases/:id` | admin / organisateur |
| DELETE | `/api/phases/:id` | admin / organisateur |
| POST | `/api/hackathons/:id/phases/:phaseId/qualify` | admin / organisateur |
| GET | `/api/hackathons/:id/phases/:phaseId/qualifications` | admin / organisateur |
| GET | `/api/scores/:hackathonId/phases` | public |
| GET | `/api/scores/:hackathonId/leaderboard` | public (filtre `phaseId`) |
| POST | `/api/scores/:hackathonId/phases/:phaseId/recompute` | admin / organisateur |

### Ressources, messages et notifications

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/hackathons/:id/resources` | public (filtres `type`, `search`) |
| POST | `/api/hackathons/:id/resources` | admin / organisateur |
| GET | `/api/resources/:id` | public |
| PATCH | `/api/resources/:id` | admin / organisateur |
| DELETE | `/api/resources/:id` | admin / organisateur |
| GET | `/api/hackathons/:id/messages` | authentifié |
| POST | `/api/hackathons/:id/messages` | participants du hackathon |
| DELETE | `/api/messages/:id` | auteur, créateur ou admin |
| GET | `/api/notifications` | authentifié |
| PATCH | `/api/notifications/:id/read` | authentifié |
| POST | `/api/notifications/read-all` | authentifié |
| DELETE | `/api/notifications/:id` | authentifié |

### Exécution de code

L'exécution est **asynchrone** : l'API dépose un job BullMQ (Redis) et répond
immédiatement, un worker interroge ensuite Judge0 ou Piston.

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/execute/languages` | public (langages, moteur, quota) |
| POST | `/api/execute` | authentifié → `202` + `execution.id` |
| GET | `/api/execute/:id` | auteur ou admin |
| GET | `/api/execute` | authentifié (historique, `limit` ≤ 50) |
| GET | `/api/execute/quota` | authentifié (quota du jour) |

Cycle :

1. `POST /api/execute` valide le DTO, vérifie le quota quotidien
   (`EXECUTION_DAILY_QUOTA`, 50 par défaut) puis crée une ligne
   `code_executions` au statut `queued` et publie le job.
2. Le worker passe l'exécution en `running`, appelle le moteur avec un délai
   maximum (`EXECUTION_TIMEOUT_MS`, 20 s) et enregistre `stdout`, `stderr`,
   `output`, `exitCode`, `provider` et `durationMs`.
3. Le client interroge `GET /api/execute/:id` jusqu'à `completed` ou `failed`.
4. Une purge planifiée (BullMQ Job Scheduler) supprime les exécutions
   `completed` / `failed` plus anciennes que `CODE_EXECUTION_RETENTION_DAYS`
   (30 j par défaut), toutes les `CODE_EXECUTION_PURGE_INTERVAL_HOURS` (6 h).
   Mettre la rétention à `0` désactive la purge.

Sans moteur configuré, `POST /api/execute` répond `503` immédiatement. Quota
dépassé : `429` avec l'heure de réinitialisation.

**Worker dédié.** Le worker tourne dans le processus API par défaut. Pour
l'isoler (recommandé en production) :

```bash
EXECUTION_WORKER_ONLY=true npm run start:prod --workspace @esgishub/api
```

Ce mode n'ouvre aucun port HTTP et ne consomme que la file BullMQ.

**Sans moteur réel en développement** :

```bash
node scripts/mock-piston.js          # faux Piston sur :2000
PISTON_URL=http://localhost:2000 npm run dev:api
```

### Administration

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/admin/stats` | admin |
| GET | `/api/admin/users` | admin (filtres `role`, `status`, `search`) |
| PATCH | `/api/admin/users/:id/role` | admin |
| PATCH | `/api/admin/users/:id/status` | admin |
| GET | `/api/admin/judges` | admin |
| GET | `/api/admin/hackathons` | admin |
| PATCH | `/api/admin/hackathons/:id/status` | admin |
| GET | `/api/admin/hackathons/:id/stats` | admin |
| GET | `/api/admin/challenges` | admin |
| GET | `/api/admin/challenges/:id/stats` | admin |
| GET | `/api/admin/teams` | admin |
| GET | `/api/admin/submissions` | admin (filtres `status`, `hackathonId`, `challengeId`) |
| GET | `/api/admin/resources` | admin (filtres `type`, `search`) |
| GET | `/api/admin/activity` | admin (filtres `userId`, `level`, `search`) |
| GET | `/api/admin/notifications` | admin (alertes en attente) |

## Pages du frontend

| Route | Contenu |
|---|---|
| `/` | accueil public |
| `/hackathons`, `/hackathons/:id` | liste et détail (équipes, phases, classement, ressources, chat) |
| `/hackathons/new`, `/hackathons/:id/edit` | création et édition d'un hackathon (admin/organisateur) |
| `/challenges`, `/challenges/:id` | liste et détail (flags, soumissions, exécution de code) |
| `/challenges/new`, `/challenges/:id/edit` | création/édition d'un challenge et gestion des flags (admin/organisateur) |
| `/teams`, `/teams/:id` | équipes, invitations, membres et transfert de leader |
| `/projects`, `/projects/:id` | projets, livrables et évaluations |
| `/leaderboard`, `/dashboard`, `/profile` | classement, tableau de bord et profil |
| `/notifications` | notifications du participant (lecture, suppression) |
| `/login`, `/register` | connexion et inscription |
| `/verify-email` | vérification de l'adresse email (lien ou renvoi) |
| `/forgot-password`, `/reset-password` | récupération de mot de passe |
| `/admin` | utilisateurs, hackathons, challenges, équipes, soumissions, ressources, journal |
| `/resources`, `/faq`, `/sponsors`, `/contact` | pages publiques d'information |

Le frontend consomme l'API de deux façons possibles :

- **même origine (défaut)** : rewrite Next `/api/*` vers `API_URL`, cookies
  `httpOnly` transmis automatiquement, et rewrite `/uploads/*` pour le stockage
  local ;
- **domaines séparés** : appels directs vers `NEXT_PUBLIC_API_URL` (CORS +
  cookies `SameSite=None; Secure`).

Les deux modes sont détaillés dans [Déploiement](#déploiement).

Les composants partagés (`components/ui.tsx`, `site-header.tsx`,
`auth-guard.tsx`) et les hooks (`lib/hooks.ts`, `lib/api.ts`) centralisent le
chargement, les mutations, les alertes et la protection des routes.

## Règles métier

- **Une équipe par hackathon** : `HackathonParticipant` est unique par
  `(userId, hackathonId)`. Créer une équipe inscrit automatiquement le leader
  comme participant accepté.
- **Taille d'équipe** : limitée par `hackathon.maxTeamMembers`.
- **Nombre d'équipes** : limité par `hackathon.maxTeams`.
- **Un projet par équipe et par hackathon**, et le challenge choisi doit
  appartenir au même hackathon.
- **Évaluation** : un juge ne peut avoir qu'une évaluation par projet
  (`@@unique([projectId, judgeId])`), la réévaluation met à jour l'existante.
  La note du projet est la moyenne arrondie des évaluations.
- **Classement** : un utilisateur est crédité une seule fois par challenge,
  même s'il l'a résolu par flag **et** par soumission validée.
- **Invitations** : chaque équipe possède un code unique (`AAAA-BBBB-CCCC`)
  régénérable par son leader. Rejoindre par code, demande d'adhésion,
  acceptation et transfert de leadership sont notifiés.
- **Phases** : une phase `qualification` exige une ligne dans
  `hackathon_qualifications` pour que l'utilisateur soit considéré qualifié ;
  les phases `open` sont accessibles à tous. Le classement par phase ne compte
  que les validations et soumissions acceptées dans l'intervalle de la phase.
- **Mot de passe** : les liens de réinitialisation sont des tokens opaques
  hashés SHA-256, valables 1 heure et à usage unique. Toute réinitialisation
  révoque les sessions existantes.
- **Traçabilité** : les actions métier alimentent `activity_logs` et les
  événements sensibles `security_logs`.

## Prisma et migration des données

Le schéma cible utilise **PostgreSQL 16**. Il est basé sur le dump SQL
historique (`backend/test/fixtures/hackathon_db.sql`, MySQL), nettoyé :

- relations explicites et clés étrangères typées ;
- `challenge_submissions.submission_value` ajouté (présent dans le code PHP
  mais absent du dump SQL) ;
- `challenges.points` converti en `Int` ;
- `challenges.created_by` converti en vraie clé étrangère `createdById` vers
  `users` (nullable, `ON DELETE SET NULL`) ;
- `user_progress.progress_data` converti en `Json` ;
- cascades explicites sur les suppressions de hackathon → équipes, challenges,
  projets, participants, messages ;
- `@@unique([projectId, judgeId])` sur les évaluations ;
- `teams.invitation_code` unique et `teams_adhesions` pour les demandes ;
- `phases`, `hackathon_qualifications`, `scores` et `ressources` ajoutés ;
- `project_attachments` pour les livrables ;
- enums Prisma pour les rôles, statuts, difficultés et types de tokens.

Les migrations Prisma ont été **régénérées pour PostgreSQL** : l'historique
MySQL n'est plus utilisé. Une base existante repart donc d'une base vide
(`prisma migrate deploy`), puis les données sont importées avec le script
ci-dessous. PostgreSQL étant sensible à la casse par défaut, les identifiants
(email / username) et les recherches textuelles utilisent `mode: 'insensitive'`
pour conserver le comportement de MySQL.

### Migrer les données existantes

Le scaffold crée une base PostgreSQL neuve. Pour reprendre les données de
l'ancienne base PHP (MySQL), le dépôt fournit un script idempotent
(`backend/scripts/migrate-php.ts`) qui mappe les 21 tables historiques vers le
schéma Prisma :

```bash
# 1. Renseigner la source dans .env
PHP_DATABASE_URL="mysql://user:motdepasse@localhost:3306/hackathon_db"

# 2. Simuler (transaction annulée, aucune écriture)
npm run db:migrate:php -- --dry-run

# 3. Importer (les lignes déjà présentes sont ignorées)
npm run db:migrate:php

# 4. Repartir d'une base cible vide si besoin (destructif)
npm run db:migrate:php -- --reset --yes
```

Le script conserve les `id`, convertit les types PHP (`points` textuels, dates,
JSON de progression), génère les codes d'invitation absents de la source et
ignore les lignes orphelines en les signalant. Un rapport
`{ lues, insérées, ignorées }` est affiché par table. Points sensibles :

- `challenges.points` : `VARCHAR` → `INT` (valeurs non numériques → `0`) ;
- `challenge_submissions.submission_value` : colonne ajoutée côté NestJS ;
- `flags.value` : conservé tel quel (à hasher en production) ;
- `users.password` : hashes bcrypt `$2y$` conservés, vérifiés par `bcryptjs`.

## Déploiement

Le backend et le frontend sont **deux applications et deux images distinctes**.
L'API ne dépend jamais du frontend : son image ne contient aucun code Next.js,
elle ne requiert que PostgreSQL et Redis, et elle continue de fonctionner si le
frontend est arrêté ou redéployé. Le frontend, lui, a besoin de joindre l'API.

### Images Docker

Chaque image ne copie que son application (le contexte de build reste la racine
pour les workspaces npm, mais le code de l'autre application est exclu par
`.dockerignore`) :

```bash
# API NestJS (HTTP)
docker build -f backend/Dockerfile -t esgishub-api .

# Worker BullMQ (même image, mode worker)
# lancé plus bas avec EXECUTION_WORKER_ONLY=true

# Frontend Next.js (standalone)
docker build -f frontend/Dockerfile -t esgishub-web .
```

Les variables `API_URL` et `NEXT_PUBLIC_API_URL` du frontend sont **figées au
build** (variables Next.js) : il faut reconstruire l'image pour les changer.

### Migrations

L'image API expose une cible `migrate` (client Prisma + migrations) :

```bash
docker build --target migrate -f backend/Dockerfile -t esgishub-migrate .
docker run --rm --env-file .env esgishub-migrate
```

Cette commande applique `prisma migrate deploy` et se termine : c'est un job
one-shot, à exécuter avant de démarrer l'API.

### Compose de production

```bash
cp .env.example .env       # renseigner les secrets et les URLs publiques
docker compose -f docker-compose.prod.yml up -d --build
```

Le compose exige `POSTGRES_USER`, `POSTGRES_DB` et `POSTGRES_APP_CREDENTIAL`
dans `.env` (aucun identifiant par défaut n'est codé en dur).

| Service | Rôle | Dépend de |
|---|---|---|
| `postgres` | base de données PostgreSQL | — |
| `redis` | file BullMQ | — |
| `migrate` | applique les migrations puis s'arrête | `postgres` |
| `api` | API HTTP (`:4000`) | `postgres`, `redis`, `migrate` |
| `worker` | exécution de code, sans port HTTP | `postgres`, `redis`, `migrate` |
| `web` | frontend (`:3000`) | `api` |

Le volume `uploads` est partagé par `api` (stockage local). En production
multi-instances, préférer `STORAGE_DRIVER=s3` (MinIO, Scaleway, R2, AWS) : les
uploads ne dépendent alors plus d'un volume local.

### Mode 1 — même origine (recommandé)

Le navigateur ne parle qu'au frontend ; Next proxifie les appels vers l'API.

| Où | Variable | Valeur |
|---|---|---|
| build web | `API_URL` | `http://api:4000` (réseau Docker) ou URL interne |
| build web | `NEXT_PUBLIC_API_URL` | *(vide)* |
| api | `CORS_ORIGIN` | `https://app.example.com` |
| api | `COOKIE_SECURE` | `true` |
| api | `COOKIE_SAMESITE` | `lax` |

Le domaine public du frontend peut être servi par un reverse proxy TLS ; l'API
peut rester interne ou être exposée séparément (Swagger, clients tiers).

### Mode 2 — domaines séparés

L'API est sur `https://api.example.com`, le frontend sur
`https://app.example.com` :

| Où | Variable | Valeur |
|---|---|---|
| build web | `API_URL` | `https://api.example.com` |
| build web | `NEXT_PUBLIC_API_URL` | `https://api.example.com` |
| api | `CORS_ORIGIN` | `https://app.example.com` |
| api | `COOKIE_SECURE` | `true` |
| api | `COOKIE_SAMESITE` | `none` |

```bash
docker build -f frontend/Dockerfile \
  --build-arg API_URL=https://api.example.com \
  --build-arg NEXT_PUBLIC_API_URL=https://api.example.com \
  -t esgishub-web .
```

`SameSite=None` exige HTTPS (le backend refuse `none` sans
`COOKIE_SECURE=true`). `CORS_ORIGIN` accepte plusieurs origines séparées par
des virgules. Les URLs d'uploads stockées en base (`/uploads/...`) sont
préfixées côté frontend par l'origine de l'API.

### Variables par application

| Application | Variables indispensables |
|---|---|
| API | `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `REDIS_URL`, `CORS_ORIGIN`, `COOKIE_SECURE`, `COOKIE_SAMESITE`, `APP_URL` |
| Worker | `DATABASE_URL`, `REDIS_URL`, `EXECUTION_WORKER_ONLY=true` |
| Frontend (build) | `API_URL`, `NEXT_PUBLIC_API_URL` (optionnel) |

`APP_URL` reste l'URL publique du frontend : elle sert à construire les liens
de vérification email et de réinitialisation de mot de passe.

### Vérifier le déploiement

```bash
curl http://localhost:4000/api/health
# {"status":"ok","service":"esgishub-api","database":"up"}

curl -I http://localhost:3000/
```



## Sécurité

- Helmet et limitation de débit globale (`@nestjs/throttler`, 300 req/min/IP)
  activés par défaut.
- Validation stricte des entrées (`whitelist`, `forbidNonWhitelisted`) et filtre
  d'exceptions uniforme.
- Ne jamais committer `.env`.
- Les secrets de l'ancienne base PHP (mot de passe MySQL et `JWT_SECRET`)
  doivent être rotationnés. Le tag `php-baseline` conserve l'ancien historique.
- Les nouveaux comptes doivent vérifier leur email (lien à usage unique,
  24 h) avant de pouvoir se connecter. En production, configurer `SMTP_URL` et
  `APP_URL` pour que les liens soient délivrés et cliquables.
- En production : `COOKIE_SECURE=true`, HTTPS obligatoire, `CORS_ORIGIN` limité
  au domaine du frontend. Si l'API est sur un autre domaine que le frontend,
  ajouter `COOKIE_SAMESITE=none` (refusé sans HTTPS).
- Les flags CTF ne doivent pas être stockés en clair : prévoir un hash.
- L'exécution de code passe par une file BullMQ et un moteur isolé
  (Judge0/Piston) ; en production, lancer le worker dans un processus dédié
  (`EXECUTION_WORKER_ONLY=true`) avec des quotas par utilisateur.
- Les uploads sont limités en taille (2 Mo avatar, 20 Mo livrable) et en types
  MIME. En production, utiliser `STORAGE_DRIVER=s3` avec un bucket privé en
  écriture et public en lecture sur le seul préfixe `S3_PREFIX`.

## État des chantiers

1. [x] Backend NestJS : auth, hackathons, équipes, challenges, projets,
   évaluations, phases, ressources, notifications, administration.
2. [x] Frontend Next.js : parcours public, participant, organisateur et admin.
3. [x] Migration des données PHP vers le schéma Prisma (script + vérifs).
4. [x] Tests automatisés : Jest/Supertest + Testcontainers et Playwright.
5. [x] Stockage objet (S3/MinIO) pour les uploads en production.
6. [x] Purge planifiée des `code_executions` anciennes (cron BullMQ).
7. [x] Suppression du legacy PHP (tag `php-baseline` pour le rollback).
8. [x] Vérification email (lien à usage unique, renvoi, connexion bloquée
   avant validation).

Voir [`docs/migration-plan.md`](./docs/migration-plan.md) pour l'historique de
la migration.
