import mongoose from "mongoose";

export const PAYMENT_MODES = [
  "cash",
  "upi",
  "card",
  "bank",
  "cheque",
  "esewa",
  "khalti",
  "connectips",
  "other",
];

const FeePaymentSchema = new mongoose.Schema(
  {
    feeAssignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FeeAssignment",
      required: true,
    },

    amountPaid: {
      type: Number,
      required: true,
      min: 0,
    },

    paymentDate: {
      type: Date,
      default: Date.now,
    },

    paymentMode: {
      type: String,
      enum: PAYMENT_MODES,
      required: true,
    },

    receiptNo: String,

    receiptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Receipt",
    },

    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    // A cancelled payment is kept for audit but no longer counts anywhere.
    // Legacy documents have no status: always query with { status: { $ne: "cancelled" } }.
    status: {
      type: String,
      enum: ["active", "cancelled"],
      default: "active",
    },
    cancelledAt: Date,

    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
    },
  },
  { timestamps: true }
);

FeePaymentSchema.index({ feeAssignmentId: 1, accountId: 1 });
FeePaymentSchema.index({ accountId: 1, receiptNo: 1 });
FeePaymentSchema.index({ receiptId: 1 });


export default mongoose.model("FeePayment", FeePaymentSchema);
