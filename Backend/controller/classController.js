import mongoose from "mongoose";
import Class from "../models/Class.js";
import Section from "../models/Section.js";
import StudentEnrollment from "../models/StudentEnrollment.js";
import FeeStructure from "../models/FeeStructure.js";
import ClassSubject from "../models/ClassSubject.js";

export const createClass = async (req, res) => {
    try {
        const {name,  academicYear, notes } = req.body;
        const newClass = await Class.create({
            name,
            academicYear,
            notes,
            accountId: req.tenantAccountId,
        });
        res.status(201).json({ success: true, class: newClass })

    } catch (error) {
        res.status(400).json({ success: false, message: error.message })
    }
}


export const getClass = async (req, res) => {
    try {
        const { academicYear } = req.query;
    //     if (!academicYear) {
    //   return res.status(400).json({
    //     success: false,
    //     message: "academicYear is required",
    //   });
    // }
        const query ={}
        if(academicYear){
            query.academicYear = academicYear;
        }
        if(req.user.role !== "SuperAdmin"){
            query.accountId =req.tenantAccountId
        }
        const classes = await Class.find(query);
        res.status(200).json({ success: true, classes });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message })
    }
}

export const updateClass = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, academicYear, notes } = req.body;
        
        const query = { _id: id };
        if (req.user.role !== "SuperAdmin") {
            query.accountId = req.tenantAccountId;
        }

        const updatedClass = await Class.findOneAndUpdate(
            query,
            { name, academicYear, notes },
            { new: true, runValidators: true }
        );

        if (!updatedClass) {
            return res.status(404).json({ success: false, message: "Class not found" });
        }

        res.status(200).json({ success: true, class: updatedClass });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
}

export const deleteClass = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid class id" });
        }
        const query = { _id: id };
        if (req.user.role !== "SuperAdmin") {
            query.accountId = req.tenantAccountId;
        }

        const cls = await Class.findOne(query);
        if (!cls) {
            return res.status(404).json({ success: false, message: "Class not found" });
        }

        const [hasSections, hasEnrollments, hasFees, hasSubjects] = await Promise.all([
            Section.exists({ classId: cls._id, accountId: cls.accountId }),
            StudentEnrollment.exists({ classId: cls._id, accountId: cls.accountId }),
            FeeStructure.exists({ classId: cls._id, accountId: cls.accountId }),
            ClassSubject.exists({ classId: cls._id, accountId: cls.accountId }),
        ]);

        if (hasSections || hasEnrollments || hasFees || hasSubjects) {
            return res.status(409).json({
                success: false,
                message:
                    "Cannot delete class because it is linked to sections, students, fee structures, or subjects.",
            });
        }

        await cls.deleteOne();
        return res.status(200).json({ success: true, message: "Class deleted successfully" });
    } catch (error) {
        return res.status(400).json({ success: false, message: error.message });
    }
};