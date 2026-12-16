import type { NextRequest } from "next/server";
import { parseJsonBody, requireModuleRead, requireModuleWrite } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { mapNotification } from "@/lib/mappers";
import Notification from "@/models/Notification";
import { z } from "zod";

const markReadSchema = z.object({
  ids: z.array(z.string()).max(200).optional(),
  all: z.boolean().optional().default(false),
});

/** List the caller's notifications with unread count (never other users'). */
export const GET = requireModuleRead("notifications", async (request: NextRequest, _context, session) => {
  const { searchParams } = request.nextUrl;
  const unreadOnly = searchParams.get("unread") === "true";
  const limit = Math.min(Number(searchParams.get("limit") ?? 50) || 50, 200);

  const filter: Record<string, unknown> = { userId: session.userId };
  if (unreadOnly) filter.isRead = false;

  const [items, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limit).lean(),
    Notification.countDocuments({ userId: session.userId, isRead: false }),
  ]);

  return jsonSuccess({
    notifications: items.map(mapNotification),
    unreadCount,
  });
});

/** Mark notifications as read (specific ids or all). */
export const POST = requireModuleWrite("notifications", async (request, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = markReadSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.errors.map((e) => e.message).join("; "), { status: 400 });
  }

  const filter: Record<string, unknown> = { userId: session.userId, isRead: false };
  if (!parsed.data.all) {
    if (!parsed.data.ids || parsed.data.ids.length === 0) {
      return jsonError("Provide notification ids or all=true", { status: 400 });
    }
    filter._id = { $in: parsed.data.ids };
  }

  const result = await Notification.updateMany(filter, {
    $set: { isRead: true, readAt: new Date() },
  });

  const unreadCount = await Notification.countDocuments({
    userId: session.userId,
    isRead: false,
  });

  return jsonSuccess({ modified: result.modifiedCount, unreadCount });
});