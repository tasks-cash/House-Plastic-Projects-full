import {
  ATTACHMENT_KINDS,
  ATTACHMENT_SCOPES,
  type AttachmentKind,
  type AttachmentScope,
} from "@/lib/constants";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

/**
 * Metadata for a file uploaded to the private attachment store
 * (data/attachments — a persistent Docker volume, never publicly served).
 * Downloads are authorized per scope through /api/attachments/[id].
 */
export interface IAttachment extends Document {
  filename: string;
  mimeType: string;
  size: number;
  kind: AttachmentKind;
  /** Server-generated on-disk name — never derived from user input. */
  storageName: string;
  scope: AttachmentScope;
  conversationId?: Types.ObjectId;
  uploadedBy: Types.ObjectId;
  uploadedByName: string;
  createdAt: Date;
  updatedAt: Date;
}

const AttachmentSchema = new Schema<IAttachment>(
  {
    filename: { type: String, required: true, trim: true },
    mimeType: { type: String, default: "application/octet-stream" },
    size: { type: Number, default: 0 },
    kind: { type: String, enum: ATTACHMENT_KINDS, default: "file" },
    storageName: { type: String, required: true, unique: true },
    scope: { type: String, enum: ATTACHMENT_SCOPES, default: "chat" },
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation" },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    uploadedByName: { type: String, default: "" },
  },
  { timestamps: true }
);

AttachmentSchema.index({ conversationId: 1 });
AttachmentSchema.index({ uploadedBy: 1 });

const Attachment: Model<IAttachment> =
  mongoose.models.Attachment ??
  mongoose.model<IAttachment>("Attachment", AttachmentSchema);

export default Attachment;