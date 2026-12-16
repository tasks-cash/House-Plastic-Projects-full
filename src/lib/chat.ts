import type { SessionUser } from "@/lib/auth";
import Conversation, { type IConversation } from "@/models/Conversation";
import Message from "@/models/Message";
import Notification from "@/models/Notification";
import type { ConversationType, NotificationType } from "@/lib/constants";
import type { Types } from "mongoose";

export class ChatError extends Error {
  code: "not_found" | "forbidden" | "invalid" | "duplicate";
  constructor(message: string, code: ChatError["code"] = "invalid") {
    super(message);
    this.name = "ChatError";
    this.code = code;
  }
}

export function isMember(conversation: IConversation, userId: string): boolean {
  return conversation.members.some(
    (m) => String(m.userId) === userId && !m.leftAt
  );
}

export function memberRole(
  conversation: IConversation,
  userId: string
): "admin" | "member" | null {
  const member = conversation.members.find(
    (m) => String(m.userId) === userId && !m.leftAt
  );
  return member ? member.role : null;
}

/** Server-side authorization gate for every conversation-scoped operation. */
export function assertMember(conversation: IConversation, userId: string): void {
  if (!isMember(conversation, userId)) {
    throw new ChatError("You are not a participant of this conversation", "forbidden");
  }
}

export function assertConversationAdmin(
  conversation: IConversation,
  session: Pick<SessionUser, "userId" | "role">
): void {
  const role = memberRole(conversation, session.userId);
  const elevated = session.role === "owner" || session.role === "admin";
  if (role !== "admin" && !elevated) {
    throw new ChatError("Only conversation admins can manage this group", "forbidden");
  }
}

/** Counts messages the user has not read yet in a conversation. */
export async function unreadCountFor(
  conversation: IConversation,
  userId: string
): Promise<number> {
  const member = conversation.members.find((m) => String(m.userId) === userId);
  const filter: Record<string, unknown> = {
    conversationId: conversation._id,
    senderId: { $ne: userId },
    deletedAt: null,
  };
  if (member?.lastReadAt) {
    filter.createdAt = { $gt: member.lastReadAt };
  }
  return Message.countDocuments(filter);
}

export interface ConversationView {
  id: string;
  type: ConversationType;
  name: string;
  description: string;
  createdBy: string;
  members: {
    userId: string;
    role: string;
    joinedAt: string;
    lastReadAt: string;
  }[];
  relatedTaskId: string;
  relatedReportId: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  isArchived: boolean;
  unreadCount: number;
  createdAt: string;
}

export async function toConversationView(
  conversation: IConversation,
  viewerUserId: string,
  options?: { skipUnread?: boolean }
): Promise<ConversationView> {
  return {
    id: String(conversation._id),
    type: conversation.type,
    name: conversation.name,
    description: conversation.description,
    createdBy: String(conversation.createdBy),
    members: conversation.members.map((m) => ({
      userId: String(m.userId),
      role: m.role,
      joinedAt: m.joinedAt?.toISOString?.() ?? "",
      lastReadAt: m.lastReadAt?.toISOString?.() ?? "",
    })),
    relatedTaskId: conversation.relatedTaskId ? String(conversation.relatedTaskId) : "",
    relatedReportId: conversation.relatedReportId
      ? String(conversation.relatedReportId)
      : "",
    lastMessageAt: conversation.lastMessageAt?.toISOString?.() ?? "",
    lastMessagePreview: conversation.lastMessagePreview ?? "",
    isArchived: conversation.isArchived,
    unreadCount: options?.skipUnread ? 0 : await unreadCountFor(conversation, viewerUserId),
    createdAt: conversation.createdAt?.toISOString?.() ?? "",
  };
}

export interface NotifyParams {
  userIds: string[];
  type: NotificationType;
  title: string;
  body?: string;
  conversationId?: string;
  taskId?: string;
  reportId?: string;
  messageId?: string;
  /** Do not notify this user (usually the actor). */
  excludeUserId?: string;
}

/**
 * Create in-app notifications for the given users. One notification per user;
 * callers pass distinct recipient id lists so duplicates cannot pile up.
 */
export async function notifyUsers(params: NotifyParams): Promise<void> {
  const seen = new Set<string>();
  const docs = [];
  for (const rawId of params.userIds) {
    if (!rawId) continue;
    if (params.excludeUserId && rawId === params.excludeUserId) continue;
    if (seen.has(rawId)) continue;
    seen.add(rawId);
    docs.push({
      userId: rawId,
      type: params.type,
      title: params.title.slice(0, 300),
      body: (params.body ?? "").slice(0, 1000),
      conversationId: params.conversationId,
      taskId: params.taskId,
      reportId: params.reportId,
      messageId: params.messageId,
      isRead: false,
    });
  }
  if (docs.length > 0) {
    await Notification.insertMany(docs);
  }
}

export interface SendMessageParams {
  conversationId: string | Types.ObjectId;
  senderId: string;
  senderName: string;
  body: string;
  attachments?: {
    attachmentId: string;
    filename: string;
    mimeType: string;
    size: number;
    kind: "image" | "file";
  }[];
  replyToId?: string;
  clientId?: string;
}

/**
 * Persist a message, advance the conversation preview, and notify members.
 * Idempotent on clientId (unique index) — a repeated submission returns the
 * original message instead of creating a duplicate.
 */
export async function sendMessage(params: SendMessageParams) {
  const trimmed = params.body.trim();
  if (!trimmed && (!params.attachments || params.attachments.length === 0)) {
    throw new ChatError("Message body or an attachment is required", "invalid");
  }

  let message;
  try {
    message = await Message.create({
      conversationId: params.conversationId,
      senderId: params.senderId,
      senderName: params.senderName,
      body: trimmed.slice(0, 10000),
      attachments: (params.attachments ?? []).map((a) => ({
        attachmentId: a.attachmentId,
        filename: a.filename,
        mimeType: a.mimeType,
        size: a.size,
        kind: a.kind,
      })),
      replyToId: params.replyToId || undefined,
      clientId: params.clientId || undefined,
    });
  } catch (error) {
    if (
      params.clientId &&
      typeof error === "object" &&
      error !== null &&
      (error as { code?: number }).code === 11000
    ) {
      const existing = await Message.findOne({ clientId: params.clientId });
      if (existing) return { message: existing, idempotentReplay: true };
    }
    throw error;
  }

  const preview = trimmed ? trimmed.slice(0, 120) : "[attachment]";
  await Conversation.updateOne(
    { _id: params.conversationId },
    { $set: { lastMessageAt: message.createdAt, lastMessagePreview: preview } }
  );

  const conversation = await Conversation.findById(params.conversationId);
  if (conversation) {
    const recipientIds = conversation.members
      .filter((m) => !m.leftAt && String(m.userId) !== params.senderId)
      .map((m) => String(m.userId));
    await notifyUsers({
      userIds: recipientIds,
      type:
        conversation.type === "task"
          ? "task_message"
          : conversation.type === "report"
            ? "report_comment"
            : "new_message",
      title:
        conversation.type === "private"
          ? params.senderName
          : conversation.name || params.senderName,
      body: preview,
      conversationId: String(conversation._id),
      taskId: conversation.relatedTaskId ? String(conversation.relatedTaskId) : undefined,
      reportId: conversation.relatedReportId
        ? String(conversation.relatedReportId)
        : undefined,
      messageId: String(message._id),
      excludeUserId: params.senderId,
    });
  }

  return { message, idempotentReplay: false };
}

/** Mark everything up to now as read for the given member. */
export async function markConversationRead(
  conversationId: string,
  userId: string,
  lastMessageId?: string
): Promise<void> {
  await Conversation.updateOne(
    { _id: conversationId, "members.userId": userId },
    {
      $set: {
        "members.$.lastReadAt": new Date(),
        ...(lastMessageId ? { "members.$.lastReadMessageId": lastMessageId } : {}),
      },
    }
  );
}