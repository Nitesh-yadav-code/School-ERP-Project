import mongoose from "mongoose";
import FeeStructure from "../models/FeeStructure.js";
import FeeAssignment from "../models/FeeAssignment.js";
import FeePayment from "../models/FeePayment.js";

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
  const session = await mongoose.startSession();
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid fee structure id" });
    }

    const query = { _id: id };
    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    let statusCode = 200;
    let body = null;

    await session.withTransaction(async () => {
      const feeStructure = await FeeStructure.findOne(query).session(session);
      if (!feeStructure) {
        statusCode = 404;
        body = { success: false, message: "Fee structure not found" };
        return;
      }

      const assignmentIds = await FeeAssignment.find({
        feeStructureId: id,
        accountId: feeStructure.accountId,
      })
        .distinct("_id")
        .session(session);

      if (assignmentIds.length) {
        const [hasPayments, hasCarried] = await Promise.all([
          FeePayment.exists({ feeAssignmentId: { $in: assignmentIds } }).session(session),
          FeeAssignment.exists({ _id: { $in: assignmentIds }, status: "carried" }).session(session),
        ]);

        if (hasPayments || hasCarried) {
          statusCode = 409;
          body = {
            success: false,
            message: hasCarried
              ? "Dues under this fee were already carried forward to a newer year, so it cannot be deleted."
              : "Payments (active or cancelled) reference this fee structure, so it cannot be deleted for audit safety.",
          };
          return;
        }
      }

      await feeStructure.deleteOne({ session });
      if (assignmentIds.length) {
        await FeeAssignment.deleteMany({ _id: { $in: assignmentIds } }, { session });
      }

      body = {
        success: true,
        message:
          assignmentIds.length > 0
            ? `Fee structure deleted along with ${assignmentIds.length} unpaid due(s).`
            : "Fee structure deleted successfully",
      };
    });

    return res.status(statusCode).json(body);
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  } finally {
    await session.endSession();
  }
};
