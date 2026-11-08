import type { NextRequest } from "next/server";
import { parseJsonBody, requireModuleRead, requireModuleWrite } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import { calculateDebtAmounts } from "@/lib/calculations";
import { mapDebt } from "@/lib/mappers";
import { formatZodError, debtSchema } from "@/lib/validations";
import Payment from "@/models/Payment";
import Debt from "@/models/Debt";

export const GET = requireModuleRead("debts", async (request: NextRequest) => {
  const { searchParams } = request.nextUrl;
  const search = searchParams.get("search")?.trim();
  const category = searchParams.get("category");
  const direction = searchParams.get("direction");
  const status = searchParams.get("status");
  const seasonId = searchParams.get("seasonId");

  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (direction) filter.direction = direction;
  if (status) filter.status = status;
  if (seasonId) filter.seasonId = seasonId;
  if (search) {
    filter.$or = [
      { person: { $regex: search, $options: "i" } },
      { source: { $regex: search, $options: "i" } },
    ];
  }

  const debts = await Debt.find(filter).sort({ date: -1 }).limit(1000).lean();
  return jsonSuccess(debts.map((d) => mapDebt(d)));
});

export const POST = requireModuleWrite("debts", async (request, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = debtSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  const data = parsed.data;
  const amounts = calculateDebtAmounts({
    amount: data.amount,
    paid: data.paid,
    dueDate: data.dueDate ?? null,
  });

  const debt = await Debt.create({
    date: new Date(data.date),
    person: data.person,
    contact: data.contact ?? "",
    category: data.category,
    direction: data.direction,
    source: data.source,
    amount: data.amount,
    paid: data.paid,
    remaining: amounts.remaining,
    dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
    status: amounts.status,
    notes: data.notes,
    relatedSaleId: data.relatedSaleId,
    relatedExpenseId: data.relatedExpenseId,
    seasonId: data.seasonId,
    createdBy: session.userId,
  });

  // Keep the payment ledger complete (payments made at debt entry).
  if (debt.paid > 0) {
    await Payment.create({
      kind: "debt",
      targetModel: "Debt",
      target: debt._id,
      amount: debt.paid,
      date: debt.date,
      method: "cash",
      notes: "Initial payment at debt entry",
      createdBy: session.userId,
      createdByName: session.name,
    });
  }

  await audit({
    session,
    action: "create",
    entity: "debt",
    entityId: String(debt._id),
    after: mapDebt(debt),
  });

  return jsonSuccess(mapDebt(debt), { status: 201 });
});
