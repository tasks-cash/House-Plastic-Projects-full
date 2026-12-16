import { randomBytes } from "crypto";
import path from "path";
import type { AttachmentKind, AttachmentScope } from "@/lib/constants";

/**
 * Private attachment storage (chat images/PDFs, expense receipts, …).
 *
 * Files live OUTSIDE the publicly served `public/` tree and are only
 * downloadable through /api/attachments/[id] with per-scope authorization.
 * `data/attachments` is mounted as a persistent Docker volume so uploads
 * survive container recreation.
 */
export const ATTACHMENTS_DIR =
  process.env.ATTACHMENTS_DIR ?? path.join("data", "attachments");

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024; // 20 MB

export const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const ALLOWED_DOC_MIME = new Set([
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export const ALLOWED_ATTACHMENT_MIME = new Set([
  ...ALLOWED_IMAGE_MIME,
  ...ALLOWED_DOC_MIME,
]);

export function attachmentKindFromMime(mimeType: string): AttachmentKind | null {
  if (ALLOWED_IMAGE_MIME.has(mimeType)) return "image";
  if (ALLOWED_DOC_MIME.has(mimeType)) return "file";
  return null;
}

/** Strip any path component / traversal attempt from a user-supplied name. */
export function sanitizeAttachmentFilename(name: string): string {
  const base = path.basename(name).replace(/[^\w.\-\u0600-\u06FF ]+/g, "_");
  return base.trim().slice(0, 180) || "file";
}

/** Server-generated on-disk name — never derived from user input paths. */
export function generateStorageName(mimeType: string): string {
  const ext = mimeType === "application/pdf" ? "pdf" : mimeType.split("/")[1] ?? "bin";
  const stamp = Date.now().toString(36);
  const rand = randomBytes(9).toString("hex");
  return `${stamp}-${rand}.${ext.replace(/[^\w]/g, "") || "bin"}`;
}

export function attachmentAbsolutePath(storageName: string): string {
  // storageName is server-generated; basename() is a final guard against
  // any traversal attempt reaching this layer.
  return path.join(process.cwd(), ATTACHMENTS_DIR, path.basename(storageName));
}

export interface AttachmentUploadInput {
  filename: string;
  mimeType: string;
  size: number;
  scope: AttachmentScope;
}

export function validateAttachmentUpload(input: AttachmentUploadInput): string | null {
  if (input.size <= 0) return "Attachment is empty";
  if (input.size > MAX_ATTACHMENT_BYTES) {
    return `File too large. Maximum size is ${MAX_ATTACHMENT_BYTES / (1024 * 1024)}MB`;
  }
  const mimeType = input.mimeType || "application/octet-stream";
  if (!ALLOWED_ATTACHMENT_MIME.has(mimeType)) {
    return "Unsupported format. Use images (jpg, png, webp, gif) or documents (pdf, doc, xls, csv, txt).";
  }
  return null;
}