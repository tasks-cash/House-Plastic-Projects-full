"use client";

import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/utils";
import { MessageSquare, Users, User, ClipboardList, FileText, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { conversationTitle, type ChatConversationView } from "./types";

interface ConversationListProps {
  conversations: ChatConversationView[];
  currentUserId: string;
  selectedId: string;
  search: string;
  onSearchChange: (value: string) => void;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onNewGroup: () => void;
}

const TYPE_ICONS = {
  general: MessageSquare,
  private: User,
  group: Users,
  task: ClipboardList,
  report: FileText,
} as const;

export function ConversationList({
  conversations,
  currentUserId,
  selectedId,
  search,
  onSearchChange,
  onSelect,
  onNewChat,
  onNewGroup,
}: ConversationListProps) {
  const t = useTranslations();

  return (
    <div className="flex h-full flex-col border-e border-zinc-800">
      <div className="space-y-3 border-b border-zinc-800 p-4">
        <div className="relative">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t("chat.searchPlaceholder")}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 ps-9 pe-4 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onNewChat}
            className="flex-1 rounded-xl bg-emerald-500/15 px-3 py-2 text-sm font-medium text-emerald-400 transition-colors hover:bg-emerald-500/25"
          >
            {t("chat.newChat")}
          </button>
          <button
            type="button"
            onClick={onNewGroup}
            className="flex-1 rounded-xl border border-zinc-700 px-3 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-800"
          >
            {t("chat.newGroup")}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 scrollbar-thin">
        {conversations.length === 0 && (
          <div className="p-6 text-center">
            <p className="text-sm text-zinc-500">{t("chat.noConversations")}</p>
            <p className="mt-1 text-xs text-zinc-600">{t("chat.noConversationsHint")}</p>
          </div>
        )}
        {conversations.map((conversation) => {
          const Icon = TYPE_ICONS[conversation.type] ?? MessageSquare;
          const isActive = conversation.id === selectedId;
          const title = conversationTitle(conversation, currentUserId, {
            general: t("chat.general"),
            private: t("chat.private"),
            group: t("chat.group"),
            task: t("chat.taskDiscussion"),
            report: t("chat.reportDiscussion"),
          });
          return (
            <button
              key={conversation.id}
              type="button"
              onClick={() => onSelect(conversation.id)}
              className={cn(
                "mb-1 flex w-full items-start gap-3 rounded-xl px-3 py-3 text-start transition-colors",
                isActive
                  ? "border border-emerald-500/30 bg-emerald-500/15"
                  : "hover:bg-zinc-800"
              )}
            >
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                  isActive ? "bg-emerald-500/20" : "bg-zinc-800"
                )}
              >
                <Icon
                  className={cn("h-4 w-4", isActive ? "text-emerald-400" : "text-zinc-400")}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-zinc-200">{title}</p>
                  {conversation.lastMessageAt && (
                    <span className="shrink-0 text-[10px] text-zinc-500">
                      {formatTime(conversation.lastMessageAt)}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs text-zinc-500">
                    {conversation.lastMessagePreview || t(`chat.${conversation.type}`)}
                  </p>
                  {conversation.unreadCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-semibold text-white">
                      {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}