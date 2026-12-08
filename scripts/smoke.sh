#!/usr/bin/env bash
#
# Test de fumee de bout en bout de l'API EsgisHub.
#
# Prerequis : API demarree, base migree et seedee, `curl` et `jq` installes.
#
#   npm run test:smoke
#   API_URL=http://localhost:4000/api API_LOG=/tmp/esg-api.log npm run test:smoke
#
# Chaque execution cree ses propres donnees (suffixe horodate) : le script est
# rejouable sans reinitialiser la base. Le scenario de reinitialisation de mot
# de passe est saute si API_LOG n'est pas fourni (le lien est journalise).
#
set -uo pipefail

API_URL=${API_URL:-http://localhost:4000/api}
API_LOG=${API_LOG:-}
SUFFIX=$(date +%s)
TMPDIR_SMOKE=$(mktemp -d)
JSON='Content-Type: application/json'

ADMIN_EMAIL=${ADMIN_EMAIL:-admin@esgishub.local}
ADMIN_PASSWORD=${ADMIN_PASSWORD:-ChangeMe123!}
JUDGE_EMAIL=${JUDGE_EMAIL:-judge@esgishub.local}
JUDGE_PASSWORD=${JUDGE_PASSWORD:-Judge12345!}

PASS=0
FAIL=0
FAILED_NAMES=()

step() { printf '\n=== %s ===\n' "$*"; }

ok() { PASS=$((PASS + 1)); printf '  OK   %s\n' "$*"; }
ko() { FAIL=$((FAIL + 1)); FAILED_NAMES+=("$*"); printf '  FAIL %s\n' "$*"; }

# call METHOD PATH [curl args...] ; body -> $TMPDIR_SMOKE/body, code -> $CODE
call() {
  local method=$1 path=$2
  shift 2
  CODE=$(curl -s -o "$TMPDIR_SMOKE/body" -w '%{http_code}' -X "$method" "$@" "$API_URL$path")
  BODY=$(cat "$TMPDIR_SMOKE/body")
}

expect_code() {
  local expected=$1 label=$2
  if [[ "$CODE" == "$expected" ]]; then
    ok "$label ($CODE)"
  else
    ko "$label (attendu $expected, recu $CODE)"
  fi
}

# expect_json <expression jq> <valeur attendue> <label>
expect_json() {
  local filter=$1 expected=$2 label=$3 actual
  actual=$(printf '%s' "$BODY" | jq -r "$filter" 2>/dev/null)
  if [[ "$actual" == "$expected" ]]; then
    ok "$label"
  else
    ko "$label (attendu '$expected', recu '$actual')"
  fi
}

login() { # <jar> <identifier> <password>
  curl -sf -c "$1" -H "$JSON" \
    -d "{\"identifier\":\"$2\",\"password\":\"$3\"}" \
    "$API_URL/auth/login" >/dev/null
}

step '0. Sante et comptes de demonstration'
call GET /health
expect_code 200 'API joignable'
expect_json '.database' 'up' 'base de donnees connectee'

login "$TMPDIR_SMOKE/admin.jar" "$ADMIN_EMAIL" "$ADMIN_PASSWORD" || { echo 'Connexion admin impossible'; exit 1; }
login "$TMPDIR_SMOKE/judge.jar" "$JUDGE_EMAIL" "$JUDGE_PASSWORD" || { echo 'Connexion juge impossible'; exit 1; }
ok 'connexions admin et juge (comptes du seed)'

# Les deux participants sont crees par le test : il est rejouable sur une base
# deja utilisee, sans dependre de l'historique des comptes de demonstration.
P1_EMAIL="smoke-a-$SUFFIX@example.com"
P1_USER="smokea$SUFFIX"
call POST /auth/register -H "$JSON" \
  -d "{\"username\":\"$P1_USER\",\"fullname\":\"Smoke A $SUFFIX\",\"email\":\"$P1_EMAIL\",\"password\":\"Smoke123!\",\"school\":\"ESGIS\",\"studyLevel\":\"L2\"}"
expect_code 201 'inscription du participant principal'
P1_ID=$(printf '%s' "$BODY" | jq -r .user.id)
login "$TMPDIR_SMOKE/p1.jar" "$P1_EMAIL" 'Smoke123!' && ok 'connexion du participant principal'

P2_EMAIL="smoke-b-$SUFFIX@example.com"
P2_USER="smokeb$SUFFIX"
call POST /auth/register -H "$JSON" \
  -d "{\"username\":\"$P2_USER\",\"fullname\":\"Smoke B $SUFFIX\",\"email\":\"$P2_EMAIL\",\"password\":\"Smoke123!\",\"school\":\"ESGIS\",\"studyLevel\":\"L2\"}"
expect_code 201 'inscription du 2e participant'
P2_ID=$(printf '%s' "$BODY" | jq -r .user.id)
login "$TMPDIR_SMOKE/p2.jar" "$P2_EMAIL" 'Smoke123!' && ok 'connexion du 2e participant'

step '1. Hackathon, challenge et flag'
call POST /hackathons -b "$TMPDIR_SMOKE/admin.jar" -H "$JSON" \
  -d "{\"name\":\"Hackathon Smoke $SUFFIX\",\"description\":\"Validation automatisee\",\"startDate\":\"2026-01-01T08:00:00.000Z\",\"endDate\":\"2027-12-31T18:00:00.000Z\",\"rules\":\"Reglement\",\"maxTeams\":10,\"maxTeamMembers\":4,\"location\":\"Cotonou\"}"
expect_code 201 'creation du hackathon (admin)'
HAK_ID=$(printf '%s' "$BODY" | jq -r .hackathon.id)

call POST /challenges -b "$TMPDIR_SMOKE/admin.jar" -H "$JSON" \
  -d "{\"title\":\"Challenge Smoke $SUFFIX\",\"type\":\"web\",\"points\":100,\"description\":\"Trouvez le flag\",\"difficulty\":\"medium\",\"hackathonId\":$HAK_ID,\"technologies\":[\"PHP\",\"MySQL\",\"PHP\"]}"
expect_code 201 'creation du challenge (technologies dedupliquees)'
CHA_ID=$(printf '%s' "$BODY" | jq -r .challenge.id)
expect_json '[.challenge.technologies[].technology.name] | length' '2' 'technologies dedupliquees'

call POST "/challenges/$CHA_ID/flags" -b "$TMPDIR_SMOKE/admin.jar" -H "$JSON" \
  -d '{"name":"flag-smoke","value":"ESGIS{smoke}","points":50}'
expect_code 201 'creation du flag'

call GET "/challenges/$CHA_ID"
expect_json '.challenge.flags[0].value // "masque"' 'masque' 'valeur du flag masquee en public'

step '2. Equipe et validation du flag (anti-double credit)'
call POST /teams -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" \
  -d "{\"name\":\"Team Smoke $SUFFIX\",\"hackathonId\":$HAK_ID}"
expect_code 201 'creation de l equipe'
TEAM_ID=$(printf '%s' "$BODY" | jq -r .team.id)

call POST /teams -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" \
  -d "{\"name\":\"Team Smoke Bis $SUFFIX\",\"hackathonId\":$HAK_ID}"
expect_code 409 'un utilisateur ne peut avoir deux equipes'

call POST "/challenges/$CHA_ID/flags/validate" -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" \
  -d '{"value":"ESGIS{smoke}"}'
expect_code 200 'validation du flag'
expect_json '.challengePoints' '100' 'points du challenge credités une fois'

call POST "/challenges/$CHA_ID/flags/validate" -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" \
  -d '{"value":"ESGIS{smoke}"}'
expect_code 409 'revalidation du meme flag refusee'

call POST "/challenges/$CHA_ID/submissions" -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" \
  -d '{"submissionValue":"une reponse de test"}'
expect_code 201 'soumission de reponse'
SUB_ID=$(printf '%s' "$BODY" | jq -r .submission.id)

call PATCH "/challenges/submissions/$SUB_ID" -b "$TMPDIR_SMOKE/admin.jar" -H "$JSON" \
  -d '{"status":"active","points":100}'
expect_code 200 'revue de la soumission (admin)'

call GET "/hackathons/$HAK_ID/leaderboard"
expect_json "[.ranking[] | select(.user.id == $P1_ID)][0].points" '100' 'leaderboard sans double comptage'
expect_json "[.ranking[] | select(.user.id == $P1_ID)][0].solvedChallenges" '1' 'un seul challenge resolu'

step '3. Phases et qualifications'
call POST "/hackathons/$HAK_ID/phases" -b "$TMPDIR_SMOKE/admin.jar" -H "$JSON" \
  -d '{"name":"Phase smoke","phaseType":"qualification","start":"2026-01-01T08:00:00.000Z","end":"2027-12-31T18:00:00.000Z","position":0}'
expect_code 201 'creation de la phase'
PHASE_ID=$(printf '%s' "$BODY" | jq -r .phase.id)

call GET "/hackathons/$HAK_ID/phases/active" -b "$TMPDIR_SMOKE/p1.jar"
expect_json '.qualified' 'false' 'phase de qualification non acquise par defaut'

call POST "/hackathons/$HAK_ID/phases/$PHASE_ID/qualify" -b "$TMPDIR_SMOKE/admin.jar" -H "$JSON" \
  -d "{\"userId\":$P1_ID}"
expect_code 201 'qualification du participant'

call GET "/hackathons/$HAK_ID/phases/active" -b "$TMPDIR_SMOKE/p1.jar"
expect_json '.qualified' 'true' 'participant qualifie sur la phase active'

call POST "/hackathons/$HAK_ID/phases" -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" \
  -d '{"name":"Interdite","start":"2026-01-01T08:00:00.000Z","end":"2027-01-01T08:00:00.000Z"}'
expect_code 403 'un participant ne peut pas creer de phase'

step '4. Ressources et messagerie du hackathon'
call POST "/hackathons/$HAK_ID/resources" -b "$TMPDIR_SMOKE/admin.jar" -H "$JSON" \
  -d '{"title":"Guide du participant","description":"Reglement","type":"document","url":"https://example.com/guide.pdf"}'
expect_code 201 'creation de la ressource'
RES_ID=$(printf '%s' "$BODY" | jq -r .resource.id)

call GET "/hackathons/$HAK_ID/resources"
expect_json '.items | length' '1' 'ressource listee publiquement'

call DELETE "/resources/$RES_ID" -b "$TMPDIR_SMOKE/admin.jar"
expect_code 204 'suppression de la ressource'

call POST "/hackathons/$HAK_ID/messages" -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" \
  -d '{"message":"Bonjour tout le monde !"}'
expect_code 201 'envoi d un message'
MSG_ID=$(printf '%s' "$BODY" | jq -r .message.id)

call GET "/hackathons/$HAK_ID/messages" -b "$TMPDIR_SMOKE/p2.jar"
expect_code 200 'lecture des messages'

call DELETE "/messages/$MSG_ID" -b "$TMPDIR_SMOKE/p1.jar"
expect_code 204 'suppression de son propre message'

step '5. Invitations et demandes d adhesion'
call GET "/teams/$TEAM_ID/invitation-code" -b "$TMPDIR_SMOKE/p1.jar"
expect_code 200 'lecture du code d invitation'
INVITE=$(printf '%s' "$BODY" | jq -r .team.invitationCode)

call POST /teams/join -b "$TMPDIR_SMOKE/p2.jar" -H "$JSON" -d "{\"code\":\"$INVITE\"}"
expect_code 201 'rejoindre une equipe par code'
expect_json '.team.members | length' '2' 'deux membres dans l equipe'

call PATCH "/teams/$TEAM_ID/leader" -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" \
  -d "{\"userId\":$P2_ID}"
expect_code 200 'transfert du leadership au 2e membre'

call PATCH "/teams/$TEAM_ID/leader" -b "$TMPDIR_SMOKE/p2.jar" -H "$JSON" \
  -d "{\"userId\":$P1_ID}"
expect_code 200 'retour du leadership au leader initial'

step '6. Projet, evaluations et livrables'
call POST /projects -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" \
  -d "{\"name\":\"Projet Smoke $SUFFIX\",\"description\":\"Solution\",\"teamId\":$TEAM_ID,\"hackathonId\":$HAK_ID,\"challengeId\":$CHA_ID,\"repositoryUrl\":\"https://github.com/example/smoke\"}"
expect_code 201 'soumission du projet'
PROJECT_ID=$(printf '%s' "$BODY" | jq -r .project.id)

call POST "/projects/$PROJECT_ID/evaluations" -b "$TMPDIR_SMOKE/judge.jar" -H "$JSON" \
  -d '{"score":80,"criteria":"Qualite","comments":"Premiere note"}'
expect_code 201 'premiere evaluation du juge'
expect_json '.projectScore' '80' 'note du projet'

call POST "/projects/$PROJECT_ID/evaluations" -b "$TMPDIR_SMOKE/judge.jar" -H "$JSON" \
  -d '{"score":90,"criteria":"Qualite","comments":"Note revue"}'
expect_code 201 'reevaluation du meme juge (upsert)'
expect_json '.projectScore' '90' 'moyenne recalculee'
expect_json '.evaluationsCount' '1' 'une seule evaluation par juge'

printf 'livrable de test\n' > "$TMPDIR_SMOKE/livrable.txt"
call POST "/projects/$PROJECT_ID/attachments" -b "$TMPDIR_SMOKE/p1.jar" \
  -F "file=@$TMPDIR_SMOKE/livrable.txt;type=text/plain"
expect_code 201 'depot du livrable'
ATTACHMENT_URL=$(printf '%s' "$BODY" | jq -r .attachment.url)

call DELETE "/attachments/$(printf '%s' "$BODY" | jq -r .attachment.id)" -b "$TMPDIR_SMOKE/p1.jar"
expect_code 204 'suppression du livrable'

step '7. Avatar et service statique'
cp /tmp/avatar.png "$TMPDIR_SMOKE/avatar.png" 2>/dev/null || {
  python3 - "$TMPDIR_SMOKE/avatar.png" <<'PY'
import struct, sys, zlib

def chunk(tag, data):
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(b'\x00\xff\x00\x00')) + chunk(b'IEND', b'')
open(sys.argv[1], 'wb').write(png)
PY
}
call POST /uploads/avatar -b "$TMPDIR_SMOKE/p1.jar" -F "file=@$TMPDIR_SMOKE/avatar.png;type=image/png"
expect_code 201 'envoi de l avatar'
AVATAR_URL=$(printf '%s' "$BODY" | jq -r .user.profilePicture)
STATIC_CODE=$(curl -s -o /dev/null -w '%{http_code}' "${API_URL%/api}$AVATAR_URL")
[[ "$STATIC_CODE" == '200' ]] && ok 'avatar servi sur /uploads' || ko "avatar servi sur /uploads (recu $STATIC_CODE)"

printf 'pas une image' > "$TMPDIR_SMOKE/fake.txt"
call POST /uploads/avatar -b "$TMPDIR_SMOKE/p1.jar" -F "file=@$TMPDIR_SMOKE/fake.txt;type=text/plain"
expect_code 400 'type de fichier refuse'

step '8. Securite et validation'
call GET /admin/stats -b "$TMPDIR_SMOKE/p1.jar"
expect_code 403 'un participant ne peut pas lire les stats admin'

call GET "/users/$P1_ID/dashboard" -b "$TMPDIR_SMOKE/p2.jar"
expect_code 403 'un participant ne peut pas voir le tableau de bord d un autre'

call POST /hackathons -b "$TMPDIR_SMOKE/admin.jar" -H "$JSON" \
  -d '{"name":"Dates KO","description":"Test","startDate":"2027-01-01T08:00:00.000Z","endDate":"2026-01-01T08:00:00.000Z","rules":"Regles"}'
expect_code 400 'dates inversees refusees'

call POST /hackathons -b "$TMPDIR_SMOKE/admin.jar" -H "$JSON" \
  -d '{"name":"Champ KO","description":"Test","startDate":"2026-01-01T08:00:00.000Z","endDate":"2027-01-01T08:00:00.000Z","rules":"Regles","pirate":true}'
expect_code 400 'champ inconnu refuse'

call GET '/hackers?limit=999' -b "$TMPDIR_SMOKE/p1.jar"
expect_code 400 'limite de pagination bornee'

call GET /notifications -b "$TMPDIR_SMOKE/p1.jar"
UNREAD=$(printf '%s' "$BODY" | jq -r .unreadCount)
call POST /notifications/read-all -b "$TMPDIR_SMOKE/p1.jar"
expect_code 200 'marquer toutes les notifications comme lues'
call GET /notifications -b "$TMPDIR_SMOKE/p1.jar"
expect_json '.unreadCount' '0' 'aucune notification non lue'
[[ "${UNREAD:-0}" -ge 1 ]] && ok 'notifications metier recues' || ko 'notifications metier recues'

step '9. Execution de code asynchrone'
call GET /execute/languages
expect_code 200 'langages disponibles'
PROVIDER=$(printf '%s' "$BODY" | jq -r .provider)

call POST /execute -b "$TMPDIR_SMOKE/p1.jar" -H "$JSON" -d '{"language":"python","sourceCode":"print(1)"}'
if [[ "$PROVIDER" == 'null' ]]; then
  expect_code 503 'moteur non configure : 503 explicite'
else
  expect_code 202 'execution acceptee dans la file (202)'
  EXECUTION_ID=$(printf '%s' "$BODY" | jq -r .execution.id)
  EXECUTION_STATUS=$(printf '%s' "$BODY" | jq -r .execution.status)
  for _ in $(seq 1 40); do
    [[ "$EXECUTION_STATUS" == 'completed' || "$EXECUTION_STATUS" == 'failed' ]] && break
    sleep 0.3
    call GET "/execute/$EXECUTION_ID" -b "$TMPDIR_SMOKE/p1.jar"
    EXECUTION_STATUS=$(printf '%s' "$BODY" | jq -r .execution.status)
  done
  [[ "$EXECUTION_STATUS" == 'completed' ]] && ok "execution terminee par le worker ($PROVIDER)" \
    || ko "execution terminee par le worker (statut $EXECUTION_STATUS)"

  call GET "/execute/$EXECUTION_ID" -b "$TMPDIR_SMOKE/p2.jar"
  expect_code 403 'execution illisible par un autre utilisateur'

  call GET '/execute?limit=5' -b "$TMPDIR_SMOKE/p1.jar"
  expect_code 200 'historique des executions'
  expect_json '.items | length >= 1' 'true' 'execution presente dans l historique'

  call GET /execute/quota -b "$TMPDIR_SMOKE/p1.jar"
  expect_code 200 'quota d execution'
  expect_json '.used >= 1' 'true' 'quota consomme'
fi

step '10. Reinitialisation de mot de passe'
if [[ -z "$API_LOG" ]]; then
  echo '  (saute : API_LOG non fourni)'
else
  R_EMAIL="reset$SUFFIX@example.com"
  call POST /auth/register -H "$JSON" \
    -d "{\"username\":\"reset$SUFFIX\",\"fullname\":\"Reset $SUFFIX\",\"email\":\"$R_EMAIL\",\"password\":\"Avant123!\",\"school\":\"ESGIS\",\"studyLevel\":\"L2\"}"
  expect_code 201 'inscription du compte de reset'

  call POST /auth/forgot-password -H "$JSON" -d "{\"email\":\"$R_EMAIL\"}"
  expect_code 200 'demande de reinitialisation'
  sleep 1
  TOKEN=$(grep -oE 'reset-password\?token=[A-Za-z0-9_-]+' "$API_LOG" | tail -1 | cut -d= -f2)
  if [[ -n "${TOKEN:-}" ]]; then
    ok 'lien de reinitialisation journalise'
    call POST /auth/reset-password -H "$JSON" -d "{\"token\":\"$TOKEN\",\"password\":\"Apres123!\"}"
    expect_code 200 'reinitialisation avec le token'
    call POST /auth/login -H "$JSON" -d "{\"identifier\":\"$R_EMAIL\",\"password\":\"Avant123!\"}"
    expect_code 401 'ancien mot de passe invalide'
    call POST /auth/login -H "$JSON" -d "{\"identifier\":\"$R_EMAIL\",\"password\":\"Apres123!\"}"
    expect_code 200 'nouveau mot de passe accepte'
    call POST /auth/reset-password -H "$JSON" -d "{\"token\":\"$TOKEN\",\"password\":\"Encore123!\"}"
    expect_code 401 'token a usage unique'
  else
    ko 'lien de reinitialisation journalise'
  fi
  call POST /auth/reset-password -H "$JSON" -d '{"token":"token-bidon","password":"Bidon123!"}'
  expect_code 401 'token inconnu refuse'
fi

printf '\n========================================\n'
printf 'Resultat : %d OK, %d echec(s)\n' "$PASS" "$FAIL"
if [[ $FAIL -gt 0 ]]; then
  printf 'Echecs :\n'
  printf '  - %s\n' "${FAILED_NAMES[@]}"
fi
printf 'Donnees de test : hackathon=%s challenge=%s equipe=%s projet=%s\n' "$HAK_ID" "$CHA_ID" "$TEAM_ID" "$PROJECT_ID"
printf 'Reponses brutes : %s\n' "$TMPDIR_SMOKE"
printf '========================================\n'

[[ $FAIL -eq 0 ]]
