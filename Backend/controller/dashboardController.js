import mongoose from "mongoose";
import Account from "../models/Account.js";
import AcademicYear from "../models/AcademicYear.js";
import Attendance from "../models/Attendance.js";
import Student from "../models/StudentModel.js";
import StudentEnrollment from "../models/StudentEnrollment.js";
import Teacher from "../models/Teacher.js";
import Class from "../models/Class.js";
import Section from "../models/Section.js";
import FeePayment from "../models/FeePayment.js";
import FeeAssignment from "../models/FeeAssignment.js";
import Todo from "../models/Todo.js";
import { currentNepalAcademicYear, lastNDaysNepal, nepalDayBounds, nepalMonthBounds, normalizeAcademicYear, toNepalDateString, NEPAL_TZ } from "../utils/nepalTime.js";
import { round2 } from "../utils/feeHelpers.js";

const hasPerm = (user, perms = []) => {
  if (!user) return false;
  if (user.role === "SuperAdmin" || user.role === "Admin") return true;
  const list = Array.isArray(user.permissions) ? user.permissions : [];
  return perms.some((p) => list.includes(p));
};

const parseYearSortKey = (y) => {
  const m = String(y || "").match(/^(\d{4})/);
  return m ? Number(m[1]) : 0;
};

/**
 * Dashboard stats (ERP-correct, auto-resolved academicYear, Nepal timezone Asia/Kathmandu).
 * Every metric returned comes directly from MongoDB — no hardcoded/placeholder figures.
 */
export const getDashboardStats = async (req, res) => {
  try {
    const isSuperAdmin = req.user.role === "SuperAdmin";
    let accountIdParam = req.tenantAccountId || req.query.accountId;
    let availableAccounts = [];

    if (isSuperAdmin) {
      availableAccounts = await Account.find({})
        .select("_id name code status")
        .sort({ name: 1 })
        .lean();
      if (!accountIdParam && availableAccounts.length > 0) {
        accountIdParam = availableAccounts[0]._id;
      }
    }

    if (!accountIdParam || !mongoose.isValidObjectId(accountIdParam)) {
      return res.status(200).json({
        success: true,
        academicYear: currentNepalAcademicYear(),
        availableAcademicYears: [currentNepalAcademicYear()],
        accounts: availableAccounts,
        selectedAccountId: null,
        access: {
          students: true,
          teachers: true,
          classes: true,
          attendance: true,
          fees: true,
        },
        stats: {
          totalStudents: 0,
          totalStudentsMaster: 0,
          totalTeachers: 0,
          totalClasses: 0,
          totalSections: 0,
          todayAttendanceRate: 0,
          totalMarkedToday: 0,
          presentToday: 0,
          absentToday: 0,
          leaveToday: 0,
          todayCollection: 0,
          todayReceiptCount: 0,
          monthlyFeesCollected: 0,
          totalFeesCollected: 0,
          totalBilled: 0,
          totalPendingFees: 0,
          overdueFees: 0,
          defaulterCount: 0,
          recentPayments: [],
          absenteesToday: [],
          weeklyAttendance: [],
          weeklyRevenue: [],
          monthlyCollectionTrend: [],
          classBreakdown: [],
          pendingTasks: [],
        },
      });
    }

    const accountId = new mongoose.Types.ObjectId(accountIdParam);

    // Permissions per dashboard section
    const access = {
      students: hasPerm(req.user, ["STUDENT_VIEW"]),
      teachers: hasPerm(req.user, ["TEACHER_VIEW"]),
      classes: hasPerm(req.user, ["CLASS_VIEW"]),
      attendance: hasPerm(req.user, ["ATTENDANCE_VIEW"]),
      fees: hasPerm(req.user, ["FEE_VIEW", "FEE_DEFAULTER_VIEW", "FEE_STRUCTURE_VIEW"]),
    };

    // Discover real academic years present in this school's database
    const [ayDocs, classYears, enrollYears, validStudentIds] = await Promise.all([
      AcademicYear.find({ accountId }).sort({ startDate: -1 }).lean(),
      Class.distinct("academicYear", { accountId, isActive: { $ne: false } }),
      StudentEnrollment.distinct("academicYear", { accountId, isActive: true }),
      Student.find({ accountId }).distinct("_id"),
    ]);

    const validStudentIdSet = new Set(validStudentIds.map(String));

    // Only treat an enrollment year as active if it has non-orphaned active enrollments
    const activeNonOrphanedEnrollYears = await StudentEnrollment.distinct("academicYear", {
      accountId,
      isActive: true,
      studentId: { $in: validStudentIds },
    });

    const yearSet = new Set([
      ...ayDocs.map((y) => y.name),
      ...classYears,
      ...activeNonOrphanedEnrollYears,
      ...enrollYears,
    ].filter(Boolean));

    const availableAcademicYears = [...yearSet].sort(
      (a, b) => parseYearSortKey(b) - parseYearSortKey(a) || String(b).localeCompare(String(a))
    );

    if (availableAcademicYears.length === 0) {
      availableAcademicYears.push(currentNepalAcademicYear());
    }

    // Resolve which academic year to display
    let academicYear = req.query.academicYear
      ? normalizeAcademicYear(req.query.academicYear)
      : "";
    if (!academicYear) {
      const currentAy = ayDocs.find((y) => y.isCurrent)?.name;
      const latestWithData = [...new Set([...activeNonOrphanedEnrollYears, ...classYears])]
        .filter(Boolean)
        .sort((a, b) => parseYearSortKey(b) - parseYearSortKey(a))[0];
      academicYear = currentAy || latestWithData || availableAcademicYears[0];
    }

    // Nepal Time bounds (Asia/Kathmandu, UTC+05:45)
    const { start: todayStart, end: todayEnd } = nepalDayBounds();
    const { start: monthStart, end: monthEnd } = nepalMonthBounds();
    const last7Days = lastNDaysNepal(7);
    const weekStart = last7Days[0].start;
    const [curYear, curMonth] = toNepalDateString().split("-").map(Number);
    const sixMonthsStartRef = new Date(Date.UTC(curYear, curMonth - 6, 1));
    const sixMonthsAgo = nepalDayBounds(sixMonthsStartRef.toISOString().slice(0, 10)).start;

    // Core non-sensitive queries
    const [
      totalStudentsMaster,
      activeEnrollmentsYear,
      totalTeachers,
      activeClasses,
      pendingTasks,
    ] = await Promise.all([
      Student.countDocuments({ accountId, isActive: { $ne: false } }),
      StudentEnrollment.find({
        accountId,
        academicYear,
        isActive: true,
        studentId: { $in: validStudentIds },
      })
        .select("_id studentId classId sectionId")
        .lean(),
      Teacher.countDocuments({ accountId, isActive: { $ne: false } }),
      Class.find({ accountId, academicYear, isActive: { $ne: false } })
        .select("_id name academicYear")
        .sort({ name: 1 })
        .lean(),
      Todo.find({ userId: req.user.id, isCompleted: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(10)
        .select("_id title description isCompleted createdAt")
        .lean(),
    ]);

    // Match Sections by classId (same way Classes.jsx loads sections) so sections
    // created before a class academicYear edit are still accurately counted.
    const activeSections =
      activeClasses.length > 0
        ? await Section.find({
            accountId,
            classId: { $in: activeClasses.map((c) => c._id) },
            isActive: { $ne: false },
          })
            .select("_id name classId")
            .lean()
        : [];

    const totalStudents = activeEnrollmentsYear.length;
    const totalClasses = activeClasses.length;
    const totalSections = activeSections.length;

    // ------------------------------------------------------------------
    // Attendance (last 7 days + today + class breakdown)
    // ------------------------------------------------------------------
    let todayAttendanceRate = 0;
    let totalMarkedToday = 0;
    let presentToday = 0;
    let absentToday = 0;
    let leaveToday = 0;
    let absenteesToday = [];
    let weeklyAttendance = last7Days.map((d) => ({
      date: d.dateStr,
      day: d.day,
      present: 0,
      absent: 0,
      leave: 0,
      marked: 0,
      rate: 0,
    }));
    let todayAttendanceByClass = new Map();

    if (access.attendance) {
      const [todayAgg, weekAgg, absDocs, todayByClassAgg] = await Promise.all([
        Attendance.aggregate([
          {
            $match: {
              accountId,
              academicYear,
              date: { $gte: todayStart, $lte: todayEnd },
            },
          },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
        Attendance.aggregate([
          {
            $match: {
              accountId,
              academicYear,
              date: { $gte: weekStart, $lte: todayEnd },
            },
          },
          {
            $group: {
              _id: {
                date: {
                  $dateToString: { format: "%Y-%m-%d", date: "$date", timezone: NEPAL_TZ },
                },
                status: "$status",
              },
              count: { $sum: 1 },
            },
          },
        ]),
        Attendance.find({
          accountId,
          academicYear,
          status: "Absent",
          date: { $gte: todayStart, $lte: todayEnd },
        })
          .limit(10)
          .populate({
            path: "studentEnrollmentId",
            populate: [
              { path: "studentId", select: "firstName lastName" },
              { path: "classId", select: "name" },
              { path: "sectionId", select: "name" },
            ],
          })
          .lean(),
        Attendance.aggregate([
          {
            $match: {
              accountId,
              academicYear,
              date: { $gte: todayStart, $lte: todayEnd },
            },
          },
          {
            $group: {
              _id: { classId: "$classId", status: "$status" },
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

      todayAgg.forEach((r) => {
        if (r._id === "Present") presentToday = r.count;
        else if (r._id === "Absent") absentToday = r.count;
        else if (r._id === "Leave") leaveToday = r.count;
        totalMarkedToday += r.count;
      });
      todayAttendanceRate =
        totalMarkedToday > 0 ? Number(((presentToday / totalMarkedToday) * 100).toFixed(1)) : 0;

      const weekMap = new Map(weeklyAttendance.map((d) => [d.date, d]));
      weekAgg.forEach((r) => {
        const bucket = weekMap.get(r._id.date);
        if (!bucket) return;
        if (r._id.status === "Present") bucket.present = r.count;
        else if (r._id.status === "Absent") bucket.absent = r.count;
        else if (r._id.status === "Leave") bucket.leave = r.count;
        bucket.marked += r.count;
      });
      weeklyAttendance = weeklyAttendance.map((d) => ({
        ...d,
        rate: d.marked > 0 ? Number(((d.present / d.marked) * 100).toFixed(1)) : 0,
      }));

      absenteesToday = absDocs.filter((a) => a?.studentEnrollmentId?.studentId);

      todayByClassAgg.forEach((r) => {
        const key = String(r._id.classId);
        const entry = todayAttendanceByClass.get(key) || { marked: 0, present: 0, absent: 0, leave: 0 };
        entry.marked += r.count;
        if (r._id.status === "Present") entry.present += r.count;
        else if (r._id.status === "Absent") entry.absent += r.count;
        else if (r._id.status === "Leave") entry.leave += r.count;
        todayAttendanceByClass.set(key, entry);
      });
    }

    // Class-wise breakdown for selected academic year
    const sectionCountMap = new Map();
    activeSections.forEach((s) => {
      const k = String(s.classId);
      sectionCountMap.set(k, (sectionCountMap.get(k) || 0) + 1);
    });
    const studentCountMap = new Map();
    activeEnrollmentsYear.forEach((e) => {
      const k = String(e.classId);
      studentCountMap.set(k, (studentCountMap.get(k) || 0) + 1);
    });

    const classBreakdown = activeClasses.map((cls) => {
      const k = String(cls._id);
      const att = todayAttendanceByClass.get(k) || { marked: 0, present: 0, absent: 0, leave: 0 };
      return {
        _id: cls._id,
        name: cls.name,
        academicYear: cls.academicYear,
        sectionCount: sectionCountMap.get(k) || 0,
        studentCount: studentCountMap.get(k) || 0,
        markedToday: att.marked,
        presentToday: att.present,
        absentToday: att.absent,
        leaveToday: att.leave,
      };
    });

    // ------------------------------------------------------------------
    // Fees & Collections (Nepal time + payment-ledger source of truth)
    // ------------------------------------------------------------------
    let todayCollection = 0;
    let todayReceiptCount = 0;
    let monthlyFeesCollected = 0;
    let totalFeesCollected = 0;
    let totalBilled = 0;
    let totalPendingFees = 0;
    let overdueFees = 0;
    let defaulterCount = 0;
    let recentPayments = [];
    let weeklyRevenue = last7Days.map((d) => ({
      date: d.dateStr,
      day: d.day,
      amount: 0,
      count: 0,
    }));
    let monthlyCollectionTrend = [];

    if (access.fees) {
      const [
        todayFeesAgg,
        monthlyFeesAgg,
        totalFeesAgg,
        weekFeesAgg,
        trendAgg,
        recentPayDocs,
        assignments,
        enrollLookup,
      ] = await Promise.all([
        FeePayment.aggregate([
          {
            $match: {
              accountId,
              status: { $ne: "cancelled" },
              paymentDate: { $gte: todayStart, $lte: todayEnd },
            },
          },
          { $group: { _id: null, total: { $sum: "$amountPaid" }, count: { $sum: 1 } } },
        ]),
        FeePayment.aggregate([
          {
            $match: {
              accountId,
              status: { $ne: "cancelled" },
              paymentDate: { $gte: monthStart, $lte: monthEnd },
            },
          },
          { $group: { _id: null, total: { $sum: "$amountPaid" } } },
        ]),
        FeePayment.aggregate([
          { $match: { accountId, status: { $ne: "cancelled" } } },
          { $group: { _id: null, total: { $sum: "$amountPaid" } } },
        ]),
        FeePayment.aggregate([
          {
            $match: {
              accountId,
              status: { $ne: "cancelled" },
              paymentDate: { $gte: weekStart, $lte: todayEnd },
            },
          },
          {
            $group: {
              _id: {
                $dateToString: { format: "%Y-%m-%d", date: "$paymentDate", timezone: NEPAL_TZ },
              },
              amount: { $sum: "$amountPaid" },
              count: { $sum: 1 },
            },
          },
        ]),
        FeePayment.aggregate([
          {
            $match: {
              accountId,
              status: { $ne: "cancelled" },
              paymentDate: { $gte: sixMonthsAgo },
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
        ]),
        FeePayment.find({ accountId, status: { $ne: "cancelled" } })
          .sort({ paymentDate: -1 })
          .limit(6)
          .populate({
            path: "feeAssignmentId",
            populate: {
              path: "studentEnrollmentId",
              populate: [
                { path: "studentId", select: "firstName lastName" },
                { path: "classId", select: "name" },
                { path: "sectionId", select: "name" },
              ],
            },
          })
          .lean(),
        FeeAssignment.find({ accountId, status: { $ne: "carried" } })
          .select("_id studentEnrollmentId amount dueDate")
          .lean(),
        StudentEnrollment.find({ accountId }).select("_id studentId").lean(),
      ]);

      todayCollection = round2(todayFeesAgg[0]?.total || 0);
      todayReceiptCount = todayFeesAgg[0]?.count || 0;
      monthlyFeesCollected = round2(monthlyFeesAgg[0]?.total || 0);
      totalFeesCollected = round2(totalFeesAgg[0]?.total || 0);

      const weekRevMap = new Map(weeklyRevenue.map((d) => [d.date, d]));
      weekFeesAgg.forEach((r) => {
        const bucket = weekRevMap.get(r._id);
        if (!bucket) return;
        bucket.amount = round2(r.amount);
        bucket.count = r.count;
      });

      // Build continuous 6-month series in Nepal time
      const trendMap = new Map(trendAgg.map((r) => [`${r._id.y}-${r._id.m}`, round2(r.collected)]));
      for (let i = 5; i >= 0; i--) {
        const d = new Date(Date.UTC(curYear, curMonth - 1 - i, 1));
        const y = d.getUTCFullYear();
        const m = d.getUTCMonth() + 1;
        monthlyCollectionTrend.push({
          month: d.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
          year: y,
          collected: trendMap.get(`${y}-${m}`) || 0,
        });
      }

      recentPayments = recentPayDocs;

      // Exact pending / overdue / defaulter count derived from FeePayment ledger
      const paidByAssignmentRows =
        assignments.length > 0
          ? await FeePayment.aggregate([
              {
                $match: {
                  accountId,
                  status: { $ne: "cancelled" },
                  feeAssignmentId: { $in: assignments.map((a) => a._id) },
                },
              },
              { $group: { _id: "$feeAssignmentId", paid: { $sum: "$amountPaid" } } },
            ])
          : [];
      const paidMap = new Map(paidByAssignmentRows.map((r) => [String(r._id), round2(r.paid)]));
      const enrollToStudent = new Map(enrollLookup.map((e) => [String(e._id), String(e.studentId)]));
      const defaulterStudents = new Set();

      assignments.forEach((a) => {
        const studentId = enrollToStudent.get(String(a.studentEnrollmentId));
        if (studentId && !validStudentIdSet.has(studentId)) return; // skip orphaned deleted students
        const paid = Math.min(paidMap.get(String(a._id)) || 0, a.amount);
        const rem = round2(a.amount - paid);
        totalBilled += a.amount;
        if (rem > 0) {
          totalPendingFees += rem;
          if (new Date(a.dueDate) <= todayEnd) {
            overdueFees += rem;
            if (studentId) defaulterStudents.add(studentId);
          }
        }
      });

      totalBilled = round2(totalBilled);
      totalPendingFees = round2(totalPendingFees);
      overdueFees = round2(overdueFees);
      defaulterCount = defaulterStudents.size;
    }

    return res.status(200).json({
      success: true,
      academicYear,
      availableAcademicYears,
      selectedAccountId: String(accountId),
      accounts: isSuperAdmin ? availableAccounts : undefined,
      access,
      stats: {
        totalStudents,
        totalStudentsMaster,
        totalTeachers,
        totalClasses,
        totalSections,
        todayAttendanceRate,
        totalMarkedToday,
        presentToday,
        absentToday,
        leaveToday,
        todayCollection,
        todayReceiptCount,
        monthlyFeesCollected,
        totalFeesCollected,
        totalBilled,
        totalPendingFees,
        overdueFees,
        defaulterCount,
        recentPayments,
        absenteesToday,
        weeklyAttendance,
        weeklyRevenue,
        monthlyCollectionTrend,
        classBreakdown,
        pendingTasks,
      },
    });
  } catch (error) {
    console.error("Dashboard error:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
