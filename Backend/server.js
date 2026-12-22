import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";

import connectDb from "./config/db.js";

// Routes
import authRoutes from "./routes/authRoutes.js";
import accountRoutes from "./routes/accountRoutes.js";
import todoRoutes from "./routes/todoRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import classRoutes from "./routes/classRoutes.js";
import sectionRoutes from "./routes/sectionRoutes.js";
import teacherRoutes from "./routes/teacherRoutes.js";
import teacherAssignmentRoutes from "./routes/teacherAssignmentRoutes.js";
import subjectRoutes from "./routes/subjectRoutes.js";
import classSubjectRoutes from "./routes/classSubjectRoutes.js";
import attendanceRoutes from "./routes/attendanceRoutes.js";
import attendanceReportRoutes from "./routes/attendanceReportRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import studentEnrollmentRoutes from "./routes/studentEnrollmentRoutes.js";
import feeStructureRoutes from "./routes/feeStructureRoutes.js";
import feeAssignmentRoutes from "./routes/feeAssignmentRoutes.js";
import feePaymentRoutes from "./routes/feePaymentRoutes.js";
import feeReportRoutes from "./routes/feeReportRoutes.js";
import academicYearRoutes from "./routes/academicYearRoutes.js";
import fileRoutes from "./routes/fileRoutes.js";

dotenv.config();

// Default server timezone to Nepal (Asia/Kathmandu)
process.env.TZ = process.env.TZ || "Asia/Kathmandu";

if (!process.env.JWT_SECRET) {
  console.error("❌ JWT_SECRET is not set in environment variables");
  process.exit(1);
}

const app = express();

// Trust first proxy (needed for accurate rate-limiting IP behind Render/Nginx)
app.set("trust proxy", 1);

// Security headers
app.use(helmet());

// CORS allowlist (falls back to localhost dev origins when CORS_ORIGINS is not configured)
const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  "http://localhost:5173,http://localhost:5174,http://localhost:3000,http://127.0.0.1:5173"
)
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser requests (health checks, Postman, mobile apps) and listed origins
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Limit request payload size
app.use(express.json({ limit: "2mb" }));

// Rate limiter for authentication endpoints (brute-force protection)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again after 15 minutes.",
  },
});

// DB
connectDb();

// API base
const API_BASE = "/api/v1";

// Routes
app.use(`${API_BASE}/auth/user/login`, loginLimiter);
app.use(`${API_BASE}/auth`, authRoutes);
app.use(`${API_BASE}/create-account`, accountRoutes);
app.use(`${API_BASE}/academic-years`, academicYearRoutes);
app.use(`${API_BASE}/files`, fileRoutes);
app.use(`${API_BASE}/todos`, todoRoutes);
app.use(`${API_BASE}/teachers`, teacherRoutes);
app.use(`${API_BASE}/teacher-assignments`, teacherAssignmentRoutes);
app.use(`${API_BASE}/subjects`, subjectRoutes);
app.use(`${API_BASE}/class-subjects`, classSubjectRoutes);
app.use(`${API_BASE}/student`, studentEnrollmentRoutes);
app.use(`${API_BASE}/student`, studentRoutes);
app.use(`${API_BASE}/classes`, classRoutes);
app.use(`${API_BASE}/sections`, sectionRoutes);
app.use(`${API_BASE}/attendance`, attendanceRoutes);
app.use(`${API_BASE}/attendance-report`, attendanceReportRoutes);
app.use(`${API_BASE}/fee-structure`, feeStructureRoutes);
app.use(`${API_BASE}/fee-assignment`, feeAssignmentRoutes);
app.use(`${API_BASE}/fee-payment`, feePaymentRoutes);
app.use(`${API_BASE}/fee-report`, feeReportRoutes);
app.use(`${API_BASE}/dashboard`, dashboardRoutes);

// Health check
app.get("/health", (_, res) => {
  res.status(200).json({ status: "OK", timezone: process.env.TZ });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

// Global error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err?.message === "Not allowed by CORS") {
    return res.status(403).json({ success: false, message: err.message });
  }
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Invalid JSON payload" });
  }
  console.error("Unhandled server error:", err);
  const status = err?.status || err?.statusCode || 500;
  return res.status(status).json({
    success: false,
    message:
      process.env.NODE_ENV === "production" && status === 500
        ? "Internal Server Error"
        : err?.message || "Internal Server Error",
  });
});

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () =>
  console.log(`🚀 Server running on port ${PORT} (TZ: ${process.env.TZ})`)
);

// Graceful shutdown
const shutdown = (signal) => {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    try {
      await mongoose.connection.close();
    } catch (err) {
      console.error("Error closing MongoDB connection:", err);
    }
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
