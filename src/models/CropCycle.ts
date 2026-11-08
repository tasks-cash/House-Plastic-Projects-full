import {
  CROP_CYCLE_STATUSES,
  type CropCycleStatus,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface ICropCycle extends Document {
  greenhouseId?: Types.ObjectId;
  seasonId?: Types.ObjectId;
  crop: string;
  variety?: string;
  plantingDate?: Date;
  harvestStart?: Date;
  harvestEnd?: Date;
  status: CropCycleStatus;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const CropCycleSchema = new Schema<ICropCycle>(
  {
    greenhouseId: { type: Schema.Types.ObjectId, ref: "Greenhouse" },
    seasonId: { type: Schema.Types.ObjectId, ref: "Season" },
    crop: { type: String, required: true, trim: true },
    variety: { type: String, trim: true, default: "" },
    plantingDate: { type: Date },
    harvestStart: { type: Date },
    harvestEnd: { type: Date },
    status: { type: String, enum: CROP_CYCLE_STATUSES, default: "planned" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

CropCycleSchema.index({ seasonId: 1 });
CropCycleSchema.index({ greenhouseId: 1 });

const CropCycle: Model<ICropCycle> =
  mongoose.models.CropCycle ?? mongoose.model<ICropCycle>("CropCycle", CropCycleSchema);

export default CropCycle;