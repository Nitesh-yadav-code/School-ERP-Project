import mongoose from "mongoose";
import StudentEnrollment from "../models/StudentEnrollment.js";
import FeeStructure from "../models/FeeStructure.js";
import FeeAssignment from "../models/FeeAssignment.js";
import AcademicYear from "../models/AcademicYear.js";
import Class from "../models/Class.js";
import Section from "../models/Section.js";
import { buildDueAssignments, getPaidMap, round2 } from "../utils/feeHelpers.js";

/**
 * Move the unpaid balance of the OLD enrollments into a single
 * "Previous Balance" line on the NEW enrollment, so arrears are never lost.
 * Old lines are flagged status="carried" so nothing is counted twice.
 */
const carryForwardArrears = async ({ pairs, fromAcademicYear, accountId, session }) => {
  let carriedTotal = 0;

  for (const { oldEnrollment, newEnrollment } of pairs) {
    const already = await FeeAssignment.exists({
      type: "carry_forward",
      carriedFromEnrollmentId: oldEnrollment._id,
    }).session(session);
    if (already) continue;

    const open = await FeeAssignment.find({
      studentEnrollmentId: oldEnrollment._id,
      status: { $in: ["pending", "partial"] },
    }).session(session);
    if (!open.length) continue;

    const paidMap = await getPaidMap(
      open.map((a) => a._id.toString()),
      accountId,
      session
    );
    const outstanding = round2(
      open.reduce((sum, a) => sum + Math.max(0, a.amount - (paidMap.get(a._id.toString()) || 0)), 0)
    );

    if (outstanding > 0) {
      await FeeAssignment.create(
        [
          {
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
          },
        ],
        { session }
      );
      carriedTotal += outstanding;
    }

    await FeeAssignment.updateMany(
      { _id: { $in: open.map((a) => a._id) } },
      { $set: { status: "carried" } },
      { session }
    );
  }

  return round2(carriedTotal);
};

export const promotStudents = async (req, res) => {
  const {
    studentIds,
    fromAcademicYear,
    toAcademicYear,
    newClassId,
    newSectionId,
  } = req.body;

  if (
    !Array.isArray(studentIds) ||
    studentIds.length === 0 ||
    !fromAcademicYear ||
    !toAcademicYear ||
    !newClassId ||
    !newSectionId
  ) {
    return res.status(400).json({
      success: false,
      message: "All promotion fields (including non-empty studentIds) are required",
    });
  }

  // Validate target class & section belong to the tenant
  const [targetClass, targetSection] = await Promise.all([
    Class.findOne({ _id: newClassId, accountId: req.tenantAccountId }).lean(),
    Section.findOne({ _id: newSectionId, classId: newClassId, accountId: req.tenantAccountId }).lean(),
  ]);
  if (!targetClass || !targetSection) {
    return res.status(400).json({
      success: false,
      message: "Target class or section not found in your school",
    });
  }

  const session = await mongoose.startSession();
  try {
    let payload = null;
    let conflictMsg = null;

    await session.withTransaction(async () => {
      const uniqueIds = [...new Set(studentIds.map(String))];

      // Students already enrolled in the target year are skipped (idempotent)
      const alreadyInTarget = await StudentEnrollment.find({
        studentId: { $in: uniqueIds },
        academicYear: toAcademicYear,
        accountId: req.tenantAccountId,
      })
        .select("studentId")
        .session(session);
      const alreadyIds = new Set(alreadyInTarget.map((e) => e.studentId.toString()));
      const idsToPromote = uniqueIds.filter((id) => !alreadyIds.has(id));

      if (idsToPromote.length === 0) {
        conflictMsg = "Selected students are already enrolled in the target academic year.";
        return;
      }

      const oldEnrollments = await StudentEnrollment.find({
        studentId: { $in: idsToPromote },
        academicYear: fromAcademicYear,
        isActive: true,
        accountId: req.tenantAccountId,
      }).session(session);

      await StudentEnrollment.updateMany(
        {
          studentId: { $in: idsToPromote },
          academicYear: fromAcademicYear,
          isActive: true,
          accountId: req.tenantAccountId,
        },
        { $set: { isActive: false } },
        { session }
      );

      const newEnrollments = idsToPromote.map((studentId) => {
        const old = oldEnrollments.find((e) => e.studentId.toString() === studentId);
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

      const insertedEnrollments = await StudentEnrollment.insertMany(newEnrollments, { session });

      const targetYearDoc = await AcademicYear.findOne({
        name: toAcademicYear,
        accountId: req.tenantAccountId,
      })
        .select("startDate")
        .session(session)
        .lean();

      const mandatoryFees = await FeeStructure.find({
        academicYear: toAcademicYear,
        isMandatory: true,
        $or: [{ classId: newClassId }, { classId: null }, { classId: { $exists: false } }],
        ...(req.user?.role !== "SuperAdmin" && { accountId: req.tenantAccountId }),
      }).session(session);

      const assignments = await buildDueAssignments({
        enrollments: insertedEnrollments,
        fees: mandatoryFees,
        accountId: req.tenantAccountId,
        academicYearStart: targetYearDoc?.startDate || null,
        session,
      });

      let totalAssignmentsCreated = 0;
      if (assignments.length > 0) {
        await FeeAssignment.insertMany(assignments, { session });
        totalAssignmentsCreated = assignments.length;
      }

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
        session,
      });

      const skipped = uniqueIds.length - idsToPromote.length;
      payload = {
        success: true,
        message:
          `Students promoted successfully. Generated ${totalAssignmentsCreated} fee dues in total.` +
          (carriedTotal > 0 ? ` Carried forward Rs. ${carriedTotal} of previous dues.` : "") +
          (skipped > 0 ? ` ${skipped} student(s) skipped (already enrolled in ${toAcademicYear}).` : ""),
        carriedForward: carriedTotal,
        skipped,
      };
    });

    if (conflictMsg) {
      return res.status(409).json({ success: false, message: conflictMsg });
    }
    return res.status(200).json(payload);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  } finally {
    await session.endSession();
  }
};