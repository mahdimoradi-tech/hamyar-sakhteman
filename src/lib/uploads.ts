import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  ALLOWED_UPLOAD_MIME_MAP,
  MAX_UPLOAD_SIZE_BYTES,
  type AllowedUploadMime,
  type AttachmentFileType,
} from "./constants";

export const UPLOADS_DIR = path.join(process.cwd(), "public", "uploads");

const SAFE_UPLOAD_FILENAME_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|mp4)$/i;

const EXT_TO_MIME: Record<string, AllowedUploadMime> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
};

export interface SavedUploadResult {
  filename: string;
  fileUrl: string;
  fileType: AttachmentFileType;
  absolutePath: string;
}

export class UploadValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadValidationError";
  }
}

/**
 * Validates and saves an uploaded image/video file to public/uploads/<uuid>.<ext>.
 */
export async function saveTicketUpload(file: File): Promise<SavedUploadResult> {
  if (file.size <= 0) {
    throw new UploadValidationError("فایل انتخاب‌شده خالی است.");
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new UploadValidationError(
      "حجم فایل پیوست نباید بیشتر از ۱۰ مگابایت باشد."
    );
  }

  const normalizedMime = file.type.toLowerCase();
  const mimeConfig =
    ALLOWED_UPLOAD_MIME_MAP[normalizedMime as AllowedUploadMime];

  if (!mimeConfig) {
    throw new UploadValidationError(
      "فرمت فایل مجاز نیست. فقط تصاویر JPG، PNG، WEBP یا ویدئوی MP4 پشتیبانی می‌شوند."
    );
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  const filename = `${crypto.randomUUID()}.${mimeConfig.ext}`;
  const absolutePath = path.join(UPLOADS_DIR, filename);
  const buffer = Buffer.from(await file.arrayBuffer());

  await fs.writeFile(absolutePath, buffer);

  return {
    filename,
    fileUrl: `/api/uploads/${filename}`,
    fileType: mimeConfig.fileType,
    absolutePath,
  };
}

/**
 * Safely deletes an uploaded file (e.g. rollback if DB write fails).
 */
export async function removeUploadSilently(
  absolutePath: string
): Promise<void> {
  try {
    await fs.unlink(absolutePath);
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Resolves a validated filename inside public/uploads/ and prevents path traversal.
 */
export function resolveSafeUploadPath(
  filename: string
): { absolutePath: string; contentType: AllowedUploadMime } | null {
  if (!filename || path.basename(filename) !== filename) {
    return null;
  }

  if (!SAFE_UPLOAD_FILENAME_REGEX.test(filename)) {
    return null;
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType = EXT_TO_MIME[ext];
  if (!contentType) {
    return null;
  }

  const resolvedDir = path.resolve(UPLOADS_DIR);
  const resolvedFile = path.resolve(resolvedDir, filename);

  if (!resolvedFile.startsWith(resolvedDir + path.sep)) {
    return null;
  }

  return { absolutePath: resolvedFile, contentType };
}
