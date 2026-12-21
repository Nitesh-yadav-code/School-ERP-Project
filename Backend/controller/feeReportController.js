import FeeAssignment from "../models/FeeAssignment.js";
import StudentEnrollment from "../models/StudentEnrollment.js";
import FeePayment from "../models/FeePayment.js";
import mongoose from "mongoose";
import Receipt from "../models/Receipt.js";
import DayClosing from "../models/DayClosing.js";
import "../models/StudentModel.js";
import "../models/Class.js";
import "../models/Section.js";
import { getPaidMap, round2, getSchoolInfo, getUserName } from "../utils/feeHelpers.js";
import { nepalDayBounds, NEPAL_TZ } from "../utils/nepalTime.js";

/**
 * Fees collected per month for the last 12 months (dashboard chart, Nepal timezone)
 */
export const getCollectionTrend = async (req, res) => {
  try {
    const from = new Date();
    from.setMonth(from.getMonth() - 11, 1);
    from.setHours(0, 0, 0, 0);

    const rows = await FeePayment.aggregate([
      {
        $match: {
          accountId: new mongoose.Types.ObjectId(req.tenantAccountId),
          status: { $ne: "cancelled" },
          paymentDate: { $gte: from },
        },
      },
      {
        $group: {
          _id: {
            y: { $year: { date: "$paymentDate", timezone: NEPAL_TZ } },
            m: { $month: { date: "$paymentDate", timezone: NEPAL_TZ } },
          },
          collected: { $sum: "$amountPaid" },
        },
      },
      { $sort: { "_id.y": 1, "_id.m": 1 } },
    ]);

    const trend = rows.map((r) => ({
      month: new Date(r._id.y, r._id.m - 1, 1).toLocaleString("en-US", { month: "short" }),
      year: r._id.y,
      collected: round2(r.collected),
    }));

    return res.status(200).json({ success: true, trend });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const endOfToday = () => nepalDayBounds().end;

const startOfToday = () => nepalDayBounds().start;

/**
 * Student Fee Summary
 * - totalFee / totalPaid / dueAmount : everything billed for the enrollment
 * - dueNow      : unpaid amount whose due date has arrived (what the parent must pay now)
 * - overdue     : part of dueNow whose due date is before today
 * - upcoming    : unpaid amount of future installments (NOT a default)
 * Lines carried forward to a newer year are excluded (they live on the new enrollment).
 */
export const getStudentFeeSummary = async (req, res) => {
  try {
    const { studentEnrollmentId } = req.params;

    if (!studentEnrollmentId) {
      return res.status(400).json({
        success: false,
        message: "studentEnrollmentId is required",
      });
    }

    const assignments = await FeeAssignment.find({
      studentEnrollmentId,
      accountId: req.tenantAccountId,
      status: { $ne: "carried" },
    }).lean();

    const paidMap = await getPaidMap(
      assignments.map((a) => a._id.toString()),
      req.tenantAccountId
    );

    const today = endOfToday();
    const todayStart = startOfToday();

    let totalFee = 0;
    let totalPaid = 0;
    let dueNow = 0;
    let overdue = 0;

    assignments.forEach((a) => {
      const paid = Math.min(paidMap.get(a._id.toString()) || 0, a.amount);
      const remaining = round2(a.amount - paid);
      totalFee += a.amount;
      totalPaid += paid;
      if (remaining > 0 && a.dueDate <= today) {
        dueNow += remaining;
        if (a.dueDate < todayStart) overdue += remaining;
      }
    });

    totalFee = round2(totalFee);
    totalPaid = round2(totalPaid);
    const dueAmount = round2(totalFee - totalPaid);
    dueNow = round2(dueNow);

    return res.status(200).json({
      success: true,
      summary: {
        totalFee,
        totalPaid,
        dueAmount,
        dueNow,
        overdue: round2(overdue),
        upcoming: round2(dueAmount - dueNow),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Fee Defaulters Report
 * A defaulter is a student with unpaid fees whose due date has ALREADY ARRIVED.
 * Pre-generated future installments are not counted, and unpaid dues of the
 * student's earlier enrollments (not yet carried forward) are included.
 */
export const getFeeDefaulters = async (req, res) => {
  try {
    const { classId, sectionId, academicYear } = req.query;

    const enrollQuery = {
      isActive: true,
      accountId: req.tenantAccountId,
    };
    if (classId && mongoose.isValidObjectId(classId)) enrollQuery.classId = classId;
    if (sectionId && mongoose.isValidObjectId(sectionId)) enrollQuery.sectionId = sectionId;
    if (academicYear) enrollQuery.academicYear = academicYear;

    const activeEnrollments = await StudentEnrollment.find(enrollQuery)
      .populate("studentId", "firstName lastName guardianPhone")
      .populate("classId", "name")
      .populate("sectionId", "name");

    if (!activeEnrollments.length) {
      return res.status(200).json({ success: true, defaulters: [] });
    }

    const studentIds = activeEnrollments.map((e) => e.studentId?._id).filter(Boolean);

    // Include earlier-year enrollments of the same students (arrears not yet carried forward)
    const allEnrollments = await StudentEnrollment.find({
      studentId: { $in: studentIds },
      accountId: req.tenantAccountId,
    }).select("studentId");

    const enrollmentToStudent = new Map(
      allEnrollments.map((e) => [e._id.toString(), e.studentId.toString()])
    );

    const assignments = await FeeAssignment.find({
      studentEnrollmentId: { $in: allEnrollments.map((e) => e._id) },
      accountId: req.tenantAccountId,
      status: { $ne: "carried" },
      dueDate: { $lte: endOfToday() },
    }).lean();

    const paidMap = await getPaidMap(
      assignments.map((a) => a._id.toString()),
      req.tenantAccountId
    );

    const perStudent = new Map();
    const todayStart = startOfToday();

    assignments.forEach((a) => {
      const studentId = enrollmentToStudent.get(a.studentEnrollmentId.toString());
      if (!studentId) return;
      const paid = Math.min(paidMap.get(a._id.toString()) || 0, a.amount);
      const entry = perStudent.get(studentId) || {
        totalFee: 0,
        totalPaid: 0,
        overdueItems: 0,
        oldestDueDate: null,
      };
      entry.totalFee += a.amount;
      entry.totalPaid += paid;
      if (round2(a.amount - paid) > 0) {
        if (a.dueDate < todayStart) entry.overdueItems += 1;
        if (!entry.oldestDueDate || a.dueDate < entry.oldestDueDate) entry.oldestDueDate = a.dueDate;
      }
      perStudent.set(studentId, entry);
    });

    const defaulters = activeEnrollments
      .map((enrollment) => {
        const student = enrollment.studentId;
        const entry = perStudent.get(student?._id?.toString());
        if (!entry) return null;
        const dueAmount = round2(entry.totalFee - entry.totalPaid);
        if (dueAmount <= 0) return null;
        return {
          _id: enrollment._id,
          studentId: student._id,
          name: `${student.firstName} ${student.lastName}`.trim(),
          guardianPhone: student.guardianPhone || "",
          className: enrollment.classId?.name || "",
          sectionName: enrollment.sectionId?.name || "",
          rollNumber: enrollment.rollNumber || "",
          academicYear: enrollment.academicYear || "",
          totalFee: round2(entry.totalFee),
          totalPaid: round2(entry.totalPaid),
          dueAmount,
          overdueItems: entry.overdueItems,
          oldestDueDate: entry.oldestDueDate,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.dueAmount - a.dueAmount);

    return res.status(200).json({
      success: true,
      defaulters,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
/* ------------------------------------------------------------------ */
/*  Collection report, day-end closing, student statement              */
/* ------------------------------------------------------------------ */

const validTimeZone = (tz) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return "Asia/Kathmandu";
  }
};

const parseRange = (query) => {
  const now = new Date();
  const from = query.from ? new Date(query.from) : new Date(now.getFullYear(), now.getMonth(), 1);
  const to = query.to ? new Date(query.to) : now;
  if (isNaN(from) || isNaN(to)) return null;
  return { from, to };
};

/**
 * Collection report for a date range (built from receipts, cancelled ones reported separately).
 * Query: from, to (ISO datetimes), tz (IANA zone used to bucket days)
 */
export const getCollectionReport = async (req, res) => {
  try {
    const range = parseRange(req.query);
    if (!range) return res.status(400).json({ success: false, message: "Invalid from/to date" });

    const tz = validTimeZone(req.query.tz || "Asia/Kathmandu");
    const accountId = new mongoose.Types.ObjectId(req.tenantAccountId);
    const base = { accountId, paymentDate: { $gte: range.from, $lte: range.to } };
    const active = { ...base, status: "active" };

    const [statusRows, byMode, byCashier, byHead, daily] = await Promise.all([
      Receipt.aggregate([
        { $match: base },
        { $group: { _id: "$status", amount: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
      ]),
      Receipt.aggregate([
        { $match: active },
        { $group: { _id: "$paymentMode", amount: { $sum: "$totalAmount" }, count: { $sum: 1 } } },
        { $sort: { amount: -1 } },
      ]),
      Receipt.aggregate([
        { $match: active },
        {
          $group: {
            _id: "$collectedBy",
            name: { $first: "$collectedByName" },
            amount: { $sum: "$totalAmount" },
            count: { $sum: 1 },
            cash: { $sum: { $cond: [{ $eq: ["$paymentMode", "cash"] }, "$totalAmount", 0] } },
          },
        },
        { $sort: { amount: -1 } },
      ]),
      Receipt.aggregate([
        { $match: active },
        { $unwind: "$lines" },
        { $group: { _id: "$lines.description", amount: { $sum: "$lines.amount" }, count: { $sum: 1 } } },
        { $sort: { amount: -1 } },
      ]),
      Receipt.aggregate([
        { $match: active },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$paymentDate", timezone: tz } },
            amount: { $sum: "$totalAmount" },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const sumFor = (s) => statusRows.find((r) => r._id === s) || { amount: 0, count: 0 };

    return res.status(200).json({
      success: true,
      range: { from: range.from, to: range.to, tz },
      summary: {
        totalCollected: round2(sumFor("active").amount),
        receiptCount: sumFor("active").count,
        cancelledAmount: round2(sumFor("cancelled").amount),
        cancelledCount: sumFor("cancelled").count,
        average: sumFor("active").count ? round2(sumFor("active").amount / sumFor("active").count) : 0,
      },
      byMode: byMode.map((r) => ({ mode: r._id, amount: round2(r.amount), count: r.count })),
      byCashier: byCashier.map((r) => ({
        collectedBy: r._id,
        name: r.name || "Unknown",
        amount: round2(r.amount),
        cash: round2(r.cash),
        count: r.count,
      })),
      byHead: byHead.map((r) => ({ head: r._id, amount: round2(r.amount), count: r.count })),
      daily: daily.map((r) => ({ date: r._id, amount: round2(r.amount), count: r.count })),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Active receipts of one day grouped per cashier: expected cash vs other modes */
const cashierTotalsForDay = async (accountId, range, collectedBy) => {
  const match = {
    accountId: new mongoose.Types.ObjectId(accountId),
    status: "active",
    paymentDate: { $gte: range.from, $lte: range.to },
  };
  if (collectedBy) match.collectedBy = new mongoose.Types.ObjectId(collectedBy);

  return Receipt.aggregate([
    { $match: match },
    {
      $group: {
        _id: "$collectedBy",
        name: { $first: "$collectedByName" },
        count: { $sum: 1 },
        cash: { $sum: { $cond: [{ $eq: ["$paymentMode", "cash"] }, "$totalAmount", 0] } },
        nonCash: { $sum: { $cond: [{ $eq: ["$paymentMode", "cash"] }, 0, "$totalAmount"] } },
      },
    },
  ]);
};

/**
 * Day-end overview: per cashier expected cash and any closing already recorded.
 * Query: date (YYYY-MM-DD), from, to (ISO bounds of that day in the school's timezone)
 */
export const getDayClosing = async (req, res) => {
  try {
    const { date } = req.query;
    if (!date || !DATE_RE.test(date)) {
      return res.status(400).json({ success: false, message: "date (YYYY-MM-DD) is required" });
    }
    const { start, end } = nepalDayBounds(date);
    const range = { from: start, to: end };

    const [totals, closings] = await Promise.all([
      cashierTotalsForDay(req.tenantAccountId, range),
      DayClosing.find({ accountId: req.tenantAccountId, date }).lean(),
    ]);

    const rows = new Map();
    totals.forEach((t) => {
      rows.set(String(t._id), {
        collectedBy: t._id,
        name: t.name || "Unknown",
        receiptCount: t.count,
        expectedCash: round2(t.cash),
        nonCash: round2(t.nonCash),
        closing: null,
      });
    });

    closings.forEach((c) => {
      const key = String(c.collectedBy);
      const row = rows.get(key) || {
        collectedBy: c.collectedBy,
        name: c.collectedByName || "Unknown",
        receiptCount: 0,
        expectedCash: 0,
        nonCash: 0,
        closing: null,
      };
      row.closing = c;
      // receipts cancelled / added after the day was closed
      row.changedAfterClose = round2(c.expectedCash) !== round2(row.expectedCash);
      rows.set(key, row);
    });

    return res.status(200).json({
      success: true,
      date,
      me: req.user.id,
      cashiers: [...rows.values()],
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Close the day for the logged-in cashier: record the counted cash against the system's expected cash.
 */
export const closeDay = async (req, res) => {
  try {
    const { date, note } = req.body;
    const counted = round2(req.body.countedCash);

    if (!date || !DATE_RE.test(date)) {
      return res.status(400).json({ success: false, message: "date (YYYY-MM-DD) is required" });
    }
    const { start, end } = nepalDayBounds(date);
    const range = { from: start, to: end };
    if (!Number.isFinite(counted) || counted < 0) {
      return res.status(400).json({ success: false, message: "countedCash must be 0 or more" });
    }

    const userId = req.user.id;
    const [mine] = await cashierTotalsForDay(req.tenantAccountId, range, userId);
    const expectedCash = round2(mine?.cash || 0);

    const closing = await DayClosing.create({
      accountId: req.tenantAccountId,
      date,
      collectedBy: userId,
      collectedByName: await getUserName(userId),
      expectedCash,
      countedCash: counted,
      difference: round2(counted - expectedCash),
      nonCashTotal: round2(mine?.nonCash || 0),
      receiptCount: mine?.count || 0,
      note,
    });

    return res.status(201).json({ success: true, closing });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "You have already closed this day." });
    }
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Printable student fee statement: every due, what was paid, and the receipts.
 */
export const getStudentStatement = async (req, res) => {
  try {
    const { studentEnrollmentId } = req.params;
    if (!mongoose.isValidObjectId(studentEnrollmentId)) {
      return res.status(400).json({ success: false, message: "Invalid studentEnrollmentId" });
    }

    const enrollment = await StudentEnrollment.findOne({
      _id: studentEnrollmentId,
      accountId: req.tenantAccountId,
    })
      .populate("studentId", "firstName lastName guardianName emisId")
      .populate("classId", "name")
      .populate("sectionId", "name");

    if (!enrollment) {
      return res.status(404).json({ success: false, message: "Enrollment not found" });
    }

    const assignments = await FeeAssignment.find({
      studentEnrollmentId,
      accountId: req.tenantAccountId,
      status: { $ne: "carried" },
    })
      .populate("feeStructureId", "name")
      .sort({ dueDate: 1 })
      .lean();

    const paidMap = await getPaidMap(assignments.map((a) => a._id.toString()), req.tenantAccountId);
    const today = endOfToday();

    let totalFee = 0, totalPaid = 0, dueNow = 0;
    const fees = assignments.map((a) => {
      const paid = Math.min(paidMap.get(a._id.toString()) || 0, a.amount);
      const balance = round2(a.amount - paid);
      totalFee += a.amount;
      totalPaid += paid;
      if (balance > 0 && a.dueDate <= today) dueNow += balance;
      return {
        _id: a._id,
        name: a.title || a.feeStructureId?.name || "Fee",
        feeMonth: a.feeMonth,
        dueDate: a.dueDate,
        originalAmount: a.originalAmount ?? a.amount,
        concessionAmount: a.concessionAmount || 0,
        amount: a.amount,
        paid: round2(paid),
        balance,
        status: a.status,
      };
    });

    const receipts = await Receipt.find({
      studentEnrollmentId,
      accountId: req.tenantAccountId,
      status: "active",
    })
      .sort({ paymentDate: 1 })
      .select("receiptNo paymentDate totalAmount paymentMode referenceNo")
      .lean();

    const student = enrollment.studentId;
    return res.status(200).json({
      success: true,
      school: await getSchoolInfo(req.tenantAccountId),
      student: {
        name: student ? `${student.firstName} ${student.lastName}`.trim() : "",
        guardianName: student?.guardianName,
        emisId: student?.emisId,
        className: enrollment.classId?.name,
        sectionName: enrollment.sectionId?.name,
        rollNumber: enrollment.rollNumber,
        academicYear: enrollment.academicYear,
      },
      fees,
      receipts,
      totals: {
        totalFee: round2(totalFee),
        totalPaid: round2(totalPaid),
        balance: round2(totalFee - totalPaid),
        dueNow: round2(dueNow),
      },
      generatedAt: new Date(),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
