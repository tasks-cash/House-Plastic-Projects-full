import type { NextRequest } from "next/server";
import { requireModuleRead } from "@/lib/api-handler";
import { jsonSuccess } from "@/lib/api-response";
import { mapPayment } from "@/lib/mappers";
import { PAYMENT_KINDS, type PaymentKind } from "@/lib/constants";
import Payment from "@/models/Payment";

/** List payments across all targets with optional filters. */
export const GET = requireModuleRead("payments", async (request: NextRequest) => {
  const { searchParams } = request.nextUrl;
  const kind = searchParams.get("kind");
  const targetId = searchParams.get("targetId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const filter: Record<string, unknown> = {};
  if (kind && (PAYMENT_KINDS as readonly string[]).includes(kind)) {
    filter.kind = kind as PaymentKind;
  }
  if (targetId) filter.target = targetId;
  if (from || to) {
    filter.date = {};
    if (from) (filter.date as Record<string, Date>)["$gte"] = new Date(from);
    if (to) (filter.date as Record<string, Date>)["$lte"] = new Date(to);
  }

  const payments = await Payment.find(filter)
    .sort({ date: -1, createdAt: -1 })
    .limit(500)
    .lean();

  return jsonSuccess(payments.map(mapPayment));
});