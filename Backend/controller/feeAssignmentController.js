import FeeAssignment from "../models/FeeAssignment.js";
import FeePayment from "../models/FeePayment.js";
import FeeStructure from "../models/FeeStructure.js";
import StudentEnrollment from "../models/StudentEnrollment.js";
import { round2, computeStatus, getPaidMap } from "../utils/feeHelpers.js";

// feeMonth is stored as "missing" when empty; match both null and "" when checking duplicates
const monthFilter = (feeMonth) => (feeMonth ? feeMonth : { $in: [null, ""] });

/**
 * Assign fees to a student enrollment
 * Admin / SuperAdmin
 */
export const assignFeesToEnrollment = async (req, res) => {
  try {
    const { studentEnrollmentId, feeStructureIds, dueDate, remarks } = req.body;
    const feeMonth = req.body.feeMonth || undefined;

    if (
      !studentEnrollmentId ||
      !Array.isArray(feeStructureIds) ||
      feeStructureIds.length === 0 ||
      !dueDate
    ) {
      return res.status(400).json({
        success: false,
        message:
          "studentEnrollmentId, feeStructureIds[] and dueDate are required",
      });
    }

    // Validate enrollment
    const enrollment = await StudentEnrollment.findOne({
      _id: studentEnrollmentId,
      accountId: req.tenantAccountId,
      isActive: true,
    });

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: "Active student enrollment not found",
      });
    }

    // Fetch fee structures
    const feeStructures = await FeeStructure.find({
      _id: { $in: feeStructureIds },
      accountId: req.tenantAccountId,
    });

    if (feeStructures.length !== new Set(feeStructureIds.map(String)).size) {
      return res.status(400).json({
        success: false,
        message: "One or more fee structures are invalid",
      });
    }

    // Skip fees already assigned for the same month (prevents duplicate dues)
    const existing = await FeeAssignment.find({
      studentEnrollmentId,
      feeStructureId: { $in: feeStructures.map((f) => f._id) },
      feeMonth: monthFilter(feeMonth),
    }).select("feeStructureId");
    const existingIds = new Set(existing.map((a) => a.feeStructureId.toString()));

    const toCreate = feeStructures.filter((f) => !existingIds.has(f._id.toString()));

    if (toCreate.length === 0) {
      return res.status(409).json({
        success: false,
        message: "Selected fees are already assigned to this student for this period.",
      });
    }

    const pct = enrollment.feeConcessionPercentage || 0;
    const assignments = toCreate.map((fee) => {
      const originalAmount = round2(fee.amount);
      const amount = round2(originalAmount * (1 - pct / 100));

      return {
        studentEnrollmentId,
        feeStructureId: fee._id,
        originalAmount,
        amount,
        concessionAmount: round2(originalAmount - amount),
        concessionReason: enrollment.feeConcessionReason,
        dueDate,
        feeMonth,
        remarks,
        accountId: req.tenantAccountId,
      };
    });

    const createdAssignments = await FeeAssignment.insertMany(assignments);

    return res.status(201).json({
      success: true,
      assignments: createdAssignments,
      skipped: feeStructures.length - toCreate.length,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get fee assignments for a student enrollment
 * Admin / Teacher / Parent (read-only)
 */
export const getFeeAssignmentsByEnrollment = async (req, res) => {
  try {
    const { studentEnrollmentId } = req.params;

    if (!studentEnrollmentId) {
      return res.status(400).json({
        success: false,
        message: "studentEnrollmentId is required",
      });
    }

    const query = {
      studentEnrollmentId,
    };

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const assignments = await FeeAssignment.find(query)
      .populate("feeStructureId", "name")
      .sort({ dueDate: 1 })
      .lean();

    // displayName works for both regular fees and "Previous Balance" lines
    const result = assignments.map((a) => ({
      ...a,
      displayName: a.title || a.feeStructureId?.name || "Fee",
    }));

    return res.status(200).json({
      success: true,
      assignments: result,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Update fee assignment (due date / amount override)
 * Only whitelisted fields can change; money fields are protected once payments exist.
 */
export const updateFeeAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    const query = { _id: id };

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const assignment = await FeeAssignment.findOne(query);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Fee assignment not found",
      });
    }

    if (assignment.status === "carried") {
      return res.status(409).json({
        success: false,
        message: "This due was carried forward to a newer year and can no longer be edited.",
      });
    }

    const { amount, dueDate, remarks, feeMonth } = req.body;

    if (dueDate !== undefined) assignment.dueDate = dueDate;
    if (remarks !== undefined) assignment.remarks = remarks;
    if (feeMonth !== undefined) assignment.feeMonth = feeMonth || undefined;

    if (amount !== undefined) {
      const newAmount = round2(amount);
      if (!Number.isFinite(newAmount) || newAmount < 0) {
        return res.status(400).json({ success: false, message: "Amount must be a valid positive number" });
      }

      // Payments are the source of truth for what has been paid
      const paidMap = await getPaidMap([assignment._id.toString()], assignment.accountId);
      const paid = paidMap.get(assignment._id.toString()) || 0;

      if (newAmount < paid) {
        return res.status(400).json({
          success: false,
          message: `Amount cannot be less than Rs. ${paid} already collected on this fee.`,
        });
      }

      assignment.amount = newAmount;
      if (assignment.originalAmount != null) {
        assignment.concessionAmount = Math.max(0, round2(assignment.originalAmount - newAmount));
      }
      assignment.paidAmount = paid;
      assignment.status = computeStatus(newAmount, paid);
    }

    await assignment.save();

    return res.status(200).json({
      success: true,
      assignment,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Remove fee assignment
 * Not allowed once any payment has been recorded against it.
 */
export const deleteFeeAssignment = async (req, res) => {
  try {
    const { id } = req.params;

    const query = { _id: id };

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const assignment = await FeeAssignment.findOne(query);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Fee assignment not found",
      });
    }

    const paymentCount = await FeePayment.countDocuments({
      feeAssignmentId: assignment._id,
      status: { $ne: "cancelled" },
    });
    if (paymentCount > 0) {
      return res.status(409).json({
        success: false,
        message:
          "This fee already has payments recorded and cannot be deleted. Cancel the receipt first.",
      });
    }

    await assignment.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Fee assignment deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Bulk assign fees to an entire class/section
 */
export const bulkAssignFees = async (req, res) => {
  try {
    const { classId, sectionId, academicYear, feeStructureId, dueDate, remarks } = req.body;
    const feeMonth = req.body.feeMonth || undefined;

    if (!classId || !academicYear || !feeStructureId || !dueDate) {
      return res.status(400).json({
        success: false,
        message: "classId, academicYear, feeStructureId, and dueDate are required",
      });
    }

    const query = { classId, academicYear, isActive: true };
    if (sectionId) query.sectionId = sectionId;
    if (req.user.role !== "SuperAdmin") query.accountId = req.tenantAccountId;

    const enrollments = await StudentEnrollment.find(query);
    if (!enrollments.length) {
      return res.status(404).json({ success: false, message: "No active students found in this class/section." });
    }

    // Tenant-scoped lookup: a school can never use another school's fee structure
    const feeQuery = { _id: feeStructureId };
    if (req.user.role !== "SuperAdmin") feeQuery.accountId = req.tenantAccountId;
    const feeStructure = await FeeStructure.findOne(feeQuery);
    if (!feeStructure) {
      return res.status(404).json({ success: false, message: "Fee structure not found" });
    }

    const newAssignments = [];

    // We should skip students who already have this exact fee assigned for this exact month
    const existingAssignments = await FeeAssignment.find({
      studentEnrollmentId: { $in: enrollments.map(e => e._id) },
      feeStructureId,
      feeMonth: monthFilter(feeMonth),
    });

    const existingEnrollmentIds = new Set(existingAssignments.map(a => a.studentEnrollmentId.toString()));

    enrollments.forEach((enrollment) => {
      if (!existingEnrollmentIds.has(enrollment._id.toString())) {
        const pct = enrollment.feeConcessionPercentage || 0;
        const originalAmount = round2(feeStructure.amount);
        const amount = round2(originalAmount * (1 - pct / 100));

        newAssignments.push({
          studentEnrollmentId: enrollment._id,
          feeStructureId: feeStructure._id,
          originalAmount,
          amount,
          concessionAmount: round2(originalAmount - amount),
          concessionReason: enrollment.feeConcessionReason,
          dueDate,
          feeMonth,
          remarks,
          accountId: req.tenantAccountId || feeStructure.accountId, // Fallback if SuperAdmin
        });
      }
    });

    if (newAssignments.length === 0) {
      return res.status(400).json({ success: false, message: "Fees are already assigned to all students for this period." });
    }

    const createdAssignments = await FeeAssignment.insertMany(newAssignments);

    return res.status(201).json({
      success: true,
      message: `Successfully assigned fees to ${createdAssignments.length} students.`,
      assignments: createdAssignments,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
