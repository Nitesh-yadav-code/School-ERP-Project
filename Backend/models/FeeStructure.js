import mongoose from "mongoose";

const FeeStructureSchema = new mongoose.Schema(
  {
    name: {
      type: String, // Tuition, Transport, Exam
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: 0,
    },

    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: false, // Made optional for global fees (e.g. Tie, Books)
    },

    frequency: {
      type: String,
      enum: ["One-time", "Monthly", "Annually"],
      required: true,
      default: "One-time",
    },

    category: {
      type: String,
      enum: ["Academic", "Transport", "Uniform & Books", "Miscellaneous"],
      required: true,
      default: "Academic",
    },

    // academicYearId: {
    //   type: mongoose.Schema.Types.ObjectId,
    //   ref: "AcademicYear",
    //   required: true,
    // },
    academicYear: {
      type: String,
      required: true,
      index: true,
    },

    isMandatory: {
      type: Boolean,
      default: true,
    },

    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model("FeeStructure", FeeStructureSchema);
