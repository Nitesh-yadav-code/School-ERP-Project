import api from "../axiosSetup";

const classService = {
    createClass: (data) => api.post("/api/v1/classes", data),
    getClasses: () => api.get("/api/v1/classes"),
    updateClass: (id, data) => api.put(`/api/v1/classes/${id}`, data),
    deleteClass: (id) => api.delete(`/api/v1/classes/${id}`),
};

export default classService;
