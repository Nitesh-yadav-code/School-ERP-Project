import StudentEnrollment from "../models/StudentEnrollment.js";
import FeeStructure from "../models/FeeStructure.js";
import FeeAssignment from "../models/FeeAssignment.js";
import { buildDueAssignments, getPaidMap, round2 } from "../utils/feeHelpers.js";

/**
 * Move the unpaid balance of the OLD enrollments into a single
 * "Previous Balance" line on the NEW enrollment, so arrears are never lost.
 * Old lines are flagged status="carried" so nothing is counted twice.
 */
const carryForwardArrears = async ({ pairs, fromAcademicYear, accountId }) => {
  let carriedTotal = 0;

  for (const { oldEnrollment, newEnrollment } of pairs) {
    // Already carried (re-run safety)
    const already = await FeeAssignment.exists({
      type: "carry_forward",
      carriedFromEnrollmentId: oldEnrollment._id,
    });
    if (already) continue;

    const open = await FeeAssignment.find({
      studentEnrollmentId: oldEnrollment._id,
      status: { $in: ["pending", "partial"] },
    });
    if (!open.length) continue;

    // Payments are the source of truth for what was paid
    const paidMap = await getPaidMap(open.map((a) => a._id.toString()), accountId);
    const outstanding = round2(
      open.reduce((sum, a) => sum + Math.max(0, a.amount - (paidMap.get(a._id.toString()) || 0)), 0)
    );

    if (outstanding > 0) {
      await FeeAssignment.create({
        type: "carry_forward",
        title: `Previous Balance (${fromAcademicYear})`,
        studentEnrollmentId: newEnrollment._id,
        carriedFromEnrollmentId: oldEnrollment._id,
        originalAmount: outstanding,
        amount: outstanding,
        concessionAmount: 0,
        dueDate: new Date(),
        remarks: "Arrears carried forward on promotion",
        accountId,
      });
      carriedTotal += outstanding;
    }

    // Close the old lines so they are not counted again
    await FeeAssignment.updateMany(
      { _id: { $in: open.map((a) => a._id) } },
      { $set: { status: "carried" } }
    );
  }

  return round2(carriedTotal);
};

export const promotStudents = async(req, res)=>{

    try {
        const {
            studentIds,
            fromAcademicYear,
            toAcademicYear,
            newClassId,
            newSectionId,
        } = req.body;
        if (!studentIds || !fromAcademicYear || !toAcademicYear || !newClassId || !newSectionId ) {
      return res.status(400).json({
        success: false,
        message: "All promotion fields are required",
      });
    }

    // Students already enrolled in the target year are skipped (idempotent, no half-promotions)
    const alreadyInTarget = await StudentEnrollment.find({
        studentId: {$in : studentIds},
        academicYear : toAcademicYear,
        accountId : req.tenantAccountId,
    }).select("studentId");
    const alreadyIds = new Set(alreadyInTarget.map(e => e.studentId.toString()));
    const idsToPromote = studentIds.filter(id => !alreadyIds.has(id.toString()));

    if (idsToPromote.length === 0) {
      return res.status(409).json({
        success: false,
        message: "Selected students are already enrolled in the target academic year.",
      });
    }

    const oldEnrollments = await StudentEnrollment.find({
        studentId: {$in : idsToPromote},
        academicYear : fromAcademicYear,
        isActive : true,
        accountId : req.tenantAccountId,
    });

    await StudentEnrollment.updateMany({
        studentId: {$in : idsToPromote},
        academicYear : fromAcademicYear,
        isActive : true,
        accountId : req.tenantAccountId,
    }, {isActive: false})

    const newEnrollments = idsToPromote.map((studentId) => {
      const old = oldEnrollments.find(e => e.studentId.toString() === studentId.toString());
      return {
        studentId,
        classId: newClassId,
        sectionId: newSectionId,
        academicYear: toAcademicYear,
        feeConcessionPercentage: old?.feeConcessionPercentage || 0,
        feeConcessionReason: old?.feeConcessionReason || "",
        accountId: req.tenantAccountId,
      };
    });

    const insertedEnrollments = await StudentEnrollment.insertMany(newEnrollments)

    // Auto-assign ALL mandatory fees (idempotent)
    const mandatoryFees = await FeeStructure.find({
      academicYear: toAcademicYear,
      isMandatory: true,
      $or: [{ classId: newClassId }, { classId: null }, { classId: { $exists: false } }],
      ...(req.user?.role !== "SuperAdmin" && { accountId: req.tenantAccountId })
    });

    const assignments = await buildDueAssignments({
      enrollments: insertedEnrollments,
      fees: mandatoryFees,
      accountId: req.tenantAccountId,
    });

    let totalAssignmentsCreated = 0;
    if (assignments.length > 0) {
      await FeeAssignment.insertMany(assignments);
      totalAssignmentsCreated = assignments.length;
    }

    // Carry unpaid balance of the previous year into the new enrollment
    const pairs = insertedEnrollments
      .map((newEnrollment) => ({
        newEnrollment,
        oldEnrollment: oldEnrollments.find(
          (o) => o.studentId.toString() === newEnrollment.studentId.toString()
        ),
      }))
      .filter((p) => p.oldEnrollment);

    const carriedTotal = await carryForwardArrears({
      pairs,
      fromAcademicYear,
      accountId: req.tenantAccountId,
    });

    const skipped = studentIds.length - idsToPromote.length;

     return res.status(200).json({
      success: true,
      message:
        `Students promoted successfully. Generated ${totalAssignmentsCreated} fee dues in total.` +
        (carriedTotal > 0 ? ` Carried forward ₹${carriedTotal} of previous dues.` : "") +
        (skipped > 0 ? ` ${skipped} student(s) skipped (already enrolled in ${toAcademicYear}).` : ""),
      carriedForward: carriedTotal,
      skipped,
    });

    } catch (error) {
         return res.status(500).json({
      success: false,
      message: error.message,
    });
    }
}