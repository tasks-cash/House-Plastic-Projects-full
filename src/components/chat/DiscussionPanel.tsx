"use client";

import { apiGet, apiPost } from "@/lib/api-client";
import { formatDateTime } from "@/lib/utils";
import { MessageSquare, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatConversationView, ChatMessageView } from "./types";

interface DiscussionPanelProps {
  /** "task" or "report" */
  kind: "task" | "report";
  relatedId: string;
  currentUserId: string;
}

/**
 * Embedded discussion thread for a task or daily report. Lazily creates the
 * linked conversation on first access; strictly membership-scoped server-side.
 */
export function DiscussionPanel({ kind, relatedId, currentUserId }: DiscussionPanelProps) {
  const t = useTranslations();
  const [conversation, setConversation] = useState<ChatConversationView | null>(null);
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const lastIdRef = useRef("");

  const openDiscussion = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = kind === "task" ? `taskId=${relatedId}` : `reportId=${relatedId}`;
      const list = await apiGet<ChatConversationView[]>(`/api/conversations?${query}`);
      let conv = list[0] ?? null;
      if (!conv) {
        conv = await apiPost<ChatConversationView>("/api/conversations", {
          type: kind,
          ...(kind === "task" ? { relatedTaskId: relatedId } : { relatedReportId: relatedId }),
        });
      }
      setConversation(conv);
      const msgs = await apiGet<ChatMessageView[]>(
        `/api/conversations/${conv.id}/messages?limit=50`
      );
      setMessages(msgs);
      lastIdRef.current = msgs.length > 0 ? msgs[msgs.length - 1].id : "";
    } catch (err) {
      setError(err instanceof Error ? err.message : t("chat.messagesLoadFailed"));
    } finally {
      setLoading(false);
    }
  }, [kind, relatedId, t]);

  useEffect(() => {
    openDiscussion();
  }, [openDiscussion]);

  // Light polling keeps the thread near-real-time.
  useEffect(() => {
    const timer = setInterval(async () => {
      if (!conversation) return;
      try {
        const query = lastIdRef.current ? `after=${lastIdRef.current}` : "limit=50";
        const fresh = await apiGet<ChatMessageView[]>(
          `/api/conversations/${conversation.id}/messages?${query}`
        );
        if (fresh.length > 0) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const added = fresh.filter((m) => !seen.has(m.id));
            if (added.length > 0) {
              lastIdRef.current = added[added.length - 1].id;
              return [...prev, ...added];
            }
            return prev;
          });
        }
      } catch {
        // Silent retry on next tick.
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [conversation]);

  const handleSend = async () => {
    if (!conversation || (!draft.trim() && !sending)) return;
    setSending(true);
    try {
      const clientId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const result = await apiPost<{ message: ChatMessageView; idempotentReplay: boolean }>(
        `/api/conversations/${conversation.id}/messages`,
        { body: draft.trim(), attachmentIds: [], clientId }
      );
      if (!result.idempotentReplay) {
        setMessages((prev) =>
          prev.some((m) => m.id === result.message.id) ? prev : [...prev, result.message]
        );
        lastIdRef.current = result.message.id;
      }
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("chat.sendFailed"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-80 flex-col rounded-2xl border border-zinc-800 bg-zinc-900">
      <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-2.5">
        <MessageSquare className="h-4 w-4 text-emerald-400" />
        <p className="text-sm font-medium text-zinc-200">
          {kind === "task" ? t("tasksExtra.discussion") : t("reportsExtra.discussion")}
        </p>
        {conversation && (
          <span className="truncate text-xs text-zinc-500">
            {conversation.members.map((m) => m.name).filter(Boolean).join("، ")}
          </span>
        )}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3 scrollbar-thin">
        {loading && (
          <div className="flex justify-center py-6">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
          </div>
        )}
        {!loading && messages.length === 0 && (
          <p className="py-6 text-center text-sm text-zinc-500">{t("chat.noMessages")}</p>
        )}
        {messages.map((message) =>
          message.deletedAt ? null : (
            <div
              key={message.id}
              className={`flex ${message.senderId === currentUserId ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${
                  message.senderId === currentUserId
                    ? "bg-emerald-500/20 text-zinc-100"
                    : "bg-zinc-800/70 text-zinc-200"
                }`}
              >
                {message.senderId !== currentUserId && (
                  <p className="mb-0.5 text-[10px] font-medium text-emerald-400">
                    {message.senderName}
                  </p>
                )}
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
                <p className="mt-0.5 text-[10px] text-zinc-500">
                  {formatDateTime(message.createdAt)}
                </p>
              </div>
            </div>
          )
        )}
      </div>

      {error && <p className="px-4 pb-1 text-xs text-red-400">{error}</p>}

      <div className="flex items-center gap-2 border-t border-zinc-800 p-2.5">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={t("chat.typeMessage")}
          className="flex-1 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={sending || !draft.trim()}
          className="rounded-xl bg-emerald-500 p-2 text-white hover:bg-emerald-600 disabled:opacity-50"
          aria-label={t("chat.send")}
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}