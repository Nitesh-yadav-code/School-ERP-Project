import mongoose from "mongoose";
import Section from "../models/Section.js";
import StudentEnrollment from "../models/StudentEnrollment.js";
import Attendance from "../models/Attendance.js";
import TeacherAssignment from "../models/TeacherAssignmentSchema.js";

/**
 * Create Section
 */
export const createSection = async (req, res) => {
  try {
    const { name, classId, academicYear } = req.body;

    if (!name || !classId || !academicYear) {
      return res.status(400).json({
        success: false,
        message: "name, classId and academicYear are required",
      });
    }

    const section = await Section.create({
      name,
      classId,
      academicYear,
      accountId: req.tenantAccountId,
    });

    return res.status(201).json({
      success: true,
      section,
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get Sections by Class
 */
export const getSectionsByClass = async (req, res) => {
  try {
    const { academicYear, classId } = req.query;

    const query = {
      isActive: true,
    };

    // Only add filters if they are provided
    if (classId) {
      query.classId = classId;
    }

    if (academicYear) {
      query.academicYear = academicYear;
    }

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const sections = await Section.find(query);

    return res.status(200).json({
      success: true,
      sections,
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const updateSection = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, classId, academicYear } = req.body;

    const query = { _id: id };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const updatedSection = await Section.findOneAndUpdate(
      query,
      { name, classId, academicYear },
      { new: true, runValidators: true }
    );

    if (!updatedSection) {
      return res.status(404).json({ success: false, message: "Section not found" });
    }

    return res.status(200).json({ success: true, section: updatedSection });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteSection = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid section id" });
    }
    const query = { _id: id };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const section = await Section.findOne(query);
    if (!section) {
      return res.status(404).json({ success: false, message: "Section not found" });
    }

    const [hasEnrollments, hasAttendance, hasTeachers] = await Promise.all([
      StudentEnrollment.exists({ sectionId: section._id, accountId: section.accountId }),
      Attendance.exists({ sectionId: section._id, accountId: section.accountId }),
      TeacherAssignment.exists({ sectionId: section._id, accountId: section.accountId }),
    ]);

    if (hasEnrollments || hasAttendance || hasTeachers) {
      return res.status(409).json({
        success: false,
        message:
          "Cannot delete section because it is linked to students, attendance records, or teacher assignments.",
      });
    }

    await section.deleteOne();
    return res.status(200).json({ success: true, message: "Section deleted successfully" });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};
