import api from "../axiosSetup";

const feeService = {
    // Fee Structure (detailed fee types per class/year)
    createFeeStructure: (data) => api.post("/api/v1/fee-structure", data),
    getFeeStructures: (params) => api.get("/api/v1/fee-structure", { params }),
    updateFeeStructure: (id, data) => api.put(`/api/v1/fee-structure/${id}`, data),
    deleteFeeStructure: (id) => api.delete(`/api/v1/fee-structure/${id}`),

    // Fee Assignments (assign fees to students)
    assignFees: (data) => api.post("/api/v1/fee-assignment/assign", data),
    bulkAssignFees: (data) => api.post("/api/v1/fee-assignment/bulk", data),
    getFeesByEnrollment: (enrollmentId) => api.get(`/api/v1/fee-assignment/enrollment/${enrollmentId}`),
    updateFeeAssignment: (id, data) => api.put(`/api/v1/fee-assignment/${id}`, data),
    deleteFeeAssignment: (id) => api.delete(`/api/v1/fee-assignment/${id}`),

    // Fee Payments
    makePayment: (data) => api.post("/api/v1/fee-payment/pay", data),
    bulkPay: (data) => api.post("/api/v1/fee-payment/bulk-pay", data),
    getPaymentsByAssignment: (assignmentId) => api.get(`/api/v1/fee-payment/assignment/${assignmentId}`),

    // Receipts
    getReceipts: (params) => api.get("/api/v1/fee-payment/receipts", { params }),
    getReceipt: (id) => api.get(`/api/v1/fee-payment/receipts/${id}`),
    cancelReceipt: (id, reason) => api.post(`/api/v1/fee-payment/receipts/${id}/cancel`, { reason }),

    // Reports
    getStudentFeeSummary: (enrollmentId) => api.get(`/api/v1/fee-report/student/${enrollmentId}`),
    getDefaulters: (params) => api.get("/api/v1/fee-report/defaulters", { params }),
    getCollectionTrend: () => api.get("/api/v1/fee-report/collection-trend"),
    getCollectionReport: (params) => api.get("/api/v1/fee-report/collections", { params }),
    getStatement: (enrollmentId) => api.get(`/api/v1/fee-report/statement/${enrollmentId}`),

    // Day-end closing
    getDayClosing: (params) => api.get("/api/v1/fee-report/day-closing", { params }),
    closeDay: (data) => api.post("/api/v1/fee-report/day-closing", data),
};

export default feeService;
