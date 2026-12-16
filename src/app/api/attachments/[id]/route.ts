import { createReadStream } from "fs";
import { stat } from "fs/promises";
import type { NextRequest } from "next/server";
import { Readable } from "stream";
import {
  isValidObjectId,
  requireAuth,
  resolveRouteId,
  type ApiContext,
} from "@/lib/api-handler";
import { jsonError } from "@/lib/api-response";
import { attachmentAbsolutePath } from "@/lib/attachments";
import { canReadModule } from "@/lib/permissions";
import Attachment from "@/models/Attachment";
import Conversation from "@/models/Conversation";

/**
 * Authorized attachment download. Files are never served from a public path:
 * - chat scope → conversation membership required (or the uploader)
 * - receipt scope → expenses read permission
 * - task/report scope → matching module read permission
 */
export const GET = requireAuth(async (_request: NextRequest, context: ApiContext, session) => {
  const id = await resolveRouteId(context);
  if (!id || !isValidObjectId(id)) {
    return jsonError("Attachment not found", { status: 404 });
  }

  const attachment = await Attachment.findById(id).lean();
  if (!attachment) return jsonError("Attachment not found", { status: 404 });

  const isUploader = String(attachment.uploadedBy) === session.userId;
  let allowed = isUploader;

  if (!allowed) {
    switch (attachment.scope) {
      case "chat": {
        if (attachment.conversationId) {
          const conversation = await Conversation.findById(
            attachment.conversationId
          ).lean();
          allowed = Boolean(
            conversation &&
              conversation.members.some(
                (m: { userId: unknown; leftAt?: Date }) =>
                  String(m.userId) === session.userId && !m.leftAt
              )
          );
        }
        break;
      }
      case "receipt":
        allowed = canReadModule(session.role, "expenses");
        break;
      case "task":
        allowed = canReadModule(session.role, "tasks");
        break;
      case "report":
        allowed = canReadModule(session.role, "daily-reports");
        break;
    }
  }

  if (!allowed) {
    return jsonError("You are not authorized to download this attachment", {
      status: 403,
    });
  }

  const filePath = attachmentAbsolutePath(attachment.storageName);
  try {
    const info = await stat(filePath);
    const stream = createReadStream(filePath);
    const webStream = Readable.toWeb(stream) as ReadableStream;
    return new Response(webStream, {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType || "application/octet-stream",
        "Content-Length": String(info.size),
        // RFC 5987 filename* keeps unicode names safe in both locales.
        "Content-Disposition": `attachment; filename="${encodeURIComponent(
          attachment.filename
        )}"; filename*=UTF-8''${encodeURIComponent(attachment.filename)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return jsonError("Attachment file is missing", { status: 404 });
  }
});