import {
  EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_STATUSES,
  PAYMENT_METHODS,
  type ExpenseCategory,
  type ExpensePaymentStatus,
  type PaymentMethod,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IExpense extends Document {
  date: Date;
  category: ExpenseCategory;
  title: string;
  supplier: string;
  amount: number;
  paid: number;
  remaining: number;
  payment: PaymentMethod;
  status: ExpensePaymentStatus;
  greenhouse?: string;
  greenhouseId?: Types.ObjectId;
  seasonId?: Types.ObjectId;
  cropCycleId?: Types.ObjectId;
  notes: string;
  cancelledAt?: Date;
  cancelReason?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
  {
    date: { type: Date, required: true },
    category: { type: String, enum: EXPENSE_CATEGORIES, required: true },
    title: { type: String, required: true, trim: true },
    supplier: { type: String, trim: true, default: "" },
    amount: { type: Number, required: true, min: 0 },
    paid: { type: Number, default: 0, min: 0 },
    remaining: { type: Number, default: 0, min: 0 },
    payment: { type: String, enum: PAYMENT_METHODS, required: true },
    status: { type: String, enum: EXPENSE_PAYMENT_STATUSES, default: "unpaid" },
    // Plain string (not enum) so historical records never need invented values.
    greenhouse: { type: String, trim: true },
    greenhouseId: { type: Schema.Types.ObjectId, ref: "Greenhouse" },
    seasonId: { type: Schema.Types.ObjectId, ref: "Season" },
    cropCycleId: { type: Schema.Types.ObjectId, ref: "CropCycle" },
    notes: { type: String, default: "" },
    cancelledAt: { type: Date },
    cancelReason: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

ExpenseSchema.index({ date: -1 });
ExpenseSchema.index({ category: 1 });
ExpenseSchema.index({ status: 1 });
ExpenseSchema.index({ seasonId: 1 });

const Expense: Model<IExpense> =
  mongoose.models.Expense ?? mongoose.model<IExpense>("Expense", ExpenseSchema);

export default Expense;
