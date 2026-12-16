import {
  NOTIFICATION_TYPES,
  type NotificationType,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface INotification extends Document {
  userId: Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  conversationId?: Types.ObjectId;
  taskId?: Types.ObjectId;
  reportId?: Types.ObjectId;
  messageId?: Types.ObjectId;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, default: "general" },
    title: { type: String, required: true, trim: true },
    body: { type: String, default: "" },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation" },
    taskId: { type: Schema.Types.ObjectId, ref: "Task" },
    reportId: { type: Schema.Types.ObjectId, ref: "DailyReport" },
    messageId: { type: Schema.Types.ObjectId, ref: "Message" },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
  },
  { timestamps: true }
);

NotificationSchema.index({ userId: 1, isRead: 1 });
NotificationSchema.index({ userId: 1, createdAt: -1 });

const Notification: Model<INotification> =
  mongoose.models.Notification ??
  mongoose.model<INotification>("Notification", NotificationSchema);

export default Notification;