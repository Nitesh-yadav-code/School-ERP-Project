import crypto from "crypto";
import path from "path";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_MIME_TYPES = {
  "image/jpeg": { ext: "jpg", maxBytes: MAX_IMAGE_BYTES, kind: "image" },
  "image/png": { ext: "png", maxBytes: MAX_IMAGE_BYTES, kind: "image" },
  "image/webp": { ext: "webp", maxBytes: MAX_IMAGE_BYTES, kind: "image" },
  "application/pdf": { ext: "pdf", maxBytes: MAX_PDF_BYTES, kind: "pdf" },
};

const SAFE_CATEGORIES = new Set([
  "school_logo",
  "student_photo",
  "student_document",
  "teacher_photo",
  "payment_proof",
  "other",
]);

/** Checks actual file header bytes (magic bytes) to prevent spoofed file extensions/MIME types. */
export const matchesMagicBytes = (buffer, mimeType) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  switch (mimeType) {
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/webp":
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "application/pdf":
      return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    default:
      return false;
  }
};

/** Strip directory separators and unsafe characters from user-provided file names. */
export const sanitizeOriginalName = (name) => {
  const base = path.basename(String(name || "file"));
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, "_").trim();
  return cleaned.slice(0, 120) || "file";
};

/** Validate uploaded file metadata + content bytes. Returns { ok, error, rule }. */
export const validateUploadedFile = ({ buffer, mimeType, size }) => {
  const rule = ALLOWED_MIME_TYPES[mimeType];
  if (!rule) {
    return {
      ok: false,
      error: "Only JPEG, PNG, WebP images and PDF documents are allowed.",
    };
  }

  const byteSize = typeof size === "number" ? size : buffer?.length || 0;
  if (byteSize <= 0) {
    return { ok: false, error: "Uploaded file is empty." };
  }

  if (byteSize > rule.maxBytes) {
    const limitMb = Math.round(rule.maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `${rule.kind === "pdf" ? "PDF" : "Image"} must be ${limitMb} MB or smaller.`,
    };
  }

  if (!matchesMagicBytes(buffer, mimeType)) {
    return {
      ok: false,
      error: "File contents do not match the declared file type.",
    };
  }

  return { ok: true, rule };
};

/** Build a strictly tenant-scoped, unguessable S3 object key. */
export const buildStorageKey = ({ accountId, category, ext }) => {
  const safeCategory = SAFE_CATEGORIES.has(category) ? category : "other";
  const safeAccount = String(accountId || "shared").replace(/[^a-zA-Z0-9_-]/g, "");
  const safeExt = String(ext || "bin").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  const id = crypto.randomUUID();
  return `schools/${safeAccount}/${safeCategory}/${id}.${safeExt}`;
};

