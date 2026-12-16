import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface ITaskComment {
  by: string;
  text: string;
  at: Date;
}

export interface ITask extends Document {
  title: string;
  description: string;
  category: TaskCategory;
  assignedTo: string;
  assignedToId?: Types.ObjectId;
  /** All assignees — one task may be assigned to multiple employees. */
  assignedToIds: Types.ObjectId[];
  greenhouse: string;
  greenhouseId?: Types.ObjectId;
  seasonId?: Types.ObjectId;
  priority: TaskPriority;
  status: TaskStatus;
  dueTime: Date;
  completedAt?: Date;
  comments: ITaskComment[];
  createdBy: string;
  createdById?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TaskCommentSchema = new Schema<ITaskComment>(
  {
    by: { type: String, default: "" },
    text: { type: String, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const TaskSchema = new Schema<ITask>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    category: { type: String, enum: TASK_CATEGORIES, default: "other" },
    assignedTo: { type: String, required: true, trim: true },
    assignedToId: { type: Schema.Types.ObjectId, ref: "Employee" },
    assignedToIds: { type: [Schema.Types.ObjectId], ref: "Employee", default: [] },
    // Plain string (not enum) so historical records never need invented values.
    greenhouse: { type: String, required: true, trim: true },
    greenhouseId: { type: Schema.Types.ObjectId, ref: "Greenhouse" },
    seasonId: { type: Schema.Types.ObjectId, ref: "Season" },
    priority: { type: String, enum: TASK_PRIORITIES, default: "medium" },
    status: { type: String, enum: TASK_STATUSES, default: "pending" },
    dueTime: { type: Date, required: true },
    completedAt: { type: Date },
    comments: { type: [TaskCommentSchema], default: [] },
    createdBy: { type: String, default: "" },
    createdById: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

TaskSchema.index({ status: 1 });
TaskSchema.index({ dueTime: 1 });
TaskSchema.index({ assignedToId: 1 });
TaskSchema.index({ assignedToIds: 1 });

const Task: Model<ITask> =
  mongoose.models.Task ?? mongoose.model<ITask>("Task", TaskSchema);

export default Task;
