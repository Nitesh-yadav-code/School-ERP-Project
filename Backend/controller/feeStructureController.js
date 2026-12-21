import express from "express";
import FeeStructure from "../models/FeeStructure.js";
import FeeAssignment from "../models/FeeAssignment.js";
import FeePayment from "../models/FeePayment.js";

const router = express.Router();

export const createFeeStructure = async (req, res) => {
  try {
    const { name, amount, classId, academicYear, isMandatory, frequency, category } = req.body;

    if (!name || !amount || !academicYear) {
      return res.status(400).json({
        success: false,
        message: "name, amount and academicYear are required",
      });
    }
    const feeStructure = await FeeStructure.create({
      name,
      amount,
      classId: classId || undefined,
      academicYear,
      isMandatory,
      frequency,
      category,
      accountId: req.tenantAccountId,
    });

    return res.status(201).json({
      success: true,
      feeStructure,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

export const getFeeStructures = async (req, res) => {
  try {
    const { classId, academicYear } = req.query;
    if (!academicYear) {
      return res.status(400).json({
        success: false,
        message: "academicYear is required",
      });
    }
    const query = {
      academicYear,
    };
    if (classId) {
      query.$or = [{ classId }, { classId: null }, { classId: { $exists: false } }];
    }
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const feeStructures = await FeeStructure.find(query).populate(
      "classId",
      "name"
    );

    return res.status(200).json({
      success: true,
      feeStructures,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

export const updateFeeStructure = async (req, res) => {
  try {
    const { id } = req.params;
    const query = {
      _id: id,
    };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }
    const allowed = ["name", "amount", "classId", "frequency", "category", "academicYear", "isMandatory"];
    const updates = {};
    allowed.forEach((key) => {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    });
    if (updates.classId === "") updates.classId = null;

    const feeStructure = await FeeStructure.findOneAndUpdate(query, updates, {
      new: true,
      runValidators: true,
    });

    if (!feeStructure) {
      return res.status(404).json({
        success: false,
        message: "Fee structure not found",
      });
    }

    return res.status(200).json({
      success: true,
      feeStructure,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

export const deleteFeeStructure = async (req, res) => {
  try {
    const { id } = req.params;

    const query = { _id: id };

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const assignmentScope = {
      feeStructureId: id,
      ...(req.user.role !== "SuperAdmin" && { accountId: req.tenantAccountId }),
    };
    const assignmentIds = await FeeAssignment.find(assignmentScope).distinct("_id");

    if (assignmentIds.length) {
      const hasPayments = await FeePayment.exists({
        feeAssignmentId: { $in: assignmentIds },
        status: { $ne: "cancelled" },
      });
      if (hasPayments) {
        return res.status(409).json({
          success: false,
          message:
            "Payments have already been collected against this fee, so it cannot be deleted.",
        });
      }
    }

    const feeStructure = await FeeStructure.findOneAndDelete(query);

    if (!feeStructure) {
      return res.status(404).json({
        success: false,
        message: "Fee structure not found",
      });
    }

    if (assignmentIds.length) {
      await FeeAssignment.deleteMany({ _id: { $in: assignmentIds } });
    }

    return res.status(200).json({
      success: true,
      message:
        assignmentIds.length > 0
          ? `Fee structure deleted along with ${assignmentIds.length} unpaid due(s).`
          : "Fee structure deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
export default router;
