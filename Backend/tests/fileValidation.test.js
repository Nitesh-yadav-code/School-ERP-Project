import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  matchesMagicBytes,
  sanitizeOriginalName,
  validateUploadedFile,
  buildStorageKey,
} from "../utils/fileValidation.js";

const makeJpeg = () => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const makePng = () => Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const makePdf = () => Buffer.from("%PDF-1.7\n1 0 obj\n");

test("matchesMagicBytes validates real file signatures and rejects spoofing", () => {
  assert.equal(matchesMagicBytes(makeJpeg(), "image/jpeg"), true);
  assert.equal(matchesMagicBytes(makePng(), "image/png"), true);
  assert.equal(matchesMagicBytes(makePdf(), "application/pdf"), true);
  // Spoofed executable disguised as PDF
  assert.equal(matchesMagicBytes(Buffer.from("MZ00000000000000"), "application/pdf"), false);
  // PNG bytes claiming to be JPEG
  assert.equal(matchesMagicBytes(makePng(), "image/jpeg"), false);
});

test("validateUploadedFile enforces MIME allowlist and size limits", () => {
  assert.equal(validateUploadedFile({ buffer: makeJpeg(), mimeType: "image/jpeg" }).ok, true);
  assert.equal(validateUploadedFile({ buffer: makePdf(), mimeType: "application/pdf" }).ok, true);

  const svg = validateUploadedFile({ buffer: Buffer.from("<svg xmlns='x'></svg>"), mimeType: "image/svg+xml" });
  assert.equal(svg.ok, false);

  const tooBigImg = validateUploadedFile({
    buffer: makeJpeg(),
    mimeType: "image/jpeg",
    size: MAX_IMAGE_BYTES + 1,
  });
  assert.equal(tooBigImg.ok, false);

  const tooBigPdf = validateUploadedFile({
    buffer: makePdf(),
    mimeType: "application/pdf",
    size: MAX_PDF_BYTES + 1,
  });
  assert.equal(tooBigPdf.ok, false);
});

test("sanitizeOriginalName strips path traversal and unsafe characters", () => {
  assert.equal(sanitizeOriginalName("../../etc/passwd"), "passwd");
  assert.equal(sanitizeOriginalName("birth cert (final)!.pdf"), "birth cert _final__.pdf");
});

test("buildStorageKey produces strictly tenant-scoped keys", () => {
  const key = buildStorageKey({
    accountId: "6958bdebb0f9a5ea5511b08e",
    category: "student_document",
    ext: "pdf",
  });
  assert.match(key, /^schools\/6958bdebb0f9a5ea5511b08e\/student_document\/[0-9a-f-]+\.pdf$/);

  const fallback = buildStorageKey({
    accountId: "../hack",
    category: "../../evil",
    ext: "jpg",
  });
  assert.match(fallback, /^schools\/hack\/other\/[0-9a-f-]+\.jpg$/);
});

