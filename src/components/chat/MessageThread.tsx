"use client";

import { Info, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { MessageBubble } from "./MessageBubble";
import { MessageComposer } from "./MessageComposer";
import type { ChatConversationView, ChatMessageView } from "./types";

interface MessageThreadProps {
  conversation: ChatConversationView;
  messages: ChatMessageView[];
  currentUserId: string;
  title: string;
  loading: boolean;
  sending: boolean;
  onSend: (body: string, attachmentIds: string[], clientId: string) => Promise<void>;
  onEdit: (messageId: string, body: string) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
  onShowInfo: () => void;
  onUpload: (file: File) => Promise<{ id: string; filename: string }>;
}

export function MessageThread({
  conversation,
  messages,
  currentUserId,
  title,
  loading,
  sending,
  onSend,
  onEdit,
  onDelete,
  onShowInfo,
  onUpload,
}: MessageThreadProps) {
  const t = useTranslations();
  const bottomRef = useRef<HTMLDivElement>(null);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-white">{title}</h2>
          <p className="truncate text-xs text-zinc-500">
            {conversation.members
              .map((m) => m.name)
              .filter(Boolean)
              .join("، ") || t("chat.participants")}
          </p>
        </div>
        <button
          type="button"
          onClick={onShowInfo}
          className="rounded-xl p-2 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
          aria-label={t("chat.participants")}
        >
          <Users className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4 scrollbar-thin">
        {loading && messages.length === 0 && (
          <div className="flex justify-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
          </div>
        )}
        {!loading && messages.length === 0 && (
          <div className="py-12 text-center">
            <Info className="mx-auto h-8 w-8 text-zinc-600" />
            <p className="mt-2 text-sm text-zinc-500">{t("chat.noMessages")}</p>
          </div>
        )}
        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            isMine={message.senderId === currentUserId}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
        <div ref={bottomRef} />
      </div>

      <MessageComposer sending={sending} onSend={onSend} onUpload={onUpload} />
    </div>
  );
}