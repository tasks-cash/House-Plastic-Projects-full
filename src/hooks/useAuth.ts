"use client";

import { useRouter } from "@/i18n/navigation";
import { fetchSessionUser } from "@/hooks/useSession";
import { useEffect, useState } from "react";

type AuthMode = "public" | "protected";

/**
 * Client auth gate backed by the real session endpoint (/api/auth/me).
 * Route protection is also enforced server-side by src/middleware.ts and
 * by API-level auth — this hook only improves UX (redirects/spinners).
 */
export function useAuthGate(mode: AuthMode) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    let active = true;

    fetchSessionUser().then((user) => {
      if (!active) return;

      if (mode === "public") {
        if (user) {
          router.replace("/dashboard");
          return;
        }
        setReady(true);
        return;
      }

      if (!user) {
        router.replace("/login");
        return;
      }

      setReady(true);
    });

    return () => {
      active = false;
    };
  }, [mounted, mode, router]);

  return { mounted, ready };
}
