#!/usr/bin/env bash
# =============================================================================
# AgroPulse — MongoDB backup (SAFE: read-only dump of the running database)
#
# Usage:   ./scripts/backup.sh
# Output:  db/backups/agropulse-<timestamp>.archive.gz
# =============================================================================
set -euo pipefail

cd "$(dirname "$0")/.."

# Load secrets from .env without printing them.
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

: "${MONGO_ROOT_USERNAME:?MONGO_ROOT_USERNAME missing in .env}"
: "${MONGO_ROOT_PASSWORD:?MONGO_ROOT_PASSWORD missing in .env}"
MONGO_DATABASE="${MONGO_DATABASE:-agropulse}"

mkdir -p db/backups
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="db/backups/agropulse-${STAMP}.archive.gz"

echo "==> Dumping '${MONGO_DATABASE}' from agropulse-mongo to ${OUT}"
docker compose exec -T agropulse-mongo mongodump \
  --username "$MONGO_ROOT_USERNAME" \
  --password "$MONGO_ROOT_PASSWORD" \
  --authenticationDatabase admin \
  --db "$MONGO_DATABASE" \
  --archive \
  --gzip > "$OUT"

echo "==> Verifying archive integrity (gzip test)"
gzip -t "$OUT"

SIZE="$(du -h "$OUT" | cut -f1)"
echo ""
echo "Backup created: ${OUT} (${SIZE})"
echo "Verify a restore with:  ./scripts/verify-backup.sh ${OUT}"
echo "Restore (disaster recovery only):  ./scripts/restore.sh ${OUT} --yes"