import express from "express";

import { getDashboardStats } from "../controller/dashboardController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { tenantMiddleware } from "../middleware/tenantMiddleware.js";

const router = express.Router();

// Any authenticated user can access the dashboard; individual sections inside
// the controller are filtered based on the user's role and permissions.
router.get("/stats", authMiddleware, tenantMiddleware(), getDashboardStats);

export default router;
