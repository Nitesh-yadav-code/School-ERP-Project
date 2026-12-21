import mongoose from "mongoose";


const studentSchema = new mongoose.Schema({

  accountId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Account",
    index: true,
    required: true
  },
    firstName:{
        type: String,
        required: true,
        trim: true,
    },
    lastName:{
        type: String,
        required: true,
        trim:true,
    },
    emisId:{
        type: String,
        required: true,
        trim:true,
    },
    dateOfBirth: {
      type: Date,
    },

    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
    },

    
     // Guardian / Parent Info
    motherName: {
      type: String,
      required: true,
      trim: true,
    },
    guardianName: {
      type: String,
      required: true,
    },
    guardianPhone: {
      type: String,
      required: true,
    },

    address: {
      type: String,
      default: "",
    },

    admissionDate: {
      type: Date,
      default: Date.now,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
}, { timestamps: true });

// Prevent duplicate EMIS IDs within the same school
studentSchema.index(
  { accountId: 1, emisId: 1 },
  { unique: true }
);

export default mongoose.model("Student", studentSchema);