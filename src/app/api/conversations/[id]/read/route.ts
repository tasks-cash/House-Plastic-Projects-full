import {
  isValidObjectId,
  requireModuleWrite,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { ChatError, assertMember, markConversationRead } from "@/lib/chat";
import Conversation from "@/models/Conversation";

/** Mark the conversation as read up to now (or up to lastMessageId). */
export const POST = requireModuleWrite("messages", async (request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Conversation not found", { status: 404 });
  }
  const conversation = await Conversation.findById(id).lean();
  if (!conversation) return jsonError("Conversation not found", { status: 404 });

  try {
    assertMember(conversation as never, session.userId);
  } catch (error) {
    if (error instanceof ChatError) {
      return jsonError(error.message, { status: 403 });
    }
    throw error;
  }

  const lastMessageId = request.nextUrl.searchParams.get("lastMessageId") ?? undefined;
  await markConversationRead(id, session.userId, lastMessageId);
  return jsonSuccess({ conversationId: id, read: true });
});