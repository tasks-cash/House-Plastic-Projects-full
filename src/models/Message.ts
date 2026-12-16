import { ATTACHMENT_KINDS, type AttachmentKind } from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IMessageAttachment {
  attachmentId: Types.ObjectId;
  filename: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
}

export interface IMessage extends Document {
  conversationId: Types.ObjectId;
  senderId: Types.ObjectId;
  senderName: string;
  body: string;
  attachments: IMessageAttachment[];
  replyToId?: Types.ObjectId;
  /** Client-generated key used to make message submission idempotent. */
  clientId?: string;
  editedAt?: Date;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const MessageAttachmentSchema = new Schema<IMessageAttachment>(
  {
    attachmentId: { type: Schema.Types.ObjectId, ref: "Attachment", required: true },
    filename: { type: String, required: true },
    mimeType: { type: String, default: "" },
    size: { type: Number, default: 0 },
    kind: { type: String, enum: ATTACHMENT_KINDS, default: "file" },
  },
  { _id: false }
);

const MessageSchema = new Schema<IMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true },
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    senderName: { type: String, default: "" },
    body: { type: String, default: "", maxlength: 10000 },
    attachments: { type: [MessageAttachmentSchema], default: [] },
    replyToId: { type: Schema.Types.ObjectId, ref: "Message" },
    clientId: { type: String, trim: true },
    editedAt: { type: Date },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

MessageSchema.index({ conversationId: 1, createdAt: -1 });
MessageSchema.index({ conversationId: 1, _id: -1 });
// Idempotent message submission: same client key is stored once.
MessageSchema.index(
  { clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $type: "string" } } }
);

const Message: Model<IMessage> =
  mongoose.models.Message ?? mongoose.model<IMessage>("Message", MessageSchema);

export default Message;