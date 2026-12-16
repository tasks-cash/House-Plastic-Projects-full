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
import type { MappedGreenhouse } from "@/lib/mappers";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormEvent, useCallback, useEffect, useState } from "react";

const emptyForm = {
  code: "",
  name: "",
  farmName: "",
  location: "",
  area: "",
  areaUnit: "m2",
  status: "active",
  notes: "",
};

export default function GreenhousesPage() {
  const t = useTranslations();
  const { showToast } = useToast();
  const { canWriteModule, canDelete } = usePermissions();
  const canWrite = canWriteModule("greenhouses");

  const [rows, setRows] = useState<MappedGreenhouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MappedGreenhouse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MappedGreenhouse | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      setRows(await apiGet<MappedGreenhouse[]>(`/api/greenhouses?${params}`));
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("greenhouses.loadFailed"), "error");
    } finally {
      setLoading(false);
    }
  }, [search, showToast, t]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEdit = (row: MappedGreenhouse) => {
    setEditing(row);
    setForm({
      code: row.code,
      name: row.name,
      farmName: row.farmName,
      location: row.location,
      area: String(row.area || ""),
      areaUnit: row.areaUnit || "m2",
      status: row.status,
      notes: row.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const payload = {
      code: form.code.trim(),
      name: form.name.trim(),
      farmName: form.farmName.trim(),
      location: form.location.trim(),
      area: form.area ? Number(form.area) : undefined,
      areaUnit: form.areaUnit,
      status: form.status,
      notes: form.notes,
    };
    try {
      if (editing) {
        await apiPut(`/api/greenhouses/${editing.id}`, payload);
        showToast(t("greenhouses.updated"), "success");
      } else {
        await apiPost("/api/greenhouses", payload);
        showToast(t("greenhouses.created"), "success");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("greenhouses.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiDelete(`/api/greenhouses/${deleteTarget.id}`);
      showToast(t("greenhouses.deleted"), "success");
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("greenhouses.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<MappedGreenhouse>[] = [
    { key: "code", header: t("greenhouses.code") },
    { key: "name", header: t("greenhouses.name") },
    { key: "farmName", header: t("greenhouses.farmName"), render: (r) => r.farmName || "—", hideOnMobile: true },
    { key: "location", header: t("greenhouses.location"), render: (r) => r.location || "—", hideOnMobile: true },
    {
      key: "area",
      header: t("greenhouses.area"),
      render: (r) => (r.area ? `${r.area} ${r.areaUnit}` : "—"),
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
            render: (r: MappedGreenhouse) => (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(r)}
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
          } as Column<MappedGreenhouse>,
        ]
      : []),
  ];

  return (
    <DashboardLayout title={t("greenhouses.title")}>
      <PageHeader
        title={t("greenhouses.title")}
        description={t("greenhouses.description")}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-600"
            >
              <Plus className="h-4 w-4" />
              {t("greenhouses.add")}
            </button>
          ) : null
        }
      />

      <div className="mb-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("greenhouses.searchPlaceholder")}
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
          emptyMessage={t("greenhouses.empty")}
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t("greenhouses.edit") : t("greenhouses.add")}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("greenhouses.code")}</label>
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("greenhouses.name")}</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("greenhouses.farmName")}</label>
              <input
                value={form.farmName}
                onChange={(e) => setForm({ ...form, farmName: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("greenhouses.location")}</label>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("greenhouses.area")}</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("greenhouses.areaUnit")}</label>
              <input
                value={form.areaUnit}
                onChange={(e) => setForm({ ...form, areaUnit: e.target.value })}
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
                <option value="active">active</option>
                <option value="inactive">inactive</option>
                <option value="maintenance">maintenance</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("common.notes")}</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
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
        title={t("greenhouses.deleteTitle")}
        message={t("greenhouses.deleteMessage", { name: deleteTarget?.name ?? "" })}
        loading={saving}
      />
    </DashboardLayout>
  );
}