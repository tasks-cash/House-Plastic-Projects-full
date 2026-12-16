"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/useToast";
import type { MappedSeason } from "@/lib/mappers";
import { formatDate } from "@/lib/utils";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormEvent, useCallback, useEffect, useState } from "react";

const emptyForm = {
  name: "",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: "",
  status: "active",
  notes: "",
};

export default function SeasonsPage() {
  const t = useTranslations();
  const { showToast } = useToast();
  const { canWriteModule, canDelete } = usePermissions();
  const canWrite = canWriteModule("seasons");

  const [rows, setRows] = useState<MappedSeason[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MappedSeason | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MappedSeason | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      setRows(await apiGet<MappedSeason[]>(`/api/seasons?${params}`));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("seasons.loadFailed"), "error");
    } finally {
      setLoading(false);
    }
  }, [search, showToast, t]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      startDate: form.startDate,
      endDate: form.endDate || undefined,
      status: form.status,
      notes: form.notes,
    };
    try {
      if (editing) {
        await apiPut(`/api/seasons/${editing.id}`, payload);
        showToast(t("seasons.updated"), "success");
      } else {
        await apiPost("/api/seasons", payload);
        showToast(t("seasons.created"), "success");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("seasons.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiDelete(`/api/seasons/${deleteTarget.id}`);
      showToast(t("seasons.deleted"), "success");
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("seasons.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<MappedSeason>[] = [
    { key: "name", header: t("seasons.name") },
    { key: "startDate", header: t("seasons.startDate"), render: (r) => formatDate(r.startDate) },
    {
      key: "endDate",
      header: t("seasons.endDate"),
      render: (r) => (r.endDate ? formatDate(r.endDate) : "—"),
      hideOnMobile: true,
    },
    {
      key: "status",
      header: t("common.status"),
      render: (r) => <Badge variant={r.status === "active" ? "active" : "default"}>{r.statusLabel}</Badge>,
    },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: t("common.actions"),
            render: (r: MappedSeason) => (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(r);
                    setForm({
                      name: r.name,
                      startDate: r.startDate.slice(0, 10),
                      endDate: r.endDate ? r.endDate.slice(0, 10) : "",
                      status: r.status,
                      notes: r.notes,
                    });
                    setModalOpen(true);
                  }}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  aria-label={t("common.edit")}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(r)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-400"
                    aria-label={t("common.delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ),
          } as Column<MappedSeason>,
        ]
      : []),
  ];

  return (
    <DashboardLayout title={t("seasons.title")}>
      <PageHeader
        title={t("seasons.title")}
        description={t("seasons.description")}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm({ ...emptyForm });
                setModalOpen(true);
              }}
              className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-600"
            >
              <Plus className="h-4 w-4" />
              {t("seasons.add")}
            </button>
          ) : null
        }
      />

      <div className="mb-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("seasons.searchPlaceholder")}
          className="w-full max-w-md rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none sm:w-80"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          keyExtractor={(r) => r.id}
          emptyMessage={t("seasons.empty")}
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t("seasons.edit") : t("seasons.add")}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-zinc-300">{t("seasons.name")}</label>
            <input
              required
              value={form.name}
              placeholder={t("seasons.namePlaceholder")}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("seasons.startDate")}</label>
              <input
                required
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("seasons.endDate")}</label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("common.status")}</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="planned">planned</option>
                <option value="active">active</option>
                <option value="completed">completed</option>
                <option value="archived">archived</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-zinc-300">{t("common.notes")}</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              {saving ? t("common.saving") : t("common.save")}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={t("seasons.deleteTitle")}
        message={t("seasons.deleteMessage", { name: deleteTarget?.name ?? "" })}
        loading={saving}
      />
    </DashboardLayout>
  );
}