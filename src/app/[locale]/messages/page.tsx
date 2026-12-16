"use client";

import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { MessagesWorkspace } from "@/components/chat/MessagesWorkspace";
import { useSession } from "@/hooks/useSession";
import { useUnreadCounts } from "@/hooks/useUnreadCounts";
import { useTranslations } from "next-intl";

export default function MessagesPage() {
  const t = useTranslations();
  const { user, loading } = useSession();
  const { refresh } = useUnreadCounts();

  return (
    <DashboardLayout title={t("chat.title")}>
      <div className="mb-4">
        <p className="text-sm text-zinc-400">{t("chat.description")}</p>
      </div>
      {!loading && user ? (
        <MessagesWorkspace currentUserId={user.id} onUnreadChanged={refresh} />
      ) : (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
        </div>
      )}
    </DashboardLayout>
  );
}