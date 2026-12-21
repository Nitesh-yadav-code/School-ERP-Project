import mongoose from "mongoose";

const FeeAssignmentSchema = new mongoose.Schema(
  {
    studentEnrollmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentEnrollment",
      required: true,
      index: true,
    },

    // Required for regular fees; carry-forward (Previous Balance) lines have none
    feeStructureId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FeeStructure",
      required: function () {
        return this.type !== "carry_forward";
      },
    },

    type: {
      type: String,
      enum: ["regular", "carry_forward"],
      default: "regular",
    },

    // Display name for lines without a fee structure (e.g. "Previous Balance (2080)")
    title: {
      type: String,
    },

    // For carry_forward lines: the enrollment whose arrears were moved here
    carriedFromEnrollmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentEnrollment",
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    originalAmount: {
      type: Number,
    },

    concessionAmount: {
      type: Number,
      default: 0,
    },

    concessionReason: {
      type: String,
    },

    dueDate: {
      type: Date,
      required: true,
    },

    // "carried" = unpaid balance moved to a Previous Balance line in the next year
    status: {
      type: String,
      enum: ["pending", "paid", "partial", "carried"],
      default: "pending",
    },

    feeMonth: {
      type: String,
      // Optional, e.g., "Baisakh", "Jestha", "October"
    },

    remarks: {
      type: String,
      // Optional, e.g., "Size L T-Shirt"
    },

    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
    },
  },
  { timestamps: true }
);

// One regular due per (enrollment, fee, month). Partial index: legacy docs without
// `type` are not indexed, so existing duplicates cannot break index creation.
FeeAssignmentSchema.index(
  { studentEnrollmentId: 1, feeStructureId: 1, feeMonth: 1 },
  { unique: true, partialFilterExpression: { type: "regular" } }
);
FeeAssignmentSchema.index({ accountId: 1, status: 1, dueDate: 1 });

export default mongoose.model("FeeAssignment", FeeAssignmentSchema);
