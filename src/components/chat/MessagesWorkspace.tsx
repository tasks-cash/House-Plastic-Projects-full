"use client";

import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConversationInfoModal } from "./ConversationInfoModal";
import { ConversationList } from "./ConversationList";
import { MessageThread } from "./MessageThread";
import { NewChatModal, NewGroupModal } from "./ChatModals";
import {
  conversationTitle,
  type ChatConversationView,
  type ChatMessageView,
} from "./types";

const POLL_MESSAGES_MS = 5_000;
const POLL_LIST_MS = 25_000;

interface MessagesWorkspaceProps {
  currentUserId: string;
  onUnreadChanged?: () => void;
}

export function MessagesWorkspace({ currentUserId, onUnreadChanged }: MessagesWorkspaceProps) {
  const t = useTranslations();
  const [conversations, setConversations] = useState<ChatConversationView[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [search, setSearch] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [toast, setToast] = useState<{ text: string; kind: "success" | "error" } | null>(null);
  const selectedIdRef = useRef("");
  const lastMessageIdRef = useRef("");

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const showToast = (text: string, kind: "success" | "error") => {
    setToast({ text, kind });
    setTimeout(() => setToast(null), 3500);
  };

  const loadConversations = useCallback(async () => {
    try {
      const data = await apiGet<ChatConversationView[]>("/api/conversations");
      setConversations(data);
    } catch {
      // Polling must stay silent; initial load shows an empty state.
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) return;
    setLoadingMessages(true);
    try {
      const data = await apiGet<ChatMessageView[]>(
        `/api/conversations/${conversationId}/messages?limit=50`
      );
      setMessages(data);
      lastMessageIdRef.current = data.length > 0 ? data[data.length - 1].id : "";
    } catch {
      showToast("", "error");
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const markRead = useCallback(async (conversationId: string) => {
    if (!conversationId) return;
    try {
      await apiPost(`/api/conversations/${conversationId}/read`, {});
      onUnreadChanged?.();
    } catch {
      // Non-critical.
    }
  }, [onUnreadChanged]);

  const selectConversation = useCallback(
    (id: string) => {
      setSelectedId(id);
      lastMessageIdRef.current = "";
      loadMessages(id);
      markRead(id);
    },
    [loadMessages, markRead]
  );

  // Initial load + auto-select the first conversation.
  useEffect(() => {
    loadConversations().then(() => {
      /* selection handled after list loads below */
    });
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedId && conversations.length > 0 && !loadingList) {
      selectConversation(conversations[0].id);
    }
  }, [conversations, selectedId, loadingList, selectConversation]);

  // Incremental message polling for the open conversation (reconnect-safe:
  // the `after` cursor recovers anything missed while offline).
  useEffect(() => {
    const timer = setInterval(() => {
      const id = selectedIdRef.current;
      if (!id) return;
      (async () => {
        try {
          const url = lastMessageIdRef.current
            ? `/api/conversations/${id}/messages?after=${lastMessageIdRef.current}`
            : `/api/conversations/${id}/messages?limit=50`;
          const data = await apiGet<ChatMessageView[]>(url);
          if (selectedIdRef.current !== id) return;
          if (data.length > 0) {
            setMessages((prev) => {
              const seen = new Set(prev.map((m) => m.id));
              const fresh = data.filter((m) => !seen.has(m.id));
              if (fresh.length === 0) return prev;
              lastMessageIdRef.current = fresh[fresh.length - 1].id;
              return [...prev, ...fresh];
            });
            markRead(id);
          }
        } catch {
          // Network failure → retried on the next tick.
        }
      })();
    }, POLL_MESSAGES_MS);
    return () => clearInterval(timer);
  }, [markRead]);

  // Conversation-list refresh for unread counters / previews.
  useEffect(() => {
    const timer = setInterval(loadConversations, POLL_LIST_MS);
    return () => clearInterval(timer);
  }, [loadConversations]);

  const handleSend = async (
    body: string,
    attachmentIds: string[],
    clientId: string
  ) => {
    if (!selectedId) return;
    setSending(true);
    try {
      const result = await apiPost<{ message: ChatMessageView; idempotentReplay: boolean }>(
        `/api/conversations/${selectedId}/messages`,
        { body, attachmentIds, clientId }
      );
      if (!result.idempotentReplay) {
        setMessages((prev) =>
          prev.some((m) => m.id === result.message.id) ? prev : [...prev, result.message]
        );
        lastMessageIdRef.current = result.message.id;
      }
      loadConversations();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "", "error");
    } finally {
      setSending(false);
    }
  };

  const handleEdit = async (messageId: string, body: string) => {
    try {
      const updated = await apiPut<ChatMessageView>(`/api/messages/${messageId}`, { body });
      setMessages((prev) => prev.map((m) => (m.id === messageId ? updated : m)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "", "error");
    }
  };

  const handleDelete = async (messageId: string) => {
    try {
      const updated = await apiDelete<ChatMessageView>(`/api/messages/${messageId}`);
      setMessages((prev) => prev.map((m) => (m.id === messageId ? updated : m)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "", "error");
    }
  };

  const handleUpload = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("scope", "chat");
    const response = await fetch("/api/attachments", {
      method: "POST",
      body: formData,
      credentials: "include",
    });
    const json = (await response.json()) as {
      success: boolean;
      data?: { id: string; filename: string };
      error?: string;
    };
    if (!response.ok || !json.success || !json.data) {
      showToast(json.error ?? "", "error");
      throw new Error(json.error ?? "upload failed");
    }
    return json.data;
  };

  const filtered = search.trim()
    ? conversations.filter((c) => {
        const q = search.toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.lastMessagePreview.toLowerCase().includes(q) ||
          c.members.some((m) => m.name.toLowerCase().includes(q))
        );
      })
    : conversations;

  const selected = conversations.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="relative flex h-[calc(100vh-11rem)] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-card">
      <div
        className={`w-full shrink-0 border-e border-zinc-800 sm:w-80 lg:w-96 ${
          selectedId ? "hidden sm:block" : "block"
        }`}
      >
        <ConversationList
          conversations={filtered}
          currentUserId={currentUserId}
          selectedId={selectedId}
          search={search}
          onSearchChange={setSearch}
          onSelect={selectConversation}
          onNewChat={() => setNewChatOpen(true)}
          onNewGroup={() => setNewGroupOpen(true)}
        />
      </div>

      <div className={`min-w-0 flex-1 ${selectedId ? "block" : "hidden sm:block"}`}>
        {selected ? (
          <MessageThread
            conversation={selected}
            messages={messages}
            currentUserId={currentUserId}
            title={conversationTitle(selected, currentUserId, {
              general: t("chat.general"),
              private: t("chat.private"),
              group: t("chat.group"),
              task: t("chat.taskDiscussion"),
              report: t("chat.reportDiscussion"),
            })}
            loading={loadingMessages}
            sending={sending}
            onSend={handleSend}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onShowInfo={() => setInfoOpen(true)}
            onUpload={handleUpload}
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-zinc-500">{loadingList ? "…" : ""}</p>
          </div>
        )}
      </div>

      {selectedId && (
        <button
          type="button"
          onClick={() => setSelectedId("")}
          className="absolute bottom-4 start-4 rounded-full border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs text-zinc-300 sm:hidden"
        >
          ←
        </button>
      )}

      <NewChatModal
        isOpen={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        currentUserId={currentUserId}
        onCreated={(conversation) => {
          setConversations((prev) => [
            conversation,
            ...prev.filter((c) => c.id !== conversation.id),
          ]);
          selectConversation(conversation.id);
        }}
      />
      <NewGroupModal
        isOpen={newGroupOpen}
        onClose={() => setNewGroupOpen(false)}
        currentUserId={currentUserId}
        onCreated={(conversation) => {
          setConversations((prev) => [
            conversation,
            ...prev.filter((c) => c.id !== conversation.id),
          ]);
          selectConversation(conversation.id);
        }}
      />
      <ConversationInfoModal
        isOpen={infoOpen}
        onClose={() => setInfoOpen(false)}
        conversation={selected}
        currentUserId={currentUserId}
        onChanged={() => {
          loadConversations();
          setSelectedId("");
        }}
      />

      {toast && (
        <div
          className={`absolute bottom-4 end-4 rounded-xl px-4 py-2.5 text-sm shadow-lg ${
            toast.kind === "success" ? "bg-emerald-500 text-white" : "bg-red-500/90 text-white"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}