import mongoose from "mongoose";

/**
 * A Receipt is the immutable proof of ONE payment transaction (possibly covering
 * several fee lines). Student / class / fee names are snapshotted so a printed
 * receipt never changes later. Receipts are never deleted - they are cancelled
 * (with reason) and the underlying payments are reversed.
 */
const ReceiptLineSchema = new mongoose.Schema(
  {
    feeAssignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FeeAssignment",
      required: true,
    },
    description: { type: String, required: true },
    feeMonth: { type: String },
    amount: { type: Number, required: true },
  },
  { _id: false }
);

const ReceiptSchema = new mongoose.Schema(
  {
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
    },

    receiptNo: { type: String, required: true },

    // ---- who paid for whom (snapshot) ----
    studentEnrollmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudentEnrollment",
      required: true,
    },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student" },
    studentName: { type: String },
    guardianName: { type: String },
    emisId: { type: String },
    className: { type: String },
    sectionName: { type: String },
    rollNumber: { type: String },
    academicYear: { type: String },

    // ---- what was paid ----
    lines: { type: [ReceiptLineSchema], default: [] },
    totalAmount: { type: Number, required: true },

    paymentMode: { type: String, required: true },
    referenceNo: { type: String, trim: true }, // cheque no / txn id
    payerName: { type: String, trim: true }, // person who handed over the money
    remarks: { type: String, trim: true },
    paymentDate: { type: Date, default: Date.now },

    // ---- who collected ----
    collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    collectedByName: { type: String },

    // ---- lifecycle ----
    status: {
      type: String,
      enum: ["active", "cancelled"],
      default: "active",
    },
    cancelledAt: { type: Date },
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    cancelledByName: { type: String },
    cancelReason: { type: String },

    // Client generated key: a double-click / retry returns the same receipt
    idempotencyKey: { type: String },
  },
  { timestamps: true }
);

ReceiptSchema.index({ accountId: 1, receiptNo: 1 }, { unique: true });
ReceiptSchema.index(
  { accountId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);
ReceiptSchema.index({ accountId: 1, paymentDate: -1 });
ReceiptSchema.index({ accountId: 1, studentEnrollmentId: 1 });

export default mongoose.model("Receipt", ReceiptSchema);
