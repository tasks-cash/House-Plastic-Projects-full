import type { NextRequest } from "next/server";
import { requireModuleRead } from "@/lib/api-handler";
import { jsonSuccess } from "@/lib/api-response";
import {
  buildDashboardSummary,
  type DashboardPeriod,
} from "@/lib/dashboard";

export const dynamic = "force-dynamic";

/**
 * Dashboard summary with server-side aggregation (period filters, season and
 * greenhouse scoping, role-gated financial visibility).
 */
export const GET = requireModuleRead(
  "dashboard",
  async (request: NextRequest, _context, session) => {
    const { searchParams } = request.nextUrl;
    const summary = await buildDashboardSummary({
      period: (searchParams.get("period") ?? "this_month") as DashboardPeriod,
      from: searchParams.get("from"),
      to: searchParams.get("to"),
      seasonId: searchParams.get("seasonId"),
      greenhouse: searchParams.get("greenhouse"),
      role: session.role,
    });
    return jsonSuccess(summary);
  }
);