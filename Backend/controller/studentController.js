import mongoose from "mongoose";
import StudentModel from "../models/StudentModel.js";
import StudentEnrollment from "../models/StudentEnrollment.js";

const ALLOWED_STUDENT_FIELDS = [
  "firstName",
  "lastName",
  "emisId",
  "dateOfBirth",
  "gender",
  "motherName",
  "guardianName",
  "guardianPhone",
  "address",
  "admissionDate",
  "isActive",
];

const pickStudentFields = (body = {}) => {
  const out = {};
  ALLOWED_STUDENT_FIELDS.forEach((key) => {
    if (body[key] !== undefined) out[key] = body[key];
  });
  return out;
};

export const addStudent = async (req, res) => {
  try {
    const data = pickStudentFields(req.body);
    const student = await StudentModel.create({
      ...data,
      accountId: req.tenantAccountId,
    });
    return res.status(201).json({ success: true, student });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A student with this EMIS ID already exists in your school.",
      });
    }
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const getStudent = async (req, res) => {
  try {
    const query = {};

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const students = await StudentModel.find(query);

    return res.status(200).json({ success: true, students });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getStudentById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid student id" });
    }

    const query = { _id: id };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const student = await StudentModel.findOne(query);

    if (!student) {
      return res.status(404).json({ success: false, message: "Student Not found" });
    }
    return res.status(200).json({ success: true, student });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid student id" });
    }

    const query = { _id: id };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const updates = pickStudentFields(req.body);
    const student = await StudentModel.findOneAndUpdate(query, { $set: updates }, {
      new: true,
      runValidators: true,
    });
    if (!student) {
      return res.status(404).json({ success: false, message: "Student Not found" });
    }
    return res.status(200).json({ success: true, student });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};

export const deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid student id" });
    }

    const query = { _id: id };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const student = await StudentModel.findOne(query);
    if (!student) {
      return res.status(404).json({ success: false, message: "Student Not found" });
    }

    // Protect historical enrollments, attendance, and fee records from becoming orphaned
    const hasEnrollment = await StudentEnrollment.exists({
      studentId: student._id,
      accountId: student.accountId,
    });
    if (hasEnrollment) {
      return res.status(409).json({
        success: false,
        message:
          "Cannot delete a student who has enrollment, attendance, or fee history. Mark the student as inactive instead.",
      });
    }

    await student.deleteOne();
    return res.status(200).json({ success: true, message: "Student deleted successfully" });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
};
