import {
  DEBT_DIRECTIONS,
  DEBT_STATUSES,
  type DebtDirection,
  type DebtStatus,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IDebt extends Document {
  date: Date;
  person: string;
  contact: string;
  /** Legacy category key (plain string so historical records stay readable). */
  category: string;
  /** Custom category reference (DebtCategory collection) — optional. */
  categoryId?: Types.ObjectId;
  direction: DebtDirection;
  source: string;
  amount: number;
  paid: number;
  remaining: number;
  dueDate?: Date;
  status: DebtStatus;
  notes: string;
  relatedSaleId?: Types.ObjectId;
  relatedExpenseId?: Types.ObjectId;
  seasonId?: Types.ObjectId;
  cancelledAt?: Date;
  cancelReason?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DebtSchema = new Schema<IDebt>(
  {
    date: { type: Date, required: true },
    person: { type: String, required: true, trim: true },
    contact: { type: String, trim: true, default: "" },
    // Plain string (not enum) so historical records never need invented values
    // and custom categories are not blocked by a fixed list.
    category: { type: String, trim: true, default: "other" },
    categoryId: { type: Schema.Types.ObjectId, ref: "DebtCategory" },
    direction: { type: String, enum: DEBT_DIRECTIONS, required: true },
    source: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    paid: { type: Number, required: true, min: 0, default: 0 },
    remaining: { type: Number, required: true, min: 0, default: 0 },
    dueDate: { type: Date },
    status: { type: String, enum: DEBT_STATUSES, required: true, default: "active" },
    notes: { type: String, default: "" },
    relatedSaleId: { type: Schema.Types.ObjectId, ref: "Sale" },
    relatedExpenseId: { type: Schema.Types.ObjectId, ref: "Expense" },
    seasonId: { type: Schema.Types.ObjectId, ref: "Season" },
    cancelledAt: { type: Date },
    cancelReason: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

DebtSchema.index({ date: -1 });
DebtSchema.index({ direction: 1 });
DebtSchema.index({ status: 1 });
DebtSchema.index({ person: 1 });
DebtSchema.index({ categoryId: 1 });

const Debt: Model<IDebt> =
  mongoose.models.Debt ?? mongoose.model<IDebt>("Debt", DebtSchema);

export default Debt;
