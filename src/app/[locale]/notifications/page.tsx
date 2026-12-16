"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/ui/PageHeader";
import { apiGet, apiPost } from "@/lib/api-client";
import { Link } from "@/i18n/navigation";
import { formatDateTime } from "@/lib/utils";
import { Bell, CheckCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";

interface NotificationItem {
  id: string;
  type: string;
  typeLabel: string;
  title: string;
  body: string;
  conversationId: string;
  taskId: string;
  reportId: string;
  isRead: boolean;
  createdAt: string;
}

function targetHref(item: NotificationItem): string {
  if (item.conversationId) return `/messages`;
  if (item.taskId) return `/tasks`;
  if (item.reportId) return `/daily-reports`;
  return "";
}

export default function NotificationsPage() {
  const t = useTranslations();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const data = await apiGet<{ notifications: NotificationItem[]; unreadCount: number }>(
        "/api/notifications?limit=100"
      );
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // Empty state covers the failure case.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (ids: string[] | "all") => {
    try {
      await apiPost("/api/notifications", {
        ...(ids === "all" ? { all: true } : { ids }),
      });
      await load();
    } catch {
      // Keep list as-is on failure.
    }
  };

  return (
    <DashboardLayout title={t("notifications.title")}>
      <PageHeader
        title={t("notifications.title")}
        description={t("notifications.emptyHint")}
        actions={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => markRead("all")}
              className="flex items-center gap-2 rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800"
            >
              <CheckCheck className="h-4 w-4" />
              {t("notifications.markAllRead")}
            </button>
          ) : null
        }
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-12 text-center">
          <Bell className="mx-auto h-10 w-10 text-zinc-600" />
          <p className="mt-3 text-zinc-400">{t("notifications.empty")}</p>
          <p className="mt-1 text-sm text-zinc-600">{t("notifications.emptyHint")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const href = targetHref(item);
            const content = (
              <div
                className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 transition-colors ${
                  item.isRead
                    ? "border-zinc-800 bg-zinc-900"
                    : "border-emerald-500/30 bg-emerald-500/10"
                }`}
              >
                <div
                  className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                    item.isRead ? "bg-zinc-700" : "bg-emerald-500"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-zinc-200">{item.title}</p>
                    <span className="shrink-0 text-xs text-zinc-500">
                      {formatDateTime(item.createdAt)}
                    </span>
                  </div>
                  {item.body && <p className="mt-0.5 text-sm text-zinc-400">{item.body}</p>}
                  <p className="mt-1 text-xs text-emerald-400/80">{item.typeLabel}</p>
                </div>
                {!item.isRead && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      markRead([item.id]);
                    }}
                    className="shrink-0 rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
                  >
                    {t("notifications.markRead")}
                  </button>
                )}
              </div>
            );
            return href ? (
              <Link key={item.id} href={href} className="block">
                {content}
              </Link>
            ) : (
              <div key={item.id}>{content}</div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}