import express from "express";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { tenantMiddleware } from "../middleware/tenantMiddleware.js";
import { permissionMiddleware, anyPermissionMiddleware } from "../middleware/permissionMiddleware.js";
import { changeSection, updateEnrollment, enrollStudent, getCurrentEnrollment, getEnrollmentHistory, getEnrollStudents } from "../controller/studentEnrollmentController.js";
import { promotStudents } from "../controller/studentPromotionController.js";

const router = express.Router();

router.post("/enroll", authMiddleware, tenantMiddleware(), permissionMiddleware(["STUDENT_ENROLL"]), enrollStudent);
router.get("/get-enrollemnts", authMiddleware, tenantMiddleware(), permissionMiddleware(["STUDENT_VIEW"]), getEnrollStudents);
router.get("/get-current-enrollment", authMiddleware, tenantMiddleware(), permissionMiddleware(["STUDENT_VIEW"]), getCurrentEnrollment);
router.post("/change-section", authMiddleware, tenantMiddleware(), permissionMiddleware(["STUDENT_UPDATE"]), changeSection);
router.post("/update-enrollment", authMiddleware, tenantMiddleware(), permissionMiddleware(["STUDENT_UPDATE"]), updateEnrollment);
router.get("/enrollmentHistory", authMiddleware, tenantMiddleware(), permissionMiddleware(["STUDENT_VIEW"]), getEnrollmentHistory);

// promotion (accepts STUDENT_PROMOTE or STUDENT_ENROLL for backward compatibility with existing Admin accounts)
router.post("/promot-students", authMiddleware, tenantMiddleware(), anyPermissionMiddleware(["STUDENT_PROMOTE", "STUDENT_ENROLL"]), promotStudents);

export default router;