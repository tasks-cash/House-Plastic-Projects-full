
import {
  isValidObjectId,
  parseJsonBody,
  requireModuleWrite,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { ChatError, assertConversationAdmin, assertMember } from "@/lib/chat";
import { conversationMembersSchema, formatZodError } from "@/lib/validations";
import Conversation from "@/models/Conversation";
import User from "@/models/User";

function chatErrorResponse(error: unknown) {
  if (error instanceof ChatError) {
    const status =
      error.code === "not_found" ? 404 : error.code === "forbidden" ? 403 : 400;
    return jsonError(error.message, { status, details: { code: error.code } });
  }
  throw error;
}

/** Add participants (group admins / conversation admins only). */
export const POST = requireModuleWrite("messages", async (request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Conversation not found", { status: 404 });
  }
  const conversation = await Conversation.findById(id);
  if (!conversation) return jsonError("Conversation not found", { status: 404 });

  try {
    assertMember(conversation, session.userId);
    assertConversationAdmin(conversation, session);

    const body = await parseJsonBody(request);
    const parsed = conversationMembersSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), { status: 400 });
    }

    // Only active application accounts can be chat participants.
    const users = await User.find({
      _id: { $in: parsed.data.memberUserIds },
      isActive: true,
    })
      .select("_id")
      .lean();
    if (users.length === 0) {
      return jsonError("No valid employee accounts found", { status: 400 });
    }

    const existingIds = new Set(
      conversation.members.map((m) => String(m.userId))
    );
    for (const u of users) {
      const uid = String(u._id);
      if (!existingIds.has(uid)) {
        conversation.members.push({
          userId: u._id as never,
          role: "member",
          joinedAt: new Date(),
          lastReadAt: new Date(0),
        } as never);
      } else {
        // Re-joining resets the left marker.
        const member = conversation.members.find((m) => String(m.userId) === uid);
        if (member) member.leftAt = undefined;
      }
    }
    await conversation.save();

    return jsonSuccess({
      added: users.map((u) => String(u._id)),
      memberCount: conversation.members.filter((m) => !m.leftAt).length,
    });
  } catch (error) {
    return chatErrorResponse(error);
  }
});

/**
 * Remove a participant (admin) or leave the conversation (self).
 * Message history is preserved — membership only controls future access.
 */
export const DELETE = requireModuleWrite("messages", async (request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Conversation not found", { status: 404 });
  }
  const conversation = await Conversation.findById(id);
  if (!conversation) return jsonError("Conversation not found", { status: 404 });

  try {
    assertMember(conversation, session.userId);

    const targetId = request.nextUrl.searchParams.get("userId") ?? session.userId;
    const isSelf = targetId === session.userId;
    if (!isSelf) {
      assertConversationAdmin(conversation, session);
    }
    if (conversation.type === "private") {
      throw new ChatError("Direct conversations cannot be modified", "forbidden");
    }
    if (conversation.type === "general" && isSelf) {
      throw new ChatError("Use archive instead of leaving the company chat", "invalid");
    }

    const member = conversation.members.find((m) => String(m.userId) === targetId);
    if (!member || member.leftAt) {
      return jsonError("Member not found in this conversation", { status: 404 });
    }
    member.leftAt = new Date();
    await conversation.save();

    return jsonSuccess({ userId: targetId, removed: true });
  } catch (error) {
    return chatErrorResponse(error);
  }
});