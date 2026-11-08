import { checkDbHealth } from "@/lib/db";
import { jsonError, jsonSuccess } from "@/lib/api-response";

export const dynamic = "force-dynamic";

/**
 * Application health endpoint (used by Docker healthchecks and operators).
 * Reports app liveness and database dependency status without exposing
 * internal configuration or credentials.
 */
export async function GET() {
  const db = await checkDbHealth();
  const body = {
    status: db.ok ? "ok" : "degraded",
    db: db.ok ? "up" : "down",
    dbLatencyMs: db.latencyMs,
    uptimeSec: Math.round(process.uptime()),
  };

  if (db.ok) {
    return jsonSuccess(body);
  }
  return jsonError("Database unavailable", { status: 503, details: body });
}