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
import { audit } from "@/lib/audit";
import {
  assertConversationAdmin,
  assertMember,
  toConversationView,
  ChatError,
} from "@/lib/chat";
import { conversationUpdateSchema, formatZodError } from "@/lib/validations";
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

export const GET = requireModuleRead("messages", async (_request: NextRequest, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Conversation not found", { status: 404 });
  }
  const conversation = await Conversation.findById(id);
  if (!conversation) return jsonError("Conversation not found", { status: 404 });

  try {
    assertMember(conversation, session.userId);
    const view = await toConversationView(conversation, session.userId);
    const users = await User.find({
      _id: { $in: view.members.map((m) => m.userId) },
    })
      .select("name role")
      .lean();
    const nameById = new Map(users.map((u) => [String(u._id), u.name]));
    const roleById = new Map(users.map((u) => [String(u._id), u.role]));
    return jsonSuccess({
      ...view,
      members: view.members.map((m) => ({
        ...m,
        name: nameById.get(m.userId) ?? "",
        userRole: roleById.get(m.userId) ?? "",
      })),
    });
  } catch (error) {
    return chatErrorResponse(error);
  }
});

/** Rename / describe / archive — group admins or platform owners only. */
export const PUT = requireModuleWrite("messages", async (request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Conversation not found", { status: 404 });
  }
  const conversation = await Conversation.findById(id);
  if (!conversation) return jsonError("Conversation not found", { status: 404 });

  try {
    assertMember(conversation, session.userId);
    if (conversation.type === "group") {
      assertConversationAdmin(conversation, session);
    }

    const body = await parseJsonBody(request);
    const parsed = conversationUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), { status: 400 });
    }

    if (parsed.data.name !== undefined && conversation.type === "group") {
      conversation.name = parsed.data.name;
    }
    if (parsed.data.description !== undefined) {
      conversation.description = parsed.data.description;
    }
    if (parsed.data.isArchived !== undefined) {
      conversation.isArchived = parsed.data.isArchived;
    }
    await conversation.save();

    await audit({
      session,
      action: "update",
      entity: "conversation",
      entityId: id,
      after: { name: conversation.name, isArchived: conversation.isArchived },
    });

    return jsonSuccess(await toConversationView(conversation, session.userId));
  } catch (error) {
    return chatErrorResponse(error);
  }
});

/** Archive the conversation for everyone (history is preserved). */
export const DELETE = requireModuleWrite("messages", async (_request, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Conversation not found", { status: 404 });
  }
  const conversation = await Conversation.findById(id);
  if (!conversation) return jsonError("Conversation not found", { status: 404 });

  try {
    assertMember(conversation, session.userId);
    assertConversationAdmin(conversation, session);
    conversation.isArchived = true;
    await conversation.save();
    await audit({
      session,
      action: "update",
      entity: "conversation",
      entityId: id,
      summary: "Conversation archived",
    });
    return jsonSuccess({ id, isArchived: true });
  } catch (error) {
    return chatErrorResponse(error);
  }
});