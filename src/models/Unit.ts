import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IUnit extends Document {
  name: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Configurable measurement unit catalog (kg, quintal, ton, box, unit, …). */
const UnitSchema = new Schema<IUnit>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const Unit: Model<IUnit> =
  mongoose.models.Unit ?? mongoose.model<IUnit>("Unit", UnitSchema);

export default Unit;