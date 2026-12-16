import type { NextRequest } from "next/server";
import { requireModuleRead } from "@/lib/api-handler";
import { jsonSuccess } from "@/lib/api-response";
import {
  buildDashboardSummary,
  type DashboardPeriod,
} from "@/lib/dashboard";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Notification from "@/models/Notification";

export const dynamic = "force-dynamic";

/**
 * Dashboard summary with server-side aggregation (period filters, season and
 * greenhouse scoping, role-gated financial visibility). Communications
 * counts are scoped strictly to the requesting user.
 */
export const GET = requireModuleRead(
  "dashboard",
  async (request: NextRequest, _context, session) => {
    const { searchParams } = request.nextUrl;
    const summary = await buildDashboardSummary({
      period: (searchParams.get("period") ?? "this_month") as DashboardPeriod,
      from: searchParams.get("from"),
      to: searchParams.get("to"),
      seasonId: searchParams.get("seasonId"),
      greenhouse: searchParams.get("greenhouse"),
      role: session.role,
    });

    // Communications overview — unread counts for THIS user only.
    const myConversations = await Conversation.find({
      "members.userId": session.userId,
      isArchived: false,
    })
      .select("members")
      .lean();
    let unreadMessages = 0;
    for (const c of myConversations) {
      const member = (
        c.members as { userId: unknown; lastReadAt?: Date }[]
      ).find((m) => String(m.userId) === session.userId);
      const filter: Record<string, unknown> = {
        conversationId: c._id,
        senderId: { $ne: session.userId },
        deletedAt: null,
      };
      if (member?.lastReadAt) filter.createdAt = { $gt: member.lastReadAt };
      unreadMessages += await Message.countDocuments(filter);
    }
    const unreadNotifications = await Notification.countDocuments({
      userId: session.userId,
      isRead: false,
    });

    return jsonSuccess({
      ...summary,
      communications: {
        unreadMessages,
        unreadNotifications,
        conversationCount: myConversations.length,
      },
    });
  }
);