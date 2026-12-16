import type { NextRequest } from "next/server";
import { parseJsonBody, requireModuleRead, requireModuleWrite } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import {
  attachExpenseCategoryNames,
  loadExpenseCategoryNames,
} from "@/lib/categories";
import { mapExpense } from "@/lib/mappers";
import { formatZodError, expenseSchema } from "@/lib/validations";
import Payment from "@/models/Payment";
import Expense from "@/models/Expense";
import ExpenseCategory from "@/models/ExpenseCategory";

export const GET = requireModuleRead("expenses", async (request: NextRequest) => {
  const { searchParams } = request.nextUrl;
  const search = searchParams.get("search")?.trim();
  const category = searchParams.get("category");
  const categoryId = searchParams.get("categoryId");
  const expenseType = searchParams.get("expenseType");
  const status = searchParams.get("status");
  const seasonId = searchParams.get("seasonId");
  const greenhouseId = searchParams.get("greenhouseId");
  const employeeId = searchParams.get("employeeId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (categoryId) filter.categoryId = categoryId;
  if (expenseType) filter.expenseType = expenseType;
  if (status) filter.status = status;
  if (seasonId) filter.seasonId = seasonId;
  if (greenhouseId) filter.greenhouseId = greenhouseId;
  if (employeeId) {
    filter.$or = [
      { employeeId },
      { responsibleEmployeeId: employeeId },
      { approvedById: employeeId },
    ];
  }
  if (from || to) {
    filter.date = {};
    if (from) (filter.date as Record<string, Date>)["$gte"] = new Date(from);
    if (to) (filter.date as Record<string, Date>)["$lte"] = new Date(to);
  }
  if (search) {
    filter.$and = [
      {
        $or: [
          { title: { $regex: search, $options: "i" } },
          { supplier: { $regex: search, $options: "i" } },
          { notes: { $regex: search, $options: "i" } },
        ],
      },
    ];
  }

  const expenses = await Expense.find(filter).sort({ date: -1 }).limit(1000).lean();
  const names = await loadExpenseCategoryNames();
  return jsonSuccess(attachExpenseCategoryNames(expenses.map((e) => mapExpense(e)), names));
});

export const POST = requireModuleWrite("expenses", async (request, _context, session) => {
  const body = await parseJsonBody(request);
  const parsed = expenseSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  const data = parsed.data;

  // Resolve the legacy category key from the configured category so old
  // report filters keep working for newly created records.
  let legacyKey = data.category || "other";
  if (data.categoryId) {
    const cat = await ExpenseCategory.findById(data.categoryId).lean();
    if (cat?.legacyKey) legacyKey = cat.legacyKey;
    else if (!data.category) legacyKey = "custom";
  }

  // Payment semantics: cash/bank/other expenses are settled at entry;
  // "debt" means the supplier is still owed (payable created).
  const settledAtEntry = data.payment !== "debt";
  const paid = settledAtEntry
    ? data.amount
    : Math.min(data.paid ?? 0, data.amount);
  const remaining = Math.round(Math.max(0, data.amount - paid) * 100) / 100;
  const status = remaining <= 0 ? "paid" : paid > 0 ? "partial" : "unpaid";

  const expense = await Expense.create({
    date: new Date(data.date),
    category: legacyKey,
    categoryId: data.categoryId,
    expenseType: data.expenseType ?? "operational",
    frequency: data.frequency ?? "one_time",
    title: data.title,
    supplier: data.supplier ?? "",
    amount: data.amount,
    paid,
    remaining,
    payment: data.payment,
    status,
    greenhouse: data.greenhouse,
    greenhouseId: data.greenhouseId,
    seasonId: data.seasonId,
    cropCycleId: data.cropCycleId,
    employeeId: data.employeeId,
    responsibleEmployeeId: data.responsibleEmployeeId,
    approvedById: data.approvedById,
    receiptAttachmentId: data.receiptAttachmentId,
    allocations: (data.allocations ?? []).map((a) => ({
      greenhouse: a.greenhouse ?? "",
      greenhouseId: a.greenhouseId,
      method: a.method ?? "amount",
      amount: a.amount ?? 0,
      percent: a.percent,
    })),
    notes: data.notes,
    createdBy: session.userId,
  });

  // Keep the payment ledger complete for cash-flow reporting.
  if (paid > 0) {
    await Payment.create({
      kind: "expense",
      targetModel: "Expense",
      target: expense._id,
      amount: paid,
      date: expense.date,
      method: data.payment,
      notes: settledAtEntry ? "Settled at expense entry" : "Partial payment at entry",
      createdBy: session.userId,
      createdByName: session.name,
    });
  }

  await audit({
    session,
    action: "create",
    entity: "expense",
    entityId: String(expense._id),
    after: mapExpense(expense),
  });

  return jsonSuccess(mapExpense(expense), { status: 201 });
});
