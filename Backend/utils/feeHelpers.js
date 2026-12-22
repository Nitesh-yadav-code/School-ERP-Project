import mongoose from "mongoose";
import FeeAssignment from "../models/FeeAssignment.js";
import FeePayment from "../models/FeePayment.js";
import Counter from "../models/Counter.js";
import Account from "../models/Account.js";
import User from "../models/User.js";
import FileAsset from "../models/FileAsset.js";
import { getSignedObjectUrl, isStorageConfigured } from "../config/storage.js";

export const NEPALI_MONTHS = [
  "Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin",
  "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra",
];

const EPSILON = 0.005;

/** Round to 2 decimals (avoids 899.1000000001 style float artefacts). */
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** Derive the assignment status from amount & paid. */
export const computeStatus = (amount, paid) => {
  const remaining = round2(amount - paid);
  if (remaining <= EPSILON) return "paid";
  if (paid > EPSILON) return "partial";
  return "pending";
};

export const isOverpaid = (amount, paid) => round2(paid - amount) > EPSILON;

/** Apply a percentage concession to a fee amount. */
export const applyConcession = (originalAmount, percentage = 0) => {
  const pct = Math.min(100, Math.max(0, Number(percentage) || 0));
  const amount = round2(originalAmount * (1 - pct / 100));
  return {
    originalAmount: round2(originalAmount),
    amount,
    concessionAmount: round2(originalAmount - amount),
  };
};

/** Month key: missing / empty feeMonth is always represented as null. */
const keyOf = (enrollmentId, feeStructureId, feeMonth) =>
  `${enrollmentId}|${feeStructureId}|${feeMonth || ""}`;

/**
 * Build the due lines for an enrollment from fee structures.
 * Monthly -> 12 installments, others -> 1 line. Lines that already exist are skipped,
 * which makes enroll / promote / re-run safe (idempotent).
 * When `academicYearStart` is provided, monthly due dates anchor to the academic year
 * instead of the student's admission date.
 */
export const buildDueAssignments = async ({
  enrollments,
  fees,
  accountId,
  academicYearStart = null,
  session = null,
}) => {
  if (!enrollments.length || !fees.length) return [];

  const q = FeeAssignment.find({
    studentEnrollmentId: { $in: enrollments.map((e) => e._id) },
    feeStructureId: { $in: fees.map((f) => f._id) },
  }).select("studentEnrollmentId feeStructureId feeMonth");
  if (session) q.session(session);
  const existing = await q;

  const existingKeys = new Set(
    existing.map((a) => keyOf(a.studentEnrollmentId, a.feeStructureId, a.feeMonth))
  );

  const anchor = academicYearStart ? new Date(academicYearStart) : new Date();
  const baseDate = Number.isNaN(anchor.getTime()) ? new Date() : anchor;
  const dueOffset = (monthsAhead) => {
    const d = new Date(baseDate);
    d.setMonth(d.getMonth() + monthsAhead);
    return d;
  };

  const lines = [];

  enrollments.forEach((enrollment) => {
    fees.forEach((fee) => {
      const money = applyConcession(fee.amount, enrollment.feeConcessionPercentage);
      const base = {
        studentEnrollmentId: enrollment._id,
        feeStructureId: fee._id,
        ...money,
        concessionReason: enrollment.feeConcessionReason,
        accountId: accountId || fee.accountId,
      };

      if (fee.frequency === "Monthly") {
        NEPALI_MONTHS.forEach((month, index) => {
          if (existingKeys.has(keyOf(enrollment._id, fee._id, month))) return;
          lines.push({ ...base, feeMonth: month, dueDate: dueOffset(index + 1) });
        });
      } else {
        if (existingKeys.has(keyOf(enrollment._id, fee._id, null))) return;
        lines.push({ ...base, dueDate: dueOffset(1) });
      }
    });
  });

  return lines;
};

/** Sum of recorded payments per assignment id -> Map<string, number> (source of truth). */
export const getPaidMap = async (assignmentIds, accountId, session = null) => {
  if (!assignmentIds.length) return new Map();
  const agg = FeePayment.aggregate([
    {
      $match: {
        feeAssignmentId: { $in: assignmentIds.map((id) => new mongoose.Types.ObjectId(id)) },
        status: { $ne: "cancelled" }, // reversed payments no longer count
        ...(accountId ? { accountId: new mongoose.Types.ObjectId(accountId) } : {}),
      },
    },
    { $group: { _id: "$feeAssignmentId", paid: { $sum: "$amountPaid" } } },
  ]);
  if (session) agg.session(session);
  const rows = await agg;
  return new Map(rows.map((r) => [r._id.toString(), round2(r.paid)]));
};

/** Next sequential receipt number for a school, e.g. RCPT-000042. Atomic & transaction-safe. */
export const nextReceiptNo = async (accountId, session = null) => {
  const opts = { new: true, upsert: true };
  if (session) opts.session = session;
  const counter = await Counter.findOneAndUpdate(
    { _id: `receipt:${accountId}` },
    { $inc: { seq: 1 } },
    opts
  );
  return `RCPT-${String(counter.seq).padStart(6, "0")}`;
};

/** School details printed on receipts / statements. */
export const getSchoolInfo = async (accountId) => {
  const acc = await Account.findById(accountId).lean();
  if (!acc) return { name: "School" };
  let logoUrl = acc.branding?.logoUrl || "";
  if (!logoUrl && isStorageConfigured()) {
    const logoAsset = await FileAsset.findOne({ accountId, category: "school_logo" })
      .sort({ createdAt: -1 })
      .lean();
    if (logoAsset) {
      logoUrl = await getSignedObjectUrl({
        key: logoAsset.key,
        bucket: logoAsset.bucket,
        expiresIn: 3600,
        filename: logoAsset.originalName,
      }).catch(() => "");
    }
  }
  const a = acc.address || {};
  return {
    name: acc.name,
    address: [a.line1, a.line2, a.city, a.state].filter(Boolean).join(", "),
    phone: acc.contact?.phone || "",
    email: acc.contact?.email || "",
    registrationNumber: acc.registrationNumber || "",
    logoUrl,
  };
};

/** Display name of the logged-in user (JWT only carries the id). */
export const getUserName = async (userId) => {
  if (!userId) return undefined;
  const u = await User.findById(userId).select("name").lean();
  return u?.name;
};

/** Escape user text before using it inside a RegExp. */
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
