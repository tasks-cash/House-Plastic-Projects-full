import {
  GREENHOUSE_STATUSES,
  type GreenhouseStatus,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IGreenhouse extends Document {
  code: string;
  name: string;
  farmName?: string;
  location?: string;
  area?: number;
  areaUnit: string;
  status: GreenhouseStatus;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const GreenhouseSchema = new Schema<IGreenhouse>(
  {
    code: { type: String, required: true, trim: true, unique: true },
    name: { type: String, required: true, trim: true },
    farmName: { type: String, trim: true, default: "" },
    location: { type: String, trim: true, default: "" },
    area: { type: Number, min: 0 },
    areaUnit: { type: String, trim: true, default: "m2" },
    status: { type: String, enum: GREENHOUSE_STATUSES, default: "active" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

GreenhouseSchema.index({ status: 1 });

const Greenhouse: Model<IGreenhouse> =
  mongoose.models.Greenhouse ?? mongoose.model<IGreenhouse>("Greenhouse", GreenhouseSchema);

export default Greenhouse;