import mongoose from "mongoose";
import FileAsset, { FILE_CATEGORIES } from "../models/FileAsset.js";
import Student from "../models/StudentModel.js";
import Teacher from "../models/Teacher.js";
import Account from "../models/Account.js";
import {
  deleteObject,
  getSignedObjectUrl,
  getStorageConfig,
  isStorageConfigured,
  uploadObject,
} from "../config/storage.js";
import {
  buildStorageKey,
  sanitizeOriginalName,
  validateUploadedFile,
} from "../utils/fileValidation.js";

const SIGNED_URL_TTL = 3600; // 1 hour

const canManageSchoolLogo = (user) =>
  user.role === "SuperAdmin" ||
  user.role === "Admin" ||
  (user.permissions || []).includes("ACCOUNT_UPDATE");

const canUploadForCategory = (user, category) => {
  if (user.role === "SuperAdmin" || user.role === "Admin") return true;
  const perms = user.permissions || [];
  switch (category) {
    case "school_logo":
      return canManageSchoolLogo(user);
    case "student_photo":
    case "student_document":
      return perms.some((p) => ["STUDENT_CREATE", "STUDENT_UPDATE", "STUDENT_ENROLL"].includes(p));
    case "teacher_photo":
      return perms.some((p) => ["TEACHER_CREATE", "TEACHER_UPDATE"].includes(p));
    case "payment_proof":
      return perms.includes("FEE_PAY");
    default:
      return true;
  }
};

const canViewForCategory = (user, category) => {
  if (user.role === "SuperAdmin" || user.role === "Admin") return true;
  const perms = user.permissions || [];
  switch (category) {
    case "student_photo":
    case "student_document":
      return perms.includes("STUDENT_VIEW");
    case "teacher_photo":
      return perms.includes("TEACHER_VIEW");
    case "payment_proof":
      return perms.includes("FEE_VIEW");
    default:
      return true;
  }
};

const serializeAsset = async (doc, { includeUrl = true } = {}) => {
  const base = {
    _id: doc._id,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: doc.size,
    category: doc.category,
    entityType: doc.entityType,
    entityId: doc.entityId,
    label: doc.label || "",
    createdAt: doc.createdAt,
  };
  if (includeUrl && isStorageConfigured()) {
    try {
      base.url = await getSignedObjectUrl({
        key: doc.key,
        bucket: doc.bucket,
        expiresIn: SIGNED_URL_TTL,
        filename: doc.originalName,
      });
    } catch {
      base.url = null;
    }
  }
  return base;
};

export const getStorageStatus = async (_req, res) => {
  const cfg = getStorageConfig();
  return res.status(200).json({
    success: true,
    configured: isStorageConfigured(),
    bucket: cfg.bucket,
  });
};

export const uploadFile = async (req, res) => {
  try {
    if (!isStorageConfigured()) {
      return res.status(503).json({
        success: false,
        message:
          "Object storage is not configured yet. Add your Neon S3 keys to Backend/.env and restart the server.",
      });
    }

    if (!req.tenantAccountId) {
      return res.status(400).json({
        success: false,
        message: "A school account is required to upload files.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file provided. Send multipart/form-data with field 'file'.",
      });
    }

    const category = FILE_CATEGORIES.includes(req.body?.category)
      ? req.body.category
      : "other";

    if (!canUploadForCategory(req.user, category)) {
      return res.status(403).json({
        success: false,
        message: "Permission denied for uploading this file category.",
      });
    }

    const entityType = ["Account", "Student", "Teacher", "Receipt", "Other"].includes(
      req.body?.entityType
    )
      ? req.body.entityType
      : category === "school_logo"
      ? "Account"
      : category.startsWith("student_")
      ? "Student"
      : category === "teacher_photo"
      ? "Teacher"
      : "Other";

    let entityId = null;
    if (entityType === "Account") {
      entityId = req.tenantAccountId;
    } else if (req.body?.entityId) {
      if (!mongoose.isValidObjectId(req.body.entityId)) {
        return res.status(400).json({ success: false, message: "Invalid entityId" });
      }
      entityId = req.body.entityId;
      // Ensure linked entity belongs to the same school (tenant isolation)
      if (entityType === "Student") {
        const exists = await Student.exists({ _id: entityId, accountId: req.tenantAccountId });
        if (!exists) return res.status(404).json({ success: false, message: "Student not found" });
      } else if (entityType === "Teacher") {
        const exists = await Teacher.exists({ _id: entityId, accountId: req.tenantAccountId });
        if (!exists) return res.status(404).json({ success: false, message: "Teacher not found" });
      }
    }

    const check = validateUploadedFile({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });
    if (!check.ok) {
      return res.status(400).json({ success: false, message: check.error });
    }

    if (category === "school_logo" && check.rule.kind !== "image") {
      return res.status(400).json({
        success: false,
        message: "School logo must be a JPEG, PNG, or WebP image.",
      });
    }
    if (category === "student_photo" && check.rule.kind !== "image") {
      return res.status(400).json({
        success: false,
        message: "Student photo must be a JPEG, PNG, or WebP image.",
      });
    }

    const originalName = sanitizeOriginalName(req.file.originalname);
    const label = String(req.body?.label || "").trim().slice(0, 80);
    const key = buildStorageKey({
      accountId: req.tenantAccountId,
      category,
      ext: check.rule.ext,
    });

    const { bucket } = await uploadObject({
      key,
      buffer: req.file.buffer,
      contentType: req.file.mimetype,
      originalName,
    });

    // Replace previous single-slot assets (school_logo / student_photo) after new upload succeeds
    if (category === "school_logo" || (category === "student_photo" && entityId)) {
      const oldAssets = await FileAsset.find({
        accountId: req.tenantAccountId,
        category,
        ...(entityId ? { entityId } : {}),
      });
      for (const old of oldAssets) {
        await deleteObject({ key: old.key, bucket: old.bucket }).catch(() => {});
        await old.deleteOne().catch(() => {});
      }
    }

    const asset = await FileAsset.create({
      accountId: req.tenantAccountId,
      bucket,
      key,
      originalName,
      mimeType: req.file.mimetype,
      size: req.file.size,
      category,
      entityType,
      entityId,
      label,
      uploadedBy: req.user.id,
    });

    const serialized = await serializeAsset(asset, { includeUrl: true });

    // Clear stale external URL when a managed logo is uploaded
    if (category === "school_logo") {
      await Account.findByIdAndUpdate(req.tenantAccountId, {
        $set: { "branding.logoUrl": "" },
      });
    }

    return res.status(201).json({
      success: true,
      message: "File uploaded successfully",
      file: serialized,
    });
  } catch (error) {
    console.error("File upload error:", error.message);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || "Failed to upload file",
    });
  }
};

export const listFiles = async (req, res) => {
  try {
    const query = {};
    if (req.user.role !== "SuperAdmin" || req.tenantAccountId) {
      query.accountId = req.tenantAccountId;
    }

    const { category, entityType, entityId } = req.query;
    if (category) {
      if (!FILE_CATEGORIES.includes(category)) {
        return res.status(400).json({ success: false, message: "Invalid category" });
      }
      if (!canViewForCategory(req.user, category)) {
        return res.status(403).json({ success: false, message: "Permission denied" });
      }
      query.category = category;
    }
    if (entityType) query.entityType = entityType;
    if (entityId) {
      if (!mongoose.isValidObjectId(entityId)) {
        return res.status(400).json({ success: false, message: "Invalid entityId" });
      }
      query.entityId = entityId;
    }

    const docs = await FileAsset.find(query).sort({ createdAt: -1 }).limit(100).lean();
    const files = await Promise.all(
      docs
        .filter((d) => canViewForCategory(req.user, d.category))
        .map((d) => serializeAsset(d, { includeUrl: true }))
    );

    return res.status(200).json({ success: true, files });
  } catch (error) {
    console.error("List files error:", error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getFileSignedUrl = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid file id" });
    }

    const query = { _id: id };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const asset = await FileAsset.findOne(query).lean();
    if (!asset) {
      return res.status(404).json({ success: false, message: "File not found" });
    }

    if (!canViewForCategory(req.user, asset.category)) {
      return res.status(403).json({ success: false, message: "Permission denied" });
    }

    const url = await getSignedObjectUrl({
      key: asset.key,
      bucket: asset.bucket,
      expiresIn: SIGNED_URL_TTL,
      download: req.query.download === "1",
      filename: asset.originalName,
    });

    return res.status(200).json({
      success: true,
      url,
      expiresIn: SIGNED_URL_TTL,
      originalName: asset.originalName,
      mimeType: asset.mimeType,
    });
  } catch (error) {
    console.error("Get signed URL error:", error.message);
    return res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

export const deleteFile = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid file id" });
    }

    const query = { _id: id };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const asset = await FileAsset.findOne(query);
    if (!asset) {
      return res.status(404).json({ success: false, message: "File not found" });
    }

    if (!canUploadForCategory(req.user, asset.category)) {
      return res.status(403).json({ success: false, message: "Permission denied" });
    }

    if (isStorageConfigured()) {
      await deleteObject({ key: asset.key, bucket: asset.bucket });
    }
    await asset.deleteOne();

    return res.status(200).json({
      success: true,
      message: "File deleted successfully",
    });
  } catch (error) {
    console.error("Delete file error:", error.message);
    return res.status(error.status || 500).json({ success: false, message: error.message });
  }
};

