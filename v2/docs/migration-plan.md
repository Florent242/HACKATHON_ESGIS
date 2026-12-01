# Plan de migration PHP → NestJS / Next.js

## Principe

Migration progressive de type **Strangler Fig** :

- le PHP reste en production pendant la migration ;
- la nouvelle API est exposée sur `/api/v2` (ou un sous-domaine) ;
- le frontend Next.js consomme l'API NestJS ;
- chaque domaine migré est basculé page par page ;
- le PHP est supprimé seulement quand tous les parcours critiques sont couverts.

## Phase 0 — Stabiliser la source de vérité

1. Choisir `origin/production` comme base canonique.
2. Créer une branche `chore/reconcile-branches`.
3. Y intégrer :
   - les 8 commits Dependabot de `main` ;
   - les 12 commits propres à `admin` après revue.
4. Tagger l'existant : `php-baseline`.
5. Rotationner immédiatement :
   - le mot de passe MySQL commité dans `backend/models/Database.php` ;
   - le `JWT_SECRET` ;
   - les éventuels secrets présents dans l'historique Git.
6. Geler les nouvelles fonctionnalités PHP.

## Phase 1 — Contrat et données

1. Dump de la base de production.
2. Comparer le dump avec `apps/api/prisma/schema.prisma`.
3. Écrire un script de migration des données (SQL ou TypeScript).
4. Vérifier :
   - les hashes bcrypt `$2y$` ;
   - la conversion des points ;
   - les colonnes manquantes (`submission_value`) ;
   - les flags à hasher.
5. Générer ou compléter l'OpenAPI dans Swagger.

## Phase 2 — Auth & users

- [x] register / login / refresh / logout / me
- [x] guards JWT + rôles
- [x] profil utilisateur
- [ ] reset password + email
- [ ] vérification email / OTP
- [ ] liste admin + changement de rôle
- [ ] tests e2e

## Phase 3 — Hackathons & équipes

- [x] CRUD hackathons (phases à venir)
- [x] inscriptions participants
- [x] équipes, membres, leader (invitations par email/username)
- [x] stats hackathon (compteurs équipes/participants/challenges/projets)
- [x] classement du hackathon

## Phase 4 — Challenges & soumissions

- [x] CRUD challenges + technologies
- [x] flags / validation (anti-double validation)
- [x] soumissions dev et sécurité (revue juge/organisateur)
- [x] scoring et leaderboard (un crédit par utilisateur et challenge)
- [ ] exécution de code asynchrone

## Phase 5 — Projets & évaluations

- [x] soumission de projet
- [x] évaluations juges (une par juge et par projet)
- [x] moyennes et classement
- [ ] téléchargements de livrables

## Phase 6 — Admin, notifications, logs

- [ ] dashboard admin
- [ ] gestion utilisateurs / équipes / soumissions
- [ ] notifications
- [ ] logs d'activité et de sécurité
- [ ] crons via `@nestjs/schedule` ou BullMQ

## Phase 7 — Frontend Next.js

Ordre de bascule recommandé :

1. pages publiques : accueil, hackathons, leaderboard, sponsors, ressources ;
2. auth ;
3. dashboard participant ;
4. challenges + éditeur de code ;
5. admin.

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
