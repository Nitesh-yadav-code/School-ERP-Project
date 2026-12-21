import Attendance from "../models/Attendance.js";
import StudentEnrollment from "../models/StudentEnrollment.js";
import { nepalDayBounds } from "../utils/nepalTime.js";

const monthBounds = (year, monthIndex) => {
  const y = Number(year);
  const m = Number(monthIndex); // 0-indexed (0..11)
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const mm = String(m + 1).padStart(2, "0");
  const dd = String(lastDay).padStart(2, "0");
  return {
    startDate: nepalDayBounds(`${y}-${mm}-01`).start,
    endDate: nepalDayBounds(`${y}-${mm}-${dd}`).end,
  };
};

export const getStudentMonthlyAttendance = async (req, res) => {
  try {
    const { studentId, academicYear, month, year } = req.query;
    if (!studentId || !academicYear || month === undefined) {
      return res.status(400).json({
        success: false,
        message: "studentId, academicYear, and month are required",
      });
    }

    const enrollment = await StudentEnrollment.findOne({
      studentId,
      academicYear,
      isActive: true,
      accountId: req.tenantAccountId,
    });

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: "Enrollment not found",
      });
    }

    const { startDate, endDate } = monthBounds(year || new Date().getFullYear(), month);

    const attendance = await Attendance.find({
      studentEnrollmentId: enrollment._id,
      academicYear,
      date: { $gte: startDate, $lte: endDate },
      accountId: req.tenantAccountId,
    });

    const summary = {
      totalDays: attendance.length,
      present: attendance.filter((pre) => pre.status === "Present").length,
      absent: attendance.filter((pre) => pre.status === "Absent").length,
      leave: attendance.filter((pre) => pre.status === "Leave").length,
    };
    summary.percentage =
      summary.totalDays === 0
        ? 0
        : Number(((summary.present / summary.totalDays) * 100).toFixed(2));

    return res.status(200).json({
      success: true,
      summary,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getClassMonthlyAttendance = async (req, res) => {
  try {
    const { classId, sectionId, academicYear, month, year } = req.query;

    if (!classId || !sectionId || !academicYear || month === undefined) {
      return res.status(400).json({
        success: false,
        message: "classId, sectionId, academicYear and month are required",
      });
    }

    const { startDate, endDate } = monthBounds(year || new Date().getFullYear(), month);

    const enrollments = await StudentEnrollment.find({
      classId,
      sectionId,
      academicYear,
      isActive: true,
      accountId: req.tenantAccountId,
    }).populate("studentId", "firstName lastName");

    if (!enrollments.length) {
      return res.status(200).json({
        success: true,
        report: [],
      });
    }

    const enrollmentIds = enrollments.map((enroll) => enroll._id);

    const attendance = await Attendance.find({
      studentEnrollmentId: { $in: enrollmentIds },
      academicYear,
      date: { $gte: startDate, $lte: endDate },
      accountId: req.tenantAccountId,
    });

    // Build student-wise report
    const report = enrollments.map((enrollment) => {
      const studentAttendance = attendance.filter(
        (a) => a.studentEnrollmentId.toString() === enrollment._id.toString()
      );

      const totalDays = studentAttendance.length;
      const present = studentAttendance.filter((a) => a.status === "Present").length;
      const absent = studentAttendance.filter((a) => a.status === "Absent").length;
      const leave = studentAttendance.filter((a) => a.status === "Leave").length;
      const student = enrollment.studentId;

      return {
        studentId: student?._id || null,
        name: student ? `${student.firstName} ${student.lastName}`.trim() : "Deleted Student",
        totalDays,
        present,
        absent,
        leave,
        percentage:
          totalDays === 0 ? 0 : Number(((present / totalDays) * 100).toFixed(2)),
      };
    });

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};