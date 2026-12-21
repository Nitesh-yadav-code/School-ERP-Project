import express from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { tenantMiddleware } from "../middleware/tenantMiddleware.js";
import { permissionMiddleware } from "../middleware/permissionMiddleware.js";

import {
  makeFeePayment,
  getFeePaymentsByAssignment,
  bulkFeePayment,
  getReceipts,
  getReceiptById,
  cancelReceipt,
} from "../controller/feePaymentController.js";

const router = express.Router();

/**
 * Make a fee payment
 */
router.post(
  "/pay",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_PAY"]),
  makeFeePayment
);

/**
 * Bulk / Consolidated Fee Payment
 */
router.post(
  "/bulk-pay",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_PAY"]),
  bulkFeePayment
);

/**
 * Get payment history of a fee assignment
 */
router.get(
  "/assignment/:feeAssignmentId",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_VIEW"]),
  getFeePaymentsByAssignment
);

/**
 * Receipts: list (filters), view one, cancel
 */
router.get(
  "/receipts",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_VIEW"]),
  getReceipts
);

router.get(
  "/receipts/:receiptId",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["FEE_VIEW"]),
  getReceiptById
);

// permission (FEE_RECEIPT_CANCEL or FEE_ASSIGN_DELETE) is verified inside the controller
router.post(
  "/receipts/:receiptId/cancel",
  authMiddleware,
  tenantMiddleware(),
  cancelReceipt
);

export default router;
