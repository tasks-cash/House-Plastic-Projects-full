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
import Employee from "@/models/Employee";

export const GET = requireModuleRead("payments", async (_request: NextRequest, context: ApiContext) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Employee not found", { status: 404 });
  }

  const payments = await Payment.find({ targetModel: "Employee", target: id })
    .sort({ date: -1, createdAt: -1 })
    .lean();

  return jsonSuccess(payments.map(mapPayment));
});

/**
 * Record a salary payment for an employee. Salary payments are stored as
 * Payment(kind="salary") only — they are intentionally NOT duplicated as
 * expenses, so payroll is counted exactly once in financial reports.
 */
export const POST = requireModuleWrite("payments", async (request: NextRequest, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Employee not found", { status: 404 });
  }

  const employee = await Employee.findById(id).lean();
  if (!employee) {
    return jsonError("Employee not found", { status: 404 });
  }

  const body = await parseJsonBody(request);
  const parsed = paymentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), { status: 400 });
  }

  try {
    const result = await applyPayment({
      kind: "salary",
      targetId: id,
      amount: parsed.data.amount,
      date: parsed.data.date,
      method: parsed.data.method,
      notes: parsed.data.notes,
      idempotencyKey: parsed.data.idempotencyKey,
      session,
    });

    return jsonSuccess(
      { payment: mapPayment(result.payment), idempotentReplay: result.idempotentReplay },
      { status: result.idempotentReplay ? 200 : 201 }
    );
  } catch (error) {
    if (error instanceof PaymentError) {
      const status = error.code === "not_found" ? 404 : 400;
      return jsonError(error.message, { status, details: { code: error.code } });
    }
    throw error;
  }
});