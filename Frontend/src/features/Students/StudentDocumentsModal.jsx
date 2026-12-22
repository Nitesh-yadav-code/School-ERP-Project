import React, { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import IconButton from "@mui/material/IconButton";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import { FiDownload, FiExternalLink, FiFileText, FiTrash2 } from "react-icons/fi";
import { toast } from "react-toastify";
import CommonModal from "../../commonComponents/CommonModal";
import FileUploadField from "../../commonComponents/FileUploadField";
import fileService from "../../services/fileService";
import usePermissions from "../../hooks/usePermissions";
import { formatDate } from "../Fees/feeConstants";

const StudentDocumentsModal = ({ open, onClose, student }) => {
  const { canAny } = usePermissions();
  const canEdit = canAny(["STUDENT_CREATE", "STUDENT_UPDATE", "STUDENT_ENROLL"]);

  const [loading, setLoading] = useState(false);
  const [storageReady, setStorageReady] = useState(true);
  const [photo, setPhoto] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [docLabel, setDocLabel] = useState("");

  const loadFiles = useCallback(async () => {
    if (!student?._id) return;
    setLoading(true);
    try {
      const [statusRes, filesRes] = await Promise.all([
        fileService.getStatus(),
        fileService.listFiles({ entityType: "Student", entityId: student._id }),
      ]);
      setStorageReady(Boolean(statusRes.data?.configured));
      const all = filesRes.data?.files || [];
      setPhoto(all.find((f) => f.category === "student_photo") || null);
      setDocuments(all.filter((f) => f.category === "student_document"));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load student files");
    } finally {
      setLoading(false);
    }
  }, [student]);

  useEffect(() => {
    if (open && student?._id) {
      loadFiles();
    } else if (!open) {
      setPhoto(null);
      setDocuments([]);
      setDocLabel("");
    }
  }, [open, student, loadFiles]);

  const handleOpen = async (id, download = false) => {
    try {
      const res = await fileService.getFileUrl(id, download);
      if (res.data?.url) {
        window.open(res.data.url, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to open document");
    }
  };

  const handleDeleteDoc = async (id) => {
    try {
      await fileService.deleteFile(id);
      setDocuments((prev) => prev.filter((d) => d._id !== id));
      toast.success("Document deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete document");
    }
  };

  const studentName = student
    ? `${student.firstName || ""} ${student.lastName || ""}`.trim()
    : "Student";

  return (
    <CommonModal
      open={open}
      onClose={onClose}
      title={`Photo & Documents — ${studentName}`}
      maxWidth="sm"
      actions={
        <Button variant="outlined" onClick={onClose} sx={{ borderRadius: "10px", textTransform: "none" }}>
          Close
        </Button>
      }
    >
      {loading ? (
        <Box sx={{ py: 5, textAlign: "center" }}>
          <CircularProgress />
        </Box>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 3, mt: 1 }}>
          {!storageReady && (
            <Alert severity="warning">
              Neon Object Storage keys are not set yet in <code>Backend/.env</code>. Add{" "}
              <code>AWS_ENDPOINT_URL_S3</code>, <code>AWS_ACCESS_KEY_ID</code>,{" "}
              <code>AWS_SECRET_ACCESS_KEY</code>, and <code>S3_BUCKET</code>, then restart the backend.
            </Alert>
          )}

          <Box sx={{ p: 2, borderRadius: "12px", border: "1px solid #e5e7eb", bgcolor: "#f9fafb" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
              Student Photo (JPG, PNG, WebP — max 2 MB)
            </Typography>
            <FileUploadField
              category="student_photo"
              entityType="Student"
              entityId={student?._id}
              accept="image"
              buttonLabel={photo ? "Replace Photo" : "Upload Photo"}
              currentFile={photo}
              disabled={!canEdit || !storageReady}
              onUploaded={(file) => setPhoto(file)}
              onDeleted={() => setPhoto(null)}
            />
          </Box>

          <Box sx={{ p: 2, borderRadius: "12px", border: "1px solid #e5e7eb", bgcolor: "#f9fafb" }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
              Documents (Birth Certificate, TC, ID Card — PDF or Image, max 5 MB)
            </Typography>

            {canEdit && storageReady && (
              <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", mb: 2, flexWrap: "wrap" }}>
                <TextField
                  size="small"
                  label="Document Label (e.g. Birth Certificate)"
                  value={docLabel}
                  onChange={(e) => setDocLabel(e.target.value)}
                  sx={{ flex: 1, minWidth: 210, bgcolor: "#fff" }}
                />
                <FileUploadField
                  category="student_document"
                  entityType="Student"
                  entityId={student?._id}
                  label={docLabel.trim()}
                  accept="pdf_or_image"
                  buttonLabel="Upload Document"
                  showCurrentCard={false}
                  onUploaded={(file) => {
                    setDocuments((prev) => [file, ...prev]);
                    setDocLabel("");
                  }}
                />
              </Box>
            )}

            {documents.length === 0 ? (
              <Typography variant="body2" sx={{ color: "#9ca3af", textAlign: "center", py: 2 }}>
                No documents uploaded yet.
              </Typography>
            ) : (
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                {documents.map((doc) => (
                  <Box
                    key={doc._id}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                      p: 1.25,
                      borderRadius: "10px",
                      border: "1px solid #e5e7eb",
                      bgcolor: "#fff",
                    }}
                  >
                    <FiFileText size={18} color="#4f46e5" />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                        {doc.label || doc.originalName}
                      </Typography>
                      <Typography variant="caption" sx={{ color: "#6b7280" }}>
                        {doc.originalName} • {formatDate(doc.createdAt)}
                      </Typography>
                    </Box>
                    <IconButton size="small" title="View" onClick={() => handleOpen(doc._id, false)}>
                      <FiExternalLink size={16} />
                    </IconButton>
                    <IconButton size="small" title="Download" onClick={() => handleOpen(doc._id, true)}>
                      <FiDownload size={16} />
                    </IconButton>
                    {canEdit && (
                      <IconButton
                        size="small"
                        title="Delete"
                        onClick={() => handleDeleteDoc(doc._id)}
                        sx={{ color: "#ef4444" }}
                      >
                        <FiTrash2 size={16} />
                      </IconButton>
                    )}
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </Box>
      )}
    </CommonModal>
  );
};

export default StudentDocumentsModal;

