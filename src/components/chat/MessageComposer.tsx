"use client";

import { Paperclip, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

interface MessageComposerProps {
  sending: boolean;
  onSend: (body: string, attachmentIds: string[], clientId: string) => Promise<void>;
  onUpload: (file: File) => Promise<{ id: string; filename: string }>;
}

export function MessageComposer({ sending, onSend, onUpload }: MessageComposerProps) {
  const t = useTranslations();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<{ id: string; filename: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await onUpload(file);
      setPending((prev) => [...prev, uploaded]);
    } catch {
      // Toast is raised by the workspace.
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSend = async () => {
    if ((!draft.trim() && pending.length === 0) || sending) return;
    // Client-generated key makes submission idempotent (double click safe).
    const clientId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const attachmentIds = pending.map((p) => p.id);
    const body = draft;
    setDraft("");
    setPending([]);
    await onSend(body, attachmentIds, clientId);
  };

  return (
    <div className="border-t border-zinc-800 p-3">
      {pending.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {pending.map((file) => (
            <span
              key={file.id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-2 py-1 text-xs text-zinc-300"
            >
              <Paperclip className="h-3 w-3" />
              <span className="max-w-32 truncate">{file.filename}</span>
              <button
                type="button"
                onClick={() => setPending((prev) => prev.filter((p) => p.id !== file.id))}
                className="text-zinc-500 hover:text-red-400"
                aria-label={t("common.delete")}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="rounded-xl p-2.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white disabled:opacity-50"
          aria-label={t("chat.attach")}
        >
          <Paperclip className="h-5 w-5" />
        </button>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          rows={1}
          placeholder={t("chat.typeMessage")}
          className="max-h-32 flex-1 resize-none rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={sending || (!draft.trim() && pending.length === 0)}
          className="rounded-xl bg-emerald-500 p-2.5 text-white transition-colors hover:bg-emerald-600 disabled:opacity-50"
          aria-label={t("chat.send")}
        >
          <Send className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}