import "server-only";

import { isValidObjectId } from "@/lib/api-handler";
import { jsonError } from "@/lib/api-response";
import { ChatError, toConversationView, type ConversationView } from "@/lib/chat";
import Employee from "@/models/Employee";
import User from "@/models/User";

/**
 * Shared server helpers for the chat API surface. (Route files may only
 * export HTTP methods, so these live here.)
 */

export function chatErrorResponse(error: unknown) {
  if (error instanceof ChatError) {
    const status =
      error.code === "not_found" ? 404 : error.code === "forbidden" ? 403 : 400;
    return jsonError(error.message, { status, details: { code: error.code } });
  }
  throw error;
}

/** Users with supervisory roles automatically follow task/report discussions. */
export async function supervisorUserIds(): Promise<string[]> {
  const users = await User.find({
    role: { $in: ["owner", "admin", "manager"] },
    isActive: true,
  })
    .select("_id")
    .lean();
  return users.map((u) => String(u._id));
}

/** Resolve the application user ids behind the given employee records. */
export async function employeeUserIds(employeeIds: string[]): Promise<string[]> {
  const valid = employeeIds.filter((id) => isValidObjectId(id));
  if (valid.length === 0) return [];
  const employees = await Employee.find({ _id: { $in: valid } })
    .select("userId")
    .lean();
  return employees
    .map((e) => (e.userId ? String(e.userId) : ""))
    .filter(Boolean);
}

/** Attach participant names/roles for the UI. */
export async function enrichConversationViews(
  views: ConversationView[]
): Promise<Record<string, unknown>[]> {
  const userIds = new Set<string>();
  for (const v of views) for (const m of v.members) userIds.add(m.userId);
  const users = await User.find({ _id: { $in: [...userIds] } })
    .select("name role")
    .lean();
  const nameById = new Map(users.map((u) => [String(u._id), u.name]));
  const roleById = new Map(users.map((u) => [String(u._id), u.role]));
  return views.map((v) => ({
    ...v,
    members: v.members.map((m) => ({
      ...m,
      name: nameById.get(m.userId) ?? "",
      userRole: roleById.get(m.userId) ?? "",
    })),
  }));
}

/** Single-conversation view with member names (used by detail/create routes). */
export async function enrichedView(conversation: never, viewerUserId: string) {
  return (await enrichConversationViews([
    await toConversationView(conversation, viewerUserId),
  ]))[0];
}