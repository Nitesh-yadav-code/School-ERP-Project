import api from "../axiosSetup";

const dashboardService = {
  getDashboardStats: (academicYear, accountId) => {
    const params = {};
    if (academicYear) params.academicYear = academicYear;
    if (accountId) params.accountId = accountId;
    return api.get("/api/v1/dashboard/stats", { params });
  },
};

export default dashboardService;
