import mongoose from "mongoose";

/**
 * Atomic sequence counters (e.g. sequential receipt numbers per school).
 * _id is a composite key such as "receipt:<accountId>".
 */
const CounterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export default mongoose.model("Counter", CounterSchema);
