import StudentEnrollment from "../models/StudentEnrollment.js";
import FeeStructure from "../models/FeeStructure.js";
import FeeAssignment from "../models/FeeAssignment.js";
import AcademicYear from "../models/AcademicYear.js";
import Section from "../models/Section.js";
import { buildDueAssignments } from "../utils/feeHelpers.js";

export const enrollStudent = async (req, res) => {
  try {
    const { studentId, classId, sectionId, academicYear, rollNumber, feeConcessionPercentage = 0, feeConcessionReason = "" } = req.body;

    if (!studentId || !classId || !sectionId || !academicYear) {
      return res.status(400).json({
        success: false,
        message: "studentId, classId, sectionId and academicYear are required",
      });
    }

    const enrollment = await StudentEnrollment.create({
      studentId,
      classId,
      sectionId,
      academicYear,
      rollNumber,
      feeConcessionPercentage,
      feeConcessionReason,
      accountId: req.tenantAccountId,
    });

    // Auto-assign ALL mandatory fees (idempotent; rolled back with the enrollment on failure)
    let totalAssignmentsCreated = 0;
    try {
      const mandatoryFees = await FeeStructure.find({
        academicYear,
        isMandatory: true,
        $or: [{ classId }, { classId: null }, { classId: { $exists: false } }],
        ...(req.user?.role !== "SuperAdmin" && { accountId: req.tenantAccountId })
      });

      const yearDoc = await AcademicYear.findOne({
        name: academicYear,
        accountId: req.tenantAccountId,
      }).select("startDate").lean();

      const assignments = await buildDueAssignments({
        enrollments: [enrollment],
        fees: mandatoryFees,
        accountId: req.tenantAccountId,
        academicYearStart: yearDoc?.startDate || null,
      });

      if (assignments.length > 0) {
        await FeeAssignment.insertMany(assignments);
      }
      totalAssignmentsCreated = assignments.length;
    } catch (feeError) {
      await FeeAssignment.deleteMany({ studentEnrollmentId: enrollment._id });
      await StudentEnrollment.deleteOne({ _id: enrollment._id });
      throw new Error(`Enrollment cancelled, could not generate fee dues: ${feeError.message}`);
    }

    return res.status(201).json({
      success: true,
      enrollment,
      message: `Student enrolled and ${totalAssignmentsCreated} fee dues generated.`
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};
export const getEnrollStudents = async(req, res)=>{
  try {
    const {classId, sectionId, academicYear} = req.query;
    if(!classId || !sectionId || !academicYear){
      return res.status(400).json({message : "classId, sectionId, academicYear is required"})
    }
    const query = {
       classId,
      sectionId,
      academicYear,
      isActive :true,
    }
    if(req.user.role !== "SuperAdmin"){
      query.accountId = req.tenantAccountId
    }
    const enrollments = await StudentEnrollment.find(query)
    .populate([
      { path: "studentId", select: "firstName lastName" },
    { path: "classId", select: "name" },
    { path: "sectionId", select: "name" }
    ])

    res.status(200).json({message: 'Students fetch Sucessfully', enrollments})
  } catch (error) {
     return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
}
export const changeSection = async (req, res)=> {
  try {
    const {enrollmentId, newSectionId} = req.body;
    if(!enrollmentId || !newSectionId){
      return res.status(400).json({message: "Enrollement Id and section Id is required"})
    }
    const query = {
      _id : enrollmentId,
      isActive: true
    };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

   const existingEnrollment = await StudentEnrollment.findOne(query);
   if (!existingEnrollment) {
      return res.status(404).json({
        success: false,
        message: "Active enrollment not found",
      });
    }

   const targetSection = await Section.findOne({
      _id: newSectionId,
      classId: existingEnrollment.classId,
      accountId: existingEnrollment.accountId,
   }).lean();
   if (!targetSection) {
      return res.status(400).json({
        success: false,
        message: "Target section does not belong to this student's class",
      });
    }

   existingEnrollment.sectionId = newSectionId;
   const enrollment = await existingEnrollment.save();

    return res.status(200).json({
      success: true,
      enrollment,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
}

export const updateEnrollment = async (req, res)=> {
  try {
    const {enrollmentId, newSectionId, newRollNumber} = req.body;
    if(!enrollmentId){
      return res.status(400).json({message: "Enrollment Id is required"})
    }
    const query = {
      _id : enrollmentId,
      isActive: true
    };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const updateData = {};
    if (newSectionId !== undefined) updateData.sectionId = newSectionId;
    if (newRollNumber !== undefined) updateData.rollNumber = newRollNumber;

    const enrollment = await StudentEnrollment.findOneAndUpdate(
      query, updateData, {new: true})

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: "Active enrollment not found",
      });
    }

    return res.status(200).json({
      success: true,
      enrollment,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
}
export const getCurrentEnrollment = async (req, res) => {
  try {
    const { studentId, academicYear } = req.query;

    if (!studentId || !academicYear) {
      return res.status(400).json({
        success: false,
        message: "studentId and academicYear are required",
      });
    }

    const query = {
      studentId,
      academicYear,
      isActive: true,
    };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const enrollment = await StudentEnrollment.findOne(query)
      .populate("classId", "name")
      .populate("sectionId", "name");

    return res.status(200).json({
      success: true,
      enrollment,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getEnrollmentHistory = async (req, res) => {
  try {
    const { studentId } = req.query;

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "studentId is required",
      });
    }

    const query = {
      studentId,
    };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const history = await StudentEnrollment.find(query)
      .populate("classId", "name")
      .populate("sectionId", "name")

    return res.status(200).json({
      success: true,
      history,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};