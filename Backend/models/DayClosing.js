import mongoose from "mongoose";

/**
 * Day-end cash closing: a cashier counts the cash drawer and records it against
 * what the system expected. One closing per cashier per day.
 */
const DayClosingSchema = new mongoose.Schema(
  {
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
    },
    date: { type: String, required: true }, // YYYY-MM-DD (school's local day)
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    collectedByName: { type: String },

    expectedCash: { type: Number, required: true },
    countedCash: { type: Number, required: true },
    difference: { type: Number, required: true }, // counted - expected
    nonCashTotal: { type: Number, default: 0 },
    receiptCount: { type: Number, default: 0 },
    note: { type: String, trim: true },
    closedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

DayClosingSchema.index({ accountId: 1, date: 1, collectedBy: 1 }, { unique: true });

export default mongoose.model("DayClosing", DayClosingSchema);
