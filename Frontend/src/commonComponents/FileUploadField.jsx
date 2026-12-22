import React, { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import CircularProgress from "@mui/material/CircularProgress";
import IconButton from "@mui/material/IconButton";
import { FiUpload, FiFileText, FiExternalLink, FiDownload, FiTrash2 } from "react-icons/fi";
import { toast } from "react-toastify";
import fileService from "../services/fileService";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_PDF_BYTES = 5 * 1024 * 1024;

const ALLOWED_IMAGE = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_ALL = [...ALLOWED_IMAGE, "application/pdf"];

const formatBytes = (bytes) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

/**
 * Reusable uploader for private Neon Object Storage (images up to 2 MB, PDFs up to 5 MB).
 */
const FileUploadField = ({
  category = "other",
  entityType,
  entityId,
  label = "",
  accept = "image", // "image" | "pdf_or_image"
  buttonLabel = "Upload File",
  currentFile = null,
  onUploaded,
  onDeleted,
  disabled = false,
  showCurrentCard = true,
}) => {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  const acceptAttr =
    accept === "image"
      ? "image/jpeg,image/png,image/webp"
      : "image/jpeg,image/png,image/webp,application/pdf";
  const allowedMimes = accept === "image" ? ALLOWED_IMAGE : ALLOWED_ALL;

  const handleSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!allowedMimes.includes(file.type)) {
      toast.error(
        accept === "image"
          ? "Only JPEG, PNG, or WebP images are allowed."
          : "Only JPEG, PNG, WebP images or PDF files are allowed."
      );
      return;
    }

    const maxBytes = file.type === "application/pdf" ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      toast.error(
        `${file.type === "application/pdf" ? "PDF" : "Image"} must be ${Math.round(
          maxBytes / (1024 * 1024)
        )} MB or smaller.`
      );
      return;
    }

    setUploading(true);
    try {
      const res = await fileService.uploadFile({
        file,
        category,
        entityType,
        entityId,
        label,
      });
      toast.success("File uploaded successfully");
      onUploaded?.(res.data?.file);
    } catch (error) {
      toast.error(error.response?.data?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleOpen = async (fileId, download = false) => {
    try {
      const res = await fileService.getFileUrl(fileId, download);
      if (res.data?.url) {
        window.open(res.data.url, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not open file");
    }
  };

  const handleDelete = async (fileId) => {
    try {
      await fileService.deleteFile(fileId);
      toast.success("File deleted");
      onDeleted?.(fileId);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete file");
    }
  };

  const isImg = currentFile?.mimeType?.startsWith("image/");

  return (
    <Box>
      <input
        ref={inputRef}
        type="file"
        accept={acceptAttr}
        hidden
        disabled={disabled || uploading}
        onChange={handleSelect}
      />

      {showCurrentCard && currentFile && (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            p: 1.5,
            mb: 1.5,
            borderRadius: "10px",
            border: "1px solid #e5e7eb",
            bgcolor: "#f9fafb",
          }}
        >
          {isImg && currentFile.url ? (
            <Box
              component="img"
              src={currentFile.url}
              alt={currentFile.originalName}
              sx={{
                width: 52,
                height: 52,
                borderRadius: "8px",
                objectFit: "cover",
                border: "1px solid #e5e7eb",
                bgcolor: "#fff",
                flexShrink: 0,
              }}
            />
          ) : (
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: "8px",
                bgcolor: "#eef2ff",
                color: "#4f46e5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <FiFileText size={20} />
            </Box>
          )}

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600, color: "#1f2937" }}>
              {currentFile.label || currentFile.originalName}
            </Typography>
            <Typography variant="caption" sx={{ color: "#6b7280" }}>
              {formatBytes(currentFile.size)}
            </Typography>
          </Box>

          <IconButton
            size="small"
            title="View"
            onClick={() => handleOpen(currentFile._id, false)}
          >
            <FiExternalLink size={16} />
          </IconButton>
          <IconButton
            size="small"
            title="Download"
            onClick={() => handleOpen(currentFile._id, true)}
          >
            <FiDownload size={16} />
          </IconButton>
          {!disabled && (
            <IconButton
              size="small"
              title="Delete"
              onClick={() => handleDelete(currentFile._id)}
              sx={{ color: "#ef4444" }}
            >
              <FiTrash2 size={16} />
            </IconButton>
          )}
        </Box>
      )}

      {!disabled && (
        <Button
          variant="outlined"
          size="small"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          startIcon={uploading ? <CircularProgress size={14} /> : <FiUpload size={14} />}
          sx={{ textTransform: "none", borderRadius: "8px" }}
        >
          {uploading ? "Uploading..." : buttonLabel}
        </Button>
      )}
    </Box>
  );
};

export default FileUploadField;

