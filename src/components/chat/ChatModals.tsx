"use client";

import { Modal } from "@/components/ui/Modal";
import { apiPost } from "@/lib/api-client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { EmployeePicker, useEmployeeList } from "./EmployeePicker";
import type { ChatConversationView } from "./types";

interface NewChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  onCreated: (conversation: ChatConversationView) => void;
}

export function NewChatModal({ isOpen, onClose, currentUserId, onCreated }: NewChatModalProps) {
  const t = useTranslations();
  const employees = useEmployeeList();
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async () => {
    if (selected.length === 0) return;
    setSaving(true);
    setError("");
    try {
      const conversation = await apiPost<ChatConversationView>("/api/conversations", {
        type: "private",
        memberUserIds: selected,
      });
      onCreated(conversation);
      setSelected([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("chat.createFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t("chat.newChat")}>
      <div className="space-y-4">
        <p className="text-sm text-zinc-400">{t("chat.selectRecipient")}</p>
        <EmployeePicker
          employees={employees}
          selected={selected}
          onChange={setSelected}
          multiple={false}
          excludeUserIds={[currentUserId]}
        />
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            onClick={handleCreate}
            disabled={saving || selected.length === 0}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            {saving ? t("common.saving") : t("chat.create")}
          </button>
        </div>
      </div>
    </Modal>
  );
}

interface NewGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  onCreated: (conversation: ChatConversationView) => void;
}

export function NewGroupModal({ isOpen, onClose, currentUserId, onCreated }: NewGroupModalProps) {
  const t = useTranslations();
  const employees = useEmployeeList();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async () => {
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const conversation = await apiPost<ChatConversationView>("/api/conversations", {
        type: "group",
        name: name.trim(),
        description: description.trim(),
        memberUserIds: selected,
      });
      onCreated(conversation);
      setName("");
      setDescription("");
      setSelected([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("chat.createFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t("chat.newGroup")}>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-zinc-300">{t("chat.groupName")}</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-zinc-300">
            {t("chat.groupDescription")}
          </label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-zinc-300">{t("chat.selectEmployees")}</p>
          <EmployeePicker
            employees={employees}
            selected={selected}
            onChange={setSelected}
            multiple
            excludeUserIds={[currentUserId]}
          />
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            onClick={handleCreate}
            disabled={saving || !name.trim()}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
          >
            {saving ? t("common.saving") : t("chat.create")}
          </button>
        </div>
      </div>
    </Modal>
  );
}