import mongoose from "mongoose";
import FeePayment, { PAYMENT_MODES } from "../models/FeePayment.js";
import FeeAssignment from "../models/FeeAssignment.js";
import Receipt from "../models/Receipt.js";
import StudentEnrollment from "../models/StudentEnrollment.js";
import "../models/StudentModel.js";
import "../models/Class.js";
import "../models/Section.js";
import {
  round2,
  computeStatus,
  isOverpaid,
  getPaidMap,
  nextReceiptNo,
  getSchoolInfo,
  getUserName,
  escapeRegex,
} from "../utils/feeHelpers.js";

class PaymentError extends Error {
  constructor(message, status = 400, errors = undefined) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

// Modes that must carry a cheque number / transaction id for audit
const REFERENCE_REQUIRED = ["cheque", "bank", "esewa", "khalti", "connectips"];

const lineLabel = (a) => a.title || a.feeStructureId?.name || "Fee";

/**
 * Core payment routine shared by single & consolidated payments.
 *  0. idempotency: the same key always returns the same receipt (double-click safe)
 *  1. validates EVERY line first (all-or-nothing, nothing is silently skipped)
 *  2. writes payments, re-checks totals (guards concurrent over-payment) and rolls back on conflict
 *  3. only then allocates the sequential receipt number and stores the immutable Receipt
 */
const processPayments = async ({ lines, paymentMode, accountId, userId, meta = {} }) => {
  const { payerName, referenceNo, remarks, idempotencyKey } = meta;

  if (!PAYMENT_MODES.includes(paymentMode)) {
    throw new PaymentError("Invalid payment mode");
  }
  if (REFERENCE_REQUIRED.includes(paymentMode) && !String(referenceNo || "").trim()) {
    throw new PaymentError("Reference / transaction / cheque number is required for this payment mode");
  }
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new PaymentError("At least one fee line is required");
  }

  // ---- 0. idempotency pre-check ---------------------------------------------
  if (idempotencyKey) {
    const existing = await Receipt.findOne({ accountId, idempotencyKey });
    if (existing) return { receipt: existing, duplicate: true };
  }

  // ---- 1. normalise & validate input --------------------------------------
  const seen = new Set();
  const clean = lines.map((l) => {
    const id = l?.feeAssignmentId?.toString();
    const amountPaid = round2(l?.amountPaid);
    if (!id || !mongoose.isValidObjectId(id)) {
      throw new PaymentError("Valid feeAssignmentId is required for every line");
    }
    if (!Number.isFinite(amountPaid) || amountPaid <= 0) {
      throw new PaymentError("amountPaid must be greater than 0 for every line");
    }
    if (seen.has(id)) throw new PaymentError("The same fee cannot appear twice in one payment");
    seen.add(id);
    return { id, amountPaid };
  });

  const collectedByName = await getUserName(userId);
  const session = await mongoose.startSession();
  let outcome = null;

  try {
    await session.withTransaction(async () => {
      if (idempotencyKey) {
        const existing = await Receipt.findOne({ accountId, idempotencyKey }).session(session);
        if (existing) {
          outcome = { receipt: existing, duplicate: true };
          return;
        }
      }

      const assignments = await FeeAssignment.find({
        _id: { $in: clean.map((c) => c.id) },
        accountId,
      })
        .populate("feeStructureId", "name")
        .session(session);

      if (assignments.length !== clean.length) {
        throw new PaymentError("One or more fee assignments were not found", 404);
      }

      // One receipt = one student
      const enrollmentIds = new Set(assignments.map((a) => a.studentEnrollmentId.toString()));
      if (enrollmentIds.size > 1) {
        throw new PaymentError("A receipt can only cover fees of a single student");
      }

      const byId = new Map(assignments.map((a) => [a._id.toString(), a]));
      const paidMap = await getPaidMap(clean.map((c) => c.id), accountId, session);

      const errors = [];
      clean.forEach(({ id, amountPaid }) => {
        const a = byId.get(id);
        const label = lineLabel(a);
        if (a.status === "carried") {
          errors.push(`${label}: balance was carried forward to the new year`);
          return;
        }
        const remaining = round2(a.amount - (paidMap.get(id) || 0));
        if (remaining <= 0) {
          errors.push(`${label}: already fully paid`);
        } else if (isOverpaid(remaining, amountPaid)) {
          errors.push(`${label}: Rs. ${amountPaid} exceeds remaining Rs. ${remaining}`);
        }
      });

      if (errors.length) {
        throw new PaymentError(
          `Payment not recorded. ${errors.join("; ")}. Please refresh and try again.`,
          400,
          errors
        );
      }

      // Snapshot data for the immutable receipt
      const enrollment = await StudentEnrollment.findById([...enrollmentIds][0])
        .populate("studentId", "firstName lastName guardianName emisId")
        .populate("classId", "name")
        .populate("sectionId", "name")
        .session(session);

      // ---- 2. atomic receipt counter + payments + assignment updates --------
      const receiptNo = await nextReceiptNo(accountId, session);
      const student = enrollment?.studentId;
      const receiptId = new mongoose.Types.ObjectId();

      const created = await FeePayment.insertMany(
        clean.map(({ id, amountPaid }) => ({
          feeAssignmentId: id,
          amountPaid,
          paymentMode,
          receiptNo,
          receiptId,
          collectedBy: userId,
          status: "active",
          accountId,
        })),
        { session }
      );

      // Guard concurrent overpayment inside the transaction
      const newPaidMap = await getPaidMap(clean.map((c) => c.id), accountId, session);
      const over = clean.filter(({ id }) =>
        isOverpaid(byId.get(id).amount, newPaidMap.get(id) || 0)
      );
      if (over.length) {
        throw new PaymentError(
          "Another payment was recorded for the same fee at the same time. Please refresh and retry.",
          409
        );
      }

      const [receipt] = await Receipt.create(
        [
          {
            _id: receiptId,
            accountId,
            receiptNo,
            studentEnrollmentId: enrollment?._id || [...enrollmentIds][0],
            studentId: student?._id,
            studentName: student ? `${student.firstName} ${student.lastName}`.trim() : undefined,
            guardianName: student?.guardianName,
            emisId: student?.emisId,
            className: enrollment?.classId?.name,
            sectionName: enrollment?.sectionId?.name,
            rollNumber: enrollment?.rollNumber,
            academicYear: enrollment?.academicYear,
            lines: clean.map(({ id, amountPaid }) => ({
              feeAssignmentId: id,
              description: lineLabel(byId.get(id)),
              feeMonth: byId.get(id).feeMonth,
              amount: amountPaid,
            })),
            totalAmount: round2(clean.reduce((s, c) => s + c.amountPaid, 0)),
            paymentMode,
            referenceNo: referenceNo?.trim() || undefined,
            payerName: payerName?.trim() || undefined,
            remarks: remarks?.trim() || undefined,
            collectedBy: userId,
            collectedByName,
            idempotencyKey: idempotencyKey || undefined,
          },
        ],
        { session }
      );

      await FeeAssignment.bulkWrite(
        clean.map(({ id }) => {
          const a = byId.get(id);
          const paid = newPaidMap.get(id) || 0;
          return {
            updateOne: {
              filter: { _id: a._id },
              update: { $set: { paidAmount: paid, status: computeStatus(a.amount, paid) } },
            },
          };
        }),
        { session }
      );

      outcome = {
        receipt,
        payments: created,
        statuses: clean.map(({ id }) => ({
          feeAssignmentId: id,
          status: computeStatus(byId.get(id).amount, newPaidMap.get(id) || 0),
        })),
      };
    });
  } catch (err) {
    if (err?.code === 11000 && idempotencyKey) {
      const winner = await Receipt.findOne({ accountId, idempotencyKey });
      if (winner) return { receipt: winner, duplicate: true };
    }
    throw err;
  } finally {
    await session.endSession();
  }

  return outcome;
};

const sendError = (res, error) =>
  res.status(error.status || 500).json({
    success: false,
    message: error.message,
    ...(error.errors ? { errors: error.errors } : {}),
  });

const paymentMeta = (body) => ({
  payerName: body.payerName,
  referenceNo: body.referenceNo,
  remarks: body.remarks,
  idempotencyKey: body.idempotencyKey ? String(body.idempotencyKey).slice(0, 100) : undefined,
});

/**
 * Make a fee payment against ONE fee assignment (supports partial payments)
 * Receipt number is always server-generated (sequential).
 */
export const makeFeePayment = async (req, res) => {
  try {
    const { feeAssignmentId, amountPaid, paymentMode } = req.body;

    if (!feeAssignmentId || !amountPaid || !paymentMode) {
      return res.status(400).json({
        success: false,
        message: "feeAssignmentId, amountPaid and paymentMode are required",
      });
    }

    const result = await processPayments({
      lines: [{ feeAssignmentId, amountPaid }],
      paymentMode,
      accountId: req.tenantAccountId,
      userId: req.user?.id,
      meta: paymentMeta(req.body),
    });

    return res.status(result.duplicate ? 200 : 201).json({
      success: true,
      receipt: result.receipt,
      receiptNo: result.receipt.receiptNo,
      payment: result.payments?.[0],
      feeStatus: result.statuses?.[0]?.status,
      duplicate: !!result.duplicate,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

/**
 * Get payment history for a fee assignment
 */
export const getFeePaymentsByAssignment = async (req, res) => {
  try {
    const { feeAssignmentId } = req.params;

    if (!feeAssignmentId) {
      return res.status(400).json({
        success: false,
        message: "feeAssignmentId is required",
      });
    }

    const query = {
      feeAssignmentId,
    };

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const payments = await FeePayment.find(query).sort({ paymentDate: -1 })

    return res.status(200).json({
      success: true,
      payments,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Bulk / Consolidated Fee Payment
 * Pays multiple fee assignments of ONE student under ONE sequential receipt.
 * All-or-nothing: if any line is invalid nothing is recorded.
 */
export const bulkFeePayment = async (req, res) => {
  try {
    const { payments, paymentMode } = req.body;

    if (!Array.isArray(payments) || payments.length === 0 || !paymentMode) {
      return res.status(400).json({
        success: false,
        message: "payments array and paymentMode are required",
      });
    }

    const result = await processPayments({
      lines: payments,
      paymentMode,
      accountId: req.tenantAccountId,
      userId: req.user?.id,
      meta: paymentMeta(req.body),
    });

    const receipt = result.receipt;
    return res.status(result.duplicate ? 200 : 201).json({
      success: true,
      receiptNo: receipt.receiptNo,
      totalAmount: receipt.totalAmount,
      receipt,
      payments: result.payments,
      duplicate: !!result.duplicate,
      message: result.duplicate
        ? `Receipt ${receipt.receiptNo} was already issued for this payment`
        : `Recorded ${receipt.lines.length} payment(s) under receipt ${receipt.receiptNo}`,
    });
  } catch (error) {
    return sendError(res, error);
  }
};

/* ------------------------------------------------------------------ */
/*  Receipts: list / view / cancel                                     */
/* ------------------------------------------------------------------ */

/**
 * List receipts with filters.
 * Query: from, to (ISO datetimes), status, paymentMode, collectedBy, studentEnrollmentId, q, page, limit
 */
export const getReceipts = async (req, res) => {
  try {
    const {
      from, to, status, paymentMode, collectedBy, studentEnrollmentId, q,
      page = 1, limit = 25,
    } = req.query;

    const query = { accountId: new mongoose.Types.ObjectId(req.tenantAccountId) };

    if (from || to) {
      query.paymentDate = {};
      if (from) query.paymentDate.$gte = new Date(from);
      if (to) query.paymentDate.$lte = new Date(to);
    }
    if (status && ["active", "cancelled"].includes(status)) query.status = status;
    if (paymentMode) query.paymentMode = paymentMode;
    if (collectedBy && mongoose.isValidObjectId(collectedBy)) query.collectedBy = collectedBy;
    if (studentEnrollmentId && mongoose.isValidObjectId(studentEnrollmentId)) {
      query.studentEnrollmentId = studentEnrollmentId;
    }
    if (q && String(q).trim()) {
      const rx = new RegExp(escapeRegex(String(q).trim()), "i");
      query.$or = [{ receiptNo: rx }, { studentName: rx }, { payerName: rx }, { referenceNo: rx }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 25));

    const [receipts, total, totals] = await Promise.all([
      Receipt.find(query)
        .sort({ paymentDate: -1, _id: -1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Receipt.countDocuments(query),
      Receipt.aggregate([
        { $match: query },
        { $group: { _id: "$status", amount: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
      ]),
    ]);

    const sumFor = (s) => totals.find((t) => t._id === s) || { amount: 0, count: 0 };

    return res.status(200).json({
      success: true,
      receipts,
      total,
      page: pageNum,
      limit: limitNum,
      totals: {
        activeAmount: round2(sumFor("active").amount),
        activeCount: sumFor("active").count,
        cancelledAmount: round2(sumFor("cancelled").amount),
        cancelledCount: sumFor("cancelled").count,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * One receipt with the school header details (for printing)
 */
export const getReceiptById = async (req, res) => {
  try {
    const { receiptId } = req.params;
    if (!mongoose.isValidObjectId(receiptId)) {
      return res.status(400).json({ success: false, message: "Invalid receipt id" });
    }

    const receipt = await Receipt.findOne({ _id: receiptId, accountId: req.tenantAccountId }).lean();
    if (!receipt) {
      return res.status(404).json({ success: false, message: "Receipt not found" });
    }

    const school = await getSchoolInfo(req.tenantAccountId);
    return res.status(200).json({ success: true, receipt, school });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const canCancelReceipts = (user) =>
  user.role === "SuperAdmin" ||
  (user.permissions || []).some((p) => p === "FEE_RECEIPT_CANCEL" || p === "FEE_ASSIGN_DELETE");

/**
 * Cancel (reverse) a receipt. Payments are kept for audit but stop counting,
 * and every affected fee is re-opened (pending / partial).
 */
export const cancelReceipt = async (req, res) => {
  try {
    if (!canCancelReceipts(req.user)) {
      return res.status(403).json({ success: false, message: "Permission denied: cannot cancel receipts" });
    }

    const { receiptId } = req.params;
    const reason = String(req.body?.reason || "").trim();

    if (!mongoose.isValidObjectId(receiptId)) {
      return res.status(400).json({ success: false, message: "Invalid receipt id" });
    }
    if (reason.length < 5) {
      return res.status(400).json({ success: false, message: "A cancellation reason (min 5 characters) is required" });
    }

    const accountId = req.tenantAccountId;
    const cancelledByName = await getUserName(req.user.id);
    const session = await mongoose.startSession();
    let claimed = null;

    try {
      await session.withTransaction(async () => {
        const receipt = await Receipt.findOne({ _id: receiptId, accountId }).session(session);
        if (!receipt) {
          throw new PaymentError("Receipt not found", 404);
        }
        if (receipt.status === "cancelled") {
          throw new PaymentError("This receipt is already cancelled", 409);
        }

        const assignmentIds = receipt.lines.map((l) => l.feeAssignmentId);
        const carried = await FeeAssignment.countDocuments({
          _id: { $in: assignmentIds },
          status: "carried",
        }).session(session);
        if (carried > 0) {
          throw new PaymentError(
            "Part of this receipt belongs to a year whose balance was already carried forward, so it can no longer be cancelled.",
            409
          );
        }

        claimed = await Receipt.findOneAndUpdate(
          { _id: receiptId, accountId, status: "active" },
          {
            $set: {
              status: "cancelled",
              cancelledAt: new Date(),
              cancelledBy: req.user.id,
              cancelledByName,
              cancelReason: reason,
            },
          },
          { new: true, session }
        );
        if (!claimed) {
          throw new PaymentError("This receipt is already cancelled", 409);
        }

        await FeePayment.updateMany(
          { accountId, $or: [{ receiptId: receipt._id }, { receiptNo: receipt.receiptNo }] },
          { $set: { status: "cancelled", cancelledAt: new Date() } },
          { session }
        );

        const paidMap = await getPaidMap(assignmentIds.map(String), accountId, session);
        const assignments = await FeeAssignment.find({ _id: { $in: assignmentIds }, accountId }).session(session);
        await FeeAssignment.bulkWrite(
          assignments.map((a) => {
            const paid = paidMap.get(a._id.toString()) || 0;
            return {
              updateOne: {
                filter: { _id: a._id },
                update: { $set: { paidAmount: paid, status: computeStatus(a.amount, paid) } },
              },
            };
          }),
          { session }
        );
      });
    } finally {
      await session.endSession();
    }

    return res.status(200).json({
      success: true,
      message: `Receipt ${claimed.receiptNo} cancelled and Rs. ${claimed.totalAmount} re-opened as due.`,
      receipt: claimed,
    });
  } catch (error) {
    return sendError(res, error);
  }
};
