export interface ChatMemberView {
  userId: string;
  name: string;
  role: string;
  userRole: string;
  joinedAt: string;
  lastReadAt: string;
}

export interface ChatConversationView {
  id: string;
  type: "general" | "private" | "group" | "task" | "report";
  name: string;
  description: string;
  createdBy: string;
  members: ChatMemberView[];
  relatedTaskId: string;
  relatedReportId: string;
  lastMessageAt: string;
  lastMessagePreview: string;
  isArchived: boolean;
  unreadCount: number;
  createdAt: string;
}

export interface ChatAttachmentView {
  attachmentId: string;
  filename: string;
  mimeType: string;
  size: number;
  kind: string;
}

export interface ChatMessageView {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  body: string;
  attachments: ChatAttachmentView[];
  replyToId: string;
  editedAt?: string;
  deletedAt?: string;
  createdAt: string;
}

/** Display name for a conversation depending on type. */
export function conversationTitle(
  conversation: ChatConversationView,
  currentUserId: string,
  labels: { general: string; private: string; group: string; task: string; report: string }
): string {
  if (conversation.type === "private") {
    const other = conversation.members.find((m) => m.userId !== currentUserId);
    return other?.name || labels.private;
  }
  return conversation.name || labels[conversation.type] || labels.general;
}