import {
  SEASON_STATUSES,
  type SeasonStatus,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ISeason extends Document {
  name: string;
  startDate: Date;
  endDate?: Date;
  status: SeasonStatus;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Agricultural season. Seasons may cross calendar years (e.g. Nov 2025 →
 * May 2026) so startDate/endDate are independent of the calendar year.
 */
const SeasonSchema = new Schema<ISeason>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    status: { type: String, enum: SEASON_STATUSES, default: "active" },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

SeasonSchema.index({ startDate: -1 });

const Season: Model<ISeason> =
  mongoose.models.Season ?? mongoose.model<ISeason>("Season", SeasonSchema);

export default Season;