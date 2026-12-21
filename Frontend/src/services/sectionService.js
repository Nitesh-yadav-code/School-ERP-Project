import api from "../axiosSetup";

const sectionService = {
    createSection: (data) => api.post("/api/v1/sections", data),
    getSectionsByClass: (classId) => api.get(`/api/v1/sections`, { params: { classId } }),
    updateSection: (id, data) => api.put(`/api/v1/sections/${id}`, data),
    deleteSection: (id) => api.delete(`/api/v1/sections/${id}`),
};

export default sectionService;