import type { NextRequest } from "next/server";
import {
  isValidObjectId,
  parseJsonBody,
  requireAuth,
  requireDelete,
  requireModuleWrite,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { audit } from "@/lib/audit";
import { mapExpense } from "@/lib/mappers";
import { formatZodError, expenseUpdateSchema } from "@/lib/validations";
import Expense from "@/models/Expense";

export const GET = requireAuth(async (_request: NextRequest, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Expense not found", { status: 404 });
  }

  const expense = await Expense.findById(id).lean();
  if (!expense) {
    return jsonError("Expense not found", { status: 404 });
  }

  return jsonSuccess(mapExpense(expense));
});

export const PUT = requireModuleWrite("expenses", async (request: NextRequest, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Expense not found", { status: 404 });
  }

  const expense = await Expense.findById(id);
  if (!expense) {
    return jsonError("Expense not found", { status: 404 });
  }

  const body = await parseJsonBody(request);
  const parsed = expenseUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  const data = parsed.data;

  if (data.date) expense.date = new Date(data.date);
  if (data.category !== undefined && data.category !== "") expense.category = data.category;
  if (data.categoryId !== undefined) expense.categoryId = data.categoryId as never;
  if (data.expenseType !== undefined) expense.expenseType = data.expenseType;
  if (data.frequency !== undefined) expense.frequency = data.frequency;
  if (data.title !== undefined) expense.title = data.title;
  if (data.supplier !== undefined) expense.supplier = data.supplier;
  if (data.amount !== undefined) {
    if (data.amount < expense.paid) {
      return jsonError("Amount cannot be lower than the already paid total", { status: 400 });
    }
    expense.amount = data.amount;
    expense.remaining = Math.round((data.amount - expense.paid) * 100) / 100;
    expense.status = expense.remaining <= 0 ? "paid" : expense.paid > 0 ? "partial" : "unpaid";
  }
  if (data.payment !== undefined) expense.payment = data.payment;
  if (data.greenhouse !== undefined) expense.greenhouse = data.greenhouse;
  if (data.greenhouseId !== undefined) expense.greenhouseId = data.greenhouseId as never;
  if (data.seasonId !== undefined) expense.seasonId = data.seasonId as never;
  if (data.cropCycleId !== undefined) expense.cropCycleId = data.cropCycleId as never;
  if (data.employeeId !== undefined) expense.employeeId = data.employeeId as never;
  if (data.responsibleEmployeeId !== undefined)
    expense.responsibleEmployeeId = data.responsibleEmployeeId as never;
  if (data.approvedById !== undefined) expense.approvedById = data.approvedById as never;
  if (data.receiptAttachmentId !== undefined)
    expense.receiptAttachmentId = data.receiptAttachmentId as never;
  if (data.allocations !== undefined) {
    expense.allocations = (data.allocations ?? []).map((a) => ({
      greenhouse: a.greenhouse ?? "",
      greenhouseId: a.greenhouseId as never,
      method: a.method ?? "amount",
      amount: a.amount ?? 0,
      percent: a.percent,
    }));
  }
  if (data.notes !== undefined) expense.notes = data.notes;

  await expense.save();

  await audit({
    session,
    action: "update",
    entity: "expense",
    entityId: id,
    after: mapExpense(expense),
  });

  return jsonSuccess(mapExpense(expense));
});

export const DELETE = requireDelete(async (_request: NextRequest, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Expense not found", { status: 404 });
  }

  const expense = await Expense.findByIdAndDelete(id);
  if (!expense) {
    return jsonError("Expense not found", { status: 404 });
  }

  return jsonSuccess({ id });
});
