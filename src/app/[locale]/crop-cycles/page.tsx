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
import type { MappedCropCycle, MappedGreenhouse, MappedSeason } from "@/lib/mappers";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormEvent, useCallback, useEffect, useState } from "react";

const emptyForm = {
  greenhouseId: "",
  seasonId: "",
  crop: "",
  variety: "",
  plantingDate: "",
  harvestStart: "",
  harvestEnd: "",
  status: "planned",
  notes: "",
};

export default function CropCyclesPage() {
  const t = useTranslations();
  const { showToast } = useToast();
  const { canWriteModule, canDelete } = usePermissions();
  const canWrite = canWriteModule("crop-cycles");

  const [rows, setRows] = useState<MappedCropCycle[]>([]);
  const [greenhouses, setGreenhouses] = useState<MappedGreenhouse[]>([]);
  const [seasons, setSeasons] = useState<MappedSeason[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MappedCropCycle | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MappedCropCycle | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const [cycles, ghs, ses] = await Promise.all([
        apiGet<MappedCropCycle[]>(`/api/crop-cycles?${params}`),
        apiGet<MappedGreenhouse[]>("/api/greenhouses"),
        apiGet<MappedSeason[]>("/api/seasons"),
      ]);
      setRows(cycles);
      setGreenhouses(ghs);
      setSeasons(ses);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("cropCycles.loadFailed"), "error");
    } finally {
      setLoading(false);
    }
  }, [search, showToast, t]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const greenhouseName = (id: string) =>
    greenhouses.find((g) => g.id === id)?.name ?? "—";
  const seasonName = (id: string) => seasons.find((s) => s.id === id)?.name ?? "—";

  const openEdit = (r: MappedCropCycle) => {
    setEditing(r);
    setForm({
      greenhouseId: r.greenhouseId,
      seasonId: r.seasonId,
      crop: r.crop,
      variety: r.variety,
      plantingDate: r.plantingDate ? r.plantingDate.slice(0, 10) : "",
      harvestStart: r.harvestStart ? r.harvestStart.slice(0, 10) : "",
      harvestEnd: r.harvestEnd ? r.harvestEnd.slice(0, 10) : "",
      status: r.status,
      notes: r.notes,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const payload = {
      greenhouseId: form.greenhouseId || undefined,
      seasonId: form.seasonId || undefined,
      crop: form.crop.trim(),
      variety: form.variety.trim(),
      plantingDate: form.plantingDate || undefined,
      harvestStart: form.harvestStart || undefined,
      harvestEnd: form.harvestEnd || undefined,
      status: form.status,
      notes: form.notes,
    };
    try {
      if (editing) {
        await apiPut(`/api/crop-cycles/${editing.id}`, payload);
        showToast(t("cropCycles.updated"), "success");
      } else {
        await apiPost("/api/crop-cycles", payload);
        showToast(t("cropCycles.created"), "success");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("cropCycles.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiDelete(`/api/crop-cycles/${deleteTarget.id}`);
      showToast(t("cropCycles.deleted"), "success");
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("cropCycles.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<MappedCropCycle>[] = [
    {
      key: "crop",
      header: t("cropCycles.crop"),
      render: (r) => `${r.crop}${r.variety ? ` (${r.variety})` : ""}`,
    },
    {
      key: "greenhouse",
      header: t("cropCycles.greenhouse"),
      render: (r) => greenhouseName(r.greenhouseId),
    },
    {
      key: "season",
      header: t("cropCycles.season"),
      render: (r) => seasonName(r.seasonId),
      hideOnMobile: true,
    },
    {
      key: "status",
      header: t("common.status"),
      render: (r) => (
        <Badge
          variant={
            r.status === "harvesting" ? "success" : r.status === "growing" ? "active" : "default"
          }
        >
          {r.statusLabel}
        </Badge>
      ),
    },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: t("common.actions"),
            render: (r: MappedCropCycle) => (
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
          } as Column<MappedCropCycle>,
        ]
      : []),
  ];

  return (
    <DashboardLayout title={t("cropCycles.title")}>
      <PageHeader
        title={t("cropCycles.title")}
        description={t("cropCycles.description")}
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
              {t("cropCycles.add")}
            </button>
          ) : null
        }
      />

      <div className="mb-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("cropCycles.searchPlaceholder")}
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
          emptyMessage={t("cropCycles.empty")}
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t("cropCycles.edit") : t("cropCycles.add")}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("cropCycles.greenhouse")}</label>
              <select
                value={form.greenhouseId}
                onChange={(e) => setForm({ ...form, greenhouseId: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="">—</option>
                {greenhouses.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("cropCycles.season")}</label>
              <select
                value={form.seasonId}
                onChange={(e) => setForm({ ...form, seasonId: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="">—</option>
                {seasons.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("cropCycles.crop")}</label>
              <input
                required
                value={form.crop}
                placeholder={t("cropCycles.cropPlaceholder")}
                onChange={(e) => setForm({ ...form, crop: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("cropCycles.variety")}</label>
              <input
                value={form.variety}
                placeholder={t("cropCycles.varietyPlaceholder")}
                onChange={(e) => setForm({ ...form, variety: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("cropCycles.plantingDate")}</label>
              <input
                type="date"
                value={form.plantingDate}
                onChange={(e) => setForm({ ...form, plantingDate: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("cropCycles.harvestStart")}</label>
              <input
                type="date"
                value={form.harvestStart}
                onChange={(e) => setForm({ ...form, harvestStart: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("cropCycles.harvestEnd")}</label>
              <input
                type="date"
                value={form.harvestEnd}
                onChange={(e) => setForm({ ...form, harvestEnd: e.target.value })}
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
                <option value="growing">growing</option>
                <option value="harvesting">harvesting</option>
                <option value="completed">completed</option>
                <option value="cancelled">cancelled</option>
              </select>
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
        title={t("cropCycles.deleteTitle")}
        message={t("cropCycles.deleteMessage", { crop: deleteTarget?.crop ?? "" })}
        loading={saving}
      />
    </DashboardLayout>
  );
}