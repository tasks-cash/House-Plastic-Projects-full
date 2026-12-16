
import {
  isValidObjectId,
  parseJsonBody,
  requireModuleWrite,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import { ChatError, assertMember } from "@/lib/chat";
import { formatZodError, messageUpdateSchema } from "@/lib/validations";
import { mapMessage } from "@/lib/mappers";
import Message from "@/models/Message";
import Conversation from "@/models/Conversation";

function chatErrorResponse(error: unknown) {
  if (error instanceof ChatError) {
    const status =
      error.code === "not_found" ? 404 : error.code === "forbidden" ? 403 : 400;
    return jsonError(error.message, { status, details: { code: error.code } });
  }
  throw error;
}

async function loadMessageContext(id: string, userId: string) {
  const message = await Message.findById(id);
  if (!message) throw new ChatError("Message not found", "not_found");
  const conversation = await Conversation.findById(message.conversationId);
  if (!conversation) throw new ChatError("Conversation not found", "not_found");
  assertMember(conversation, userId);
  return { message, conversation };
}

/** Edit own message body (edit metadata is preserved for audit). */
export const PUT = requireModuleWrite("messages", async (request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Message not found", { status: 404 });
  }

  try {
    const { message } = await loadMessageContext(id, session.userId);
    if (message.deletedAt) {
      throw new ChatError("Deleted messages cannot be edited", "invalid");
    }
    if (String(message.senderId) !== session.userId) {
      throw new ChatError("You can only edit your own messages", "forbidden");
    }

    const body = await parseJsonBody(request);
    const parsed = messageUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), { status: 400 });
    }

    message.body = parsed.data.body.trim().slice(0, 10000);
    message.editedAt = new Date();
    await message.save();

    await audit({
      session,
      action: "update",
      entity: "message",
      entityId: id,
      summary: "Message edited",
    });

    return jsonSuccess(mapMessage(message));
  } catch (error) {
    return chatErrorResponse(error);
  }
});

/**
 * Soft delete: the body is cleared but the row (sender, time, attachments
 * metadata) remains so work communication history is never silently lost.
 */
export const DELETE = requireModuleWrite("messages", async (request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Message not found", { status: 404 });
  }

  try {
    const { message, conversation } = await loadMessageContext(id, session.userId);
    const isSender = String(message.senderId) === session.userId;
    const isManager = ["owner", "admin", "manager"].includes(session.role);
    if (!isSender && !isManager) {
      throw new ChatError("You can only delete your own messages", "forbidden");
    }

    message.deletedAt = new Date();
    await message.save();

    await audit({
      session,
      action: "delete",
      entity: "message",
      entityId: id,
      summary: isSender ? "Message deleted by sender" : "Message deleted by supervisor",
    });

    // Keep the conversation preview consistent with the latest visible message.
    const latest = await Message.findOne({
      conversationId: conversation._id,
      deletedAt: null,
    }).sort({ _id: -1 });
    if (latest) {
      conversation.lastMessageAt = latest.createdAt;
      conversation.lastMessagePreview = (latest.body ?? "").slice(0, 120) || "[attachment]";
    } else {
      conversation.lastMessagePreview = "";
    }
    await conversation.save();

    return jsonSuccess(mapMessage(message));
  } catch (error) {
    return chatErrorResponse(error);
  }
});