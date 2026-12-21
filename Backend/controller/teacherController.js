import Teacher from "../models/Teacher.js";
import User from "../models/User.js";
import bcrypt from "bcryptjs";

export const createTeacher = async (req, res) => {
  try {
    const { name, email, phone, enableLogin, password } = req.body;
    const normalizedEmail = String(email || "").trim().toLowerCase();

    // 1️⃣ Validate all inputs BEFORE creating any record
    if (!name || !normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "Teacher name and email are required",
      });
    }

    if (enableLogin) {
      if (!password || String(password).length < 6) {
        return res.status(400).json({
          success: false,
          message: "A password (min 6 characters) is required to enable login",
        });
      }

      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "User with this email already exists",
        });
      }
    }

    // 2️⃣ Create Teacher (academic entity)
    const teacher = await Teacher.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone,
      accountId: req.tenantAccountId,
    });

    let user = null;

    // 3️⃣ Optional login creation
    if (enableLogin) {
      try {
        const hashedPassword = await bcrypt.hash(password, 10);

        user = await User.create({
          name: String(name).trim(),
          email: normalizedEmail,
          password: hashedPassword,
          role: "Teacher",
          permissions: ["TEACHER_VIEW"],
          accountId: req.tenantAccountId,
        });

        // 4️⃣ Link Teacher ↔ User
        teacher.userId = user._id;
        await teacher.save();
      } catch (userErr) {
        // Roll back teacher if user creation failed
        await Teacher.deleteOne({ _id: teacher._id });
        throw userErr;
      }
    }

    return res.status(201).json({
      success: true,
      teacher,
      loginEnabled: !!user,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Teacher or user with this email already exists",
      });
    }
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getTeachers = async (req, res) => {
  try {
    const query = {};

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const teachers = await Teacher.find(query)
      .populate("userId", "email role")

    res.status(200).json({
      success: true,
      teachers,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const getTeacherById = async (req, res) => {
  try {
    const query = {
      _id: req.params.id,
    };

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const teacher = await Teacher.findOne(query)
      .populate("userId", "email role");

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher not found",
      });
    }

    res.status(200).json({
      success: true,
      teacher,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
export const updateTeacher = async (req, res) => {
  try {
    const query = {
      _id: req.params.id,
    };

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const allowed = ["name", "email", "phone", "isActive"];
    const updates = {};
    allowed.forEach((key) => {
      if (req.body[key] !== undefined) {
        updates[key] = key === "email" ? String(req.body[key]).trim().toLowerCase() : req.body[key];
      }
    });

    const teacher = await Teacher.findOneAndUpdate(
      query,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher not found or access denied",
      });
    }

    res.status(200).json({
      success: true,
      teacher,
    });

  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

export const deleteTeacher = async (req, res) => {
  try {
    const query = {
      _id: req.params.id,
    };

    if (req.user.role !== "SuperAdmin") {
      query.accountId = req.tenantAccountId;
    }

    const teacher = await Teacher.findOne(query);

    if (!teacher) {
      return res.status(404).json({
        success: false,
        message: "Teacher not found",
      });
    }

    // Soft delete teacher
    teacher.isActive = false;
    await teacher.save();

    // Disable login user if exists
    if (teacher.userId) {
      await User.findByIdAndUpdate(teacher.userId, {
        isActive: false,
      });
    }

    res.status(200).json({
      success: true,
      message: "Teacher removed successfully",
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

