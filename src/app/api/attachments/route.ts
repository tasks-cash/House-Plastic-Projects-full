import { mkdir, writeFile } from "fs/promises";
import path from "path";
import type { NextRequest } from "next/server";
import { requireAuth } from "@/lib/api-handler";
import { jsonError, jsonSuccess } from "@/lib/api-response";
import {
  ATTACHMENTS_DIR,
  attachmentKindFromMime,
  generateStorageName,
  sanitizeAttachmentFilename,
  validateAttachmentUpload,
} from "@/lib/attachments";
import { ATTACHMENT_SCOPES, type AttachmentScope } from "@/lib/constants";
import Attachment from "@/models/Attachment";

/**
 * Upload an attachment to the private store (never under public/).
 * Downloads require authorization via /api/attachments/[id].
 */
export const POST = requireAuth(async (request: NextRequest, _context, session) => {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return jsonError("Invalid form data", { status: 400 });
  }

  const file = formData.get("file");
  if (!file || !(file instanceof File)) {
    return jsonError("File is required", { status: 400 });
  }

  const scopeRaw = String(formData.get("scope") ?? "chat");
  const scope = (ATTACHMENT_SCOPES as readonly string[]).includes(scopeRaw)
    ? (scopeRaw as AttachmentScope)
    : "chat";

  const mimeType = file.type || "application/octet-stream";
  const error = validateAttachmentUpload({
    filename: file.name,
    mimeType,
    size: file.size,
    scope,
  });
  if (error) return jsonError(error, { status: 400 });

  const kind = attachmentKindFromMime(mimeType);
  if (!kind) return jsonError("Unsupported file type", { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const filename = sanitizeAttachmentFilename(file.name || "file.bin");
  // Server-generated storage name — user input never influences the path.
  const storageName = generateStorageName(mimeType);
  const uploadDir = path.join(process.cwd(), ATTACHMENTS_DIR);

  try {
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, storageName), buffer);
  } catch (writeError) {
    console.error(
      "[attachments] write failed:",
      writeError instanceof Error ? writeError.name : writeError
    );
    return jsonError("Failed to store the attachment", { status: 500 });
  }

  const attachment = await Attachment.create({
    filename,
    mimeType,
    size: file.size,
    kind,
    storageName,
    scope,
    uploadedBy: session.userId,
    uploadedByName: session.name,
  });

  return jsonSuccess(
    {
      id: String(attachment._id),
      filename: attachment.filename,
      mimeType: attachment.mimeType,
      size: attachment.size,
      kind: attachment.kind,
    },
    { status: 201 }
  );
});