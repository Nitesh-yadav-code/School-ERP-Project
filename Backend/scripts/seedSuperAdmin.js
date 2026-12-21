import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

dotenv.config();

/**
 * Idempotent SuperAdmin bootstrap script for fresh staging/production deployments.
 * Usage:
 *   SUPERADMIN_NAME="Platform Admin" \
 *   SUPERADMIN_EMAIL="superadmin@example.com" \
 *   SUPERADMIN_PASSWORD="<strong-password>" \
 *   npm run seed:superadmin
 */
const main = async () => {
  const { MONGO_URI, SUPERADMIN_NAME, SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD } = process.env;

  if (!MONGO_URI) {
    throw new Error("MONGO_URI is required");
  }
  if (!SUPERADMIN_EMAIL || !SUPERADMIN_PASSWORD) {
    throw new Error("SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD environment variables are required");
  }
  if (SUPERADMIN_PASSWORD.length < 8) {
    throw new Error("SUPERADMIN_PASSWORD must be at least 8 characters");
  }

  const email = SUPERADMIN_EMAIL.trim().toLowerCase();
  const name = (SUPERADMIN_NAME || "Super Admin").trim();

  await mongoose.connect(MONGO_URI);

  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`SuperAdmin already exists for ${email} (role: ${existing.role}). No changes made.`);
    return;
  }

  const hashedPassword = await bcrypt.hash(SUPERADMIN_PASSWORD, 12);
  await User.create({
    name,
    email,
    password: hashedPassword,
    role: "SuperAdmin",
    permissions: [],
    accountId: null,
    isActive: true,
  });

  console.log(`✅ SuperAdmin created for ${email}`);
};

main()
  .catch((err) => {
    console.error("❌ Failed to seed SuperAdmin:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close().catch(() => {});
  });

