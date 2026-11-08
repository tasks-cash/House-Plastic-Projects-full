import mongoose from "mongoose";

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Please define MONGODB_URI in your environment variables");
  }
  return uri;
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? {
  conn: null,
  promise: null,
};

if (!global.mongooseCache) {
  global.mongooseCache = cached;
}

const SERVER_SELECTION_TIMEOUT_MS = Number(
  process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS ?? 5000
);
const CONNECT_TIMEOUT_MS = Number(process.env.MONGODB_CONNECT_TIMEOUT_MS ?? 10000);

/**
 * Connect to MongoDB with a bounded server-selection timeout so the API can
 * fail fast (and retry on the next request) when the database is temporarily
 * unavailable instead of hanging every request.
 */
export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
      connectTimeoutMS: CONNECT_TIMEOUT_MS,
      maxPoolSize: Number(process.env.MONGODB_MAX_POOL_SIZE ?? 10),
    };

    cached.promise = mongoose.connect(getMongoUri(), opts);
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Reset so the next request retries instead of caching the rejection.
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

/** Names that indicate a connectivity problem (not a data/business error). */
const CONNECTION_ERROR_NAMES = new Set([
  "MongooseServerSelectionError",
  "MongooseNetworkError",
  "MongoServerSelectionError",
  "MongoNetworkError",
  "MongoTimeoutError",
]);

export function isConnectionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = (error as { name?: string }).name ?? "";
  const code = (error as { code?: number | string }).code;
  return (
    CONNECTION_ERROR_NAMES.has(name) ||
    code === 61 || // ECONNREFUSED
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "ETIMEDOUT"
  );
}

export interface DbHealth {
  ok: boolean;
  latencyMs: number;
  /** Error class name only — never contains credentials or query data. */
  error?: string;
}

/** Liveness/dependency check used by /api/health and Docker healthchecks. */
export async function checkDbHealth(): Promise<DbHealth> {
  const startedAt = Date.now();
  try {
    const conn = await connectDB();
    await conn.connection.db?.admin().ping();
    return { ok: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.name : "UnknownError",
    };
  }
}

export default connectDB;
