#!/usr/bin/env bash
# =============================================================================
# AgroPulse — restore a backup into the RUNNING agropulse-mongo container
#
# ⚠️  DISASTER RECOVERY ONLY. This writes into the active database.
# For safe testing use ./scripts/verify-backup.sh (isolated container).
#
# Usage:   ./scripts/restore.sh db/backups/agropulse-XXXX.archive.gz --yes
# =============================================================================
set -euo pipefail

cd "$(dirname "$0")/.."

ARCHIVE="${1:-}"
CONFIRM="${2:-}"

if [ -z "$ARCHIVE" ] || [ ! -f "$ARCHIVE" ]; then
  echo "Usage: $0 <backup-archive.gz> --yes" >&2
  exit 1
fi

if [ "$CONFIRM" != "--yes" ]; then
  echo "Refusing to restore into the ACTIVE database without explicit confirmation." >&2
  echo "Usage: $0 $ARCHIVE --yes" >&2
  echo "(For safe testing, use ./scripts/verify-backup.sh instead.)" >&2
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

echo "==> Pre-restore safety dump (so this restore can itself be undone)"
./scripts/backup.sh

echo "==> Restoring ${ARCHIVE} into '${MONGO_DATABASE}' (agropulse-mongo)"
gunzip -c "$ARCHIVE" | docker compose exec -T agropulse-mongo mongorestore \
  --username "$MONGO_ROOT_USERNAME" \
  --password "$MONGO_ROOT_PASSWORD" \
  --authenticationDatabase admin \
  --nsInclude "${MONGO_DATABASE}.*" \
  --archive

echo "Restore finished. Verify the application at http://localhost:4070"