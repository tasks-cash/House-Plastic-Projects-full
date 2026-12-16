import type { NextRequest } from "next/server";
import {
  isValidObjectId,
  parseJsonBody,
  requireModuleRead,
  requireModuleWrite,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { ChatError, assertMember, sendMessage } from "@/lib/chat";
import { messageCreateSchema, formatZodError } from "@/lib/validations";
import { mapMessage } from "@/lib/mappers";
import Conversation from "@/models/Conversation";
import Message from "@/models/Message";
import Attachment from "@/models/Attachment";

function chatErrorResponse(error: unknown) {
  if (error instanceof ChatError) {
    const status =
      error.code === "not_found" ? 404 : error.code === "forbidden" ? 403 : 400;
    return jsonError(error.message, { status, details: { code: error.code } });
  }
  throw error;
}

/**
 * Message history + incremental sync.
 *
 * Delivery strategy: efficient polling with incremental synchronization.
 * - `after=<messageId>` returns only newer messages (reconnect recovery).
 * - `before=<messageId>` pages backwards through history.
 * Messages are always ordered by (createdAt, _id).
 */
export const GET = requireModuleRead("messages", async (request: NextRequest, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Conversation not found", { status: 404 });
  }
  const conversation = await Conversation.findById(id).lean();
  if (!conversation) return jsonError("Conversation not found", { status: 404 });

  try {
    assertMember(conversation as never, session.userId);
  } catch (error) {
    return chatErrorResponse(error);
  }

  const { searchParams } = request.nextUrl;
  const after = searchParams.get("after");
  const before = searchParams.get("before");
  const limit = Math.min(Number(searchParams.get("limit") ?? 50) || 50, 200);
  const search = searchParams.get("search")?.trim();

  const filter: Record<string, unknown> = { conversationId: id, deletedAt: null };
  if (search) filter.body = { $regex: search, $options: "i" };

  let query;
  if (after && isValidObjectId(after)) {
    // Newer than the given message (ascending) for live sync.
    filter._id = { $gt: after };
    query = Message.find(filter).sort({ _id: 1 }).limit(limit);
  } else if (before && isValidObjectId(before)) {
    filter._id = { $lt: before };
    query = Message.find(filter).sort({ _id: -1 }).limit(limit);
  } else {
    // Latest page, returned oldest → newest for direct rendering.
    const latest = await Message.find(filter).sort({ _id: -1 }).limit(limit).lean();
    return jsonSuccess(latest.reverse().map(mapMessage));
  }

  const docs = await query.lean();
  const ordered = before ? docs.reverse() : docs;
  return jsonSuccess(ordered.map(mapMessage));
});

export const POST = requireModuleWrite("messages", async (request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Conversation not found", { status: 404 });
  }
  const conversation = await Conversation.findById(id);
  if (!conversation) return jsonError("Conversation not found", { status: 404 });

  try {
    assertMember(conversation, session.userId);
    if (conversation.isArchived) {
      throw new ChatError("This conversation is archived", "forbidden");
    }

    const body = await parseJsonBody(request);
    const parsed = messageCreateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), { status: 400 });
    }

    // Validate attachments belong to this conversation scope and uploader.
    const attachmentIds = parsed.data.attachmentIds ?? [];
    const attachments = [];
    if (attachmentIds.length > 0) {
      const docs = await Attachment.find({
        _id: { $in: attachmentIds },
        uploadedBy: session.userId,
      }).lean();
      if (docs.length !== attachmentIds.length) {
        return jsonError("One or more attachments are invalid", { status: 400 });
      }
      for (const a of docs) {
        attachments.push({
          attachmentId: String(a._id),
          filename: a.filename,
          mimeType: a.mimeType,
          size: a.size,
          kind: a.kind,
        });
        // Bind attachment to the conversation for download authorization.
        if (!a.conversationId) {
          await Attachment.updateOne(
            { _id: a._id },
            { $set: { conversationId: conversation._id } }
          );
        }
      }
    }

    const result = await sendMessage({
      conversationId: conversation._id,
      senderId: session.userId,
      senderName: session.name,
      body: parsed.data.body ?? "",
      attachments,
      replyToId: parsed.data.replyToId,
      clientId: parsed.data.clientId,
    });

    return jsonSuccess(
      {
        message: mapMessage(result.message),
        idempotentReplay: result.idempotentReplay,
      },
      { status: result.idempotentReplay ? 200 : 201 }
    );
  } catch (error) {
    return chatErrorResponse(error);
  }
});