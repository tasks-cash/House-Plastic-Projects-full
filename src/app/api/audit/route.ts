import type { NextRequest } from "next/server";
import { requireModuleRead } from "@/lib/api-handler";
import { jsonSuccess } from "@/lib/api-response";
import AuditLog from "@/models/AuditLog";

/** Audit trail (owner/admin only via module permission). */
export const GET = requireModuleRead("audit", async (request: NextRequest) => {
  const { searchParams } = request.nextUrl;
  const entity = searchParams.get("entity");
  const entityId = searchParams.get("entityId");
  const limit = Math.min(Number(searchParams.get("limit") ?? 100), 500);

  const filter: Record<string, unknown> = {};
  if (entity) filter.entity = entity;
  if (entityId) filter.entityId = entityId;

  const entries = await AuditLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  return jsonSuccess(
    entries.map((e) => ({
      id: String(e._id),
      userName: e.userName,
      role: e.role ?? "",
      action: e.action,
      entity: e.entity,
      entityId: e.entityId ?? "",
      summary: e.summary,
      createdAt: e.createdAt?.toISOString() ?? "",
    }))
  );
});