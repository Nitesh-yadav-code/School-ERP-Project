import mongoose from "mongoose";
import User from "../models/User.js";
import Account from "../models/Account.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

export const login = async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const { password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: "All fields are required!" });
    }

    const existingUser = await User.findOne({ email });

    if (!existingUser) {
      return res.status(401).json({ message: "Invalid Credential" });
    }

    if (existingUser.isActive === false) {
      return res.status(403).json({
        message: "Your account has been deactivated. Please contact administrator.",
      });
    }

    const passwordValid = await bcrypt.compare(password, existingUser.password);

    if (!passwordValid) {
      return res.status(401).json({ message: "Invalid Credential" });
    }

    // Prevent login if the school account itself is suspended or inactive
    if (existingUser.role !== "SuperAdmin" && existingUser.accountId) {
      const account = await Account.findById(existingUser.accountId).select("status").lean();
      if (account && account.status !== "active") {
        return res.status(403).json({
          message: `School account is ${account.status}. Please contact support.`,
        });
      }
    }

    const token = jwt.sign(
      {
        id: existingUser._id,
        role: existingUser.role,
        assignedClasses: existingUser.assignedClasses,
        assignedSections: existingUser.assignedSections,
        permissions: existingUser.permissions,
        accountId: existingUser.accountId,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      message: "Login Successfully",
      user: {
        id: existingUser._id,
        name: existingUser.name,
        email: existingUser.email,
        role: existingUser.role,
        permissions: existingUser.permissions,
        accountId: existingUser.accountId,
      },
      authToken: token,
    });
  } catch (error) {
    console.error("Error during Login:", error.message);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

export const createUser = async (req, res) => {
  try {
    const actor = req.user;
    const isSuperAdmin = actor.role === "SuperAdmin";
    const name = String(req.body?.name || "").trim();
    const email = normalizeEmail(req.body?.email);
    const { password, role } = req.body || {};
    const permissions = Array.isArray(req.body?.permissions) ? req.body.permissions : [];
    const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        message: "Name, email, password and role are required",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters",
      });
    }

    const allowedRoles = isSuperAdmin
      ? ["SuperAdmin", "Admin", "Teacher", "Staff", "Student"]
      : ["Admin", "Teacher", "Staff", "Student"];

    if (!allowedRoles.includes(role)) {
      return res.status(403).json({ message: "You cannot create this role" });
    }

    // Non-SuperAdmin can only assign permissions they already possess
    if (!isSuperAdmin) {
      const actorPermissions = actor.permissions || [];
      const invalidPermissions = permissions.filter((p) => !actorPermissions.includes(p));
      if (invalidPermissions.length) {
        return res.status(403).json({
          message: "Cannot assign permissions you don't have",
          invalidPermissions,
        });
      }
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ message: "User already exists" });
    }

    const targetAccountId = isSuperAdmin
      ? req.body?.accountId || actor.accountId || null
      : req.tenantAccountId;

    if (role !== "SuperAdmin" && !targetAccountId) {
      return res.status(400).json({ message: "School account is required for this role" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
      permissions,
      isActive,
      accountId: role === "SuperAdmin" ? null : targetAccountId,
    });

    return res.status(201).json({
      message: "Signup successful",
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        permissions: newUser.permissions,
        isActive: newUser.isActive,
        accountId: newUser.accountId,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "User with this email already exists" });
    }
    console.error("Signup Error:", error.message);
    return res.status(500).json({ message: "Server error" });
  }
};

export const getUserDetails = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }

    const isSelf = String(req.user.id) === String(id);
    const isSuperAdmin = req.user.role === "SuperAdmin";
    const hasViewPerm = (req.user.permissions || []).includes("USER_VIEW");

    if (!isSelf && !isSuperAdmin && !hasViewPerm) {
      return res.status(403).json({ message: "Permission denied" });
    }

    const query = { _id: id };
    if (!isSuperAdmin) {
      query.accountId = req.tenantAccountId;
    }

    const user = await User.findOne(query).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User Not Found" });
    }

    return res.status(200).json({
      message: "User Fetched Successfully",
      user,
    });
  } catch (error) {
    console.error("Get User Details Error:", error.message);
    return res.status(500).json({ message: "Server error" });
  }
};

export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid user id" });
    }

    const isSuperAdmin = req.user.role === "SuperAdmin";
    const query = { _id: id };
    if (!isSuperAdmin) {
      query.accountId = req.tenantAccountId;
    }

    const existing = await User.findOne(query);
    if (!existing) {
      return res.status(404).json({ success: false, message: "User Not found" });
    }

    // Prevent non-SuperAdmin from modifying a SuperAdmin user
    if (!isSuperAdmin && existing.role === "SuperAdmin") {
      return res.status(403).json({ success: false, message: "Cannot modify SuperAdmin" });
    }

    const updates = {};

    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) return res.status(400).json({ success: false, message: "Name cannot be empty" });
      updates.name = name;
    }

    if (req.body?.email !== undefined) {
      const email = normalizeEmail(req.body.email);
      if (!email) return res.status(400).json({ success: false, message: "Email cannot be empty" });
      updates.email = email;
    }

    if (req.body?.isActive !== undefined) {
      updates.isActive = Boolean(req.body.isActive);
    }

    if (req.body?.role !== undefined) {
      const allowedRoles = isSuperAdmin
        ? ["SuperAdmin", "Admin", "Teacher", "Staff", "Student"]
        : ["Admin", "Teacher", "Staff", "Student"];
      if (!allowedRoles.includes(req.body.role)) {
        return res.status(403).json({ success: false, message: "Cannot assign this role" });
      }
      updates.role = req.body.role;
    }

    if (req.body?.permissions !== undefined) {
      if (!Array.isArray(req.body.permissions)) {
        return res.status(400).json({ success: false, message: "Permissions must be an array" });
      }
      if (!isSuperAdmin) {
        const actorPermissions = req.user.permissions || [];
        const invalidPermissions = req.body.permissions.filter(
          (p) => !actorPermissions.includes(p) && !existing.permissions.includes(p)
        );
        if (invalidPermissions.length) {
          return res.status(403).json({
            success: false,
            message: "Cannot assign permissions you don't have",
            invalidPermissions,
          });
        }
      }
      updates.permissions = req.body.permissions;
    }

    if (isSuperAdmin && req.body?.accountId !== undefined) {
      updates.accountId = req.body.accountId || null;
    }

    if (req.body?.password !== undefined && String(req.body.password) !== "") {
      if (String(req.body.password).length < 6) {
        return res.status(400).json({
          success: false,
          message: "Password must be at least 6 characters",
        });
      }
      updates.password = await bcrypt.hash(String(req.body.password), 10);
    }

    const updatedUser = await User.findOneAndUpdate(query, { $set: updates }, { new: true, runValidators: true })
      .select("-password");

    return res.status(200).json({ success: true, updatedUser });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "Email is already in use" });
    }
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

export const getUsers = async (req, res) => {
  try {
    const query = req.user.role !== "SuperAdmin" ? { accountId: req.tenantAccountId } : {};
    const users = await User.find(query).select("-password").populate("accountId", "name code");
    return res.status(200).json({ success: true, users });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters",
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const valid = await bcrypt.compare(String(currentPassword), user.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: "Current password is incorrect" });
    }

    user.password = await bcrypt.hash(String(newPassword), 10);
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error("Change password error:", error.message);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};