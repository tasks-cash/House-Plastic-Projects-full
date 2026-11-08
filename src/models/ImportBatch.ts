import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IImportBatch extends Document {
  entity: string;
  filename: string;
  fileHash: string;
  status: "completed" | "partial" | "rejected";
  totalRows: number;
  importedRows: number;
  duplicateRows: number;
  rejectedRows: number;
  /** Validation problems found during import (row → message). */
  errorMessages: string[];
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

/** Records every import run so repeated imports can be detected and audited. */
const ImportBatchSchema = new Schema<IImportBatch>(
  {
    entity: { type: String, required: true, trim: true },
    filename: { type: String, default: "" },
    fileHash: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["completed", "partial", "rejected"],
      default: "completed",
    },
    totalRows: { type: Number, default: 0 },
    importedRows: { type: Number, default: 0 },
    duplicateRows: { type: Number, default: 0 },
    rejectedRows: { type: Number, default: 0 },
    errorMessages: { type: [String], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

ImportBatchSchema.index({ entity: 1, createdAt: -1 });
ImportBatchSchema.index({ fileHash: 1 });

const ImportBatch: Model<IImportBatch> =
  mongoose.models.ImportBatch ??
  mongoose.model<IImportBatch>("ImportBatch", ImportBatchSchema);

export default ImportBatch;