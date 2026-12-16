"use client";

import { apiGet } from "@/lib/api-client";
import { useCallback, useEffect, useState } from "react";
import { useSession } from "./useSession";

export interface UnreadCounts {
  messages: number;
  notifications: number;
}

interface ConversationListItem {
  unreadCount: number;
}

interface NotificationsResponse {
  unreadCount: number;
}

const POLL_INTERVAL_MS = 30_000;

/**
 * Unread message / notification counters for the signed-in user.
 * Polls a lightweight pair of endpoints; silent on failure so background
 * polling never disturbs the UI.
 */
export function useUnreadCounts() {
  const { user, loading } = useSession();
  const [counts, setCounts] = useState<UnreadCounts>({
    messages: 0,
    notifications: 0,
  });

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const [notifications, conversations] = await Promise.all([
        apiGet<NotificationsResponse>("/api/notifications?limit=1"),
        apiGet<ConversationListItem[]>("/api/conversations"),
      ]);
      const messages = conversations.reduce(
        (sum, c) => sum + (c.unreadCount ?? 0),
        0
      );
      setCounts({
        messages,
        notifications: notifications.unreadCount ?? 0,
      });
    } catch {
      // Background polling must never surface errors to the user.
    }
  }, [user]);

  useEffect(() => {
    if (loading || !user) return;
    refresh();
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [loading, user, refresh]);

  return { counts, refresh };
}