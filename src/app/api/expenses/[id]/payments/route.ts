import type { NextRequest } from "next/server";
import {
  isValidObjectId,
  parseJsonBody,
  requireModuleRead,
  requireModuleWrite,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import { mapPayment } from "@/lib/mappers";
import { PaymentError, applyPayment } from "@/lib/payments";
import { formatZodError, paymentSchema } from "@/lib/validations";
import Payment from "@/models/Payment";
import Expense from "@/models/Expense";

function paymentErrorResponse(error: unknown) {
  if (error instanceof PaymentError) {
    const status = error.code === "not_found" ? 404 : 400;
    return jsonError(error.message, { status, details: { code: error.code } });
  }
  throw error;
}

export const GET = requireModuleRead("payments", async (_request: NextRequest, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Expense not found", { status: 404 });
  }

  const payments = await Payment.find({ targetModel: "Expense", target: id })
    .sort({ date: -1, createdAt: -1 })
    .lean();

  return jsonSuccess(payments.map(mapPayment));
});

export const POST = requireModuleWrite("payments", async (request: NextRequest, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Expense not found", { status: 404 });
  }

  const body = await parseJsonBody(request);
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  try {
    const result = await applyPayment({
      kind: "expense",
      targetId: id,
      amount: parsed.data.amount,
      date: parsed.data.date,
      method: parsed.data.method,
      notes: parsed.data.notes,
      idempotencyKey: parsed.data.idempotencyKey,
      session,
    });

    const expense = await Expense.findById(id).lean();
    return jsonSuccess(
      {
        payment: mapPayment(result.payment),
        idempotentReplay: result.idempotentReplay,
        expense: result.updated
          ? {
              id: result.updated.id,
              paid: result.updated.paid,
              remaining: result.updated.remaining,
              status: result.updated.status,
            }
          : expense
            ? {
                id: String(expense._id),
                paid: expense.paid ?? 0,
                remaining: expense.remaining ?? 0,
                status: expense.status ?? "unpaid",
              }
            : null,
      },
      { status: result.idempotentReplay ? 200 : 201 }
    );
  } catch (error) {
    return paymentErrorResponse(error);
  }
});