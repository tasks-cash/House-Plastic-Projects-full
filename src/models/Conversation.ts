import {
  CONVERSATION_MEMBER_ROLES,
  CONVERSATION_TYPES,
  type ConversationMemberRole,
  type ConversationType,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IConversationMember {
  userId: Types.ObjectId;
  role: ConversationMemberRole;
  joinedAt: Date;
  lastReadAt: Date;
  lastReadMessageId?: Types.ObjectId;
  leftAt?: Date;
}

export interface IConversation extends Document {
  type: ConversationType;
  name: string;
  description: string;
  createdBy: Types.ObjectId;
  members: IConversationMember[];
  relatedTaskId?: Types.ObjectId;
  relatedReportId?: Types.ObjectId;
  lastMessageAt?: Date;
  lastMessagePreview: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ConversationMemberSchema = new Schema<IConversationMember>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: CONVERSATION_MEMBER_ROLES, default: "member" },
    joinedAt: { type: Date, default: Date.now },
    lastReadAt: { type: Date, default: Date.now },
    lastReadMessageId: { type: Schema.Types.ObjectId, ref: "Message" },
    leftAt: { type: Date },
  },
  { _id: false }
);

const ConversationSchema = new Schema<IConversation>(
  {
    type: { type: String, enum: CONVERSATION_TYPES, required: true },
    name: { type: String, trim: true, default: "" },
    description: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    members: { type: [ConversationMemberSchema], default: [] },
    relatedTaskId: { type: Schema.Types.ObjectId, ref: "Task" },
    relatedReportId: { type: Schema.Types.ObjectId, ref: "DailyReport" },
    lastMessageAt: { type: Date },
    lastMessagePreview: { type: String, default: "" },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ConversationSchema.index({ "members.userId": 1, lastMessageAt: -1 });
ConversationSchema.index({ type: 1 });
ConversationSchema.index({ relatedTaskId: 1 });
ConversationSchema.index({ relatedReportId: 1 });

const Conversation: Model<IConversation> =
  mongoose.models.Conversation ??
  mongoose.model<IConversation>("Conversation", ConversationSchema);

export default Conversation;