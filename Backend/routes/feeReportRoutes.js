import express from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { tenantMiddleware } from "../middleware/tenantMiddleware.js";
import { permissionMiddleware } from "../middleware/permissionMiddleware.js";

import {
  getStudentFeeSummary,
  getFeeDefaulters,
  getCollectionTrend,
  getCollectionReport,
  getDayClosing,
  closeDay,
  getStudentStatement,
} from "../controller/feeReportController.js";

const router = express.Router();

/**
 * Student fee summary
 */
router.get(
  "/student/:studentEnrollmentId",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_VIEW"]),
  getStudentFeeSummary
);

/**
 * Fee defaulters report
 */
router.get(
  "/defaulters",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_DEFAULTER_VIEW"]),
  getFeeDefaulters
);

/**
 * Monthly collection trend (dashboard chart)
 */
router.get(
  "/collection-trend",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_VIEW"]),
  getCollectionTrend
);

/**
 * Collection report for a date range (by mode / cashier / fee head / day)
 */
router.get(
  "/collections",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_VIEW"]),
  getCollectionReport
);

/**
 * Day-end closing: overview and close
 */
router.get(
  "/day-closing",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_VIEW"]),
  getDayClosing
);

router.post(
  "/day-closing",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_PAY"]),
  closeDay
);

/**
 * Printable student statement
 */
router.get(
  "/statement/:studentEnrollmentId",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_VIEW"]),
  getStudentStatement
);

export default router;
