import mongoose from "mongoose";

const StudentEnrollmentSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },

    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
      index: true,
    },

    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Section",
      required: true,
      index: true,
    },

    academicYear: {
      type: String, // e.g. "2083"
      required: true,
      index: true,
    },

    rollNumber: {
      type: String,
    },

    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: true,
      index: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    feeConcessionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    
    feeConcessionReason: {
      type: String,
    },
  },
  { timestamps: true }
);

// One active enrollment per student per academic year per school
StudentEnrollmentSchema.index(
  { studentId: 1, academicYear: 1, accountId: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

export default mongoose.model("StudentEnrollment", StudentEnrollmentSchema);
