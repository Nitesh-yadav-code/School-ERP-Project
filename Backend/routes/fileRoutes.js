import express from "express";
import multer from "multer";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { tenantMiddleware } from "../middleware/tenantMiddleware.js";
import {
  deleteFile,
  getFileSignedUrl,
  getStorageStatus,
  listFiles,
  uploadFile,
} from "../controller/fileController.js";
import { MAX_PDF_BYTES } from "../utils/fileValidation.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES, // 5 MB hard cap (images further capped at 2 MB inside controller)
    files: 1,
  },
});

const handleUploadMiddleware = (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === "LIMIT_FILE_SIZE"
          ? "File is too large. Maximum allowed size is 5 MB (2 MB for images)."
          : err.message;
      return res.status(400).json({ success: false, message: msg });
    }
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }
    return next();
  });
};

router.get("/status", authMiddleware, tenantMiddleware(), getStorageStatus);
router.post("/upload", authMiddleware, tenantMiddleware(), handleUploadMiddleware, uploadFile);
router.get("/", authMiddleware, tenantMiddleware(), listFiles);
router.get("/:id/url", authMiddleware, tenantMiddleware(), getFileSignedUrl);
router.delete("/:id", authMiddleware, tenantMiddleware(), deleteFile);

export default router;

