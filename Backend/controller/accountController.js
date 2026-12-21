import mongoose from "mongoose";
import Account from "../models/Account.js";
import User from "../models/User.js";
import bcrypt from "bcryptjs";

export const createAccountWithAdmin = async (req, res) => {
  const {
    name,
    code,
    type,
    contact,
    address,
    registrationNumber,
    board,
    academicYearStart,
    subscription,
    limits,
    modules,
    branding,
    notes,
    timezone,
    currency,
    // first admin data
    admin,
  } = req.body || {};

  if (!name) {
    return res.status(400).json({
      success: false,
      message: "Account name is required",
    });
  }

  if (!admin || !admin.email || !admin.password || !admin.name) {
    return res.status(400).json({
      success: false,
      message: "Admin name, email and password are required",
    });
  }

  if (String(admin.password).length < 6) {
    return res.status(400).json({
      success: false,
      message: "Admin password must be at least 6 characters",
    });
  }

  const normalizedAdminEmail = String(admin.email).trim().toLowerCase();

  // Duplicate checks before starting transaction
  if (code) {
    const existing = await Account.findOne({ code: String(code).trim().toUpperCase() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Account code already exists. Please use a different code.",
      });
    }
  }

  const existingAdmin = await User.findOne({ email: normalizedAdminEmail });
  if (existingAdmin) {
    return res.status(409).json({
      success: false,
      message: "Admin email already exists. Please use a different email.",
    });
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const [account] = await Account.create(
      [
        {
          name,
          code,
          type,
          contact,
          address: { country: "Nepal", ...(address || {}) },
          timezone: timezone || "Asia/Kathmandu",
          currency: currency || "NPR",
          registrationNumber,
          board,
          academicYearStart,
          subscription,
          limits,
          modules,
          branding,
          notes,
          createdBy: req.user.id, // SuperAdmin (JWT payload uses `id`)
        },
      ],
      { session }
    );
    const hashedPassword = await bcrypt.hash(admin.password, 10);

    const [adminUser] = await User.create(
      [
        {
          name: String(admin.name).trim(),
          email: normalizedAdminEmail,
          password: hashedPassword,
          role: "Admin",
          permissions: admin.permissions || [],
          accountId: account._id,
        },
      ],
      { session }
    );

    await session.commitTransaction();
    session.endSession();
    return res.status(201).json({
      success: true,
      message: "Account and Admin created successfully",
      account,
      admin: {
        id: adminUser._id,
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
      },
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "Duplicate account code or admin email" });
    }
    console.error("Create account error:", error.message);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

export const getAccounts = async (req, res) => {
  try {
    const accountData = await Account.find();
    return res.status(200).json({ message: "Account Fetched Successfully", accountData });
  } catch (error) {
    console.error("Get accounts error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
};

export const getMyAccount = async (req, res) => {
  try {
    if (!req.tenantAccountId) {
      return res.status(200).json({ success: true, account: null });
    }
    const account = await Account.findById(req.tenantAccountId).lean();
    if (!account) {
      return res.status(404).json({ success: false, message: "School account not found" });
    }
    return res.status(200).json({ success: true, account });
  } catch (error) {
    console.error("Get my account error:", error.message);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

export const updateMyAccount = async (req, res) => {
  try {
    const canEdit =
      req.user.role === "SuperAdmin" ||
      req.user.role === "Admin" ||
      (req.user.permissions || []).includes("ACCOUNT_UPDATE");

    if (!canEdit) {
      return res.status(403).json({ success: false, message: "Permission denied" });
    }

    if (!req.tenantAccountId) {
      return res.status(400).json({ success: false, message: "No school account assigned" });
    }

    const { name, contact, address, registrationNumber, board, branding } = req.body || {};
    const updates = {};

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (!trimmed) {
        return res.status(400).json({ success: false, message: "School name cannot be empty" });
      }
      updates.name = trimmed;
    }
    if (registrationNumber !== undefined) updates.registrationNumber = String(registrationNumber).trim();
    if (board !== undefined) updates.board = board;
    if (contact && typeof contact === "object") {
      updates.contact = {
        email: contact.email ?? "",
        phone: contact.phone ?? "",
        alternatePhone: contact.alternatePhone ?? "",
      };
    }
    if (address && typeof address === "object") {
      updates.address = {
        line1: address.line1 ?? "",
        line2: address.line2 ?? "",
        city: address.city ?? "",
        state: address.state ?? "",
        pincode: address.pincode ?? "",
        country: address.country || "Nepal",
      };
    }
    if (branding && typeof branding === "object") {
      if (branding.logoUrl !== undefined) updates["branding.logoUrl"] = String(branding.logoUrl).trim();
      if (branding.themeColor !== undefined) updates["branding.themeColor"] = String(branding.themeColor).trim();
    }

    const account = await Account.findByIdAndUpdate(
      req.tenantAccountId,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!account) {
      return res.status(404).json({ success: false, message: "School account not found" });
    }

    return res.status(200).json({
      success: true,
      message: "School profile updated successfully",
      account,
    });
  } catch (error) {
    console.error("Update my account error:", error.message);
    return res.status(400).json({ success: false, message: error.message });
  }
};
