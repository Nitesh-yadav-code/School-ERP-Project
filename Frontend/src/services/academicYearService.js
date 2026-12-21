import api from "../axiosSetup";

const academicYearService = {
  createAcademicYear: (data) => api.post("/api/v1/academic-years", data),
  getAcademicYears: () => api.get("/api/v1/academic-years"),
  getCurrentAcademicYear: () => api.get("/api/v1/academic-years/current"),
  closeAcademicYear: (id) => api.put(`/api/v1/academic-years/${id}/close`),
};

export default academicYearService;

