"use client";

import { Modal } from "@/components/ui/Modal";
import { apiDelete } from "@/lib/api-client";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ChatConversationView } from "./types";

interface ConversationInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversation: ChatConversationView | null;
  currentUserId: string;
  onChanged: () => void;
}

export function ConversationInfoModal({
  isOpen,
  onClose,
  conversation,
  currentUserId,
  onChanged,
}: ConversationInfoModalProps) {
  const t = useTranslations();
  const [error, setError] = useState("");

  if (!conversation) return null;

  const handleLeave = async () => {
    setError("");
    try {
      await apiDelete(
        `/api/conversations/${conversation.id}/members?userId=${currentUserId}`
      );
      onChanged();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("chat.createFailed"));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t("chat.participants")}>
      <div className="space-y-4">
        {conversation.description && (
          <p className="text-sm text-zinc-400">{conversation.description}</p>
        )}
        <div className="space-y-1">
          {conversation.members.map((member) => (
            <div
              key={member.userId}
              className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-800/40 px-3 py-2"
            >
              <div>
                <p className="text-sm text-zinc-200">{member.name || member.userId}</p>
                <p className="text-xs text-zinc-500">{member.userRole}</p>
              </div>
              {member.role === "admin" && (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                  admin
                </span>
              )}
            </div>
          ))}
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex justify-between">
          <button
            type="button"
            onClick={handleLeave}
            className="flex items-center gap-1.5 rounded-xl border border-red-500/30 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10"
          >
            <X className="h-4 w-4" />
            {t("chat.leaveConversation")}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
          >
            {t("common.close")}
          </button>
        </div>
      </div>
    </Modal>
  );
}