#!/usr/bin/env bash
# =============================================================================
# AgroPulse — initialize first accounts in the DOCKER database (idempotent).
#
# Creates owner/admin/manager ONLY if missing. Never overwrites existing
# accounts or passwords.
#
# How it works: the bcrypt password hash is computed on the host (project
# dependencies) and the user documents are inserted via mongosh inside the
# mongo container — so no database port needs to be exposed to the host.
#
# Usage:   SEED_PASSWORD='<strong-password>' ./scripts/bootstrap-users.sh
# =============================================================================
set -euo pipefail

cd "$(dirname "$0")/.."

: "${SEED_PASSWORD:?Set SEED_PASSWORD first (e.g. SEED_PASSWORD='...' ./scripts/bootstrap-users.sh)}"

if [ "${#SEED_PASSWORD}" -lt 8 ]; then
  echo "SEED_PASSWORD must be at least 8 characters" >&2
  exit 1
fi

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

: "${MONGO_ROOT_USERNAME:?MONGO_ROOT_USERNAME missing in .env}"
: "${MONGO_ROOT_PASSWORD:?MONGO_ROOT_PASSWORD missing in .env}"
MONGO_DATABASE="${MONGO_DATABASE:-agropulse}"

echo "==> Computing bcrypt hash (host-side, value not printed)"
SEED_HASH="$(node -e "require('bcryptjs').hash(process.env.SEED_PASSWORD, 12).then(h => { process.stdout.write(h); process.exit(0); }).catch(() => process.exit(1));")"

echo "==> Creating missing accounts in '${MONGO_DATABASE}' (existing accounts untouched)"
docker compose exec -T \
  -e SEED_HASH="$SEED_HASH" \
  -e SEED_DB="$MONGO_DATABASE" \
  agropulse-mongo mongosh \
    -u "$MONGO_ROOT_USERNAME" -p "$MONGO_ROOT_PASSWORD" \
    --authenticationDatabase admin --quiet <<'EOF'
const dbx = db.getSiblingDB(process.env.SEED_DB || 'agropulse');
const hash = process.env.SEED_HASH;
const accounts = [
  { name: 'Owner',   email: 'owner@tasks.cash',   username: 'owner',   phone: '+213000000000', role: 'owner' },
  { name: 'Admin',   email: 'admin@tasks.cash',   username: 'admin',   role: 'admin' },
  { name: 'Manager', email: 'manager@tasks.cash', username: 'manager', role: 'manager' },
];
for (const a of accounts) {
  const ex = dbx.users.findOne({ $or: [{ email: a.email }, { username: a.username }] });
  if (ex) { print('skipped (exists): ' + a.email); continue; }
  dbx.users.insertOne({
    ...a, passwordHash: hash, isActive: true,
    createdAt: new Date(), updatedAt: new Date(),
  });
  print('created: ' + a.email);
}
EOF

echo "Done. Existing accounts were left unchanged."