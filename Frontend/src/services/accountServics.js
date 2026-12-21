import api from "../axiosSetup";

const accountService = {
    createAccount: (data) => api.post("/api/v1/create-account", data),
    getAccounts: () => api.get("/api/v1/create-account/get-accounts"),
    getMyAccount: () => api.get("/api/v1/create-account/me"),
    updateMyAccount: (data) => api.put("/api/v1/create-account/me", data),
};

export default accountService;