import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IDebtCategory extends Document {
  nameAr: string;
  nameEn: string;
  description: string;
  code: string;
  /** Receivable (owed_to_us / customers) or payable (we_owe / suppliers). */
  direction: "owed_to_us" | "we_owe" | "both";
  parentId?: Types.ObjectId;
  isActive: boolean;
  order: number;
  legacyKey?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DebtCategorySchema = new Schema<IDebtCategory>(
  {
    nameAr: { type: String, required: true, trim: true },
    nameEn: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    code: { type: String, trim: true, default: "" },
    direction: {
      type: String,
      enum: ["owed_to_us", "we_owe", "both"],
      default: "both",
    },
    parentId: { type: Schema.Types.ObjectId, ref: "DebtCategory" },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    legacyKey: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

DebtCategorySchema.index({ isActive: 1, order: 1 });
DebtCategorySchema.index({ direction: 1 });
DebtCategorySchema.index(
  { legacyKey: 1 },
  { unique: true, partialFilterExpression: { legacyKey: { $type: "string" } } }
);

const DebtCategory: Model<IDebtCategory> =
  mongoose.models.DebtCategory ??
  mongoose.model<IDebtCategory>("DebtCategory", DebtCategorySchema);

export default DebtCategory;