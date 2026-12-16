"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Badge } from "@/components/ui/Badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api-client";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/useToast";
import { Pencil, Plus, Trash2, Archive, ArchiveRestore } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormEvent, useCallback, useEffect, useState } from "react";

export interface CategoryRow {
  id: string;
  nameAr: string;
  nameEn: string;
  description: string;
  code: string;
  direction: string;
  parentId: string;
  isActive: boolean;
  order: number;
  legacyKey: string;
  usageCount: number;
}

const emptyForm = {
  nameAr: "",
  nameEn: "",
  description: "",
  code: "",
  parentId: "",
  order: "0",
  isActive: true,
  direction: "both",
};

interface CategoryManagerProps {
  apiBase: string;
  kind: "expense" | "debt";
  titleNamespace: "expenseCategories" | "debtCategories";
}

export function CategoryManager({ apiBase, kind, titleNamespace }: CategoryManagerProps) {
  const t = useTranslations();
  const { showToast } = useToast();
  const { canWriteModule, canDelete } = usePermissions();
  const categoryModule = kind === "expense" ? "expense-categories" : "debt-categories";
  const canWrite = canWriteModule(categoryModule);

  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CategoryRow | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<CategoryRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const data = await apiGet<CategoryRow[]>(`${apiBase}?${params}`);
      setRows(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("categories.loadFailed"), "error");
    } finally {
      setLoading(false);
    }
  }, [apiBase, search, showToast, t]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setModalOpen(true);
  };

  const openEdit = (row: CategoryRow) => {
    setEditing(row);
    setForm({
      nameAr: row.nameAr,
      nameEn: row.nameEn,
      description: row.description,
      code: row.code,
      parentId: row.parentId,
      order: String(row.order),
      isActive: row.isActive,
      direction: row.direction || "both",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const payload = {
      nameAr: form.nameAr.trim(),
      nameEn: form.nameEn.trim(),
      description: form.description.trim(),
      code: form.code.trim(),
      parentId: form.parentId || undefined,
      order: Number(form.order) || 0,
      isActive: form.isActive,
      ...(kind === "debt" ? { direction: form.direction } : {}),
    };
    try {
      if (editing) {
        await apiPut(`${apiBase}/${editing.id}`, payload);
        showToast(t("categories.updated"), "success");
      } else {
        await apiPost(apiBase, payload);
        showToast(t("categories.created"), "success");
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("categories.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setSaving(true);
    try {
      await apiPut(`${apiBase}/${archiveTarget.id}`, { isActive: !archiveTarget.isActive });
      showToast(t("categories.archived"), "success");
      setArchiveTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("categories.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await apiDelete(`${apiBase}/${deleteTarget.id}`);
      showToast(t("categories.deleted"), "success");
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("categories.deleteFailed"), "error");
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const parentOptions = rows.filter((r) => r.id !== editing?.id);

  return (
    <DashboardLayout title={t(`${titleNamespace}.title`)}>
      <PageHeader
        title={t(`${titleNamespace}.title`)}
        description={t(`${titleNamespace}.description`)}
        actions={
          canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-600"
            >
              <Plus className="h-4 w-4" />
              {t("categories.add")}
            </button>
          ) : null
        }
      />

      <div className="mb-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("categories.searchPlaceholder")}
          className="w-full max-w-md rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none sm:w-80"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-12 text-center">
          <p className="text-zinc-400">{t("categories.loadFailed")}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-800/50">
                  <th className="px-4 py-3 font-medium text-zinc-400">{t("categories.nameEn")}</th>
                  <th className="px-4 py-3 font-medium text-zinc-400">{t("categories.nameAr")}</th>
                  <th className="px-4 py-3 font-medium text-zinc-400">{t("categories.code")}</th>
                  {kind === "debt" && (
                    <th className="px-4 py-3 font-medium text-zinc-400">
                      {t("categories.direction")}
                    </th>
                  )}
                  <th className="px-4 py-3 font-medium text-zinc-400">{t("categories.order")}</th>
                  <th className="px-4 py-3 font-medium text-zinc-400">{t("categories.usage")}</th>
                  <th className="px-4 py-3 font-medium text-zinc-400">{t("common.status")}</th>
                  {canWrite && (
                    <th className="px-4 py-3 font-medium text-zinc-400">{t("common.actions")}</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-zinc-800/60 last:border-0">
                    <td className="px-4 py-3 text-zinc-200">
                      {row.parentId && <span className="me-1 text-zinc-600">└</span>}
                      {row.nameEn}
                    </td>
                    <td className="px-4 py-3 text-zinc-300">{row.nameAr}</td>
                    <td className="px-4 py-3 text-zinc-500">{row.code || "—"}</td>
                    {kind === "debt" && (
                      <td className="px-4 py-3 text-zinc-400">
                        {row.direction === "owed_to_us"
                          ? t("categories.directionCustomer")
                          : row.direction === "we_owe"
                            ? t("categories.directionSupplier")
                            : t("categories.directionBoth")}
                      </td>
                    )}
                    <td className="px-4 py-3 text-zinc-500">{row.order}</td>
                    <td className="px-4 py-3 text-zinc-500">
                      {t("categories.usageValue", { count: row.usageCount })}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={row.isActive ? "active" : "default"}>
                        {row.isActive ? t("categories.active") : t("categories.inactive")}
                      </Badge>
                    </td>
                    {canWrite && (
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(row)}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                            aria-label={t("common.edit")}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setArchiveTarget(row)}
                            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                            aria-label={t("categories.archiveTitle")}
                          >
                            {row.isActive ? (
                              <Archive className="h-4 w-4" />
                            ) : (
                              <ArchiveRestore className="h-4 w-4" />
                            )}
                          </button>
                          {canDelete && row.usageCount === 0 && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(row)}
                              className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-400"
                              aria-label={t("common.delete")}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / edit modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t("categories.edit") : t("categories.add")}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">
                {t("categories.nameAr")}
              </label>
              <input
                required
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">
                {t("categories.nameEn")}
              </label>
              <input
                required
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-zinc-300">
              {t("categories.description")}
            </label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">
                {t("categories.code")}
              </label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">
                {t("categories.order")}
              </label>
              <input
                type="number"
                min={0}
                value={form.order}
                onChange={(e) => setForm({ ...form, order: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("common.status")}</label>
              <select
                value={form.isActive ? "1" : "0"}
                onChange={(e) => setForm({ ...form, isActive: e.target.value === "1" })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="1">{t("categories.active")}</option>
                <option value="0">{t("categories.inactive")}</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">
                {t("categories.parent")}
              </label>
              <select
                value={form.parentId}
                onChange={(e) => setForm({ ...form, parentId: e.target.value })}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
              >
                <option value="">{t("categories.noParent")}</option>
                {parentOptions.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.nameEn} / {row.nameAr}
                  </option>
                ))}
              </select>
            </div>
            {kind === "debt" && (
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-zinc-300">
                  {t("categories.direction")}
                </label>
                <select
                  value={form.direction}
                  onChange={(e) => setForm({ ...form, direction: e.target.value })}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="both">{t("categories.directionBoth")}</option>
                  <option value="owed_to_us">{t("categories.directionCustomer")}</option>
                  <option value="we_owe">{t("categories.directionSupplier")}</option>
                </select>
              </div>
            )}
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
        isOpen={Boolean(archiveTarget)}
        onCancel={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title={t("categories.archiveTitle")}
        message={t("categories.archiveMessage", { name: archiveTarget?.nameEn ?? "" })}
        confirmLabel={t("categories.archiveTitle")}
        loading={saving}
      />
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={t("categories.deleteTitle")}
        message={t("categories.deleteMessage", { name: deleteTarget?.nameEn ?? "" })}
        confirmLabel={t("common.delete")}
        loading={saving}
      />
    </DashboardLayout>
  );
}