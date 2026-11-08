"use client";

import { useRouter } from "@/i18n/navigation";
import { fetchSessionUser, invalidateSessionCache } from "@/hooks/useSession";
import { useEffect } from "react";

export function HomeRedirect() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    fetchSessionUser().then((user) => {
      invalidateSessionCache();
      if (active) router.replace(user ? "/dashboard" : "/login");
    });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
    </div>
  );
}
