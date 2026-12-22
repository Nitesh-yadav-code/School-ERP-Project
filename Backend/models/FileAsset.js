import mongoose from "mongoose";

export const FILE_CATEGORIES = [
  "school_logo",
  "student_photo",
  "student_document",
  "teacher_photo",
  "payment_proof",
  "other",
];

const FileAssetSchema = new mongoose.Schema(
  {
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
      index: true,
    },
    bucket: {
      type: String,
      required: true,
    },
    key: {
      type: String,
      required: true,
      unique: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
    },
    category: {
      type: String,
      enum: FILE_CATEGORIES,
      default: "other",
      index: true,
    },
    entityType: {
      type: String,
      enum: ["Account", "Student", "Teacher", "Receipt", "Other"],
      default: "Other",
      index: true,
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    label: {
      type: String,
      trim: true,
      default: "",
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

FileAssetSchema.index({ accountId: 1, entityType: 1, entityId: 1, category: 1 });

export default mongoose.model("FileAsset", FileAssetSchema);

