import {
  ALLOCATION_METHODS,
  EXPENSE_FREQUENCIES,
  EXPENSE_PAYMENT_STATUSES,
  EXPENSE_TYPES,
  PAYMENT_METHODS,
  type AllocationMethod,
  type ExpenseFrequency,
  type ExpensePaymentStatus,
  type ExpenseType,
  type PaymentMethod,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IExpenseAllocation {
  greenhouseId?: Types.ObjectId;
  greenhouse: string;
  method: AllocationMethod;
  amount: number;
  percent?: number;
}

export interface IExpense extends Document {
  date: Date;
  /** Legacy category key (plain string so historical records stay readable). */
  category: string;
  /** Custom category reference (ExpenseCategory collection) — optional. */
  categoryId?: Types.ObjectId;
  /** Financial classification — operational / capital / inventory / other / loss. */
  expenseType: ExpenseType;
  /** Recurring definitions are distinguishable from posted one-time expenses. */
  frequency: ExpenseFrequency;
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
  /** Employee who benefited from the expense (e.g. meals, transport). */
  employeeId?: Types.ObjectId;
  /** Employee who recorded / initiated the purchase — distinct from beneficiary. */
  responsibleEmployeeId?: Types.ObjectId;
  /** Person who authorized the expense — distinct from the above. */
  approvedById?: Types.ObjectId;
  receiptAttachmentId?: Types.ObjectId;
  allocations: IExpenseAllocation[];
  notes: string;
  cancelledAt?: Date;
  cancelReason?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseAllocationSchema = new Schema<IExpenseAllocation>(
  {
    greenhouseId: { type: Schema.Types.ObjectId, ref: "Greenhouse" },
    greenhouse: { type: String, trim: true, default: "" },
    method: { type: String, enum: ALLOCATION_METHODS, default: "amount" },
    amount: { type: Number, default: 0, min: 0 },
    percent: { type: Number, min: 0, max: 100 },
  },
  { _id: false }
);

const ExpenseSchema = new Schema<IExpense>(
  {
    date: { type: Date, required: true },
    // Plain string (not enum) so historical records never need invented values
    // and custom categories are not blocked by a fixed list.
    category: { type: String, trim: true, default: "other" },
    categoryId: { type: Schema.Types.ObjectId, ref: "ExpenseCategory" },
    expenseType: { type: String, enum: EXPENSE_TYPES, default: "operational" },
    frequency: { type: String, enum: EXPENSE_FREQUENCIES, default: "one_time" },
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
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee" },
    responsibleEmployeeId: { type: Schema.Types.ObjectId, ref: "Employee" },
    approvedById: { type: Schema.Types.ObjectId, ref: "Employee" },
    receiptAttachmentId: { type: Schema.Types.ObjectId, ref: "Attachment" },
    allocations: { type: [ExpenseAllocationSchema], default: [] },
    notes: { type: String, default: "" },
    cancelledAt: { type: Date },
    cancelReason: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

ExpenseSchema.index({ date: -1 });
ExpenseSchema.index({ category: 1 });
ExpenseSchema.index({ categoryId: 1 });
ExpenseSchema.index({ expenseType: 1 });
ExpenseSchema.index({ status: 1 });
ExpenseSchema.index({ seasonId: 1 });
ExpenseSchema.index({ employeeId: 1 });

const Expense: Model<IExpense> =
  mongoose.models.Expense ?? mongoose.model<IExpense>("Expense", ExpenseSchema);

export default Expense;
