"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiPost } from "@/lib/api-client";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/useToast";
import { Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormEvent, useState } from "react";

interface PreviewResult {
  headers: string[];
  rows: Record<string, string>[];
  summary: { totalRows: number; duplicateRows: number };
}

interface CommitResult {
  batchId: string;
  totalRows: number;
  importedRows: number;
  duplicateRows: number;
  rejectedRows: number;
  errorMessages: string[];
}

export default function ImportPage() {
  const t = useTranslations();
  const { showToast } = useToast();
  const { canWriteModule } = usePermissions();
  const canWrite = canWriteModule("import");

  const [entity, setEntity] = useState("sales");
  const [csv, setCsv] = useState("");
  const [filename, setFilename] = useState("");
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<CommitResult | null>(null);

  const entityOptions = [
    { value: "sales", label: t("importData.entitySales") },
    { value: "expenses", label: t("importData.entityExpenses") },
    { value: "debts", label: t("importData.entityDebts") },
    { value: "employees", label: t("importData.entityEmployees") },
    { value: "greenhouses", label: t("importData.entityGreenhouses") },
  ];

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFilename(file.name);
    setCsv(await file.text());
    setPreview(null);
    setResult(null);
  };

  const run = async (mode: "preview" | "commit") => {
    if (!csv.trim()) {
      showToast(t("importData.noData"), "error");
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const data = await apiPost<PreviewResult & CommitResult>("/api/import", {
        entity,
        filename,
        csv,
        mode,
        skipDuplicates,
      });
      if (mode === "preview") setPreview(data as unknown as PreviewResult);
      else {
        setResult(data as unknown as CommitResult);
        setPreview(null);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : t("importData.importFailed"), "error");
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void run("preview");
  };

  return (
    <DashboardLayout title={t("importData.title")}>
      <PageHeader title={t("importData.title")} description={t("importData.description")} />

      {canWrite ? (
        <div className="space-y-6">
          <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-zinc-300">{t("importData.entity")}</label>
                <select
                  value={entity}
                  onChange={(e) => setEntity(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-zinc-100 focus:border-emerald-500 focus:outline-none"
                >
                  {entityOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-zinc-300">{t("importData.chooseFile")}</label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                  className="block w-full text-sm text-zinc-400 file:me-3 file:rounded-xl file:border-0 file:bg-emerald-500/15 file:px-4 file:py-2 file:text-sm file:font-medium file:text-emerald-400 hover:file:bg-emerald-500/25"
                />
                {filename && (
                  <p className="text-xs text-zinc-500">
                    {t("importData.filename")}: {filename}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-zinc-300">{t("importData.orPaste")}</label>
              <textarea
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
                rows={8}
                placeholder={t("importData.csvPlaceholder")}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 font-mono text-sm text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-600 bg-zinc-800"
              />
              {t("importData.skipDuplicates")}
            </label>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl border border-zinc-700 px-5 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
              >
                {t("importData.preview")}
              </button>
              <button
                type="button"
                onClick={() => void run("commit")}
                disabled={busy}
                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                <Upload className="h-4 w-4" />
                {t("importData.commit")}
              </button>
            </div>
          </form>

          {preview && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="mb-2 text-lg font-semibold text-white">{t("importData.previewTitle")}</h2>
              <p className="mb-4 text-sm text-zinc-400">
                {t("importData.rows", { count: preview.summary?.totalRows ?? preview.rows.length })}
                {preview.summary?.duplicateRows
                  ? ` · ${t("importData.skipped", { count: preview.summary.duplicateRows })}`
                  : ""}
              </p>
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-800">
                      {preview.headers.map((h) => (
                        <th key={h} className="px-3 py-2 font-medium text-zinc-400">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.slice(0, 20).map((row, i) => (
                      <tr key={i} className="border-b border-zinc-800/50">
                        {preview.headers.map((h) => (
                          <td key={h} className="px-3 py-1.5 text-zinc-300">
                            {row[h] ?? ""}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result && (
            <div className="rounded-2xl border border-emerald-500/30 bg-zinc-900 p-6">
              <h2 className="mb-2 text-lg font-semibold text-white">{t("importData.resultTitle")}</h2>
              <p className="text-sm text-emerald-400">
                {t("importData.imported", { count: result.importedRows })}
              </p>
              <p className="text-sm text-zinc-400">
                {t("importData.skipped", { count: result.duplicateRows })}
              </p>
              {result.rejectedRows > 0 && (
                <p className="text-sm text-red-400">
                  {t("importData.failedRows", { count: result.rejectedRows })}
                </p>
              )}
              {result.errorMessages.length > 0 && (
                <ul className="mt-3 space-y-1 text-xs text-red-400/80">
                  {result.errorMessages.slice(0, 10).map((msg, i) => (
                    <li key={i}>{msg}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-12 text-center text-zinc-500">
          {t("common.required")}
        </div>
      )}
    </DashboardLayout>
  );
}