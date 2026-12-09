# Plan de migration PHP → NestJS / Next.js

## Principe

Migration progressive de type **Strangler Fig**, désormais terminée :

- ~~le PHP reste en production pendant la migration~~ ;
- l'API NestJS expose `/api` et le frontend Next.js la consomme ;
- chaque domaine a été basculé page par page ;
- le legacy PHP a été supprimé une fois les parcours critiques couverts
  (branche `chore/remove-php-legacy`, tag `php-baseline` pour rollback).

> État au 9 décembre 2026 : legacy supprimé, application unique à la racine du
> dépôt (backend/ + frontend/), tous les chantiers de migration sont terminés.

## Phase 0 — Stabiliser la source de vérité

1. Choisir `origin/production` comme base canonique.
2. Créer une branche `chore/reconcile-branches`.
3. Y intégrer :
   - les 8 commits Dependabot de `main` ;
   - les 12 commits propres à `admin` après revue.
4. [x] Tagger l'existant : `php-baseline`.
5. Rotationner immédiatement :
   - le mot de passe MySQL qui était commité dans l'ancien backend PHP ;
   - le `JWT_SECRET` ;
   - les éventuels secrets présents dans l'historique Git.
6. Geler les nouvelles fonctionnalités PHP.
7. [x] Supprimer le legacy PHP (branche `chore/remove-php-legacy`) et conserver
   le dump SQL dans `backend/test/fixtures/hackathon_db.sql`.

## Phase 1 — Contrat et données

1. [x] Dump de la base de production
   (`backend/test/fixtures/hackathon_db.sql`).
2. [x] Comparer le dump avec `backend/prisma/schema.prisma`.
3. [x] Script de migration TypeScript idempotent
   (`backend/scripts/migrate-php.ts`, `--dry-run`, `--reset --yes`).
4. [x] Vérifier :
   - les hashes bcrypt `$2y$` (conservés, compatibles `bcryptjs`) ;
   - la conversion des points (`VARCHAR` → `INT`) ;
   - les colonnes manquantes (`submission_value`) ;
   - les flags (conservés en clair, hashage à prévoir en production).
5. [x] Générer ou compléter l'OpenAPI dans Swagger.

La reprise est couverte par `test/php-migration.e2e-spec.ts` : un conteneur
MySQL source est chargé avec le dump et des fixtures, puis le test valide le
dry-run, l'import vers PostgreSQL et une seconde exécution sans doublon.

## Phase 2 — Auth & users

- [x] register / login / refresh / logout / me
- [x] guards JWT + rôles
- [x] profil utilisateur
- [x] reset password + email (token opaque, usage unique, 1 h)
- [x] disponibilité email / username + session `auth/check`
- [x] vérification email (lien à usage unique, renvoi, connexion bloquée
  avant validation)
- [x] liste admin + changement de rôle
- [x] test de fumée e2e (`npm run test:smoke`, 66 vérifications)
- [x] suite Jest/Supertest + Testcontainers (`npm run test:e2e`)
- [x] tests navigateur Playwright (`npm run test:e2e:web`)

## Phase 3 — Hackathons & équipes

- [x] CRUD hackathons
- [x] inscriptions participants
- [x] équipes, membres, leader (ajout direct par email/username)
- [x] codes d'invitation, demandes d'adhésion, transfert de leader
- [x] stats hackathon (compteurs équipes/participants/challenges/projets)
- [x] classement du hackathon
- [x] phases + qualifications

## Phase 4 — Challenges & soumissions

- [x] CRUD challenges + technologies
- [x] flags / validation (anti-double validation)
- [x] soumissions dev et sécurité (revue juge/organisateur)
- [x] scoring et leaderboard (un crédit par utilisateur et challenge)
- [x] scores par phase + recalcul figé
- [x] exécution de code synchrone (Judge0/Piston, 503 si non configuré)
- [x] exécution de code asynchrone (BullMQ + Judge0/Piston) + quota quotidien
- [x] purge planifiée de l'historique d'exécution (BullMQ Job Scheduler)

## Phase 5 — Projets & évaluations

- [x] soumission de projet
- [x] évaluations juges (une par juge et par projet)
- [x] moyennes et classement
- [x] livrables de projet (upload, liste, suppression)
- [x] stockage abstrait local / S3 (MinIO, Scaleway, R2) avec bucket auto-créé

## Phase 6 — Admin, notifications, logs

- [x] dashboard admin (stats, listes, activité)
- [x] gestion utilisateurs (rôle, statut, garde-fou dernier admin)
- [x] gestion hackathons / équipes / soumissions
- [x] notifications (+ lecture, tout lire, suppression)
- [x] logs d'activité et de sécurité
- [x] ressources pédagogiques et chat de hackathon
- [x] crons via BullMQ Job Scheduler (purge des exécutions)

## Phase 7 — Frontend Next.js

Ordre de bascule recommandé :

1. [x] pages publiques : accueil, hackathons, équipes, challenges, projets,
   leaderboard, ressources ;
2. [x] auth (login, register) et protection des routes ;
3. [x] dashboard participant et profil ;
4. [x] challenges + éditeur/exécuteur de code ;
5. [x] admin (utilisateurs, équipes, soumissions, activité) ;
6. [x] tests de fumée Playwright.

## Critères de sortie

- tous les parcours critiques ont un test e2e ;
- les données de production sont migrées et vérifiées ;
- les cookies sont `Secure` + `SameSite` corrects ;
- aucune route PHP n'est encore utilisée ;
- sauvegarde de la base et procédure de rollback documentées.

## Risques

| Risque | Mitigation |
|---|---|
| Perte de fonctionnalités cachées dans les branches | audit commit par commit de `admin` |
| Mots de passe existants incompatibles | bcrypt `$2y$` supporté + rehash au login |
| Scope trop large | migration domaine par domaine, pas de big bang |
| Exécution de code dangereuse | service isolé + queue + timeouts |
| Équipe junior TypeScript | commencer par auth/users, revue de code régulière |
