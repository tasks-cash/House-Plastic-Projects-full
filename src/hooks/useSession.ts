"use client";

import { apiGet } from "@/lib/api-client";
import type { MappedUser } from "@/lib/mappers";
import { useCallback, useEffect, useState } from "react";

/** Shared in-flight request so multiple hooks don't race duplicate calls. */
let cachedUser: MappedUser | null = null;
let inflight: Promise<MappedUser | null> | null = null;

export async function fetchSessionUser(): Promise<MappedUser | null> {
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const data = await apiGet<{ user: MappedUser }>("/api/auth/me");
      cachedUser = data.user;
      return data.user;
    } catch {
      cachedUser = null;
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export function invalidateSessionCache(): void {
  cachedUser = null;
  inflight = null;
}

export function useSession() {
  const [user, setUser] = useState<MappedUser | null>(cachedUser);
  const [loading, setLoading] = useState(cachedUser === null);

  const refresh = useCallback(async () => {
    setLoading(true);
    invalidateSessionCache();
    const next = await fetchSessionUser();
    setUser(next);
    setLoading(false);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    fetchSessionUser().then((next) => {
      if (active) {
        setUser(next);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return { user, loading, refresh };
}
