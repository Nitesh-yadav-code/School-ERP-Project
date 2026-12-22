import api from "../axiosSetup";

const fileService = {
  getStatus: () => api.get("/api/v1/files/status"),

  uploadFile: ({ file, category, entityType, entityId, label, onUploadProgress }) => {
    const formData = new FormData();
    formData.append("file", file);
    if (category) formData.append("category", category);
    if (entityType) formData.append("entityType", entityType);
    if (entityId) formData.append("entityId", entityId);
    if (label) formData.append("label", label);

    return api.post("/api/v1/files/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress,
    });
  },

  listFiles: (params = {}) => api.get("/api/v1/files", { params }),

  getFileUrl: (id, download = false) =>
    api.get(`/api/v1/files/${id}/url`, { params: download ? { download: "1" } : {} }),

  deleteFile: (id) => api.delete(`/api/v1/files/${id}`),
};

export default fileService;

