import {
  PAYMENT_KINDS,
  PAYMENT_METHODS,
  type PaymentKind,
  type PaymentMethod,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IPayment extends Document {
  kind: PaymentKind;
  targetModel: "Sale" | "Debt" | "Expense" | "Employee";
  target: Types.ObjectId;
  amount: number;
  date: Date;
  method: PaymentMethod;
  notes: string;
  /** Client-generated key used to make payment submission idempotent. */
  idempotencyKey?: string;
  createdBy?: Types.ObjectId;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    kind: { type: String, enum: PAYMENT_KINDS, required: true },
    targetModel: {
      type: String,
      enum: ["Sale", "Debt", "Expense", "Employee"],
      required: true,
    },
    target: { type: Schema.Types.ObjectId, refPath: "targetModel", required: true },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    notes: { type: String, default: "" },
    idempotencyKey: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true }
);

PaymentSchema.index({ targetModel: 1, target: 1, date: -1 });
PaymentSchema.index({ kind: 1, date: -1 });
// Idempotent payment submission: same key is stored once.
PaymentSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);

const Payment: Model<IPayment> =
  mongoose.models.Payment ?? mongoose.model<IPayment>("Payment", PaymentSchema);

export default Payment;