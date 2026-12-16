import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IExpenseCategory extends Document {
  nameAr: string;
  nameEn: string;
  description: string;
  code: string;
  parentId?: Types.ObjectId;
  isActive: boolean;
  order: number;
  /** Legacy key of the retired hardcoded enum this category mirrors (if any). */
  legacyKey?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseCategorySchema = new Schema<IExpenseCategory>(
  {
    nameAr: { type: String, required: true, trim: true },
    nameEn: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    code: { type: String, trim: true, default: "" },
    parentId: { type: Schema.Types.ObjectId, ref: "ExpenseCategory" },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    legacyKey: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

ExpenseCategorySchema.index({ isActive: 1, order: 1 });
ExpenseCategorySchema.index({ parentId: 1 });
ExpenseCategorySchema.index(
  { legacyKey: 1 },
  { unique: true, partialFilterExpression: { legacyKey: { $type: "string" } } }
);

const ExpenseCategory: Model<IExpenseCategory> =
  mongoose.models.ExpenseCategory ??
  mongoose.model<IExpenseCategory>("ExpenseCategory", ExpenseCategorySchema);

export default ExpenseCategory;