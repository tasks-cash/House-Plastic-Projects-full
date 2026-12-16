"use client";

import { cn, formatDateTime } from "@/lib/utils";
import { Download, Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ChatMessageView } from "./types";

interface MessageBubbleProps {
  message: ChatMessageView;
  isMine: boolean;
  onEdit: (messageId: string, body: string) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
}

export function MessageBubble({ message, isMine, onEdit, onDelete }: MessageBubbleProps) {
  const t = useTranslations();
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.body);

  if (message.deletedAt) {
    return (
      <div className="text-center">
        <span className="text-xs italic text-zinc-600">{t("chat.deletedMessage")}</span>
      </div>
    );
  }

  return (
    <div className={cn("flex", isMine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-2.5 sm:max-w-[65%]",
          isMine
            ? "bg-emerald-500/20 text-zinc-100"
            : "border border-zinc-800 bg-zinc-800/70 text-zinc-200"
        )}
      >
        {!isMine && (
          <p className="mb-0.5 text-xs font-medium text-emerald-400">{message.senderName}</p>
        )}
        {editing ? (
          <div className="space-y-2">
            <textarea
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 p-2 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onEdit(message.id, editDraft);
                  setEditing(false);
                }}
                className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-medium text-white"
              >
                {t("common.save")}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg border border-zinc-700 px-3 py-1 text-xs text-zinc-300"
              >
                {t("common.cancel")}
              </button>
            </div>
          </div>
        ) : (
          <>
            {message.body && (
              <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
            )}
            {message.attachments.map((attachment) => (
              <a
                key={attachment.attachmentId}
                href={`/api/attachments/${attachment.attachmentId}`}
                className="mt-1.5 flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900/60 px-2.5 py-1.5 text-xs text-emerald-400 hover:underline"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{attachment.filename}</span>
              </a>
            ))}
            <div className="mt-1 flex items-center gap-2 text-[10px] text-zinc-500">
              <span>{formatDateTime(message.createdAt)}</span>
              {message.editedAt && <span>{t("chat.edited")}</span>}
              {isMine && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditDraft(message.body);
                      setEditing(true);
                    }}
                    className="text-zinc-500 hover:text-zinc-300"
                    aria-label={t("chat.editMessage")}
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(message.id)}
                    className="text-zinc-500 hover:text-red-400"
                    aria-label={t("chat.deleteMessage")}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}