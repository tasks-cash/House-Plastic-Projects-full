# AgroPulse

Agricultural / greenhouse management platform — Next.js 15 (App Router) + MongoDB.

- **App URL:** http://localhost:4070
- **Stack:** Next.js 15, TypeScript, Tailwind CSS, Mongoose (MongoDB), JWT auth, next-intl (English / العربية)
- **Modules:** Dashboard, Sales, Debts, Expenses, Employees, Tasks, Daily Reports, plus a payments ledger, CSV import/export, and greenhouse/season records.

---

## Requirements

- Docker Engine (20.10+)
- Docker Compose plugin (v2: `docker compose`)

For host development only: Node.js 22+, pnpm 9 (`corepack enable`), and a reachable MongoDB.

---

## Quick start (Docker)

```bash
# 1. Configure environment (generate strong secrets — see "Environment")
cp .env.example .env
#    fill in: JWT_SECRET, MONGO_ROOT_USERNAME, MONGO_ROOT_PASSWORD,
#             MONGO_APP_USERNAME, MONGO_APP_PASSWORD  (see .env.example hints)

# 2. Build and start everything
docker compose up -d --build
```

The application is then available at **http://localhost:4070**.

Architecture:

```text
browser → agropulse-app  (Next.js, port 4070 published to the host)
             │  private network: agropulse-network
             ▼
        agropulse-mongo  (MongoDB 7, INTERNAL ONLY — no host port)
             │
             ▼
        named volume agropulse_mongo_data  (persistent database storage)
```

- `agropulse-app` connects to MongoDB through the Docker service name
  `agropulse-mongo` (never `127.0.0.1` — inside a container that would be
  the container itself).
- MongoDB is **not** exposed to the host or the internet.
- Data lives in the named volume `agropulse_mongo_data` and survives
  container restarts, recreations, and image rebuilds.

---

## Daily operations

```bash
docker compose ps                 # status (note the "healthy" columns)
docker compose logs -f            # all logs
docker compose logs -f agropulse-app        # application logs only
docker compose logs -f agropulse-mongo      # database logs only
docker compose restart           # restart both services
docker compose down               # STOP (data is preserved!)
docker compose up -d --build      # rebuild app image and start
```

**Volume safety**

- `docker compose down` — stops containers; **named volumes are preserved**.
- `docker compose down -v` — ⚠️ **DELETES the database volume. Never run this.**
- `docker volume prune` — ⚠️ can remove volumes. Never run this on this host.

### Health checks

```bash
docker compose ps                                   # health column
curl -s http://localhost:4070/api/health            # app + database status
docker compose exec -T agropulse-mongo mongosh --quiet --eval "db.adminCommand('ping')"
```

`/api/health` reports application liveness and database connectivity
(HTTP 200 = healthy, 503 = database unavailable). It exposes no secrets.

---

## Backup and restore

Backups are gzip-compressed MongoDB archives stored in `db/backups/`.

```bash
./scripts/backup.sh                                  # create timestamped backup
./scripts/verify-backup.sh db/backups/<file>.gz       # verify in an ISOLATED container
./scripts/restore.sh db/backups/<file>.gz --yes       # disaster recovery (active DB!)
```

- `backup.sh` — read-only `mongodump` of the running database + integrity test.
- `verify-backup.sh` — restores the archive into a **disposable** MongoDB
  container, prints collection counts, then removes the test container.
  The active database is never touched during verification.
- `restore.sh` — takes a fresh safety dump first, then restores into the
  active database. Requires explicit `--yes` confirmation.

Recommended: run `backup.sh` daily (cron/systemd timer) and copy
`db/backups/` to separate storage.

---

## Environment configuration

Copy `.env.example` → `.env` for Docker (Compose reads `.env`), or →
`.env.local` for host development (`pnpm dev` reads it directly).

| Variable | Purpose |
|----------|---------|
| `JWT_SECRET` | **Required.** Long random value (`openssl rand -hex 48`). Rotate if ever exposed. |
| `JWT_EXPIRES_IN` | Session lifetime (default `7d`) |
| `MONGODB_URI` | **Host development only** (`mongodb://127.0.0.1:27017/agropulse`) |
| `MONGO_DATABASE` | Database name (default `agropulse`) |
| `MONGO_ROOT_USERNAME` / `MONGO_ROOT_PASSWORD` | MongoDB administrator (backup/restore scripts) |
| `MONGO_APP_USERNAME` / `MONGO_APP_PASSWORD` | Least-privilege app user (readWrite on the app database only) |
| `APP_HOST_PORT` | Host port for the web app (default `4070`) |
| `SEED_PASSWORD` | Used only by one-time account initialization |

Security notes:

- `.env` / `.env.local` are git-ignored **and** excluded from the Docker build
  context (`.dockerignore`) — secrets never enter images.
- MongoDB credentials are environment-based; the app user has `readWrite` on
  the application database only.
- Use URL-safe characters (letters/digits) in `MONGO_APP_PASSWORD` (it is
  embedded in the connection URI).
- Credentials that appeared in screenshots or old logs must be rotated:
  change `JWT_SECRET` and both Mongo passwords, `docker compose up -d` to
  recreate containers, then set new account passwords in the application.

---

## Host development (without Docker)

```bash
pnpm install
pnpm dev          # http://localhost:4070 — uses MONGODB_URI from .env.local
pnpm build && pnpm start
```

Host and Docker modes use **separate environment files** and can use
**different databases** — they do not interfere with each other.

---

## Initialize first accounts (one-time, idempotent)

The seed logic creates `owner` / `admin` / `manager` accounts **only if they
do not exist** and never overwrites existing passwords. Host mode:

```bash
SEED_PASSWORD='<strong-password>' pnpm seed
```

For the Docker database (no host port is published) use the provided script,
which computes the password hash on the host and inserts the missing accounts
via `mongosh` inside the mongo container:

```bash
SEED_PASSWORD='<strong-password>' ./scripts/bootstrap-users.sh
```

> The legacy export `db/mongoDB/agropulse.users.json` is preserved as-is and
> is intentionally **not** imported automatically (its credentials are old).

---

## Database migration from an older installation

1. Dump the old database:
   `mongodump --host <old-host> --db agropulse --archive --gzip > old.archive.gz`
2. Verify it safely: `./scripts/verify-backup.sh old.archive.gz`
3. Restore into the Docker database:
   `gunzip -c old.archive.gz | docker compose exec -T agropulse-mongo mongorestore -u <root> -p <rootpw> --authenticationDatabase admin --archive`
4. Confirm collection counts and log in to the application.

---

## Troubleshooting

| Symptom | Check |
|---------|-------|
| `Database unavailable` (503) | `docker compose ps` (is mongo healthy?), `docker compose logs mongo`, verify `.env` credentials |
| App unhealthy | `docker compose logs app`, `curl -s http://localhost:4070/api/health` |
| Port 4070 already in use | Stop the other process or set `APP_HOST_PORT` in `.env` |
| Compose error about missing variables | Required secrets missing — fill the values named in the error |

---

## Android

A native WebView wrapper lives in `android/` (loads the web app URL).
See `android/README.md`.
