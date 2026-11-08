import AuditLog from "@/models/AuditLog";
import type { SessionUser } from "@/lib/auth";

export type AuditAction =
  | "create"
  | "update"
  | "delete"
  | "payment"
  | "cancel"
  | "import"
  | "export"
  | "login"
  | "password_change"
  | "review";

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "password_hash",
  "token",
  "secret",
  "authorization",
]);

/** Recursively strip credentials from audit snapshots. */
function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitize(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = "[redacted]";
      } else {
        out[key] = sanitize(val, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export interface AuditInput {
  session?: Pick<SessionUser, "userId" | "name" | "role"> | null;
  action: AuditAction;
  entity: string;
  entityId?: string | null;
  summary?: string;
  before?: unknown;
  after?: unknown;
}

/**
 * Write an audit entry. Never throws — audit failures must not break
 * business operations (they are logged server-side instead).
 */
export async function audit(input: AuditInput): Promise<void> {
  try {
    await AuditLog.create({
      user: input.session?.userId,
      userName: input.session?.name ?? "system",
      role: input.session?.role,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? undefined,
      summary: input.summary ?? "",
      before: input.before !== undefined ? sanitize(input.before) : undefined,
      after: input.after !== undefined ? sanitize(input.after) : undefined,
    });
  } catch (error) {
    console.warn(
      "[audit] failed to write audit entry:",
      error instanceof Error ? error.name : error
    );
  }
}
