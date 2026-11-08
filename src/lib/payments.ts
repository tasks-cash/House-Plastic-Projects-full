import { audit } from "@/lib/audit";
import type { SessionUser } from "@/lib/auth";
import { clampMoney, roundMoney } from "@/lib/money";
import Debt from "@/models/Debt";
import Expense from "@/models/Expense";
import Payment, { type IPayment } from "@/models/Payment";
import Sale from "@/models/Sale";
import type { PaymentMethod } from "@/lib/constants";
import type { Types } from "mongoose";

export class PaymentError extends Error {
  code: "not_found" | "invalid_amount" | "exceeds_balance" | "cancelled" | "duplicate";
  constructor(message: string, code: PaymentError["code"] = "invalid_amount") {
    super(message);
    this.name = "PaymentError";
    this.code = code;
  }
}

export type PaymentTargetKind = "sale" | "debt" | "expense" | "salary";

export interface ApplyPaymentParams {
  kind: PaymentTargetKind;
  targetId: string;
  amount: number;
  /** Business date of the payment — may be a historical date. */
  date: string | Date;
  method: PaymentMethod;
  notes?: string;
  /** Client-generated key making submission idempotent. */
  idempotencyKey?: string;
  session: Pick<SessionUser, "userId" | "name" | "role">;
}

export interface ApplyPaymentResult {
  payment: IPayment;
  updated: {
    id: string;
    paid: number;
    remaining: number;
    status: string;
  } | null;
  /** True when an existing payment was returned for a repeated idempotency key. */
  idempotentReplay: boolean;
}

const TARGET_MODEL: Record<PaymentTargetKind, "Sale" | "Debt" | "Expense" | "Employee"> = {
  sale: "Sale",
  debt: "Debt",
  expense: "Expense",
  salary: "Employee",
};

/**
 * Balance pipeline for atomic payment application. The amount is a validated
 * Number inlined as a BSON literal (no user-controlled strings involved).
 */
function buildBalancePipeline(kind: "sale" | "debt" | "expense", amount: number) {
  const after = { $subtract: ["$remaining", amount] };
  const status =
    kind === "debt"
      ? {
          $cond: [
            { $lte: [after, 0] },
            "paid",
            {
              $cond: [
                { $and: [{ $ne: ["$dueDate", null] }, { $lt: ["$dueDate", new Date()] }] },
                "overdue",
                "partial",
              ],
            },
          ],
        }
      : {
          $cond: [{ $lte: [after, 0] }, "paid", "partial"],
        };

  return [
    {
      $set: {
        paid: { $add: ["$paid", amount] },
        remaining: { $max: [0, after] },
        status,
      },
    },
  ];
}

/**
 * Record a payment against a sale, debt, expense, or employee salary.
 *
 * Integrity strategy (works on standalone MongoDB — no replica set required):
 * 1. The Payment document is created first with a unique idempotency key so a
 *    repeated submission (double click, retry) can never duplicate a payment.
 * 2. The balance update is an atomic `findOneAndUpdate` whose filter
 *    guarantees `remaining >= amount`, so payments can never exceed the
 *    remaining balance even under concurrent requests.
 * 3. If the balance update is rejected, the Payment document is removed
 *    (compensating action) and the caller receives an error.
 *
 * Salary payments have no document-level balance: they are recorded as
 * Payment(kind="salary") only — they are intentionally NOT created as
 * expenses, so payroll can never be double counted in expense reports.
 */
export async function applyPayment(
  params: ApplyPaymentParams
): Promise<ApplyPaymentResult> {
  const amount = clampMoney(roundMoney(params.amount));
  if (!(amount > 0)) {
    throw new PaymentError("Payment amount must be greater than zero", "invalid_amount");
  }

  const date = params.date instanceof Date ? params.date : new Date(params.date);
  if (Number.isNaN(date.getTime())) {
    throw new PaymentError("Invalid payment date", "invalid_amount");
  }

  // 1. Idempotency: an existing key returns the original payment.
  if (params.idempotencyKey) {
    const existing = await Payment.findOne({ idempotencyKey: params.idempotencyKey });
    if (existing) {
      return { payment: existing, updated: null, idempotentReplay: true };
    }
  }

  let payment: IPayment;
  try {
    payment = await Payment.create({
      kind: params.kind,
      targetModel: TARGET_MODEL[params.kind],
      target: params.targetId,
      amount,
      date,
      method: params.method,
      notes: params.notes ?? "",
      idempotencyKey: params.idempotencyKey || undefined,
      createdBy: params.session.userId,
      createdByName: params.session.name,
    });
  } catch (error) {
    // Unique-index race on idempotencyKey → return the winner's payment.
    if (
      params.idempotencyKey &&
      typeof error === "object" &&
      error !== null &&
      (error as { code?: number }).code === 11000
    ) {
      const existing = await Payment.findOne({ idempotencyKey: params.idempotencyKey });
      if (existing) {
        return { payment: existing, updated: null, idempotentReplay: true };
      }
    }
    throw error;
  }

  // 2. Atomic balance application with over-payment guard.
  let updated: ApplyPaymentResult["updated"] = null;

  if (params.kind === "salary") {
    updated = null;
  } else {
    const Model = (
      params.kind === "sale" ? Sale : params.kind === "debt" ? Debt : Expense
    ) as unknown as {
      findOneAndUpdate: (
        filter: Record<string, unknown>,
        update: unknown[],
        options: Record<string, unknown>
      ) => {
        lean: () => Promise<
          { _id: unknown; paid: number; remaining: number; status: string } | null
        >;
      };
      exists: (filter: Record<string, unknown>) => Promise<unknown>;
    };
    const doc = await Model.findOneAndUpdate(
      {
        _id: params.targetId as unknown as Types.ObjectId,
        remaining: { $gte: amount },
        status: { $ne: "cancelled" },
      },
      buildBalancePipeline(params.kind, amount),
      { new: true }
    ).lean();

    if (!doc) {
      // Compensate: remove the payment we just created.
      await Payment.deleteOne({ _id: payment._id });
      const exists = await Model.exists({
        _id: params.targetId as unknown as Types.ObjectId,
      });
      if (!exists) {
        throw new PaymentError("Target record not found", "not_found");
      }
      throw new PaymentError(
        "Payment exceeds the remaining balance or the record is cancelled",
        "exceeds_balance"
      );
    }

    updated = {
      id: String(doc._id),
      paid: doc.paid,
      remaining: doc.remaining,
      status: doc.status,
    };
  }

  await audit({
    session: params.session,
    action: "payment",
    entity: params.kind,
    entityId: String(params.targetId),
    summary: `Payment of ${amount} (${params.method}) recorded`,
    after: { amount, date: date.toISOString(), method: params.method },
  });

  return { payment, updated, idempotentReplay: false };
}