import Class from "../models/Class.js"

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
        const query = { _id: id };
        if (req.user.role !== "SuperAdmin") {
            query.accountId = req.tenantAccountId;
        }
        
        const deletedClass = await Class.findOneAndDelete(query);
        if (!deletedClass) {
            return res.status(404).json({ success: false, message: "Class not found" });
        }
        
        res.status(200).json({ success: true, message: "Class deleted successfully" });
    } catch (error) {
        res.status(400).json({ success: false, message: error.message });
    }
}