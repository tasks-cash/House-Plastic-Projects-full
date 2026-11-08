import {
  REPORT_STATUSES,
  type ReportStatus,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IDailyReport extends Document {
  title: string;
  date: Date;
  employee: string;
  employeeId?: Types.ObjectId;
  greenhouse: string;
  greenhouseId?: Types.ObjectId;
  seasonId?: Types.ObjectId;
  workDone: string;
  problems: string;
  productionNotes: string;
  notes: string;
  photosCount: number;
  status: ReportStatus;
  relatedTaskIds: Types.ObjectId[];
  submittedById?: Types.ObjectId;
  submittedAt?: Date;
  reviewedById?: Types.ObjectId;
  reviewedAt?: Date;
  supervisorComments: string;
  createdAt: Date;
  updatedAt: Date;
}

const DailyReportSchema = new Schema<IDailyReport>(
  {
    title: { type: String, trim: true, default: "" },
    /** Work date (the day the work happened) — distinct from submission date. */
    date: { type: Date, required: true },
    employee: { type: String, required: true, trim: true },
    employeeId: { type: Schema.Types.ObjectId, ref: "Employee" },
    // Plain string (not enum) so historical records never need invented values.
    greenhouse: { type: String, trim: true },
    greenhouseId: { type: Schema.Types.ObjectId, ref: "Greenhouse" },
    seasonId: { type: Schema.Types.ObjectId, ref: "Season" },
    workDone: { type: String, default: "" },
    problems: { type: String, default: "" },
    productionNotes: { type: String, default: "" },
    notes: { type: String, default: "" },
    photosCount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: REPORT_STATUSES, default: "submitted" },
    relatedTaskIds: { type: [Schema.Types.ObjectId], ref: "Task", default: [] },
    submittedById: { type: Schema.Types.ObjectId, ref: "User" },
    submittedAt: { type: Date },
    reviewedById: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
    supervisorComments: { type: String, default: "" },
  },
  { timestamps: true }
);

DailyReportSchema.index({ date: -1 });
DailyReportSchema.index({ employeeId: 1 });
DailyReportSchema.index({ status: 1 });

const DailyReport: Model<IDailyReport> =
  mongoose.models.DailyReport ??
  mongoose.model<IDailyReport>("DailyReport", DailyReportSchema);

export default DailyReport;
