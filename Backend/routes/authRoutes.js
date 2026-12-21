import express from "express";
import { getUserDetails, login, updateUser, getUsers, createUser, changePassword } from "../controller/authController.js";
import { authMiddleware } from "../middleware/authMiddleware.js";
import { tenantMiddleware } from "../middleware/tenantMiddleware.js";
import { permissionMiddleware, anyPermissionMiddleware } from "../middleware/permissionMiddleware.js";

const router = express.Router();

router.post("/user/login", login);
router.post("/change-password", authMiddleware, changePassword);
router.post(
  "/user/signup",
  authMiddleware,
  tenantMiddleware(),
  anyPermissionMiddleware(["USER_CREATE", "USER_UPDATE"]),
  createUser
);
router.get(
  "/getUsers/:id",
  authMiddleware,
  tenantMiddleware(),
  getUserDetails
);
router.put(
  "/updateUser/:id",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["USER_UPDATE"]),
  updateUser
);
router.get(
  "/users",
  authMiddleware,
  tenantMiddleware(),
  permissionMiddleware(["USER_VIEW"]),
  getUsers
);

export default router;