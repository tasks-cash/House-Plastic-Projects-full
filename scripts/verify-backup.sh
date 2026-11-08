#!/usr/bin/env bash
# =============================================================================
# AgroPulse — verify a backup by restoring it into an ISOLATED, disposable
# MongoDB container. The active database is NEVER touched.
#
# Usage:   ./scripts/verify-backup.sh db/backups/agropulse-XXXX.archive.gz
# =============================================================================
set -euo pipefail

cd "$(dirname "$0")/.."

ARCHIVE="${1:-}"
if [ -z "$ARCHIVE" ] || [ ! -f "$ARCHIVE" ]; then
  echo "Usage: $0 <backup-archive.gz>" >&2
  exit 1
fi

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

MONGO_DATABASE="${MONGO_DATABASE:-agropulse}"
TEST_NAME="agropulse-restore-test-$$"

echo "==> Starting disposable MongoDB container: ${TEST_NAME}"
docker run -d --rm \
  --name "$TEST_NAME" \
  -e MONGO_INITDB_ROOT_USERNAME=verify \
  -e MONGO_INITDB_ROOT_PASSWORD=verify-only \
  mongo:7.0 > /dev/null

cleanup() {
  echo "==> Cleaning up ${TEST_NAME}"
  docker rm -f "$TEST_NAME" > /dev/null 2>&1 || true
}
trap cleanup EXIT

echo "==> Waiting for test MongoDB to accept AUTHENTICATED connections"
ok=0
for _ in $(seq 1 60); do
  if docker exec "$TEST_NAME" mongosh --quiet \
      -u verify -p verify-only --authenticationDatabase admin \
      --eval "db.adminCommand('ping').ok" > /dev/null 2>&1; then
    ok=1
    break
  fi
  sleep 1
done
if [ "$ok" != "1" ]; then
  echo "Test MongoDB did not become ready in time" >&2
  exit 1
fi

echo "==> Restoring archive into the isolated container"
gunzip -c "$ARCHIVE" | docker exec -i "$TEST_NAME" mongorestore \
  --username verify --password verify-only --authenticationDatabase admin \
  --archive

echo "==> Collection counts in restored '${MONGO_DATABASE}' database:"
docker exec "$TEST_NAME" mongosh --quiet \
  --username verify --password verify-only --authenticationDatabase admin \
  --eval "
    const dbx = db.getSiblingDB('${MONGO_DATABASE}');
    const counts = {};
    dbx.getCollectionNames().forEach(c => { counts[c] = dbx.getCollection(c).countDocuments(); });
    printjson(counts);
  "

echo ""
echo "Backup verification PASSED (test container will be removed)."