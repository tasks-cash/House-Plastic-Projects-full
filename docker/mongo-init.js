/**
 * AgroPulse — MongoDB first-initialization script.
 *
 * Runs ONLY when the data volume is empty (first `docker compose up`).
 * It does NOT run again on existing volumes, and it never modifies existing
 * users or data.
 *
 * Creates a least-privilege application user (readWrite on the application
 * database only). Credentials come from the container environment — nothing
 * is hardcoded.
 */
const dbName = process.env.MONGO_INITDB_DATABASE || "agropulse";
const appUser = process.env.MONGO_APP_USERNAME;
const appPassword = process.env.MONGO_APP_PASSWORD;

if (!appUser || !appPassword) {
  throw new Error("MONGO_APP_USERNAME / MONGO_APP_PASSWORD must be set");
}

const dbHandle = db.getSiblingDB(dbName);

if (dbHandle.getUser(appUser)) {
  print(`mongo-init: user "${appUser}" already exists — nothing to do`);
} else {
  dbHandle.createUser({
    user: appUser,
    pwd: appPassword,
    roles: [{ role: "readWrite", db: dbName }],
  });
  print(`mongo-init: created least-privilege user "${appUser}" on "${dbName}"`);
}