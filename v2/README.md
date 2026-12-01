# EsgisHub v2 — NestJS + Prisma + Next.js

Nouvelle base technique de la plateforme EsgisHub. Le code PHP existant reste
intact à la racine du dépôt et sert de référence pendant la migration.

## Stack

| Couche | Technologie |
|---|---|
| API | NestJS 11 + TypeScript |
| ORM / DB | Prisma 6 + MySQL 8 |
| Auth | JWT access + refresh token en cookies `httpOnly` |
| Validation | `class-validator` / `class-transformer` |
| Documentation | Swagger (`/api/docs`) |
| Frontend | Next.js 15 (App Router) + React 19 + Tailwind CSS 4 |
| Types partagés | `@esgishub/contracts` (Zod) |
| Infra locale | Docker Compose (MySQL + Redis) |

## Arborescence

```
v2/
├── apps/
│   ├── api/                 # NestJS
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── seed.ts
│   │   └── src/
│   │       ├── auth/
│   │       ├── users/
│   │       ├── prisma/
│   │       ├── common/
│   │       └── config/
│   └── web/                 # Next.js
│       ├── app/
│       └── lib/
├── packages/
│   └── contracts/           # schémas Zod + types partagés
├── docker-compose.yml
├── .env.example
└── package.json             # workspaces npm
```

## Démarrage

### 1. Variables d'environnement

```bash
cd v2
cp .env.example .env
```

Générer deux secrets JWT solides :

```bash
openssl rand -base64 48
openssl rand -base64 48
```

Renseigner `JWT_ACCESS_SECRET` et `JWT_REFRESH_SECRET` dans `.env`.

### 2. Base de données et Redis

```bash
docker compose up -d mysql redis
```

MySQL est exposé sur `localhost:3307` et Redis sur `localhost:6380` (ports
décalés pour ne pas entrer en conflit avec un MySQL ou un Redis déjà installé
sur la machine). Avec :

- base : `hackathon_db`
- utilisateur : `hackuser`
- mot de passe : `hackpass`

Ces ports sont ceux de `.env.example`. Si vous préférez `3306` / `6379`,
modifiez `docker-compose.yml` **et** `DATABASE_URL` / `REDIS_URL`.

### 3. Installation et migration

```bash
npm install
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
```

Le seed crée un compte admin à partir de `ADMIN_EMAIL` et `ADMIN_PASSWORD`.

### 4. Lancer les applications

Dans deux terminaux :

```bash
npm run dev:api   # http://localhost:4000/api
npm run dev:web   # http://localhost:3000
```

- Frontend : http://localhost:3000
- Swagger : http://localhost:4000/api/docs
- Healthcheck : http://localhost:4000/api/health

## Scripts utiles

| Commande | Effet |
|---|---|
| `npm run dev:api` | API NestJS en watch |
| `npm run dev:web` | Next.js en dev |
| `npm run build` | Build contracts + API + web |
| `npm run db:generate` | Génère le client Prisma |
| `npm run db:migrate -- --name <nom>` | Crée une migration |
| `npm run db:deploy` | Applique les migrations en production |
| `npm run db:seed` | Seed admin + technologies |
| `npm run db:studio` | Prisma Studio |

## Authentification

Le flux est volontairement simple et sûr :

1. `POST /api/auth/register` crée le compte et pose deux cookies :
   - `access_token` (15 min par défaut, path `/`)
   - `refresh_token` (30 jours par défaut, path `/api/auth`)
2. `POST /api/auth/login` vérifie l'email **ou** le username.
3. `GET /api/auth/me` lit le cookie `access_token` (ou un Bearer token).
4. `POST /api/auth/refresh` fait tourner le refresh token et en émet un nouveau.
5. `POST /api/auth/logout` révoque le refresh token et supprime les cookies.

Les mots de passe PHP (`$2y$`, bcrypt) sont vérifiés nativement par `bcryptjs`,
puis réécrits en `$2b$` au premier login réussi. Aucun utilisateur existant
n'est perdu lors de la migration.

## Endpoints

### Socle

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/health` | public |
| POST | `/api/auth/register` | public |
| POST | `/api/auth/login` | public |
| POST | `/api/auth/refresh` | cookie refresh |
| POST | `/api/auth/logout` | cookie refresh |
| GET | `/api/auth/me` | authentifié |
| GET | `/api/users/me` | authentifié |
| PATCH | `/api/users/me` | authentifié |
| GET | `/api/users` | admin |
| GET | `/api/users/:id` | soi-même ou admin |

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
| GET | `/api/teams` | authentifié (filtre `hackathonId`, `search`) |
| GET | `/api/teams/:id` | authentifié |
| POST | `/api/teams` | authentifié (devient leader) |
| PATCH | `/api/teams/:id` | leader ou admin |
| DELETE | `/api/teams/:id` | leader ou admin |
| POST | `/api/teams/:id/members` | leader ou admin (`identifier` = email/username) |
| DELETE | `/api/teams/:id/members/:userId` | leader ou admin |
| POST | `/api/teams/:id/leave` | membre non leader |

### Challenges

| Méthode | Route | Accès |
|---|---|---|
| GET | `/api/challenges` | public (filtres `hackathonId`, `difficulty`, `type`, `search`) |
| GET | `/api/challenges/:id` | public (valeurs des flags masquées) |
| GET | `/api/challenges/:id/me` | authentifié (mes soumissions, flags, progression) |
| POST | `/api/challenges/:id/submissions` | authentifié |
| GET | `/api/challenges/:id/submissions` | juge, créateur ou admin |
| PATCH | `/api/challenges/submissions/:submissionId` | juge, créateur ou admin |
| GET | `/api/challenges/:id/flags` | créateur ou admin |
| POST | `/api/challenges/:id/flags` | créateur ou admin |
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
| POST | `/api/projects` | leader de l’équipe (ou admin) |
| PATCH | `/api/projects/:id` | leader ou admin |
| DELETE | `/api/projects/:id` | leader ou admin |
| PATCH | `/api/projects/:id/status` | admin |
| POST | `/api/projects/:id/evaluations` | juge ou admin |

### Règles métier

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

## Prisma

Le schéma est basé sur `backend/database/hackathon_db.sql` de la branche
`production`, nettoyé :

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
- enums Prisma pour les rôles, statuts, difficultés et types de tokens.

### Migrer les données existantes

Le scaffold crée une base neuve. Pour reprendre les données de production :

1. Faire un dump MySQL de l'ancienne base.
2. L'importer dans une base de travail.
3. Utiliser `prisma db pull` pour comparer, puis écrire un script de migration
   (SQL ou TypeScript) qui mappe les anciennes tables vers le nouveau schéma.
4. Vérifier les points sensibles :
   - `challenges.points` : `VARCHAR` → `INT` ;
   - `challenge_submissions.submission_value` : colonne à créer ;
   - `flags.value` : à hasher en production ;
   - `users.password` : conserver les hashes bcrypt `$2y$`.

## Sécurité

- Ne jamais committer `.env`.
- Les secrets de l'ancienne branche `production` (mot de passe MySQL et
  `JWT_SECRET`) doivent être rotationnés.
- En production : `COOKIE_SECURE=true`, HTTPS obligatoire, `CORS_ORIGIN`
  limité au domaine du frontend.
- Les flags CTF ne doivent pas être stockés en clair : prévoir un hash.
- L'exécution de code (Piston/Judge0) ira dans un service isolé + queue
  BullMQ, jamais directement dans le processus API.

## Prochaines étapes

1. Upload de fichiers (avatar, soumissions) via un storage abstrait.
2. Exécution de code asynchrone (BullMQ + Piston **ou** Judge0).
3. Notifications et logs d'activité.
4. Pages Next.js : hackathons, équipes, challenges, projets, leaderboard, admin.
5. Tests e2e (supertest + Testcontainers, Playwright pour le front).
6. Migration des données PHP vers le schéma v2.
5. Pages Next.js : hackathons, dashboard, leaderboard, admin.
6. Tests e2e (supertest + Testcontainers, Playwright pour le front).

Voir `docs/migration-plan.md` pour le plan de bascule depuis le PHP.
